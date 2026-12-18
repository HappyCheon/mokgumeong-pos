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
  menuQuery: '',       /* 주문 화면 메뉴 검색어 */
  paidTotal: 0,
  payments: [],
  pay: { charge: 0, intent: null, approval: '', busy: false, msg: '', method: 'card', terminal: '' },
  lastPayMethod: 'card',
  closing: { period: 'today', recon: {}, float: '0', counted: '', data: null },   /* recon: 단말·수단별 정산 입력 {키: 금액} */
  menu: { cat: 'all', page: 0 },
  purchase: { tab: 'list', period: 'today', draft: null, list: [], scope: null, report: null },   /* 재료 매입 화면 */
  qrPending: [],   /* 확인 안 된 테이블 QR 요청 (8단계) */
  sync: { state: '', pending: 0, last_at: 0, error: '', sent: 0 },   /* 클라우드 동기화 상태 (7단계) */
  backup: { taxBack: 1, tax: null },   /* 백업 · 세무 자료 화면 (세무 자료는 기본 지난달) */
  suppliers: [],
  ingredients: [],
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
