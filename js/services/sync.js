/* 매장 기기 → 클라우드 동기화 (오프라인 우선)

   - 매장 POS 는 언제나 이 기기 IndexedDB 에 먼저 저장한다. 인터넷이 끊겨도 주문 · 결제는 그대로 된다.
   - 저장할 때마다 sync_outbox 에 "무엇이 바뀌었는지(저장공간:아이디)"만 적어 둔다 (같은 줄은 한 건으로 합쳐짐).
   - 연결되어 있으면 바뀐 뒤 3초 · 1분마다, 그리고 인터넷이 다시 붙을 때 대기열을 올리고 비운다.
   - 클라우드로 보내지 않는 것: 직원 PIN 해시 · PIN 잠금 상태 (매장 기기에만), 매입 영수증 사진 원본
     (사진은 다음 단계에서 Supabase Storage 로 따로 올린다. 지금은 has_photo 표시만).
   - 연결 설정은 settings.cloud, 로그인 토큰은 localStorage (data/cloud.js). */
'use strict';

var SYNC_SKIP = { counters: true, sync_outbox: true };
var SYNC_STRIP = { staff: ['pin_hash', 'failed_pin_count', 'locked_until'], purchases: ['photo'] };
var SYNC_BATCH = 200;
var _syncBusy = false;

/* store.js 의 dbPut / dbDel 이 부른다. 실패해도 본 저장에는 영향 없음 */
function syncTrack(table, op, key) {
  if (SYNC_SKIP[table] || key === undefined || key === null) { return; }
  var row = { id: table + ':' + key, table: table, key: key, op: op, at: Date.now() };
  withStore('sync_outbox', 'readwrite', function (s) { return s.put(row); }).then(function () {
    S.sync.pending = -1;   /* 개수는 다음에 다시 센다 */
    syncSoon();
  }, function () { /* 옛 DB(대기열 없음)일 때는 건너뜀 */ });
}

/* 바뀐 뒤 3초 안에 올린다: 직원이 방금 연 테이블에서 손님 QR 주문이 바로 되도록.
   실패하거나 인터넷이 끊겨 있으면 대기열에 남고 1분 타이머가 다시 올린다 */
var SYNC_SOON_MS = 3000;
var _syncSoonTimer = null;
function syncSoon() {
  if (_syncSoonTimer || !cloudCfg().enabled || !cloudSession()) { return; }
  _syncSoonTimer = setTimeout(function () {
    _syncSoonTimer = null;
    if (_syncBusy) { syncSoon(); return; }
    syncNow(false).then(syncRefreshView);
  }, SYNC_SOON_MS);
}

function cloudCfg() { return (S.settings && S.settings.cloud) || {}; }
function ensureCloudSettings(st) {
  if (!st) { return false; }
  var ch = false, d = window.GUEST_CLOUD || {};
  if (!st.cloud) { st.cloud = { enabled: false, url: '', anon_key: '', store_id: '', device_name: st.device_id || 'pos-1' }; ch = true; }
  /* 연결 주소가 비어 있으면 설치 파일(js/qr/guest-config.js)의 값으로 채운다. 로그인과 자동 올리기는 사람이 켠다 */
  if (!st.cloud.url && !st.cloud.anon_key && !st.cloud.store_id && d.url) {
    st.cloud.url = d.url; st.cloud.anon_key = d.anon_key; st.cloud.store_id = d.store_id; ch = true;
  }
  return ch;
}

/* 클라우드에 올릴 모양: 민감한 칸은 빼고, 날짜 칸은 꺼내 둔다 (서버에서 기간으로 자르고 세무 뷰를 만들 때 씀) */
function syncRowOf(table, key, rec, cfg, bizDate) {
  var data = null, bd = null;
  if (rec) {
    data = {};
    var strip = SYNC_STRIP[table] || [];
    for (var k in rec) { if (rec.hasOwnProperty(k) && strip.indexOf(k) < 0) { data[k] = rec[k]; } }
    if (table === 'purchases') { data.has_photo = !!rec.photo; }
    bd = rec.business_date || bizDate || null;
  }
  return { store_id: cfg.store_id, tbl: table, id: String(key), data: data || {}, business_date: bd,
    deleted: !rec, device: cfg.device_name || '', updated_at: new Date().toISOString() };
}

/* 결제 · 메뉴 줄 · 감사 기록에는 영업일 칸이 없다. 서버에서 기간으로 잘라 읽을 수 있게 주문의 영업일을 붙인다 */
function syncBizDate(table, rec) {
  if (!rec) { return Promise.resolve(null); }
  if (table === 'audit_log' && rec.at) { return Promise.resolve(businessDateOf(rec.at, S.settings.business_day_cutoff)); }
  if ((table === 'payments' || table === 'order_items') && rec.order_id) {
    return dbGet('orders', rec.order_id).then(function (o) { return o ? o.business_date : null; });
  }
  return Promise.resolve(null);
}

/* 이 기기가 이 매장 클라우드에 처음 올리기 전에 한 번:
   - 테이블 QR 토큰을 서버 것으로 맞춘다 (기기를 바꾸거나 브라우저 저장이 지워져도 붙여 둔 QR 이 계속 되게)
   - 오늘 주문 번호를 서버의 마지막 번호 다음부터 잇는다 (영수증 번호가 겹치지 않게) */
function cloudLinkDevice(cfg) {
  if (cfg.linked_store === cfg.store_id) { return Promise.resolve(); }
  var bd = businessDateOf(Date.now(), S.settings.business_day_cutoff);
  var q = '/rest/v1/pos_rows?deleted=eq.false&store_id=eq.' + encodeURIComponent(cfg.store_id);
  return cloudEnsureSession(cfg).then(function () {
    return Promise.all([
      cloudFetch(cfg, q + '&tbl=eq.settings&id=eq.app&select=data'),
      cloudFetch(cfg, q + '&tbl=eq.orders&business_date=eq.' + bd + '&select=order_no:data->>order_no&order=data->>order_no.desc&limit=1')
    ]);
  }).then(function (r) {
    var sv = r[0] && r[0][0] && r[0][0].data && r[0][0].data.qr, st = S.settings, n;
    ensureQrSettings(st);
    if (sv && sv.tokens) { for (n in sv.tokens) { if (sv.tokens.hasOwnProperty(n) && sv.tokens[n]) { st.qr.tokens[n] = sv.tokens[n]; } } }
    st.cloud.linked_store = cfg.store_id;
    var seq = r[1] && r[1][0] ? num(String(r[1][0].order_no || '').split('-').pop()) : 0, key = 'order_seq:' + bd;
    return dbGet('counters', key).then(function (c) {
      if (seq > (c ? num(c.value) : 0)) { return dbPut('counters', { key: key, value: seq }); }
    }).then(function () { return dbPut('settings', st); });
  });
}

function syncPendingCount() {
  return dbAll('sync_outbox').then(function (l) { S.sync.pending = l.length; return l.length; }, function () { return 0; });
}

/* 대기열 올리기. full=true 면 이 기기 데이터 전부 (처음 연결할 때) */
function syncNow(full) {
  var cfg = cloudCfg();
  if (!cloudConfigured(cfg) || !cfg.store_id) { S.sync.state = 'off'; return Promise.resolve(false); }
  if (_syncBusy) { return Promise.resolve(false); }
  if (navigator.onLine === false) { S.sync.state = 'offline'; return Promise.resolve(false); }
  _syncBusy = true; S.sync.state = 'busy';
  var items;
  return cloudLinkDevice(cfg).then(function () { return full ? syncCollectAll() : dbAll('sync_outbox'); }).then(function (l) {
    items = l;
    var jobs = [];
    for (var i = 0; i < items.length; i++) {
      (function (it) {
        jobs.push(it.op === 'del' ? Promise.resolve(syncRowOf(it.table, it.key, null, cfg))
          : dbGet(it.table, it.key).then(function (rec) {
            return syncBizDate(it.table, rec).then(function (bd) { return syncRowOf(it.table, it.key, rec, cfg, bd); });
          }));
      })(items[i]);
    }
    return Promise.all(jobs);
  }).then(function (rows) {
    var chain = Promise.resolve();
    for (var i = 0; i < rows.length; i += SYNC_BATCH) {
      (function (part) { chain = chain.then(function () { return cloudUpsertRows(cfg, part); }); })(rows.slice(i, i + SYNC_BATCH));
    }
    return chain;
  }).then(function () {
    /* 올리는 동안 새로 바뀐 줄은 at 이 더 크므로 남겨 둔다 */
    var dels = [];
    for (var i = 0; i < items.length; i++) {
      (function (it) {
        dels.push(dbGet('sync_outbox', it.id).then(function (cur) {
          if (cur && cur.at <= it.at) { return withStore('sync_outbox', 'readwrite', function (s) { return s.delete(it.id); }); }
        }));
      })(items[i]);
    }
    return Promise.all(dels);
  }).then(function () {
    S.sync.state = 'ok'; S.sync.last_at = Date.now(); S.sync.error = '';
    S.sync.sent = items.length;
    return syncPendingCount();
  }).then(function () { _syncBusy = false; return true; }, function (e) {
    _syncBusy = false;
    var netDown = e && !e.status && /Failed to fetch|NetworkError|Load failed/i.test(e.message || '');
    S.sync.state = (e && e.message === 'signin') ? 'signin' : (netDown ? 'offline' : 'error');
    S.sync.error = S.sync.state === 'error' ? cloudErrText(e) : '';
    syncPendingCount();
    return false;
  });
}
function syncCollectAll() {
  var names = storeNames(), jobs = [];
  for (var i = 0; i < names.length; i++) {
    if (SYNC_SKIP[names[i]]) { continue; }
    (function (n) {
      jobs.push(dbAll(n).then(function (l) {
        var kp = keyPathOfStore(n), out = [];
        for (var j = 0; j < l.length; j++) { out.push({ id: n + ':' + l[j][kp], table: n, key: l[j][kp], op: 'put', at: Date.now() }); }
        return out;
      }));
    })(names[i]);
  }
  return Promise.all(jobs).then(function (parts) { return [].concat.apply([], parts); });
}

/* 1분마다 · 인터넷이 다시 붙을 때 */
function startSyncTimer() {
  syncPendingCount();
  setInterval(function () { if (cloudCfg().enabled) { syncNow(false).then(syncRefreshView); } }, 60000);
  window.addEventListener('online', function () { if (cloudCfg().enabled) { syncNow(false).then(syncRefreshView); } });
  window.addEventListener('offline', function () { S.sync.state = 'offline'; syncRefreshView(); });
}
function syncRefreshView() { if (S.screen === 'settings' && !S.sheet && !S.keypad) { render(); } }

/* 머리줄 작은 표시: ☁ 끔 / ☁ n (대기) / ☁ ✓ / ☁ ! */
function syncBadge() {
  var cfg = cloudCfg();
  if (!cfg.enabled) { return ''; }
  var st = S.sync.state, p = S.sync.pending;
  var txt = st === 'error' || st === 'signin' ? '!' : (st === 'offline' ? '⨯' : (p > 0 ? String(p) : '✓'));
  return '<span class="cloud ' + esc(st || '') + '" title="' + esc(t('cd.state.' + (st || 'idle'))) + '">☁ ' + esc(txt) + '</span>';
}
