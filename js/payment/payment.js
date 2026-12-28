/* 결제 처리 (현금 · 카드 · QRIS). 수단·단말 목록은 payment/methods.js */
'use strict';

/* ============================================================
   22) 결제
   ============================================================ */
function remaining() { return Math.max(0, num(S.order ? S.order.grand_total : 0) - num(S.paidTotal)); }
function curCharge() {
  var r = remaining();
  var c = num(S.pay.charge);
  if (c > 0) { return Math.min(c, r); }
  return r;
}

function openPayment() {
  if (!S.order) { return; }
  if (!S.lines.length) { showToast(t('order.noItems')); return; }
  recompute();
  if (!S.order.grand_total) { showToast(t('pay.zero')); return; }
  return dbByIndex('payments', 'order_id', S.order.id).then(function (pays) {
    S.payments = pays;
    S.paidTotal = paidTotalOf(pays);
    S.pay = newPayState(S.lastPayMethod);
    S.screen = 'payment';
    S.cartOpen = false;
    render();
  });
}

function ensureIntent(status) {
  if (S.pay.intent) {
    S.pay.intent.status = status || S.pay.intent.status;
    return dbPut('payment_intents', S.pay.intent).then(function () { return S.pay.intent; });
  }
  return dbByIndex('payment_intents', 'order_id', S.order.id).then(function (list) {
    var no = list.length + 1;
    var intent = {
      id: S.order.order_no + '#' + no, order_id: S.order.id, amount: curCharge(),
      method: S.pay.method, terminal_id: S.pay.terminal || '', mode: 'manual', status: status || 'requested',
      attempt_no: no, sent_at: Date.now(), resolved_at: (status === 'approved' ? Date.now() : null),
      request_id: null
    };
    return dbPut('payment_intents', intent).then(function () { S.pay.intent = intent; return intent; });
  });
}

function afterPayment() {
  return dbByIndex('payments', 'order_id', S.order.id).then(function (pays) {
    S.payments = pays;
    S.paidTotal = paidTotalOf(pays);
    if (S.paidTotal >= num(S.order.grand_total)) {
      S.order.status = 'paid';
      S.order.closed_at = Date.now();
      recompute();
      return dbPut('orders', S.order).then(function () {
        S.screen = 'receipt';
        render();
        return refreshTables();
      });
    }
    S.pay = newPayState(S.pay.method);
    showToast(t('pay.done') + ' · ' + t('pay.remaining', { amt: money(remaining()) }));
    return true;
  });
}

/* 결제 버튼이 연달아 눌려도(더블 클릭 · 화면 튐) 한 번만 기록한다 */
var _paying = false;
function payOnce(fn) {
  if (_paying) { return Promise.resolve(false); }
  _paying = true;
  return fn().then(function (r) { _paying = false; return r; }, function (e) { _paying = false; throw e; });
}
/* 카드 · QRIS: 고른 은행 단말에서 결제한 뒤 승인번호(참조번호)를 기록한다 */
function completeTerminalPayment() { return payOnce(completeTerminalPaymentNow); }
function completeTerminalPaymentNow() {
  var charge = curCharge();
  var method = S.pay.method;
  var tm = terminalById(S.pay.terminal);
  return ensureIntent('approved').then(function (intent) {
    return dbByIndex('payments', 'intent_id', intent.id).then(function (list) {
      if (list.length) { showToast(t('pay.dup')); return false; }
      var p = {
        id: uuid(), order_id: S.order.id, intent_id: intent.id, method: method, amount: charge,
        status: 'approved', approval_no: S.pay.approval || '', response_code: '', response_text: '',
        is_manual: true, provider: tm ? (tm.provider || 'manual') : 'manual',
        terminal_id: tm ? tm.id : '', bank: tm ? tm.bank : '', batch_no: '',
        paid_at: Date.now(), staff_id: S.staff ? S.staff.id : '', note: ''
      };
      return dbPut('payments', p).then(function () {
        intent.status = 'approved'; intent.resolved_at = Date.now();
        return dbPut('payment_intents', intent);
      }).then(function () {
        return audit('payment', S.order.id, null, p);
      }).then(afterPayment);
    });
  });
}

function completeCashPayment() { return payOnce(completeCashPaymentNow); }
function completeCashPaymentNow() {
  var charge = curCharge();
  var recv = num(S.sheet ? S.sheet.recv : 0);
  return ensureIntent('approved').then(function (intent) {
    return dbByIndex('payments', 'intent_id', intent.id).then(function (list) {
      if (list.length) { showToast(t('pay.dup')); return false; }
      var p = {
        id: uuid(), order_id: S.order.id, intent_id: intent.id, method: 'cash', amount: charge,
        status: 'approved', approval_no: '', response_code: '', response_text: '',
        is_manual: true, provider: 'manual', terminal_id: '', bank: '', batch_no: '', paid_at: Date.now(),
        staff_id: S.staff ? S.staff.id : '', note: 'recv=' + recv + ' change=' + (recv - charge)
      };
      return dbPut('payments', p).then(function () {
        intent.status = 'approved'; intent.resolved_at = Date.now();
        return dbPut('payment_intents', intent);
      }).then(function () { return audit('payment_cash', S.order.id, null, p); })
        .then(function () { S.sheet = null; return afterPayment(); });
    });
  });
}
