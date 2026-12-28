/* 클라우드(Supabase) 연결 창구 — 매장 POS 와 한국 원격 열람 화면이 같이 쓴다

   구조 (cloud/supabase/schema.sql 참고)
   - 모든 데이터는 한 테이블 pos_rows(store_id, tbl, id, data jsonb, business_date, deleted, updated_at) 에
     "저장공간 이름(tbl) + 아이디" 로 들어간다. 매장 기기의 IndexedDB 와 1:1 로 맞는다.
   - 누가 무엇을 볼지는 서버(Postgres RLS)가 정한다. 화면에서 숨기는 것만으로 막지 않는다.
       device(매장 기기) : 자기 매장 줄 쓰기
       owner(사장)       : 자기 매장 전부 읽기
       remote(원격 열람) : 직원 · 감사 기록 · 설정을 뺀 나머지 읽기
       tax(세무)         : pos_rows 는 못 읽고, 매출 · 세금만 나오는 tax_sales 뷰만 읽기
   - 로그인은 Supabase 이메일 계정. 토큰은 이 기기 localStorage 에만 둔다 (백업 · 동기화에 들어가지 않는다).
   - anon key 는 공개용 키라 화면 설정에 넣어도 된다. 서비스 키(service_role)는 절대 넣지 않는다. */
'use strict';

var CLOUD_SESSION_KEY = 'mgpos_cloud_session';

function cloudBase(cfg) { return String(cfg.url || '').replace(/\/+$/, ''); }
function cloudSession() {
  try { return JSON.parse(window.localStorage.getItem(CLOUD_SESSION_KEY) || 'null'); } catch (e) { return null; }
}
function cloudSaveSession(s) {
  try {
    if (s) { window.localStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(s)); }
    else { window.localStorage.removeItem(CLOUD_SESSION_KEY); }
  } catch (e) { /* 저장 못 하면 이번 화면에서만 */ }
}
function cloudConfigured(cfg) { return !!(cfg && cfg.url && cfg.anon_key && /^https:\/\//.test(cfg.url)); }

function cloudFetch(cfg, path, opts) {
  opts = opts || {};
  var headers = { apikey: cfg.anon_key, 'Content-Type': 'application/json' };
  var ses = cloudSession();
  if (!opts.noAuth && ses && ses.access_token) { headers.Authorization = 'Bearer ' + ses.access_token; }
  for (var k in (opts.headers || {})) { if (opts.headers.hasOwnProperty(k)) { headers[k] = opts.headers[k]; } }
  return fetch(cloudBase(cfg) + path, { method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
    .then(function (res) {
      if (res.status === 204) { return null; }
      return res.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
        if (!res.ok) {
          var msg = (data && (data.error_description || data.message || data.msg || data.error)) || ('HTTP ' + res.status);
          var err = new Error(msg); err.status = res.status; throw err;
        }
        return data;
      });
    });
}

/* 이메일 로그인 → 세션 저장 */
function cloudSignIn(cfg, email, password) {
  return cloudFetch(cfg, '/auth/v1/token?grant_type=password', { method: 'POST', noAuth: true, body: { email: email, password: password } })
    .then(cloudKeepSession);
}
function cloudKeepSession(r) {
  var s = { access_token: r.access_token, refresh_token: r.refresh_token,
    expires_at: Date.now() + (num(r.expires_in) || 3600) * 1000, user_id: r.user && r.user.id, email: r.user && r.user.email };
  cloudSaveSession(s);
  return s;
}
/* 토큰이 5분 안에 끝나면 새로 받는다. 여러 요청이 겹쳐도 갱신은 한 번만.
   인터넷 끊김 · 서버 장애로 갱신에 실패한 것은 로그아웃이 아니다: 서버가 토큰을 거절했을 때만 로그인을 지운다 */
var _cloudRefreshing = null;
function cloudEnsureSession(cfg) {
  var s = cloudSession();
  if (!s) { return Promise.reject(new Error('signin')); }
  if (s.expires_at - Date.now() > 300000) { return Promise.resolve(s); }
  if (_cloudRefreshing) { return _cloudRefreshing; }
  _cloudRefreshing = cloudFetch(cfg, '/auth/v1/token?grant_type=refresh_token', { method: 'POST', noAuth: true, body: { refresh_token: s.refresh_token } })
    .then(cloudKeepSession).then(function (r) { _cloudRefreshing = null; return r; }, function (e) {
      _cloudRefreshing = null;
      if (e && (e.status === 400 || e.status === 401 || e.status === 403)) { cloudSaveSession(null); throw new Error('signin'); }
      throw e;
    });
  return _cloudRefreshing;
}
function cloudSignOut() { cloudSaveSession(null); }

/* 서버 오류를 화면 언어로 (모르는 오류는 원문 그대로) */
function cloudErrText(e) {
  var m = e && e.message ? e.message : String(e);
  if (m === 'signin') { return t('cd.state.signin'); }
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) { return t('cd.state.offline'); }
  if (/invalid login credentials/i.test(m)) { return t('cd.badLogin'); }
  if (/email not confirmed/i.test(m)) { return t('cd.notConfirmed'); }
  if ((e && e.status === 429) || /rate limit/i.test(m)) { return t('cd.tooMany'); }
  return m;
}

/* 내 역할 · 매장 (members 테이블) */
function cloudMyMemberships(cfg) {
  return cloudEnsureSession(cfg).then(function (s) {
    return cloudFetch(cfg, '/rest/v1/members?select=store_id,role,stores(name)&user_id=eq.' + encodeURIComponent(s.user_id));
  });
}

/* 줄 올리기 (같은 store_id+tbl+id 는 덮어쓴다) */
function cloudUpsertRows(cfg, rows) {
  if (!rows.length) { return Promise.resolve(); }
  return cloudEnsureSession(cfg).then(function () {
    return cloudFetch(cfg, '/rest/v1/pos_rows?on_conflict=store_id,tbl,id', {
      method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
    });
  });
}

/* 서버는 한 번에 주는 줄 수에 상한이 있다(Supabase 기본 1000줄). 빈 답이 올 때까지 이어서 읽어야 매출이 빠지지 않는다 */
var CLOUD_PAGE = 1000;
/* 원격 열람: 저장공간 하나를 기간으로 읽기 (RLS 가 역할에 맞게 잘라 준다) */
function cloudReadTable(cfg, storeId, tbl, from, to) {
  var q = '/rest/v1/pos_rows?select=id,data&deleted=eq.false&store_id=eq.' + encodeURIComponent(storeId) + '&tbl=eq.' + encodeURIComponent(tbl);
  if (from) { q += '&or=(business_date.is.null,and(business_date.gte.' + from + ',business_date.lte.' + to + '))'; }
  var out = [];
  function next(after) {
    return cloudEnsureSession(cfg).then(function () {
      return cloudFetch(cfg, q + (after === null ? '' : '&id=gt.' + encodeURIComponent(after)) + '&order=id.asc&limit=' + CLOUD_PAGE);
    }).then(function (rows) {
      if (!rows || !rows.length) { return out; }
      for (var i = 0; i < rows.length; i++) { out.push(rows[i].data); }
      return next(rows[rows.length - 1].id);
    });
  }
  return next(null);
}
/* 세무 역할: 매출 · 세금만 있는 뷰 */
function cloudReadTaxSales(cfg, storeId, from, to) {
  var out = [];
  function next() {
    return cloudEnsureSession(cfg).then(function () {
      return cloudFetch(cfg, '/rest/v1/tax_sales?select=*&store_id=eq.' + encodeURIComponent(storeId) +
        '&business_date=gte.' + from + '&business_date=lte.' + to + '&order=order_no.asc,closed_at.asc&limit=' + CLOUD_PAGE + '&offset=' + out.length);
    }).then(function (rows) {
      if (!rows || !rows.length) { return out; }
      out = out.concat(rows);
      return next();
    });
  }
  return next();
}

/* ---------- 테이블 QR 주문 (8단계) ---------- */
/* 매장 기기: 아직 확인 안 된 요청 */
function cloudQrPending(cfg) {
  return cloudEnsureSession(cfg).then(function () {
    return cloudFetch(cfg, '/rest/v1/qr_requests?select=*&status=eq.pending&store_id=eq.' + encodeURIComponent(cfg.store_id) + '&order=created_at.asc&limit=50');
  });
}
/* 매장 기기: 받기 · 거절 · 완료 표시 */
function cloudQrMark(cfg, id, status, reason, orderId) {
  return cloudEnsureSession(cfg).then(function () {
    return cloudFetch(cfg, '/rest/v1/qr_requests?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH', body: { status: status, reason: reason || '', order_id: orderId || null, handled_at: new Date().toISOString() },
      headers: { Prefer: 'return=minimal' }
    });
  });
}
/* 손님(로그인 없음): 함수 호출만 허용. 토큰이 맞아야 메뉴 · 주문 · 상태를 준다 */
function cloudRpc(cfg, name, args) {
  return cloudFetch(cfg, '/rest/v1/rpc/' + name, { method: 'POST', body: args, noAuth: true });
}
