/* 설정 화면 */
'use strict';

/* ------------------------------------------------------------
   17) 설정
   ------------------------------------------------------------ */
function renderSettings() {
  var st = S.settings;
  var h = '<div id="closeWrap" style="padding:12px 16px">';
  h += '<div class="setsec"><h3>' + esc(t('se.store')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('se.storeName')) + '</label><input class="inp txt" id="se_store_name" value="' + esc(st.store_name) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.storeName')) + ' (ID)</label><input class="inp txt" id="se_store_name_id" value="' + esc(st.store_name_id) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.address')) + '</label><input class="inp txt" id="se_address" value="' + esc(st.address) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.phone')) + '</label><input class="inp txt" id="se_phone" value="' + esc(st.phone) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.taxid')) + '</label><input class="inp txt" id="se_tax_id" value="' + esc(st.tax_id) + '"></div>';
  h += '</div>';

  h += '<div class="setsec"><h3>' + esc(t('se.money')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('se.taxRate')) + '</label><input class="inp num" id="se_tax_rate" inputmode="decimal" value="' + (num(st.tax_rate_bp) / 100) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.taxLabel')) + '</label><input class="inp txt" id="se_tax_label" value="' + esc(st.tax_label) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.taxIncl')) + '<div class="hint">' + (st.tax_inclusive ? 'ON' : 'OFF') + '</div></label>' +
    '<button class="sw ' + (st.tax_inclusive ? 'on' : '') + '" data-act="toggleSetting" data-k="tax_inclusive">' + (st.tax_inclusive ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="setrow"><label>' + esc(t('se.serviceRate')) + '</label><input class="inp num" id="se_service_rate" inputmode="decimal" value="' + (num(st.service_rate_bp) / 100) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.serviceTax')) + '<div class="hint">' + (st.service_taxable ? 'ON' : 'OFF') + '</div></label>' +
    '<button class="sw ' + (st.service_taxable ? 'on' : '') + '" data-act="toggleSetting" data-k="service_taxable">' + (st.service_taxable ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="setrow"><label>' + esc(t('se.rounding')) + '</label>' +
    '<select class="inp" id="se_rounding">' +
    '<option value="none"' + (st.rounding === 'none' ? ' selected' : '') + '>' + esc(t('se.none')) + '</option>' +
    '<option value="100"' + (st.rounding === '100' ? ' selected' : '') + '>100</option>' +
    '<option value="500"' + (st.rounding === '500' ? ' selected' : '') + '>500</option></select></div>';
  h += '<div class="setrow"><label>' + esc(t('se.krw')) + '</label><input class="inp num" id="se_krw_rate" inputmode="decimal" value="' + num(st.krw_rate) + '"></div>';
  h += '</div>';

  h += '<div class="setsec"><h3>' + esc(t('se.op')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('se.cutoff')) + '</label><input class="inp num" id="se_cutoff" value="' + esc(st.business_day_cutoff) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.tables')) + '</label><input class="inp num" id="se_table_count" inputmode="numeric" value="' + num(st.table_count) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.idle')) + '</label><input class="inp num" id="se_idle" inputmode="numeric" value="' + num(st.idle_lock_seconds) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.lang')) + '</label><select class="inp" id="se_lang">' +
    '<option value="ko"' + (st.ui_language === 'ko' ? ' selected' : '') + '>' + esc(t('se.langKo')) + '</option>' +
    '<option value="id"' + (st.ui_language === 'id' ? ' selected' : '') + '>' + esc(t('se.langId')) + '</option></select></div>';
  h += '<div class="setrow"><label>' + esc(t('se.receiptLang')) + '</label><select class="inp" id="se_receipt_lang">' +
    '<option value="id"' + (st.receipt_language === 'id' ? ' selected' : '') + '>' + esc(t('se.rId')) + '</option>' +
    '<option value="en"' + (st.receipt_language === 'en' ? ' selected' : '') + '>English</option>' +
    '<option value="ko"' + (st.receipt_language === 'ko' ? ' selected' : '') + '>' + esc(t('se.rKo')) + '</option></select></div>';
  h += '</div>';

  h += '<div class="setsec"><h3>' + esc(t('se.card')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('se.terminal')) + '</label><input class="inp txt" id="se_terminal_name" value="' + esc(st.card_terminal_name) + '"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.approvalReq')) + '</label>' +
    '<button class="sw ' + (st.card_approval_required ? 'on' : '') + '" data-act="toggleSetting" data-k="card_approval_required">' + (st.card_approval_required ? 'ON' : 'OFF') + '</button></div>';
  h += '</div>';

  h += '<div class="setsec"><h3>' + esc(t('se.data')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('se.backup')) + '<div class="hint">JSON</div></label>' +
    '<button class="btn" data-act="backupExport">' + esc(t('se.backup')) + '</button></div>';
  h += '<div class="setrow"><label>' + esc(t('se.restore')) + '</label>' +
    '<button class="btn" data-act="backupPick">' + esc(t('se.pickFile')) + '</button>' +
    '<input type="file" id="backupFile" accept=".json,application/json" style="display:none" data-change="backupFile"></div>';
  h += '<div class="setrow"><label>' + esc(t('se.reset')) + '</label>' +
    '<button class="btn danger" data-act="resetData">' + esc(t('se.reset')) + '</button></div>';
  h += '</div>';

  h += '<div class="setsec"><h3>' + esc(t('se.test')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('se.testMode')) + '<div class="hint">' + esc(t('se.testModeHint')) + '</div></label>' +
    '<button class="sw ' + (st.test_mode ? 'on' : '') + '" data-act="toggleSetting" data-k="test_mode">' + (st.test_mode ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="setrow"><label>APP</label><div class="small muted">' + esc(APP_VERSION) + '</div></div>';
  h += '<div class="setrow"><label>DB</label><div class="small muted">' + esc(DB_NAME) + ' v' + DB_VER + '</div></div>';
  h += '<div class="setrow"><label>' + esc(t('test.badge')) + '</label><div class="small muted">' + esc(t('misc.testInfo')) + '</div></div>';
  h += '<div class="setrow"><label>STORAGE</label><div class="small muted">' + esc(STORAGE) + '</div></div>';
  h += '</div>';
  h += '</div>';
  return h;
}
