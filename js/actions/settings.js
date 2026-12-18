/* 설정 저장 · 언어 바꾸기 */
'use strict';

/* ---------- 설정 ---------- */
function toggleSetting(k) {
  collectSettings();
  var st = S.settings;
  st[k] = !st[k];
  st.updated_at = Date.now();
  dbPut('settings', st).then(function () { render(); });
}
function collectSettings() {
  var st = S.settings;
  function val(id) { var el = document.getElementById(id); return el ? el.value : null; }
  var v;
  v = val('se_store_name'); if (v !== null) { st.store_name = v; }
  v = val('se_store_name_id'); if (v !== null) { st.store_name_id = v; }
  v = val('se_address'); if (v !== null) { st.address = v; }
  v = val('se_phone'); if (v !== null) { st.phone = v; }
  v = val('se_tax_id'); if (v !== null) { st.tax_id = v; }
  v = val('se_tax_rate'); if (v !== null) { st.tax_rate_bp = Math.round(parseFloat(v || '0') * 100); }
  v = val('se_tax_label'); if (v !== null) { st.tax_label = v; }
  v = val('se_service_rate'); if (v !== null) { st.service_rate_bp = Math.round(parseFloat(v || '0') * 100); }
  v = val('se_rounding'); if (v !== null) { st.rounding = v; }
  v = val('se_krw_rate'); if (v !== null) { st.krw_rate = parseFloat(v || '0') || 0; }
  v = val('se_cutoff'); if (v !== null) { st.business_day_cutoff = v; }
  v = val('se_table_count');
  if (v !== null) {
    var newCount = Math.max(1, num(v, 1));
    var mxBusy = 0, tb;
    for (tb in S.tableOrders) { if (num(tb) > mxBusy) { mxBusy = num(tb); } }
    if (newCount < mxBusy) { newCount = mxBusy; }
    st.table_count = newCount;
    syncTableNumbers(st);
  }
  v = val('se_idle'); if (v !== null) { st.idle_lock_seconds = Math.max(0, num(v)); }
  v = val('se_lang'); if (v !== null) { st.ui_language = v; }
  v = val('se_receipt_lang'); if (v !== null) { st.receipt_language = v; }
  v = val('se_terminal_name'); if (v !== null) { st.card_terminal_name = v; }
  st.updated_at = Date.now();
  return st;
}
function settingsSave() {
  var oldLang = LANG;
  var st = collectSettings();
  if (st.ui_language !== oldLang) {
    if ((st.receipt_language === 'ko' || st.receipt_language === 'id') && st.receipt_language === oldLang) {
      st.receipt_language = st.ui_language;
    }
  }
  LANG = st.ui_language || 'ko';
  syncDocLang();
  S.savedMsg = t('order.saved') + ' ✓';
  dbPut('settings', st).then(function () {
    showToast(t('se.saved'));
  });
}
/* 화면 언어 전환: 저장하고 바로 다시 그린다. (영수증 언어가 화면 언어와 같았으면 함께 바뀐다) */
function changeLanguage(lang) {
  if (lang !== 'ko' && lang !== 'id') { return Promise.resolve(); }
  var st = S.settings;
  var old = st.ui_language || 'ko';
  st.ui_language = lang;
  if ((st.receipt_language === 'ko' || st.receipt_language === 'id') && st.receipt_language === old) {
    st.receipt_language = lang;
  }
  st.updated_at = Date.now();
  LANG = lang;
  syncDocLang();
  S.savedMsg = t('order.saved') + ' ✓';
  return dbPut('settings', st).then(function () {
    showToast(t('se.langChanged'));
    if (S.screen === 'closing' && S.closing.data) { refreshClosing(); }
  });
}
