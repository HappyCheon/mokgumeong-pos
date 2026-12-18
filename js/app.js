/* 시작 (boot) · 타이머 */
'use strict';

/* ============================================================
   27) 시작
   ============================================================ */
function startTimers() {
  setInterval(function () {
    var d = new Date();
    var s = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (s !== S.clock) {
      S.clock = s;
      var el = document.getElementById('clock');
      if (el) { el.textContent = s; }
    }
    if (S.settings && !S.locked && num(S.settings.idle_lock_seconds) > 0) {
      if (Date.now() - S.lastActivity > num(S.settings.idle_lock_seconds) * 1000) {
        lockScreen();
      }
    }
  }, 5000);
}

/* 테스트판: 점장 역할이 생기기 전에 만든 데이터에는 샘플 점장(데위 · 3333)을 넣어 준다 */
function ensureSampleManager() {
  if (!S.settings || !S.settings.test_mode) { return Promise.resolve(); }
  for (var i = 0; i < S.staffList.length; i++) {
    if (S.staffList[i].role === 'manager' || S.staffList[i].id === 's_mgr') { return Promise.resolve(); }
  }
  return dbPut('staff', { id: 's_mgr', name: '데위', role: 'manager', pin_hash: pinHash('3333'),
    discount_limit_bp: 500, active: true, failed_pin_count: 0, locked_until: 0 }).then(loadCatalog);
}

function touchActivity() { S.lastActivity = Date.now(); }

function boot() {
  var tablesFixed = false;
  storageProbe().then(function () {
    return dbGet('settings', 'app').then(function (st) {
      if (st) { return st; }
      return seedAll();
    });
  }).then(function (st) {
    S.settings = st;
    LANG = st.ui_language || 'ko';
    tablesFixed = syncTableNumbers(S.settings);
    if (ensurePaySettings(S.settings)) { tablesFixed = true; }
    if (ensureCloudSettings(S.settings)) { tablesFixed = true; }
    if (ensureQrSettings(S.settings)) { tablesFixed = true; }   /* 저장 표시로 같이 쓴다 */
    syncDocLang();
    return loadCatalog();
  }).then(function () {
    /* 켤 때는 아무도 로그인하지 않은 상태: PIN을 넣은 사람의 권한으로 시작한다 */
    S.staff = null; S.screenActor = null; S.locked = true; S.pin = null;
    return ensureSampleManager();
  }).then(function () {
    return ensurePurchaseMasters();
  }).then(function () {
    var d = new Date();
    S.clock = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    return refreshTables();
  }).then(function () {
    /* 중간 번호가 빠졌던 옛 데이터 보정: 사용 중인 주문이 있는 테이블 번호는 살리고, table_numbers 는 1..N 으로 */
    var mxOpen = 0, k;
    for (k in S.tableOrders) { if (num(k) > mxOpen) { mxOpen = num(k); } }
    if (syncTableNumbers(S.settings, mxOpen)) { tablesFixed = true; }
    if (tablesFixed) {
      S.settings.updated_at = Date.now();
      dbPut('settings', S.settings);
    }
    render();
    startTimers();
    startSyncTimer();
    startQrTimer();
    if (!S.settings.first_run_done) { S.sheet = { type: 'welcome' }; render(); }
  }).catch(function (e) {
    S.dbError = t('msg.db') + ' (' + (e && e.message ? e.message : e) + ')';
    render();
  });
}
