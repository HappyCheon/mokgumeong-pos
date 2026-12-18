/* 결제 처리 (현금 · 카드) */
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
    S.pay = { charge: 0, intent: null, approval: '', msg: '', busy: false };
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
      terminal_id: S.settings.card_terminal_name, mode: 'manual', status: status || 'requested',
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
    S.pay.charge = 0; S.pay.intent = null; S.pay.approval = ''; S.pay.msg = '';
    showToast(t('pay.done') + ' · ' + t('pay.remaining', { amt: money(remaining()) }));
    return true;
  });
}

function completeCardPayment() {
  var charge = curCharge();
  return ensureIntent('approved').then(function (intent) {
    return dbByIndex('payments', 'intent_id', intent.id).then(function (list) {
      if (list.length) { showToast(t('pay.dup')); return false; }
      var p = {
        id: uuid(), order_id: S.order.id, intent_id: intent.id, method: 'card', amount: charge,
        status: 'approved', approval_no: S.pay.approval || '', response_code: '', response_text: '',
        is_manual: true, terminal_id: S.settings.card_terminal_name, batch_no: '',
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

function completeCashPayment() {
  var charge = curCharge();
  var recv = num(S.sheet ? S.sheet.recv : 0);
  return ensureIntent('approved').then(function (intent) {
    return dbByIndex('payments', 'intent_id', intent.id).then(function (list) {
      if (list.length) { showToast(t('pay.dup')); return false; }
      var p = {
        id: uuid(), order_id: S.order.id, intent_id: intent.id, method: 'cash', amount: charge,
        status: 'approved', approval_no: '', response_code: '', response_text: '',
        is_manual: true, terminal_id: '', batch_no: '', paid_at: Date.now(),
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
