/* 테이블 QR 주문 — POS 화면 부분 (머리줄 알림 · 확인 시트 · 설정) */
'use strict';

/* 머리줄: 확인 안 된 QR 요청이 있으면 깜빡이는 버튼 */
function qrHeaderBtn() {
  if (!qrOn()) { return ''; }
  var n = (S.qrPending || []).length;
  return '<button class="hbtn qrb' + (n ? ' on' : '') + '" data-act="qrInbox" title="' + esc(t('qr.inbox')) + '">📱' +
    (n ? ' <b>' + n + '</b>' : '') + '</button>';
}

function qrReqTime(r) { var m = Math.floor((Date.now() - r.created_at) / 60000); return m < 1 ? t('qr.justNow') : t('qr.minAgo', { m: m }); }

function sheetQrInbox() {
  var list = S.qrPending || [], h = '<div class="sheet qrsheet-pos">' + sheetHead(t('qr.inbox') + (list.length ? ' · ' + list.length : ''));
  h += '<div class="sheet-bd">';
  if (!list.length) { h += '<div class="empty" style="padding:30px">' + esc(t('qr.none')) + '</div>'; }
  for (var i = 0; i < list.length; i++) {
    var r = list[i];
    h += '<div class="qrreq' + (r.kind === 'call' ? ' call' : '') + '">';
    h += '<div class="qrh"><span class="qrt">' + esc(t('order.tableNo', { n: r.table_no })) + '</span>' +
      '<span class="small muted">' + esc(qrReqTime(r)) + ' · ' + esc(String(r.lang || '').toUpperCase()) + '</span>' +
      (r.kind === 'call' ? '<span class="pill on">' + esc(t('qr.call')) + '</span>' : '') + '</div>';
    if (r.kind === 'call') {
      h += '<div class="qrbtns"><button class="btn main" data-act="qrCallDone" data-id="' + esc(r.id) + '">' + esc(t('qr.callDone')) + '</button></div>';
    } else {
      var res = qrResolve(r);
      h += '<div class="qrlines">';
      for (var j = 0; j < res.lines.length; j++) {
        var ln = res.lines[j];
        h += '<div class="kv"><span><b>' + ln.qty + '×</b> ' + esc(LANG === 'id' ? ln.name_id : ln.name_ko) +
          (lineOptionText(ln) ? ' <span class="small muted">(' + esc(lineOptionText(ln)) + ')</span>' : '') +
          '</span>' +
          '<span class="money">' + fmtNum(lineTotal(ln)) + '</span></div>';
      }
      for (j = 0; j < res.skipped.length; j++) {
        h += '<div class="kv bad"><span>✕ ' + esc(res.skipped[j].name) + '</span><span>' + esc(t('qr.why.' + res.skipped[j].why)) + '</span></div>';
      }
      if (r.note) { h += '<div class="small" style="margin-top:4px">💬 ' + esc(r.note) + '</div>'; }
      h += '<div class="kv" style="font-weight:700;margin-top:4px"><span>' + esc(t('qr.subtotal')) + '</span><span class="money">' + fmtNum(res.total) + '</span></div>';
      h += '</div>';
      h += '<div class="qrbtns">';
      for (var k = 0; k < QR_REASONS.length; k++) {
        h += '<button class="btn sm" data-act="qrReject" data-id="' + esc(r.id) + '" data-k="' + QR_REASONS[k] + '">' + esc(t('qr.rej.' + QR_REASONS[k])) + '</button>';
      }
      h += '<button class="btn main" data-act="qrAccept" data-id="' + esc(r.id) + '"' + (res.lines.length ? '' : ' disabled') + '>' + esc(t('qr.accept')) + '</button></div>';
    }
    h += '</div>';
  }
  h += '<div class="tiny muted" style="margin-top:8px">' + esc(t('qr.inboxHint')) + '</div>';
  h += '</div></div>';
  return h;
}

/* 설정 (사장) */
function renderQrSettings(st) {
  var q = st.qr || {}, h = '<div class="setsec"><h3>' + esc(t('qr.setTitle')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('qr.use')) + '<div class="hint">' + esc(t('qr.useHint')) + '</div></label>' +
    '<button class="sw ' + (q.enabled ? 'on' : '') + '" data-act="qrToggle" data-k="enabled">' + (q.enabled ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="setrow"><label>' + esc(t('qr.onlyOpen')) + '<div class="hint">' + esc(t('qr.onlyOpenHint')) + '</div></label>' +
    '<button class="sw ' + (q.only_open ? 'on' : '') + '" data-act="qrToggle" data-k="only_open">' + (q.only_open ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="setrow"><label>' + esc(t('qr.base')) + '<div class="hint">' + esc(t('qr.baseHint')) + '</div></label>' +
    '<input class="inp txt" id="se_qr_base" value="' + esc(q.base_url || '') + '" placeholder="' + esc(qrBaseUrl().replace(/\/order\.html$/, '')) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('qr.tables')) + '<div class="hint">' + esc(t('qr.tablesHint')) + '</div></label>' +
    '<button class="btn sm" data-act="qrPrint">' + esc(t('qr.print')) + '</button></div>';
  h += '<div class="qrgrid">';
  var list = tableList(st);
  for (var i = 0; i < list.length; i++) {
    var n = list[i];
    h += '<div class="qrtile"><div class="qrn">' + esc(t('order.tableNo', { n: n })) + '</div>' + qrSvg(qrUrlFor(n), 132) +
      '<div class="row"><a class="btn sm" href="' + esc(qrUrlFor(n)) + '" target="_blank" rel="noopener">' + esc(t('qr.open')) + '</a>' +
      '<button class="btn sm" data-act="qrRegen" data-n="' + n + '">' + esc(t('qr.regen')) + '</button></div></div>';
  }
  h += '</div></div>';
  return h;
}
