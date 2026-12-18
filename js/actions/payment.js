/* 결제 버튼 동작 */
'use strict';

/* ---------- 결제 ---------- */
function copyAmount() {
  var txt = String(curCharge());
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function () { showToast(t('pay.copied')); },
      function () { showToast(t('pay.copyfail')); });
  } else {
    showToast(t('pay.copyfail'));
  }
}

function paySend() {
  if (S.pay.intent) { return; }
  var charge = curCharge();
  return dbByIndex('payment_intents', 'order_id', S.order.id).then(function (list) {
    var no = list.length + 1;
    var intent = {
      id: S.order.order_no + '#' + no, order_id: S.order.id, amount: charge,
      terminal_id: S.settings.card_terminal_name, mode: 'manual', status: 'sent',
      attempt_no: no, sent_at: Date.now(), resolved_at: null, request_id: null
    };
    return dbPut('payment_intents', intent).then(function () {
      S.pay.intent = intent;
      showToast(t('pay.sentLog'));
      render();
    });
  });
}

function resolveIntent(status, msg) {
  if (S.pay.intent) {
    S.pay.intent.status = status;
    S.pay.intent.resolved_at = Date.now();
    dbPut('payment_intents', S.pay.intent);
    S.pay.intent = null;
  }
  showToast(msg || '');
  render();
}

function payApprove() {
  var remain = remaining();
  if (remain <= 0) { showToast(t('pay.zero')); return; }
  if (S.settings.card_approval_required && !S.pay.approval) { showToast(t('pay.noApproval')); return; }
  askConfirm(t('pay.confirmTitle'), t('pay.confirmMsg', { amt: money(curCharge()) }), t('common.yes'), function () {
    completeCardPayment();
  });
}

function cashKeyPress(k) {
  var sh = S.sheet;
  if (!sh) { return; }
  if (k === 'clear') { sh.recv = ''; render(); return; }
  if (k === '⌫') { sh.recv = String(sh.recv || '').slice(0, String(sh.recv || '').length - 1); render(); return; }
  if (k === 'exact') { sh.recv = String(curCharge()); render(); return; }
  var nv = String(sh.recv || '') + k;
  nv = nv.replace(/^0+(?=\d)/, '');
  if (nv.length > 10) { return; }
  sh.recv = nv;
  render();
}
