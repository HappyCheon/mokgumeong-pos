/* 백업 · 세무 자료 화면 (사장) */
'use strict';

function renderBackup() {
  var days = daysSinceBackup();
  var h = '<div id="closeWrap"><div class="bkcols">';

  /* 1) 전체 백업 */
  h += '<div class="card pad"><h3>' + esc(t('bk.fullTitle')) + '</h3>';
  h += '<div class="banner ' + (days === null || days >= 7 ? 'warn' : 'ok') + '" style="margin:0 0 10px">' +
    esc(days === null ? t('bk.never') : t('bk.last', { d: dateLabel(new Date(S.settings.last_backup_at)) + ' ' + hm(S.settings.last_backup_at), n: days })) + '</div>';
  h += '<div class="small" style="margin-bottom:8px">' + esc(t('bk.includes')) + '</div>';
  h += '<ul class="bknotes"><li>' + esc(t('bk.note1')) + '</li><li>' + esc(t('bk.note2')) + '</li><li>' + esc(t('bk.note3')) + '</li></ul>';
  if (!cryptoReady()) { h += '<div class="banner warn">' + esc(t('bk.noCrypto')) + '</div>'; }
  h += '<button class="btn main" style="width:100%;margin-top:8px" data-act="backupExport"' + (cryptoReady() ? '' : ' disabled') + '>🔒 ' + esc(t('bk.exportBtn')) + '</button>';
  h += '<div class="sep" style="margin:16px 0 12px"></div>';
  h += '<h3>' + esc(t('bk.restoreTitle')) + '</h3>';
  h += '<div class="small muted" style="margin-bottom:8px">' + esc(t('bk.restoreHint')) + '</div>';
  h += '<button class="btn" data-act="backupPick">' + esc(t('se.pickFile')) + '</button>';
  h += '<input type="file" id="backupFile" accept=".mgbak,.json,application/json,application/octet-stream" style="display:none">';
  h += '</div>';

  /* 2) 세무 신고용 매출 자료 */
  var d = S.backup.tax, r = taxMonthRange(S.backup.taxBack);
  h += '<div class="card pad"><h3>' + esc(t('bk.taxTitle')) + '</h3>';
  h += '<div class="small muted" style="margin-bottom:10px">' + esc(t('bk.taxHint')) + '</div>';
  h += '<div class="chips" style="margin-bottom:12px">';
  for (var b = 0; b < 3; b++) {
    var rr = taxMonthRange(b);
    h += '<button class="chip sm' + (S.backup.taxBack === b ? ' on' : '') + '" data-act="taxMonth" data-n="' + b + '">' +
      esc(t('bk.month' + b)) + ' · ' + esc(rr.label) + '</button>';
  }
  h += '</div>';
  if (!d) { h += '<div class="empty">…</div>'; }
  else {
    h += '<div class="kv"><span>' + esc(t('bk.period')) + '</span><b>' + esc(ymdDash(r.from) + ' ~ ' + ymdDash(r.to)) + '</b></div>';
    h += '<div class="kv"><span>' + esc(t('bk.receipts')) + '</span><b>' + d.sum.n + '</b></div>';
    h += '<div class="kv"><span>DPP (' + esc(t('bk.dpp')) + ')</span><b class="money">' + fmtNum(d.sum.dpp) + '</b></div>';
    h += '<div class="kv"><span>' + esc(S.settings.tax_label || 'PBJT') + ' ' + (num(S.settings.tax_rate_bp) / 100) + '%</span><b class="money">' + fmtNum(d.sum.tax) + '</b></div>';
    h += '<div class="kv"><span>' + esc(t('common.total')) + '</span><b class="money">' + fmtNum(d.sum.total) + '</b></div>';
    h += '<div class="kv small muted"><span>' + esc(t('bk.voided')) + '</span><span>' + d.voided + '</span></div>';
    if (d.open) { h += '<div class="banner warn">' + esc(t('bk.openWarn', { n: d.open })) + '</div>'; }
  }
  h += '<button class="btn main" style="width:100%;margin-top:12px" data-act="taxExport">' + esc(t('bk.taxBtn')) + '</button>';
  h += '<div class="tiny muted" style="margin-top:8px">' + esc(t('bk.taxRule')) + '</div>';
  h += '</div>';

  /* 3) 누가 무엇을 */
  h += '<div class="card pad bkroles"><h3>' + esc(t('bk.rolesTitle')) + '</h3>';
  h += '<table class="recon"><thead><tr><th></th><th>' + esc(t('bk.colFull')) + '</th><th>' + esc(t('bk.colTax')) + '</th><th>' + esc(t('bk.colClosing')) + '</th></tr></thead><tbody>';
  var roles = ['staff', 'manager', 'owner'];
  for (var i = 0; i < roles.length; i++) {
    var fake = { role: roles[i] };
    h += '<tr><td><b>' + esc(roleLabel(roles[i])) + '</b></td>' +
      '<td>' + (can(fake, 'backup') ? '✓' : '—') + '</td>' +
      '<td>' + (can(fake, 'tax.export') ? '✓' : '—') + '</td>' +
      '<td>' + esc(can(fake, 'closing.today') ? (can(fake, 'backup') ? t('bk.closeWithBackup') : t('bk.closeOnly')) : '—') + '</td></tr>';
  }
  h += '</tbody></table>';
  h += '<div class="small muted" style="margin-top:8px">' + esc(t('bk.cloudNote')) + '</div>';
  h += '</div>';

  h += '</div></div>';
  return h;
}

/* 백업 암호 창: mode 'export' (두 번 입력) · 'import' (한 번) */
function sheetBackupPass() {
  var sh = S.sheet, ex = (sh.mode === 'export');
  var h = '<div class="ov"><div class="sheet" style="max-width:560px">';
  h += sheetHead(ex ? t('bk.passTitleEx') : t('bk.passTitleIm'));
  h += '<div class="sheet-bd">';
  h += '<div class="small muted" style="margin-bottom:10px">' + esc(ex ? t('bk.passHintEx') : t('bk.passHintIm')) + '</div>';
  h += '<div class="kptitle">' + esc(t('bk.pass')) + '</div>';
  h += '<input class="inp" style="width:100%" type="password" id="bkPass1" autocomplete="new-password" autofocus>';
  if (ex) {
    h += '<div class="kptitle" style="margin-top:10px">' + esc(t('bk.pass2')) + '</div>';
    h += '<input class="inp" style="width:100%" type="password" id="bkPass2" autocomplete="new-password">';
  }
  if (sh.busy) { h += '<div class="banner">' + esc(t('bk.working')) + '</div>'; }
  h += '</div>';
  h += '<div class="sheet-ft"><button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button><div class="grow"></div>' +
    '<button class="btn main" data-act="backupPassOk"' + (sh.busy ? ' disabled' : '') + '>' + esc(ex ? t('bk.exportBtn') : t('bk.openBtn')) + '</button></div>';
  h += '</div></div>';
  return h;
}
