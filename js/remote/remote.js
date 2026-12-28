/* 한국 원격 열람 화면 (remote.html) — 매장 밖에서 읽기만 한다

   데이터 출처 두 가지
   - cloud : Supabase 로그인 → 역할(owner · remote · tax)을 서버에서 받아 그 역할이 읽을 수 있는 것만 받는다.
   - demo  : 아직 클라우드를 붙이기 전, 같은 브라우저에 있는 매장 POS 데이터(IndexedDB)로 화면을 보여 준다.
             역할을 골라 보면 역할마다 무엇이 보이는지 확인할 수 있다 (실제 차단은 클라우드에서 서버가 한다).
   역할별로 보이는 것
   - owner  : 매출 · 결제(은행별) · 날짜별 · 메뉴 순위 · 매입 비율 · 마감 기록 · 이상 기록(취소 · 할인 초과) · 세무
   - remote : owner 와 같되 이상 기록(감사 로그) · 직원 정보는 없음
   - tax    : 세무 자료(매출 · 세금)만 */
'use strict';

var RV_CFG_KEY = 'mgpos_remote_cfg';
var RV = {
  source: null,          /* 'demo' | 'cloud' */
  role: 'owner',
  storeId: '', storeName: '',
  period: 'month',
  data: null, tax: null, loading: false, err: ''
};
var RV_TABS_BY_ROLE = { owner: ['sales', 'purchase', 'closings', 'anomaly', 'tax'], remote: ['sales', 'purchase', 'closings', 'tax'], tax: ['tax'] };
RV.tab = 'sales';

/* 로그인은 매장 POS 와 따로 둔다: 같은 브라우저에서 원격 열람에 로그인 · 로그아웃해도 POS 기기 로그인이 바뀌지 않게 */
CLOUD_SESSION_KEY = 'mgpos_remote_session';
/* 날짜 · 시각은 보는 곳(한국)이 아니라 매장 시각(수라바야 WIB, UTC+7)으로. 시연은 이 PC 데이터라 PC 시각 그대로 */
var RV_STORE_TZ_MIN = 420;
var _bizDateLocal = businessDateOf, _hmLocal = hm;
function rvStoreTs(ts) {
  if (RV.source !== 'cloud') { return ts; }
  return Number(ts) + (RV_STORE_TZ_MIN + new Date(ts).getTimezoneOffset()) * 60000;
}
businessDateOf = function (ts, cutoff) { return _bizDateLocal(rvStoreTs(ts), cutoff); };
hm = function (ts) { return _hmLocal(rvStoreTs(ts)); };
function rvCfg() {
  var c = {}, d = window.GUEST_CLOUD || {};
  try { c = JSON.parse(localStorage.getItem(RV_CFG_KEY) || '{}') || {}; } catch (e) { c = {}; }
  if (!c.url && !c.anon_key) { c.url = d.url || ''; c.anon_key = d.anon_key || ''; }   /* 설치 파일의 주소가 기본값 */
  return c;
}
function rvSaveCfg(c) { try { localStorage.setItem(RV_CFG_KEY, JSON.stringify(c)); } catch (e) { /* */ } }

/* ---------- 기간 ---------- */
function rvRange() {
  var cutoff = (S.settings && S.settings.business_day_cutoff) || '04:00';
  var bd = parseYmd(businessDateOf(Date.now(), cutoff)), p = RV.period, f, to = ymd(bd);
  if (p === 'today') { f = to; }
  else if (p === 'yesterday') { f = to = ymd(addDays(bd, -1)); }
  else if (p === 'week') { f = ymd(startOfWeek(bd)); }
  else if (p === 'lastMonth') {
    var lm = new Date(bd.getFullYear(), bd.getMonth() - 1, 1);
    f = ymd(lm); to = ymd(new Date(lm.getFullYear(), lm.getMonth() + 1, 0));
  } else { f = ymd(monthStart(bd)); }
  return { from: f, to: to, label: t('rv.p.' + p) };
}

/* ---------- 읽기 ---------- */
function rvTablesFor(role) {
  if (role === 'tax') { return []; }
  var base = ['settings', 'orders', 'order_items', 'payments', 'purchases', 'daily_closings'];
  if (role === 'owner') { base.push('audit_log'); }
  return base;
}
function rvLoad() {
  RV.loading = true; RV.err = ''; rvRender();
  var r = rvRange(), tables = rvTablesFor(RV.role), jobs = [];
  for (var i = 0; i < tables.length; i++) { jobs.push(rvRead(tables[i], r)); }
  return Promise.all(jobs).then(function (res) {
    var d = {};
    for (var j = 0; j < tables.length; j++) { d[tables[j]] = res[j]; }
    if (d.settings && d.settings[0]) { S.settings = d.settings[0]; RV.storeName = S.settings.store_name; }
    RV.data = rvAggregate(d, r);
    return rvLoadTax(r);
  }).then(function () { RV.loading = false; rvRender(); }, function (e) {
    RV.loading = false; RV.err = cloudErrText(e); rvRender();
  });
}
function rvRead(tbl, r) {
  if (RV.source === 'cloud') {
    var withDate = { orders: 1, order_items: 1, payments: 1, purchases: 1, daily_closings: 1, audit_log: 1 };
    return cloudReadTable(rvCfg(), RV.storeId, tbl, withDate[tbl] ? r.from : null, r.to);
  }
  return dbAll(tbl);
}
function rvLoadTax(r) {
  if (RV_TABS_BY_ROLE[RV.role].indexOf('tax') < 0) { RV.tax = null; return Promise.resolve(); }
  if (RV.source === 'cloud' && RV.role === 'tax') {
    return cloudReadTaxSales(rvCfg(), RV.storeId, r.from, r.to).then(function (rows) {
      RV.tax = taxDataFrom(rows || [], [], r);
      if (rows && rows[0]) {
        RV.storeName = rows[0].store_name || RV.storeName;
        S.settings = S.settings || { store_name: rows[0].store_name, tax_label: rows[0].tax_label, tax_rate_bp: rows[0].tax_rate_bp, tax_id: rows[0].tax_id };
      }
    });
  }
  return Promise.all([rvRead('orders', r), rvRead('payments', r)]).then(function (res) { RV.tax = taxDataFrom(res[0], res[1], r); });
}

/* ---------- 모으기 ---------- */
function rvAggregate(d, r) {
  var a = { sales: 0, net: 0, tax: 0, n: 0, guests: 0, voids: 0, voidAmt: 0, byDay: {}, byMethod: {}, byBank: {}, items: {},
    purchase: 0, purchaseBySup: {}, closings: [], anomalies: [] };
  var paid = {}, i, o;
  for (i = 0; i < (d.orders || []).length; i++) {
    o = d.orders[i];
    if (!o.business_date || o.business_date < r.from || o.business_date > r.to) { continue; }
    if (o.status === 'paid') {
      paid[o.id] = true;
      a.sales += num(o.grand_total); a.tax += num(o.tax_total); a.net += num(o.grand_total) - num(o.tax_total);
      a.n++; a.guests += num(o.guest_count);
      a.byDay[o.business_date] = (a.byDay[o.business_date] || 0) + num(o.grand_total);
    } else if (o.status === 'voided') { a.voids++; a.voidAmt += num(o.grand_total); }
  }
  for (i = 0; i < (d.payments || []).length; i++) {
    var p = d.payments[i];
    if (p.status === 'voided' || !paid[p.order_id]) { continue; }
    var m = p.method === 'cash' ? 'cash' : (p.method === 'qris' ? 'qris' : 'card');
    a.byMethod[m] = (a.byMethod[m] || 0) + num(p.amount);
    if (m !== 'cash') { var k = (paymentBank(p) || '?') + ' ' + payMethodLabel(m); a.byBank[k] = (a.byBank[k] || 0) + num(p.amount); }
  }
  for (i = 0; i < (d.order_items || []).length; i++) {
    var it = d.order_items[i];
    if (it.status === 'voided' || !paid[it.order_id]) { continue; }
    var nm = LANG === 'id' ? (it.name_id || it.name_ko) : (it.name_ko || it.name_id);
    a.items[nm] = (a.items[nm] || 0) + num(it.qty);
  }
  for (i = 0; i < (d.purchases || []).length; i++) {
    var pu = d.purchases[i];
    if (pu.status === 'voided' || pu.business_date < r.from || pu.business_date > r.to) { continue; }
    a.purchase += num(pu.amount);
    a.purchaseBySup[pu.supplier_name] = (a.purchaseBySup[pu.supplier_name] || 0) + num(pu.amount);
  }
  a.ratio = a.net > 0 ? Math.round(a.purchase * 1000 / a.net) / 10 : null;
  for (i = 0; i < (d.daily_closings || []).length; i++) {
    var c = d.daily_closings[i];
    if (c.business_date >= r.from && c.business_date <= r.to) { a.closings.push(c); }
  }
  a.closings.sort(function (x, y) { return x.business_date < y.business_date ? 1 : -1; });
  var watch = { void_order: 1, void_item: 1, discount_over: 1, edit_sent_line: 1, price_change: 1, purchase_void: 1, backup_restore: 1 };
  for (i = 0; i < (d.audit_log || []).length; i++) {
    var lg = d.audit_log[i];
    var lbd = businessDateOf(lg.at, (S.settings && S.settings.business_day_cutoff) || '04:00');
    if (watch[lg.action] && lbd >= r.from && lbd <= r.to) { a.anomalies.push(lg); }
  }
  a.anomalies.sort(function (x, y) { return y.at - x.at; });
  return a;
}

/* ---------- 그리기 ---------- */
function rvSorted(map) {
  var out = [];
  for (var k in map) { if (map.hasOwnProperty(k)) { out.push({ k: k, v: map[k] }); } }
  out.sort(function (x, y) { return y.v - x.v; });
  return out;
}
function rvBars(rows, total, fmt) {
  var h = '';
  if (!rows.length) { return '<div class="small muted">' + esc(t('common.none')) + '</div>'; }
  for (var i = 0; i < rows.length; i++) {
    var pct = total ? Math.round(rows[i].v * 100 / total) : 0;
    h += '<div class="bar"><div class="bl"><span>' + esc(rows[i].k) + '</span><b class="money">' + (fmt ? fmt(rows[i].v) : fmtNum(rows[i].v)) +
      ' <span class="muted small">' + pct + '%</span></b></div><div class="bt"><i style="width:' + pct + '%"></i></div></div>';
  }
  return h;
}
function rvRender() {
  var app = document.getElementById('app');
  var h = '<header class="rvhd"><span class="logo">목</span><div class="grow"><div class="t1">' + esc(RV.storeName || '목구멍 삼겹살') + '</div>' +
    '<div class="t2">' + esc(t('rv.title')) + '</div></div>';
  if (RV.source) {
    h += '<span class="badge">' + esc(RV.source === 'demo' ? t('rv.demoBadge') : t('rv.cloudBadge')) + '</span>';
    h += '<span class="who">' + esc(t('rv.role.' + RV.role)) + '</span>';
  }
  h += '<button class="hbtn" data-rv="lang">' + (LANG === 'ko' ? 'ID' : 'KO') + '</button>';
  if (RV.source) { h += '<button class="hbtn" data-rv="out">' + esc(t('rv.leave')) + '</button>'; }
  h += '</header><main class="rvmain">';
  h += RV.source ? rvBody() : rvLogin();
  h += '</main>';
  if (S.toast) { h += '<div class="rvtoast">' + esc(S.toast) + '</div>'; }
  app.innerHTML = h;
}
function render() { rvRender(); }   /* state.js 의 showToast 가 부른다 */

function rvLogin() {
  var c = rvCfg();
  var h = '<div class="rvlogin">';
  h += '<div class="card pad"><h3>' + esc(t('rv.cloudLogin')) + '</h3>';
  h += '<div class="small muted" style="margin-bottom:10px">' + esc(t('rv.cloudHint')) + '</div>';
  h += '<label class="fl"><span>' + esc(t('cd.email')) + '</span><input class="inp" id="rv_email" type="email" value="' + esc(c.email || '') + '"></label>';
  h += '<label class="fl"><span>' + esc(t('cd.pass')) + '</span><input class="inp" id="rv_pass" type="password" autocomplete="current-password"></label>';
  h += '<button class="btn main" style="width:100%;margin-top:8px" data-rv="cloud">' + esc(t('rv.signIn')) + '</button>';
  if (RV.err) { h += '<div class="banner warn">' + esc(RV.err) + '</div>'; }
  /* 연결 주소는 이미 채워져 있으므로 접어 둔다 (비어 있을 때만 펼침) */
  h += '<details style="margin-top:12px"' + (cloudConfigured(c) ? '' : ' open') + '><summary class="small muted">' + esc(t('rv.connInfo')) + '</summary>' +
    '<label class="fl"><span>Supabase URL</span><input class="inp" id="rv_url" value="' + esc(c.url || '') + '" placeholder="https://….supabase.co"></label>' +
    '<label class="fl"><span>anon key</span><input class="inp" id="rv_anon" value="' + esc(c.anon_key || '') + '"></label></details>';
  h += '</div>';
  h += '<div class="card pad"><h3>' + esc(t('rv.demoTitle')) + '</h3>';
  h += '<div class="small muted" style="margin-bottom:10px">' + esc(t('rv.demoHint')) + '</div>';
  var roles = ['owner', 'remote', 'tax'];
  for (var i = 0; i < roles.length; i++) {
    h += '<button class="btn lg" style="width:100%;margin-bottom:8px;justify-content:space-between" data-rv="demo" data-role="' + roles[i] + '">' +
      '<span>' + esc(t('rv.role.' + roles[i])) + '</span><span class="small muted">' + esc(t('rv.roleDesc.' + roles[i])) + '</span></button>';
  }
  h += '</div></div>';
  return h;
}

function rvBody() {
  var tabs = RV_TABS_BY_ROLE[RV.role], i;
  if (tabs.indexOf(RV.tab) < 0) { RV.tab = tabs[0]; }
  var h = '<div class="tabs">';
  for (i = 0; i < tabs.length; i++) {
    h += '<button class="tb' + (RV.tab === tabs[i] ? ' on' : '') + '" data-rv="tab" data-k="' + tabs[i] + '">' + esc(t('rv.tab.' + tabs[i])) + '</button>';
  }
  h += '<span class="tabsep"></span>';
  var ps = ['today', 'yesterday', 'week', 'month', 'lastMonth'];
  for (i = 0; i < ps.length; i++) {
    h += '<button class="tb' + (RV.period === ps[i] ? ' on' : '') + '" data-rv="period" data-k="' + ps[i] + '">' + esc(t('rv.p.' + ps[i])) + '</button>';
  }
  h += '</div>';
  var r = rvRange();
  h += '<div class="small muted" style="margin:-4px 0 12px">' + esc(ymdDash(r.from) + ' ~ ' + ymdDash(r.to)) +
    (RV.source === 'demo' ? ' · ' + esc(t('rv.demoNote')) : '') + '</div>';
  if (RV.loading) { return h + '<div class="empty">…</div>'; }
  if (RV.err) { return h + '<div class="banner warn">' + esc(RV.err) + '</div>'; }
  if (RV.tab === 'tax') { return h + rvTax(); }
  var a = RV.data;
  if (!a) { return h; }
  if (RV.tab === 'sales') {
    h += '<div class="kpi">' +
      '<div class="c"><div class="l">' + esc(t('cl.sales')) + '</div><div class="v">' + fmtNum(a.sales) + '</div></div>' +
      '<div class="c"><div class="l">' + esc(t('common.cnt')) + '</div><div class="v">' + a.n + '</div></div>' +
      '<div class="c"><div class="l">' + esc(t('cl.avg')) + '</div><div class="v">' + fmtNum(a.n ? Math.round(a.sales / a.n) : 0) + '</div></div>' +
      '<div class="c"><div class="l">' + esc(t('rv.krw')) + '</div><div class="v">₩' + fmtNum(Math.round(a.sales / (num(S.settings && S.settings.krw_rate) || 11.6))) + '</div></div></div>';
    h += '<div class="pugrid">';
    var mrows = rvSorted(a.byMethod);
    for (i = 0; i < mrows.length; i++) { mrows[i].k = payMethodLabel(mrows[i].k); }
    h += '<div class="card pad"><h3>' + esc(t('rv.byMethod')) + '</h3>' + rvBars(mrows, a.sales) + '</div>';
    h += '<div class="card pad"><h3>' + esc(t('rv.byBank')) + '</h3>' + rvBars(rvSorted(a.byBank), a.sales) + '</div>';
    var days = rvSorted(a.byDay).sort(function (x, y) { return x.k < y.k ? 1 : -1; });
    for (i = 0; i < days.length; i++) { days[i].k = ymdDash(days[i].k); }
    h += '<div class="card pad"><h3>' + esc(t('rv.byDay')) + '</h3>' + rvBars(days, a.sales) + '</div>';
    var top = rvSorted(a.items).slice(0, 8), tq = 0;
    for (i = 0; i < top.length; i++) { tq += top[i].v; }
    h += '<div class="card pad"><h3>' + esc(t('cl.top')) + '</h3>' + rvBars(top, tq, function (v) { return v + t('common.ea'); }) + '</div>';
    h += '</div>';
    if (a.voids) { h += '<div class="small muted" style="margin-top:10px">' + esc(t('cl.voids', { n: a.voids })) + ' · ' + fmtNum(a.voidAmt) + '</div>'; }
  } else if (RV.tab === 'purchase') {
    h += '<div class="kpi">' +
      '<div class="c"><div class="l">' + esc(t('pu.kTotal')) + '</div><div class="v">' + fmtNum(a.purchase) + '</div></div>' +
      '<div class="c"><div class="l">' + esc(t('pu.kSales')) + '</div><div class="v">' + fmtNum(a.net) + '</div></div>' +
      '<div class="c"><div class="l">' + esc(t('pu.kRatio')) + '</div><div class="v">' + (a.ratio === null ? '—' : a.ratio + '%') + '</div></div>' +
      '<div class="c"><div class="l">' + esc(t('rv.margin')) + '</div><div class="v">' + fmtNum(a.net - a.purchase) + '</div></div></div>';
    h += '<div class="card pad"><h3>' + esc(t('pu.bySupplier')) + '</h3>' + rvBars(rvSorted(a.purchaseBySup), a.purchase) + '</div>';
  } else if (RV.tab === 'closings') {
    h += '<div class="card pad"><table class="recon"><thead><tr><th>' + esc(t('pu.date')) + '</th><th>' + esc(t('cl.sales')) + '</th><th>' +
      esc(t('cl.cashWord')) + ' ' + esc(t('cl.diff')) + '</th><th>' + esc(t('rv.cardDiff')) + '</th><th>' + esc(t('rv.closedBy')) + '</th></tr></thead><tbody>';
    if (!a.closings.length) { h += '<tr><td colspan="5" class="muted">' + esc(t('rv.noClosing')) + '</td></tr>'; }
    for (i = 0; i < a.closings.length; i++) {
      var c = a.closings[i];
      h += '<tr><td>' + esc(ymdDash(c.business_date)) + ' ' + esc(hm(c.closed_at)) + '</td><td class="money">' + fmtNum(c.sales_total) + '</td>' +
        '<td class="money ' + rvDiffCls(c.cash_difference) + '">' + rvDiff(c.cash_difference) + '</td>' +
        '<td class="money ' + rvDiffCls(c.card_difference) + '">' + rvDiff(c.card_difference) + '</td>' +
        '<td>' + esc(c.closed_by_name || c.closed_by || '') + (c.backup_file ? ' · 🔒' : '') + '</td></tr>';
    }
    h += '</tbody></table></div>';
  } else if (RV.tab === 'anomaly') {
    h += '<div class="card pad"><h3>' + esc(t('cl.anomaly')) + '</h3>';
    if (!a.anomalies.length) { h += '<div class="small muted">' + esc(t('cl.noAnomaly')) + '</div>'; }
    for (i = 0; i < a.anomalies.length; i++) {
      var lg = a.anomalies[i];
      h += '<div class="kv"><span>' + esc(ymdDash(ymd(new Date(rvStoreTs(lg.at))))) + ' ' + esc(hm(lg.at)) + ' · ' + esc(t('rv.act.' + lg.action)) +
        '</span><span class="small muted">' + esc(lg.staff_name || lg.staff_id || '') + '</span></div>';
    }
    h += '</div>';
  }
  return h;
}
function rvDiff(v) { return v === null || v === undefined ? '—' : ((v > 0 ? '+' : '') + fmtNum(v)); }
function rvDiffCls(v) { return v === null || v === undefined ? 'muted' : (num(v) === 0 ? 'ok' : 'bad'); }

function rvTax() {
  var d = RV.tax;
  if (!d) { return '<div class="empty">…</div>'; }
  var h = '<div class="kpi">' +
    '<div class="c"><div class="l">' + esc(t('bk.receipts')) + '</div><div class="v">' + d.sum.n + '</div></div>' +
    '<div class="c"><div class="l">' + esc(t('rv.dpp')) + '</div><div class="v">' + fmtNum(d.sum.dpp) + '</div></div>' +
    '<div class="c"><div class="l">' + esc(t('rv.pbjt')) + '</div><div class="v">' + fmtNum(d.sum.tax) + '</div></div>' +
    '<div class="c"><div class="l">' + esc(t('common.total')) + '</div><div class="v">' + fmtNum(d.sum.total) + '</div></div></div>';
  h += '<div class="card pad"><table class="recon"><thead><tr><th>' + esc(t('pu.date')) + '</th><th>' + esc(t('rv.recNo')) + '</th><th>' + esc(t('rv.dpp')) + '</th><th>' + esc(t('rv.pbjt')) + '</th><th>' + esc(t('common.total')) + '</th><th></th></tr></thead><tbody>';
  for (var i = 0; i < d.rows.length; i++) {
    var r = d.rows[i];
    h += '<tr' + (r.status === 'BATAL' ? ' class="void"' : '') + '><td>' + esc(ymdDash(r.date)) + ' ' + esc(r.time) + '</td><td>' + esc(r.no) + '</td>' +
      '<td class="money">' + fmtNum(r.dpp) + '</td><td class="money">' + fmtNum(r.tax) + '</td><td class="money">' + fmtNum(r.total) + '</td><td>' + esc(r.status) + '</td></tr>';
  }
  if (!d.rows.length) { h += '<tr><td colspan="6" class="muted">' + esc(t('common.none')) + '</td></tr>'; }
  h += '</tbody></table>';
  h += '<button class="btn main" style="margin-top:12px" data-rv="taxcsv">' + esc(t('bk.taxBtn')) + '</button>';
  h += '<div class="tiny muted" style="margin-top:8px">' + esc(t('bk.taxRule')) + '</div></div>';
  return h;
}

/* ---------- 동작 ---------- */
function rvStartDemo(role) {
  storageProbe().then(function () {
    return dbGet('settings', 'app');
  }).then(function (st) {
    if (!st) { showToast(t('rv.noLocal')); return; }
    S.settings = st; RV.storeName = st.store_name;
    RV.source = 'demo'; RV.role = role; RV.tab = RV_TABS_BY_ROLE[role][0];
    return rvLoad();
  });
}
function rvStartCloud() {
  var v = function (id) { return (document.getElementById(id) || {}).value || ''; };
  var cfg = { url: v('rv_url').trim(), anon_key: v('rv_anon').trim(), email: v('rv_email').trim() };
  rvSaveCfg(cfg);
  if (!cfg.email || !v('rv_pass')) { RV.err = t('cd.needAccount'); rvRender(); return; }
  if (!cloudConfigured(cfg)) { RV.err = t('cd.needUrl'); rvRender(); return; }
  RV.err = '';
  cloudSignIn(cfg, cfg.email, v('rv_pass')).then(function () { return cloudMyMemberships(cfg); }).then(function (list) {
    var pick = null, order = { owner: 0, remote: 1, tax: 2 };
    for (var i = 0; i < (list || []).length; i++) {
      if (order[list[i].role] === undefined) { continue; }
      if (!pick || order[list[i].role] < order[pick.role]) { pick = list[i]; }
    }
    if (!pick) { throw new Error(t('rv.noRole')); }
    RV.source = 'cloud'; RV.role = pick.role; RV.storeId = pick.store_id; RV.storeName = (pick.stores && pick.stores.name) || '';
    RV.tab = RV_TABS_BY_ROLE[pick.role][0];
    return rvLoad();
  }).catch(function (e) { RV.err = cloudErrText(e); rvRender(); });
}
function rvTaxCsv() {
  var d = RV.tax; if (!d) { return; }
  var blob = new Blob([taxCsvText(d, S.settings || {})], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'pbjt-penjualan-' + d.range.from + '_' + d.range.to + '.csv';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}
document.addEventListener('click', function (e) {
  var el = e.target.closest ? e.target.closest('[data-rv]') : null;
  if (!el) { return; }
  var a = el.getAttribute('data-rv'), k = el.getAttribute('data-k');
  if (a === 'lang') { LANG = LANG === 'ko' ? 'id' : 'ko'; if (RV.data) { rvLoad(); } else { rvRender(); } return; }
  if (a === 'demo') { rvStartDemo(el.getAttribute('data-role')); return; }
  if (a === 'cloud') { rvStartCloud(); return; }
  if (a === 'out') { if (RV.source === 'cloud') { cloudSignOut(); } RV.source = null; RV.data = null; RV.tax = null; rvRender(); return; }
  if (a === 'tab') { RV.tab = k; rvRender(); return; }
  if (a === 'period') { RV.period = k; rvLoad(); return; }
  if (a === 'taxcsv') { rvTaxCsv(); }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && e.target && (e.target.id === 'rv_pass' || e.target.id === 'rv_email')) { e.preventDefault(); rvStartCloud(); }
});
function ymdDash(s) { s = String(s || ''); return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6) : s; }
rvRender();
