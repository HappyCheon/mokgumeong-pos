/* 결제 화면: 결제 수단 → (카드 · QRIS 는) 은행 단말 → 승인번호 → 승인 완료 / 현금은 받은 금액 창 */
'use strict';

/* ------------------------------------------------------------
   12) 결제 화면
   ------------------------------------------------------------ */
function renderPayment() {
  var o = S.order;
  if (!o) { return '<div class="empty">…</div>'; }
  var remain = Math.max(0, num(o.grand_total) - num(S.paidTotal));
  var charge = num(S.pay.charge) > 0 ? Math.min(num(S.pay.charge), remain) : remain;
  var m = S.pay.method, i;
  var h = '<div id="payWrap"><div class="paycols">';

  /* ---------- 왼쪽: 금액 · 수단 · 나눠 받기 · 받은 결제 ---------- */
  h += '<div class="paycol">';
  h += '<div class="box">';
  h += '<div class="tiny muted">' + esc(t('pay.amountLabel')) + '</div>';
  h += '<div class="bigamt money">' + money(remain) + '</div>';
  h += '<div class="brk">' + esc(t('order.subtotal')) + ' ' + fmtNum(o.subtotal) +
    (num(o.discount_total) ? ' · ' + esc(t('cl.disc')) + ' -' + fmtNum(o.discount_total) : '') +
    (num(o.service_total) ? ' · ' + esc(t('cl.service')) + ' ' + fmtNum(o.service_total) : '') +
    ' · ' + esc(t('cl.tax')) + ' ' + fmtNum(o.tax_total) +
    (num(o.rounding_adj) ? ' · ' + esc(t('order.round')) + ' ' + fmtNum(o.rounding_adj) : '') + '</div>';
  h += '</div>';

  h += '<div class="box"><h3>' + esc(t('pay.method')) + '</h3><div class="chips">';
  for (i = 0; i < PAY_METHODS.length; i++) {
    var pm = PAY_METHODS[i];
    h += '<button class="chip' + (m === pm.id ? ' on' : '') + (pm.ready ? '' : ' soon') + '" data-act="payMethod" data-k="' + pm.id + '">' +
      esc(t(pm.label)) + (pm.ready ? '' : '<span class="sub">' + esc(t('pm.soon')) + '</span>') + '</button>';
  }
  h += '</div></div>';

  h += '<div class="box"><h3>' + esc(t('pay.amountThis')) + '</h3>';
  h += '<div class="fieldrow" style="justify-content:flex-start">' +
    '<button class="fieldval big" data-act="paySplitKeypad">' + fmtNum(charge) + '</button>' +
    '<button class="btn sm" data-act="paySplitN" data-n="1">' + esc(t('pay.full')) + '</button>' +
    '<button class="btn sm" data-act="paySplitN" data-n="2">' + esc(t('pay.splitN', { n: 2 })) + '</button>' +
    '<button class="btn sm" data-act="paySplitN" data-n="3">' + esc(t('pay.splitN', { n: 3 })) + '</button>' +
    '<button class="btn sm" data-act="paySplitN" data-n="4">' + esc(t('pay.splitN', { n: 4 })) + '</button>' +
    '</div>';
  h += '<div class="small muted">' + esc(charge < remain ? t('pay.remaining', { amt: money(remain - charge) }) : t('pay.splitHint')) + '</div>';
  h += '</div>';

  var paid = [];
  for (i = 0; i < (S.payments || []).length; i++) { if (S.payments[i].status !== 'voided') { paid.push(S.payments[i]); } }
  if (paid.length) {
    h += '<div class="box"><h3>' + esc(t('pay.paidList')) + '</h3>';
    for (i = 0; i < paid.length; i++) {
      var p = paid[i], bank = paymentBank(p);
      h += '<div class="kv"><span>' + esc(hm(p.paid_at)) + ' · ' + esc(payMethodLabel(p.method)) + (bank ? ' · ' + esc(bank) : '') +
        (p.approval_no ? ' <span class="small muted">#' + esc(p.approval_no) + '</span>' : '') + '</span><b>' + fmtNum(p.amount) + '</b></div>';
    }
    h += '<div class="sep"></div><div class="kv"><span>' + esc(t('pay.paidTotal')) + '</span><b>' + fmtNum(S.paidTotal) + '</b></div>';
    h += '</div>';
  }
  h += '</div>';

  /* ---------- 오른쪽: 수단별 진행 ---------- */
  h += '<div class="paycol">';
  if (m === 'cash') {
    h += '<div class="box"><h3>' + esc(t('pm.cash')) + '</h3>';
    h += '<div class="payinstr">' + esc(t('pay.cashHint', { amt: fmtNum(charge) })) + '</div>';
    h += '<button class="btn main" style="width:100%" data-act="payApprove">' + esc(t('pay.cashTake')) + ' · ' + fmtNum(charge) + '</button>';
    h += '</div>';
  } else {
    var terms = activeTerminals(m);
    var tm = terminalById(S.pay.terminal);
    h += '<div class="box"><h3>' + esc(t('pay.terminalPick')) + '</h3>';
    if (!terms.length) {
      h += '<div class="banner warn">' + esc(t('pay.noTerminal')) + '</div>';
    } else {
      h += '<div class="chips banks">';
      for (i = 0; i < terms.length; i++) {
        h += '<button class="chip bank' + (S.pay.terminal === terms[i].id ? ' on' : '') + '" data-act="payTerminal" data-id="' + esc(terms[i].id) + '">' +
          esc(terms[i].bank) + '<span class="sub">' + esc(payMethodLabel(m)) + '</span></button>';
      }
      h += '</div>';
    }
    h += '</div>';

    h += '<div class="box' + (tm ? '' : ' dim') + '"><h3>' + esc(payMethodLabel(m)) + ' · ' + esc(t('pay.step1')) + '</h3>';
    h += '<div class="payinstr">' + esc(tm
      ? t(m === 'qris' ? 'pay.instrQris' : 'pay.instrCard', { amt: fmtNum(charge), bank: tm.bank })
      : t('pay.needTerminal')) + '</div>';
    h += '<div class="row">';
    h += '<button class="btn" data-act="payCopy">' + esc(t('pay.copy')) + '</button>';
    h += '<button class="btn" data-act="paySend"' + (S.pay.intent || !tm ? ' disabled' : '') + '>' + esc(t('pay.send')) + '</button>';
    h += '</div>';
    h += '<div class="sep"></div>';
    var refLabel = t(PAY_METHOD[m] && PAY_METHOD[m].ref ? PAY_METHOD[m].ref : 'pay.approval');
    var refNeeded = (m === 'card' && S.settings.card_approval_required);
    h += '<div class="apprfield">' +
      '<div class="small muted" style="min-width:96px">' + esc(refLabel) + (refNeeded ? '' : '<div class="tiny">' + esc(t('pay.refOptional')) + '</div>') + '</div>' +
      '<div class="apprval' + (S.pay.approval ? '' : ' empty') + '" data-act="payApprovalKeypad">' +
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
  }
  h += '<div class="tiny muted" style="margin:4px 2px">' + esc(t('pay.notConnected')) + '</div>';
  h += '</div>';

  h += '</div></div>';
  return h;
}
