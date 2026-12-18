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
        S.locked = true; S.pin = null; render();
      }
    }
  }, 5000);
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
    syncDocLang();
    return loadCatalog();
  }).then(function () {
    if (!S.staff) {
      for (var i = 0; i < S.staffList.length; i++) {
        if (S.staffList[i].role === 'owner' && S.staffList[i].active !== false) { S.staff = S.staffList[i]; break; }
      }
    }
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
    if (!S.settings.first_run_done) { S.sheet = { type: 'welcome' }; render(); }
  }).catch(function (e) {
    S.dbError = t('msg.db') + ' (' + (e && e.message ? e.message : e) + ')';
    render();
  });
}
