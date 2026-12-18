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
  if (payMethodNeedsTerminal(S.pay.method) && !S.pay.terminal) { showToast(t('pay.needTerminal')); return; }
  var charge = curCharge();
  return dbByIndex('payment_intents', 'order_id', S.order.id).then(function (list) {
    var no = list.length + 1;
    var intent = {
      id: S.order.order_no + '#' + no, order_id: S.order.id, amount: charge,
      method: S.pay.method, terminal_id: S.pay.terminal || '', mode: 'manual', status: 'sent',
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

/* 결제 화면의 큰 버튼 (F9): 현금이면 받은 금액 창, 카드 · QRIS 면 승인 완료 */
function payApprove() {
  var remain = remaining();
  if (remain <= 0) { showToast(t('pay.zero')); return; }
  var m = S.pay.method;
  if (m === 'cash') { S.sheet = { type: 'cash', recv: '' }; render(); return; }
  if (!PAY_METHOD[m] || !PAY_METHOD[m].ready) { showToast(t('pm.soon')); return; }
  if (!S.pay.terminal) { showToast(t('pay.needTerminal')); return; }
  /* 카드 승인번호는 설정에 따라 필수, QRIS 참조번호는 선택 */
  if (m === 'card' && S.settings.card_approval_required && !S.pay.approval) { showToast(t('pay.noApproval')); return; }
  var tm = terminalById(S.pay.terminal);
  askConfirm(t('pay.confirmTitle'),
    t('pay.confirmMsg2', { amt: money(curCharge()), m: payMethodLabel(m), bank: tm ? tm.bank : '' }), t('common.yes'),
    function () { completeTerminalPayment(); });
}
function payPickMethod(m) {
  if (!PAY_METHOD[m] || !PAY_METHOD[m].ready) { showToast(t('pm.soon')); return; }
  if (S.pay.intent) { showToast(t('pay.pending')); return; }
  var charge = S.pay.charge;
  S.pay = newPayState(m);
  S.pay.charge = charge;
  S.lastPayMethod = m;
  render();
}
function payPickTerminal(id) {
  if (S.pay.intent && S.pay.terminal !== id) { showToast(t('pay.pending')); return; }
  S.pay.terminal = id;
  render();
}
/* 받을 금액을 N 명이 똑같이 나눈 몫으로 (마지막 사람은 남은 금액 전부) */
function paySplitParts(n) {
  var r = remaining();
  n = Math.max(1, num(n, 1));
  S.pay.charge = (n === 1) ? 0 : Math.ceil(r / n / 100) * 100;
  if (S.pay.charge >= r) { S.pay.charge = 0; }
  render();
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
