/* 앱 상태 S · 토스트 · 합계 다시 계산 */
'use strict';

/* ============================================================
   8) 상태
   ============================================================ */
var S = {
  screen: 'tables',
  settings: null,
  staffList: [],
  staff: null,
  screenActor: null,   /* 승인으로 연 관리 화면에서 일하는 사람 (auth/permissions.js) */
  categories: [],
  items: [],
  order: null,
  lines: [],
  tableOrders: {},
  takeawayOrders: [],
  todayStats: { count: 0, total: 0 },
  activeCat: 'all',
  paidTotal: 0,
  payments: [],
  pay: { charge: 0, intent: null, approval: '', busy: false, msg: '' },
  closing: { period: 'today', terminal: '', float: '0', counted: '', data: null },
  menu: { cat: 'all', page: 0 },
  sheet: null,
  keypad: null,
  pin: null,
  cartOpen: false,
  cartNew: null,
  confirm: null,
  toast: null,
  form: {},
  locked: false,
  lastActivity: Date.now(),
  clock: '',
  dbError: ''
};

var _toastTimer = null;

function showToast(msg) {
  S.toast = msg;
  render();
  if (_toastTimer) { clearTimeout(_toastTimer); }
  _toastTimer = setTimeout(function () { S.toast = null; render(); }, 2400);
}

/* 상태에서 합계를 다시 계산해 주문에 반영 */
function recompute() {
  if (!S.order) { return; }
  S.totals = computeTotals(S.lines, S.order.discount || null, S.settings);
  var t = S.totals;
  S.order.subtotal = t.subtotal;
  S.order.discount_total = t.order_discount;
  S.order.service_total = t.service_total;
  S.order.tax_total = t.tax_total;
  S.order.rounding_adj = t.rounding_adj;
  S.order.grand_total = t.grand_total;
}
