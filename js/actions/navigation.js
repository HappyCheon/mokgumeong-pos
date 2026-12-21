/* 화면 이동 */
'use strict';

/* ============================================================
   20) 화면 이동
   ============================================================ */
function goTables() {
  if (S.screen === 'order' && S.order) {
    return discardEmptyOrder().catch(function () {}).then(goTablesNow);
  }
  return goTablesNow();
}
function goTablesNow() {
  S.screen = 'tables'; S.screenActor = null; S.menuQuery = ''; S.order = null; S.lines = []; S.paidTotal = 0; S.payments = [];
  S.sheet = null; S.keypad = null; S.cartOpen = false; S.cartNew = null;
  S.pay = { charge: 0, intent: null, approval: '', msg: '' };
  return refreshTables().then(function () { render(); });
}

function openTable(n) {
  var ex = S.tableOrders[n];
  if (ex) {
    return loadOrder(ex.id).then(function () {
      S.screen = 'order'; S.activeCat = 'all'; S.cartOpen = true; S.savedMsg = t('order.saved') + ' ✓'; render();
    });
  }
  return createOrder('dinein', n).then(function () { return openTableRefresh(); });
}
function openTableRefresh() { return refreshTables(); }

function openTakeaway() {
  return createOrder('takeaway', null).then(function () { return refreshTables(); });
}
