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
  if (st.qr) {
    v = val('se_qr_base'); if (v !== null) { st.qr.base_url = String(v).trim().replace(/\/+$/, ''); }
  }
  if (st.cloud) {
    v = val('se_cloud_url'); if (v !== null) { st.cloud.url = String(v).trim(); }
    v = val('se_cloud_anon'); if (v !== null) { st.cloud.anon_key = String(v).trim(); }
    v = val('se_cloud_store'); if (v !== null) { st.cloud.store_id = String(v).trim(); }
    v = val('se_cloud_device'); if (v !== null) { st.cloud.device_name = String(v).trim(); }
    v = val('se_cloud_email'); if (v !== null) { st.cloud.email = String(v).trim(); }
  }
  var terms = st.terminals || [];
  for (var ti = 0; ti < terms.length; ti++) {
    v = val('se_term_bank_' + ti); if (v !== null) { terms[ti].bank = String(v).trim() || terms[ti].bank; }
  }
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
  /* 기기 계정 비밀번호를 넣어 둔 채 "설정 저장"을 누르면 로그인까지 한다 (입력이 그냥 지워지지 않게) */
  var pw = document.getElementById('se_cloud_pass');
  if (pw && pw.value && st.cloud && st.cloud.email) { return cloudSignInAction(); }
  return dbPut('settings', st).then(function () {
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

/* ---------- 결제 단말 목록 (사장) ---------- */
function termEdit(fn) {
  var st = collectSettings();
  st.terminals = st.terminals || [];
  if (fn(st.terminals) === false) { return; }
  st.updated_at = Date.now();
  return dbPut('settings', st).then(function () {
    audit('terminals', 'settings', null, st.terminals);
    render();
  });
}
function termAdd() {
  return termEdit(function (l) {
    l.push({ id: 't_' + uuid().slice(0, 8), bank: t('se.termNew'), methods: ['card', 'qris'], provider: 'manual', active: true });
  });
}
function termMethod(i, m) {
  return termEdit(function (l) {
    var tm = l[num(i)]; if (!tm) { return false; }
    var ms = tm.methods || [], at = ms.indexOf(m);
    if (at >= 0) { ms.splice(at, 1); } else { ms.push(m); }
    tm.methods = ms;
  });
}
function termActive(i) {
  return termEdit(function (l) {
    var tm = l[num(i)]; if (!tm) { return false; }
    tm.active = (tm.active === false);
  });
}
/* 지워도 지난 결제 기록에는 은행 이름이 남는다 */
function termDel(i) {
  var tm = (S.settings.terminals || [])[num(i)];
  if (!tm) { return; }
  askConfirm(t('se.termDel'), t('se.termDelMsg', { bank: tm.bank }), t('common.del'), function () {
    termEdit(function (l) { l.splice(num(i), 1); });
  });
}

/* ---------- 클라우드 (7단계) ---------- */
function cloudSaveCfg() {
  var st = collectSettings();
  return dbPut('settings', st).then(function () { return st.cloud; });
}
function cloudSignInAction() {
  var email = String((document.getElementById('se_cloud_email') || {}).value || '').trim();
  var pass = (document.getElementById('se_cloud_pass') || {}).value || '';
  if (!email || !pass) { showToast(t('cd.needAccount')); return; }
  return cloudSaveCfg().then(function (cfg) {
    cfg.email = email;   /* 실패해도 다시 칠 필요 없게 (비밀번호는 저장하지 않음) */
    return dbPut('settings', S.settings).then(function () { return cfg; });
  }).then(function (cfg) {
    if (!cloudConfigured(cfg)) { throw new Error(t('cd.needUrl')); }
    return cloudSignIn(cfg, email, pass);
  }).then(function () {
    audit('cloud_signin', email, null, null);
    showToast(t('cd.signedInOk'));
    render();
  }, function (e) { showToast('☁ ' + cloudErrText(e)); });
}
function cloudCheckAction() {
  return cloudSaveCfg().then(cloudMyMemberships).then(function (list) {
    var c = cloudCfg(), mine = null, roles = [];
    for (var i = 0; i < (list || []).length; i++) {
      roles.push(list[i].role + (list[i].stores && list[i].stores.name ? ' @ ' + list[i].stores.name : ''));
      if (list[i].store_id === c.store_id) { mine = list[i]; }
    }
    if (!mine) { showToast(t('cd.noStore', { r: roles.join(', ') || '-' })); return; }
    if (mine.role !== 'device' && mine.role !== 'owner') { showToast(t('cd.badRole', { r: mine.role })); return; }
    showToast(t('cd.checkOk', { r: mine.role }));
  }, function (e) { showToast('☁ ' + cloudErrText(e)); });
}
function cloudSyncAction(full) {
  return cloudSaveCfg().then(function () { return syncNow(full); }).then(function (ok) {
    showToast(ok ? t('cd.synced', { n: S.sync.sent }) : ('☁ ' + (S.sync.state === 'signin' ? t('cd.state.signin') : (S.sync.error || t('cd.state.' + (S.sync.state || 'none'))))));
    render();
  });
}
function cloudToggleAction() {
  var st = collectSettings();
  st.cloud.enabled = !st.cloud.enabled;
  return dbPut('settings', st).then(function () {
    audit('cloud_toggle', 'settings', null, { enabled: st.cloud.enabled });
    render();
    if (st.cloud.enabled) { return syncNow(false).then(syncRefreshView); }
  });
}

/* ---------- 테이블 QR (8단계) ---------- */
function qrToggleAction(key) {
  var st = collectSettings();
  ensureQrSettings(st);
  st.qr[key] = !st.qr[key];
  return dbPut('settings', st).then(function () {
    audit('qr_setting', key, null, { value: st.qr[key] });
    render();
    return qrRefresh();
  });
}
function qrPrintAction() {
  var st = collectSettings();
  ensureQrSettings(st);
  return dbPut('settings', st).then(qrPrintSheet);
}
