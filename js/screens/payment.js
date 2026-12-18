/* 결제 화면 */
'use strict';

/* ------------------------------------------------------------
   12) 결제 화면
   ------------------------------------------------------------ */
function renderPayment() {
  var st = S.settings, o = S.order;
  if (!o) { return '<div class="empty">…</div>'; }
  var remain = Math.max(0, num(o.grand_total) - num(S.paidTotal));
  var charge = num(S.pay.charge) > 0 ? Math.min(num(S.pay.charge), remain) : remain;
  var h = '<div id="payWrap">';
  h += '<div class="tiny muted">' + esc(t('pay.amountLabel')) + '</div>';
  h += '<div class="bigamt money">' + money(remain) + '</div>';
  h += '<div class="brk">' + esc(t('order.subtotal')) + ' ' + fmtNum(o.subtotal) +
    (num(o.service_total) ? ' · ' + esc(t('cl.service')) + ' ' + fmtNum(o.service_total) : '') +
    ' · ' + esc(t('cl.tax')) + ' ' + fmtNum(o.tax_total) +
    (num(o.rounding_adj) ? ' · ' + esc(t('order.round')) + ' ' + fmtNum(o.rounding_adj) : '') + '</div>';
  if (num(S.paidTotal) > 0) {
    h += '<div class="banner ok">' + esc(t('pay.paidSoFar', { amt: money(S.paidTotal) })) + '</div>';
  }

  /* 카드 박스 */
  h += '<div class="box"><h3>' + esc(t('pay.card')) + ' · ' + esc(t('pay.step1')) + '</h3>';
  h += '<div style="font-size:20px;font-weight:750;margin-bottom:10px">' +
    esc(t('pay.instr', { amt: fmtNum(charge) })) + '</div>';
  h += '<div class="row">';
  h += '<button class="btn lg" data-act="payCopy">' + esc(t('pay.copy')) + '</button>';
  h += '<button class="btn lg" data-act="paySend"' + (S.pay.intent ? ' disabled' : '') + '>' + esc(t('pay.send')) + '</button>';
  h += '</div>';
  h += '<div class="sep"></div>';
  h += '<div class="apprfield">' +
    '<div class="small muted" style="min-width:96px">' + esc(t('pay.approval')) + '</div>' +
    '<div class="apprval" data-act="payApprovalKeypad" style="' + (S.pay.approval ? '' : 'font-size:18px;color:#94a3b8;letter-spacing:0;font-weight:700') + '">' +
    (S.pay.approval ? esc(S.pay.approval) : esc(t('pay.approvalEmpty'))) + '</div>' +
    '</div>';
  h += '<div class="row" style="margin-top:10px">';
  h += '<button class="btn sm" data-act="payDecline">' + esc(t('pay.decline')) + '</button>';
  h += '<button class="btn sm" data-act="payCanceled">' + esc(t('pay.canceled')) + '</button>';
  h += '<button class="btn sm" data-act="payTimeout">' + esc(t('pay.timeout')) + '</button>';
  h += '</div>';

  if (S.pay.intent) {
    h += '<div class="banner">' + esc(t('pay.waiting', { amt: fmtNum(S.pay.intent.amount) })) + '</div>';
  }
  if (S.pay.msg) { h += '<div class="banner warn">' + esc(S.pay.msg) + '</div>'; }
  h += '</div>';

  /* 분할 */
  h += '<div class="box"><h3>' + esc(t('pay.split')) + '</h3>';
  h += '<div class="fieldrow">' +
    '<button class="fieldval" data-act="paySplitKeypad">' + fmtNum(charge) + '</button>' +
    '<div class="small muted" style="flex:1;text-align:left;margin-left:10px">' + esc(t('pay.splitHint')) + '</div>' +
    '</div>';
  if (charge < remain) {
    h += '<div class="banner">' + esc(t('pay.remaining', { amt: money(remain - charge) })) + '</div>';
  }
  h += '</div>';

  h += '<div class="tiny muted" style="margin:10px 0">' + esc(t('pay.notConnected')) + '</div>';
  h += '</div>';
  return h;
}
