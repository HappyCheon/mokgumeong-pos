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

  h += renderTerminalSettings(st);
  h += renderQrSettings(st);
  h += renderCloudSettings(st);
  h += '<div class="setsec"><h3>' + esc(t('se.card')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('se.approvalReq')) + '</label>' +
    '<button class="sw ' + (st.card_approval_required ? 'on' : '') + '" data-act="toggleSetting" data-k="card_approval_required">' + (st.card_approval_required ? 'ON' : 'OFF') + '</button></div>';
  h += '</div>';

  h += '<div class="setsec"><h3>' + esc(t('se.data')) + '</h3>';
  h += '<div class="setrow"><label>' + esc(t('bk.title')) + '<div class="hint">' + esc(t('bk.settingsHint')) + '</div></label>' +
    '<button class="btn" data-act="adminBackup">' + esc(t('bk.open')) + '</button></div>';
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

/* 결제 단말(은행) 목록 · 연동 방식 (설정은 사장만 연다) */
function renderTerminalSettings(st) {
  var l = st.terminals || [], i, j;
  var h = '<div class="setsec"><h3>' + esc(t('se.terms')) + '</h3>';
  h += '<div class="setrow"><div class="small muted">' + esc(t('se.termHint')) + '</div></div>';
  for (i = 0; i < l.length; i++) {
    var tm = l[i];
    h += '<div class="setrow term' + (tm.active === false ? ' off' : '') + '">';
    h += '<input class="inp" style="width:180px" id="se_term_bank_' + i + '" value="' + esc(tm.bank) + '" placeholder="' + esc(t('se.termBank')) + '">';
    h += '<div class="chips grow">';
    for (j = 0; j < PAY_METHODS.length; j++) {
      var pm = PAY_METHODS[j];
      if (!pm.terminal) { continue; }
      var on = (tm.methods || []).indexOf(pm.id) >= 0;
      h += '<button class="chip sm' + (on ? ' on' : '') + '" data-act="termMethod" data-i="' + i + '" data-k="' + pm.id + '">' + (on ? '✓ ' : '') + esc(t(pm.label)) + '</button>';
    }
    h += '</div>';
    h += '<button class="sw ' + (tm.active === false ? '' : 'on') + '" data-act="termActive" data-i="' + i + '">' + (tm.active === false ? 'OFF' : 'ON') + '</button>';
    h += '<button class="btn sm danger" data-act="termDel" data-i="' + i + '">' + esc(t('common.del')) + '</button>';
    h += '</div>';
  }
  h += '<div class="setrow"><button class="btn sm" data-act="termAdd">' + esc(t('se.termAdd')) + '</button></div>';
  h += '<h3>' + esc(t('se.providers')) + '</h3>';
  for (i = 0; i < PAY_PROVIDERS.length; i++) {
    var pv = PAY_PROVIDERS[i];
    h += '<div class="setrow"><label>' + esc(t(pv.label)) + '</label>' +
      '<span class="pill ' + (pv.ready ? 'off' : '') + '">' + esc(pv.ready ? t('pv.inUse') : t('pm.soon')) + '</span></div>';
  }
  h += '</div>';
  return h;
}

/* 클라우드 연결 (7단계 · 사장) */
function renderCloudSettings(st) {
  var c = st.cloud || {}, ses = cloudSession(), sy = S.sync;
  var h = '<div class="setsec"><h3>' + esc(t('cd.title')) + '</h3>';
  var stKey = !cloudConfigured(c) ? 'none' : (!ses ? 'signin' : (sy.state || 'idle'));
  h += '<div class="setrow"><label>' + esc(t('cd.status')) + '<div class="hint">' + esc(t('cd.statusHint')) + '</div></label>' +
    '<span class="pill ' + (stKey === 'ok' ? 'off' : (stKey === 'error' ? 'on' : '')) + '">' + esc(t('cd.state.' + stKey)) +
    (stKey === 'ok' && sy.last_at ? ' · ' + esc(hm(sy.last_at)) : '') + '</span></div>';
  if (sy.error) { h += '<div class="banner warn" style="margin:4px 0 8px">' + esc(sy.error) + '</div>'; }
  h += '<div class="setrow"><label>' + esc(t('cd.pending')) + '</label><b>' + (sy.pending < 0 ? '…' : sy.pending) + '</b></div>';
  h += '<div class="setrow"><label>Supabase URL<div class="hint">https://xxxx.supabase.co</div></label><input class="inp txt" id="se_cloud_url" value="' + esc(c.url || '') + '" placeholder="https://….supabase.co" autocomplete="off"></div>';
  h += '<div class="setrow"><label>anon key<div class="hint">' + esc(t('cd.anonHint')) + '</div></label><input class="inp txt" id="se_cloud_anon" value="' + esc(c.anon_key || '') + '" autocomplete="off"></div>';
  h += '<div class="setrow"><label>' + esc(t('cd.storeId')) + '<div class="hint">' + esc(t('cd.storeIdHint')) + '</div></label><input class="inp txt" id="se_cloud_store" value="' + esc(c.store_id || '') + '" autocomplete="off"></div>';
  h += '<div class="setrow"><label>' + esc(t('cd.device')) + '</label><input class="inp txt" id="se_cloud_device" value="' + esc(c.device_name || '') + '"></div>';
  if (ses) {
    h += '<div class="setrow"><label>' + esc(t('cd.signedIn')) + '</label><span class="small">' + esc(ses.email || '') + '</span>' +
      '<button class="btn sm" data-act="cloudSignOut">' + esc(t('cd.signOut')) + '</button></div>';
  } else {
    h += '<div class="setrow"><label>' + esc(t('cd.account')) + '<div class="hint">' + esc(t('cd.accountHint')) + '</div></label>' +
      '<input class="inp" style="width:220px" id="se_cloud_email" type="email" placeholder="' + esc(t('cd.email')) + '" autocomplete="off" value="' + esc(c.email || '') + '">' +
      '<input class="inp" style="width:180px" id="se_cloud_pass" type="password" placeholder="' + esc(t('cd.pass')) + '" autocomplete="new-password">' +
      '<button class="btn sm" data-act="cloudSignIn"' + (cloudConfigured(c) ? '' : ' disabled') + '>' + esc(t('cd.signIn')) + '</button></div>';
  }
  h += '<div class="setrow"><label>' + esc(t('cd.auto')) + '<div class="hint">' + esc(t('cd.autoHint')) + '</div></label>' +
    '<button class="sw ' + (c.enabled ? 'on' : '') + '" data-act="cloudToggle">' + (c.enabled ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="setrow"><div class="row" style="flex-wrap:wrap">' +
    '<button class="btn sm" data-act="cloudCheck"' + (ses ? '' : ' disabled') + '>' + esc(t('cd.check')) + '</button>' +
    '<button class="btn sm" data-act="cloudSyncNow"' + (ses ? '' : ' disabled') + '>' + esc(t('cd.syncNow')) + '</button>' +
    '<button class="btn sm" data-act="cloudSyncAll"' + (ses ? '' : ' disabled') + '>' + esc(t('cd.syncAll')) + '</button>' +
    '<a class="btn sm" href="remote.html" target="_blank" rel="noopener">' + esc(t('cd.openRemote')) + '</a></div></div>';
  h += '<div class="small muted" style="padding:6px 0 10px">' + esc(t('cd.note')) + '</div>';
  h += '</div>';
  return h;
}
