/* 영수증 화면 */
'use strict';

/* ------------------------------------------------------------
   13) 영수증
   ------------------------------------------------------------ */
function currentReceiptLines() {
  var rid = (S.settings && S.settings.receipt_language) || 'id';
  var stf = S.staff || null;
  /* 계산 직원 = 마지막으로 결제를 받은 사람 (결제 전이면 주문을 연 사람) */
  var sid = S.order ? S.order.staff_id : '';
  for (var p = 0; p < (S.payments || []).length; p++) {
    if (S.payments[p].status !== 'voided' && S.payments[p].staff_id) { sid = S.payments[p].staff_id; }
  }
  for (var i = 0; i < S.staffList.length; i++) {
    if (S.staffList[i].id === sid) { stf = S.staffList[i]; }
  }
  var staffName = staffDisplayName(stf, rid);
  return receiptLines(S.order, S.lines, S.payments, S.settings, staffName);
}
function renderReceipt() {
  if (!S.order) { return '<div class="empty">…</div>'; }
  var lines = currentReceiptLines();
  var h = '<div id="rcptWrap"><div class="rcpt">' + esc(receiptText(lines)) + '</div></div>';
  S.printHTML = esc(receiptText(lines));
  return h;
}
