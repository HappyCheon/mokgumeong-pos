/* 마감 · 매출 화면 */
'use strict';

/* ------------------------------------------------------------
   14) 마감 · 매출
   ------------------------------------------------------------ */
function closingRange() {
  var st = S.settings || { business_day_cutoff: '04:00' };
  var now = new Date();
  var bd = businessDateOf(now.getTime(), st.business_day_cutoff);
  var bdDate = parseYmd(bd);
  var p = S.closing.period;
  if (p === 'yesterday') {
    var y = ymd(addDays(bdDate, -1));
    return { from: y, to: y, label: t('cl.yesterday') };
  }
  if (p === 'week') { return { from: ymd(startOfWeek(bdDate)), to: bd, label: t('cl.week') }; }
  if (p === 'month') { return { from: ymd(monthStart(bdDate)), to: bd, label: t('cl.month') }; }
  return { from: bd, to: bd, label: t('cl.today') };
}
function renderClosing() {
  var d = S.closing.data;
  var h = '<div id="closeWrap">';
  h += '<div class="tabs">';
  var ps = [['today', t('cl.today')], ['yesterday', t('cl.yesterday')], ['week', t('cl.week')], ['month', t('cl.month')]];
  for (var i = 0; i < ps.length; i++) {
    h += '<button class="tb' + (S.closing.period === ps[i][0] ? ' on' : '') + '" data-act="closingPeriod" data-p="' + ps[i][0] + '">' + esc(ps[i][1]) + '</button>';
  }
  h += '</div>';
  if (!d) { h += '<div class="empty">…</div></div>'; return h; }

  h += '<div class="kpi">';
  h += '<div class="c"><div class="l">' + esc(t('cl.sales')) + '</div><div class="v">' + fmtNum(d.sales_total) + '</div></div>';
  h += '<div class="c"><div class="l">' + esc(t('common.cnt')) + '</div><div class="v">' + d.order_count + '</div></div>';
  h += '<div class="c"><div class="l">' + esc(t('cl.avg')) + '</div><div class="v">' + fmtNum(d.avg_ticket) + '</div></div>';
  h += '<div class="c"><div class="l">' + esc(t('cl.guests', { n: d.guest_count })) + '</div><div class="v">' + d.guest_count + '</div></div>';
  h += '</div>';

  h += '<div class="card pad" style="margin-bottom:12px">';
  h += '<div class="kv"><span>' + esc(t('cl.hall', { n: d.dinein_count })) + ' · ' + esc(t('cl.take', { n: d.takeaway_count })) + '</span><span></span></div>';
  h += '<div class="kv"><span>' + esc(t('cl.cashSum', { amt: money(d.sales_cash), n: d.cash_count })) + '</span><span></span></div>';
  h += '<div class="kv"><span>' + esc(t('cl.cardSum', { amt: money(d.sales_card), n: d.card_count })) + '</span><span></span></div>';
  h += '<div class="kv"><span>' + esc(t('cl.qrisSum', { amt: money(d.sales_qris), n: d.qris_count })) + '</span><span></span></div>';
  h += '<div class="sep"></div>';
  h += '<div class="kv"><span>' + esc(t('cl.tax')) + '</span><b>' + fmtNum(d.tax_total) + '</b></div>';
  h += '<div class="kv"><span>' + esc(t('cl.service')) + '</span><b>' + fmtNum(d.service_total) + '</b></div>';
  h += '<div class="kv"><span>' + esc(t('cl.disc')) + '</span><b>' + fmtNum(d.discount_total) + '</b></div>';
  h += '</div>';

  /* 단말 대조: 은행 단말 × 카드 · QRIS */
  h += '<div class="card pad" style="margin-bottom:12px">';
  h += '<h3 style="margin:0 0 4px;font-size:17px">' + esc(t('cl.reconBank')) + '</h3>';
  h += '<div class="small muted" style="margin-bottom:8px">' + esc(t('cl.reconHint')) + '</div>';
  h += '<table class="recon"><thead><tr><th>' + esc(t('cl.reconTerm')) + '</th><th>' + esc(t('cl.ours')) + '</th><th>' +
    esc(t('cl.terminal')) + '</th><th>' + esc(t('cl.diff')) + '</th></tr></thead><tbody>';
  for (var ri = 0; ri < d.recon.length; ri++) {
    var rr = d.recon[ri], rdf = reconDiff(rr), rth = reconTheirs(rr);
    h += '<tr><td><b>' + esc(rr.bank) + '</b> · ' + esc(payMethodLabel(rr.method)) + '</td>' +
      '<td class="money">' + fmtNum(rr.ours) + ' <span class="small muted">(' + rr.n + ')</span></td>' +
      '<td><button class="fieldval" data-act="closingRecon" data-k="' + esc(rr.key) + '">' + (rth === null ? '—' : fmtNum(rth)) + '</button></td>' +
      '<td class="money ' + (rdf === null ? 'muted' : (rdf === 0 ? 'ok' : 'bad')) + '"><b>' + (rdf === null ? '—' : ((rdf > 0 ? '+' : '') + fmtNum(rdf))) + '</b></td></tr>';
  }
  if (!d.recon.length) { h += '<tr><td colspan="4" class="muted">' + esc(t('common.none')) + '</td></tr>'; }
  h += '</tbody></table>';
  h += '</div>';

  /* 시재 */
  h += '<div class="card pad" style="margin-bottom:12px">';
  h += '<h3 style="margin:0 0 6px;font-size:17px">' + esc(t('cl.cash')) + '</h3>';
  h += '<div class="fieldrow"><span class="small muted">' + esc(t('cl.float')) + '</span>' +
    '<button class="fieldval" data-act="closingFloat">' + fmtNum(num(S.closing.float)) + '</button></div>';
  h += '<div class="fieldrow"><span class="small muted">' + esc(t('cl.cashSales')) + '</span><b>' + fmtNum(d.sales_cash) + '</b></div>';
  h += '<div class="fieldrow"><span class="small muted">' + esc(t('cl.counted')) + '</span>' +
    '<button class="fieldval" data-act="closingCounted">' + (S.closing.counted === '' ? '—' : fmtNum(S.closing.counted)) + '</button></div>';
  var expected = num(S.closing.float) + num(d.sales_cash);
  var cdiff = (S.closing.counted === '') ? null : (num(S.closing.counted) - expected);
  h += '<div class="fieldrow"><span class="small muted">' + esc(t('cl.diff')) + '</span><b style="color:' +
    (cdiff === null ? '#6b7280' : (cdiff === 0 ? '#15803d' : '#b91c1c')) + '">' +
    (cdiff === null ? '—' : ((cdiff > 0 ? '+' : '') + fmtNum(cdiff))) + '</b></div>';
  h += '</div>';

  /* 미확인 결제 */
  h += '<div class="card pad" style="margin-bottom:12px">';
  h += '<div class="kv"><span>' + esc(d.pending_count ? t('cl.pending', { n: d.pending_count }) : t('cl.pendingNone')) + '</span>' +
    '<b style="color:' + (d.pending_count ? '#b91c1c' : '#15803d') + '">' + d.pending_count + '</b></div>';
  for (var q = 0; q < d.pending.length; q++) {
    h += '<div class="kv small muted"><span>#' + esc(d.pending[q].order_no) + ' · ' + esc(hm(d.pending[q].at)) + '</span><span>' + fmtNum(d.pending[q].amount) + '</span></div>';
  }
  h += '</div>';

  /* 잘 팔린 메뉴 */
  h += '<div class="card pad" style="margin-bottom:12px"><h3 style="margin:0 0 6px;font-size:17px">' + esc(t('cl.top')) + '</h3>';
  if (!d.top.length) { h += '<div class="small muted">' + esc(t('common.none')) + '</div>'; }
  for (var k = 0; k < d.top.length; k++) {
    var tk = d.top[k];
    var tkName = (LANG === 'id') ? (tk.name_id || tk.name_ko || tk.name || '') : (tk.name_ko || tk.name_id || tk.name || '');
    h += '<div class="kv"><span>' + (k + 1) + '. ' + esc(tkName) + '</span><b>' + tk.qty + '</b></div>';
  }
  h += '</div>';

  /* 이상 기록 */
  h += '<div class="card pad" style="margin-bottom:12px"><h3 style="margin:0 0 6px;font-size:17px">' + esc(t('cl.anomaly')) + '</h3>';
  if (!d.void_count && !d.discount_over_count) { h += '<div class="small muted">' + esc(t('cl.noAnomaly')) + '</div>'; }
  if (d.void_count) {
    h += '<div class="kv"><span>' + esc(t('cl.voids', { n: d.void_count })) + ' · ' + esc(d.void_times.join(', ')) + '</span><b>' + fmtNum(d.void_amount) + '</b></div>';
  }
  if (d.discount_over_count) {
    h += '<div class="kv"><span>' + esc(t('cl.discOver', { n: d.discount_over_count })) + '</span><span></span></div>';
  }
  h += '</div>';

  h += '<div class="tiny muted" style="margin-bottom:16px">' + esc(t('cl.lockedNote')) + '</div>';
  h += '</div>';
  return h;
}
