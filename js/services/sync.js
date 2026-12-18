/* 매장 기기 → 클라우드 동기화 (오프라인 우선)

   - 매장 POS 는 언제나 이 기기 IndexedDB 에 먼저 저장한다. 인터넷이 끊겨도 주문 · 결제는 그대로 된다.
   - 저장할 때마다 sync_outbox 에 "무엇이 바뀌었는지(저장공간:아이디)"만 적어 둔다 (같은 줄은 한 건으로 합쳐짐).
   - 연결되어 있으면 1분마다, 그리고 인터넷이 다시 붙을 때 대기열을 올리고 비운다.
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
  }, function () { /* 옛 DB(대기열 없음)일 때는 건너뜀 */ });
}

function cloudCfg() { return (S.settings && S.settings.cloud) || {}; }
function ensureCloudSettings(st) {
  if (st && !st.cloud) { st.cloud = { enabled: false, url: '', anon_key: '', store_id: '', device_name: st.device_id || 'pos-1' }; return true; }
  return false;
}

/* 클라우드에 올릴 모양: 민감한 칸은 빼고, 날짜 칸은 꺼내 둔다 (서버에서 기간으로 자르고 세무 뷰를 만들 때 씀) */
function syncRowOf(table, key, rec, cfg) {
  var data = null, bd = null;
  if (rec) {
    data = {};
    var strip = SYNC_STRIP[table] || [];
    for (var k in rec) { if (rec.hasOwnProperty(k) && strip.indexOf(k) < 0) { data[k] = rec[k]; } }
    if (table === 'purchases') { data.has_photo = !!rec.photo; }
    bd = rec.business_date || null;
  }
  return { store_id: cfg.store_id, tbl: table, id: String(key), data: data || {}, business_date: bd,
    deleted: !rec, device: cfg.device_name || '', updated_at: new Date().toISOString() };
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
  var collect = full ? syncCollectAll() : dbAll('sync_outbox');
  return collect.then(function (l) {
    items = l;
    var jobs = [];
    for (var i = 0; i < items.length; i++) {
      (function (it) {
        jobs.push(it.op === 'del' ? Promise.resolve(syncRowOf(it.table, it.key, null, cfg))
          : dbGet(it.table, it.key).then(function (rec) { return syncRowOf(it.table, it.key, rec, cfg); }));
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
    S.sync.state = (e && e.message === 'signin') ? 'signin' : 'error';
    S.sync.error = (e && e.message === 'signin') ? '' : (e && e.message ? e.message : String(e));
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
