/* 재료 매입 화면: 매입 기록(입력 + 목록) · 집계(사장) · 거래처 · 품목(사장) */
'use strict';

function renderPurchase() {
  var owner = can(actor(), 'purchase.report');
  var tab = owner ? S.purchase.tab : 'list';
  var h = '<div id="closeWrap" class="puwrap">';
  h += '<div class="tabs">';
  var tabs = [['list', t('pu.tabList')]];
  if (owner) { tabs.push(['report', t('pu.tabReport')]); tabs.push(['master', t('pu.tabMaster')]); }
  for (var i = 0; i < tabs.length; i++) {
    h += '<button class="tb' + (tab === tabs[i][0] ? ' on' : '') + '" data-act="puTab" data-k="' + tabs[i][0] + '">' + esc(tabs[i][1]) + '</button>';
  }
  if (owner && tab !== 'master') {
    h += '<span class="tabsep"></span>';
    var ps = [['today', t('cl.today')], ['yesterday', t('cl.yesterday')], ['week', t('cl.week')], ['month', t('cl.month')]];
    for (i = 0; i < ps.length; i++) {
      h += '<button class="tb' + (S.purchase.period === ps[i][0] ? ' on' : '') + '" data-act="puPeriod" data-p="' + ps[i][0] + '">' + esc(ps[i][1]) + '</button>';
    }
  }
  h += '</div>';
  if (tab === 'report') { h += renderPurchaseReport(); }
  else if (tab === 'master') { h += renderPurchaseMaster(); }
  else { h += '<div class="pucols">' + renderPurchaseForm(owner) + renderPurchaseList(owner) + '</div>'; }
  h += '</div>';
  return h;
}

/* ---------- 입력 ---------- */
function renderPurchaseForm(owner) {
  var d = S.purchase.draft, i;
  var ing = ingredientById(d.ingredient_id);
  var h = '<div class="card pad puform">';
  h += '<h3>' + esc(d.id ? t('pu.editTitle') : t('pu.newTitle')) + '</h3>';
  /* 날짜: 사장은 고를 수 있고, 점장은 오늘로 고정 */
  h += '<label class="fl"><span>' + esc(t('pu.date')) + '</span>' +
    '<input class="inp" type="date" data-pu="business_date" value="' + esc(ymdDash(d.business_date)) + '"' + (owner ? '' : ' disabled') + '></label>';
  h += '<label class="fl"><span>' + esc(t('pu.supplier')) + '</span><select class="inp" data-pu="supplier_id">';
  h += '<option value="">' + esc(t('pu.pick')) + '</option>';
  for (i = 0; i < S.suppliers.length; i++) {
    var s = S.suppliers[i];
    if (s.active === false && s.id !== d.supplier_id) { continue; }
    h += '<option value="' + esc(s.id) + '"' + (s.id === d.supplier_id ? ' selected' : '') + '>' + esc(s.name) + '</option>';
  }
  h += '</select></label>';
  h += '<label class="fl"><span>' + esc(t('pu.item')) + '</span><select class="inp" data-pu="ingredient_id">';
  h += '<option value="">' + esc(t('pu.pick')) + '</option>';
  var lastCat = null;
  for (i = 0; i < S.ingredients.length; i++) {
    var g = S.ingredients[i];
    if (g.active === false && g.id !== d.ingredient_id) { continue; }
    if (g.category !== lastCat) {
      if (lastCat !== null) { h += '</optgroup>'; }
      h += '<optgroup label="' + esc(puCatName(g.category)) + '">';
      lastCat = g.category;
    }
    h += '<option value="' + esc(g.id) + '"' + (g.id === d.ingredient_id ? ' selected' : '') + '>' +
      esc(g.name_ko + ' · ' + g.name_id + ' (' + g.unit + ')') + '</option>';
  }
  if (lastCat !== null) { h += '</optgroup>'; }
  h += '</select></label>';
  h += '<div class="flrow">';
  h += '<label class="fl"><span>' + esc(t('pu.qty')) + (ing ? ' (' + esc(ing.unit) + ')' : '') + '</span>' +
    '<input class="inp num" type="number" min="0" step="0.01" inputmode="decimal" data-pu="qty" value="' + esc(d.qty) + '"></label>';
  h += '<label class="fl"><span>' + esc(t('pu.unitPrice')) + '</span>' +
    '<input class="inp num" type="number" min="0" step="100" inputmode="numeric" data-pu="unit_price" value="' + esc(d.unit_price) + '"></label>';
  h += '</div>';
  h += '<div class="fl"><span>' + esc(t('pu.amount')) + '</span><div class="puamt money" id="pu_amount">' + money(draftAmount(d)) + '</div></div>';
  h += '<div class="fl"><span>' + esc(t('pu.payBy')) + '</span><div class="chips">';
  for (i = 0; i < PU_PAY.length; i++) {
    h += '<button class="chip sm' + (d.pay_method === PU_PAY[i] ? ' on' : '') + '" data-act="puPay" data-k="' + PU_PAY[i] + '">' + esc(puPayName(PU_PAY[i])) + '</button>';
  }
  h += '</div></div>';
  h += '<label class="fl"><span>' + esc(t('pu.memo')) + '</span><input class="inp" data-pu="memo" value="' + esc(d.memo) + '"></label>';
  h += '<div class="fl"><span>' + esc(t('pu.photo')) + '</span><div class="row">';
  if (d.photo) {
    h += '<img class="puthumb" src="' + esc(d.photo) + '" alt="" data-act="puPhotoView" data-v="draft">';
    h += '<button class="btn sm" data-act="puPhotoClear">' + esc(t('pu.photoClear')) + '</button>';
  }
  h += '<button class="btn sm" data-act="puPhotoPick">📷 ' + esc(d.photo ? t('pu.photoChange') : t('pu.photoAdd')) + '</button>';
  h += '<input type="file" id="puPhotoFile" accept="image/*" capture="environment" style="display:none">';
  h += '</div></div>';
  h += '<div class="row" style="margin-top:14px">';
  if (d.id) { h += '<button class="btn" data-act="puCancelEdit">' + esc(t('common.cancel')) + '</button>'; }
  h += '<div class="grow"></div>';
  h += '<button class="btn main" data-act="puSave">' + esc(d.id ? t('pu.saveEdit') : t('pu.save')) + '</button>';
  h += '</div>';
  h += '</div>';
  return h;
}

/* ---------- 목록 ---------- */
function renderPurchaseList(owner) {
  var l = S.purchase.list || [], sc = S.purchase.scope || { label: '' }, total = 0, i;
  var h = '<div class="card pad pulist">';
  h += '<h3>' + esc(owner ? t('pu.listAll', { p: sc.label }) : t('pu.mineToday')) + '</h3>';
  if (!owner) { h += '<div class="small muted" style="margin-bottom:6px">' + esc(t('pu.mgrNote')) + '</div>'; }
  if (!l.length) { h += '<div class="empty" style="padding:24px">' + esc(t('pu.none')) + '</div>'; }
  for (i = 0; i < l.length; i++) {
    var p = l[i], vd = (p.status === 'voided');
    if (!vd) { total += num(p.amount); }
    h += '<div class="purow' + (vd ? ' void' : '') + (S.purchase.draft.id === p.id ? ' editing' : '') + '">';
    h += '<div class="grow"><div class="nm">' + esc(LANG === 'id' ? (p.name_id || p.name_ko) : p.name_ko) +
      ' <span class="muted">' + esc(fmtQty(p.qty) + ' ' + p.unit + ' × ' + fmtNum(p.unit_price)) + '</span></div>' +
      '<div class="small muted">' + esc((owner ? p.business_date.slice(4, 6) + '/' + p.business_date.slice(6) + ' ' : '') + hm(p.created_at) +
      ' · ' + p.supplier_name + ' · ' + puPayName(p.pay_method) + (owner ? ' · ' + staffNameOf(p.staff_id) : '') +
      (p.memo ? ' · ' + p.memo : '') + (vd ? ' · ' + t('pu.voidedTag') : '')) + '</div></div>';
    if (p.photo) { h += '<button class="btn sm" data-act="puPhotoView" data-id="' + esc(p.id) + '" aria-label="' + esc(t('pu.photo')) + '">📷</button>'; }
    h += '<b class="money amt">' + fmtNum(p.amount) + '</b>';
    if (canEditPurchase(p)) {
      h += '<button class="btn sm" data-act="puEdit" data-id="' + esc(p.id) + '">' + esc(t('common.edit')) + '</button>';
      h += '<button class="btn sm danger" data-act="puVoid" data-id="' + esc(p.id) + '">' + esc(t('common.del')) + '</button>';
    }
    h += '</div>';
  }
  if (l.length) {
    h += '<div class="kv putotal"><span>' + esc(t('pu.total')) + '</span><b class="money">' + money(total) + '</b></div>';
  }
  h += '</div>';
  return h;
}
function fmtQty(q) { var n = parseFloat(q) || 0; return (Math.round(n * 100) / 100).toString(); }
function staffNameOf(id) {
  for (var i = 0; i < (S.staffList || []).length; i++) { if (S.staffList[i].id === id) { return staffLabel(S.staffList[i]); } }
  return id || '-';
}
function ymdDash(s) { s = String(s || ''); return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6) : s; }

/* ---------- 집계 (사장) ---------- */
function renderPurchaseReport() {
  var r = S.purchase.report;
  if (!r) { return '<div class="empty">…</div>'; }
  var h = '<div class="kpi">';
  h += '<div class="c"><div class="l">' + esc(t('pu.kTotal')) + '</div><div class="v">' + fmtNum(r.total) + '</div></div>';
  h += '<div class="c"><div class="l">' + esc(t('pu.kCount')) + '</div><div class="v">' + r.count + '</div></div>';
  h += '<div class="c"><div class="l">' + esc(t('pu.kSales')) + '</div><div class="v">' + fmtNum(r.sales_net) + '</div></div>';
  h += '<div class="c"><div class="l">' + esc(t('pu.kRatio')) + '</div><div class="v' + (r.ratio !== null && r.ratio > 40 ? ' bad' : '') + '">' +
    (r.ratio === null ? '—' : r.ratio + '%') + '</div></div>';
  h += '</div>';
  h += '<div class="small muted" style="margin:-4px 0 12px">' + esc(t('pu.ratioHint', { p: r.range.label })) + '</div>';
  if (r.credit) { h += '<div class="banner warn" style="margin:0 0 12px">' + esc(t('pu.creditNote', { amt: money(r.credit) })) + '</div>'; }
  h += '<div class="pugrid">';
  h += puBars(t('pu.bySupplier'), r.sup, r.total);
  h += puBars(t('pu.byCategory'), r.cat, r.total);
  h += puBars(t('pu.byPay'), r.pay, r.total);
  var items = [];
  for (var i = 0; i < r.items.length; i++) {
    items.push({ label: r.items[i].label + ' · ' + fmtQty(r.items[i].qty) + ' ' + (r.items[i].unit || ''), amt: r.items[i].amt, n: r.items[i].n });
  }
  h += puBars(t('pu.byItem'), items, r.total);
  h += '</div>';
  return h;
}
function puBars(title, rows, total) {
  var h = '<div class="card pad"><h3>' + esc(title) + '</h3>';
  if (!rows.length) { h += '<div class="small muted">' + esc(t('common.none')) + '</div>'; }
  for (var i = 0; i < rows.length; i++) {
    var pct = total ? Math.round(rows[i].amt * 100 / total) : 0;
    h += '<div class="bar"><div class="bl"><span>' + esc(rows[i].label) + ' <span class="muted small">(' + rows[i].n + ')</span></span>' +
      '<b class="money">' + fmtNum(rows[i].amt) + ' <span class="muted small">' + pct + '%</span></b></div>' +
      '<div class="bt"><i style="width:' + pct + '%"></i></div></div>';
  }
  h += '</div>';
  return h;
}

/* ---------- 거래처 · 품목 (사장) ---------- */
function renderPurchaseMaster() {
  var h = '<div class="pucols">', i, j;
  h += '<div class="card pad"><h3>' + esc(t('pu.suppliers')) + '</h3>';
  for (i = 0; i < S.suppliers.length; i++) {
    var s = S.suppliers[i];
    h += '<div class="setrow term' + (s.active === false ? ' off' : '') + '">' +
      '<input class="inp grow" data-master="sup:' + esc(s.id) + ':name" value="' + esc(s.name) + '" placeholder="' + esc(t('pu.supName')) + '">' +
      '<input class="inp" style="width:150px" data-master="sup:' + esc(s.id) + ':phone" value="' + esc(s.phone || '') + '" placeholder="' + esc(t('se.phone')) + '">' +
      '<button class="sw ' + (s.active === false ? '' : 'on') + '" data-act="puMasterActive" data-k="sup" data-id="' + esc(s.id) + '">' + (s.active === false ? 'OFF' : 'ON') + '</button></div>';
  }
  h += '<div class="setrow"><button class="btn sm" data-act="puMasterAdd" data-k="sup">' + esc(t('pu.addSupplier')) + '</button></div>';
  h += '</div>';

  h += '<div class="card pad"><h3>' + esc(t('pu.items')) + '</h3>';
  for (i = 0; i < S.ingredients.length; i++) {
    var g = S.ingredients[i];
    h += '<div class="setrow term' + (g.active === false ? ' off' : '') + '">' +
      '<input class="inp" style="width:130px" data-master="ing:' + esc(g.id) + ':name_ko" value="' + esc(g.name_ko) + '" placeholder="KO">' +
      '<input class="inp" style="width:150px" data-master="ing:' + esc(g.id) + ':name_id" value="' + esc(g.name_id) + '" placeholder="ID">' +
      '<input class="inp" style="width:84px" data-master="ing:' + esc(g.id) + ':unit" value="' + esc(g.unit) + '" placeholder="' + esc(t('pu.unit')) + '">' +
      '<select class="inp" data-master="ing:' + esc(g.id) + ':category">';
    for (j = 0; j < PU_CATS.length; j++) {
      h += '<option value="' + PU_CATS[j].id + '"' + (g.category === PU_CATS[j].id ? ' selected' : '') + '>' + esc(puCatName(PU_CATS[j].id)) + '</option>';
    }
    h += '</select>' +
      '<button class="sw ' + (g.active === false ? '' : 'on') + '" data-act="puMasterActive" data-k="ing" data-id="' + esc(g.id) + '">' + (g.active === false ? 'OFF' : 'ON') + '</button></div>';
  }
  h += '<div class="setrow"><button class="btn sm" data-act="puMasterAdd" data-k="ing">' + esc(t('pu.addItem')) + '</button></div>';
  h += '<div class="small muted">' + esc(t('pu.masterHint')) + '</div>';
  h += '</div>';
  h += '</div>';
  return h;
}

/* ---------- 사진 보기 창 ---------- */
function sheetPuPhoto() {
  var h = '<div class="ov"><div class="sheet" style="max-width:900px">';
  h += sheetHead(t('pu.photo'));
  h += '<div class="sheet-bd" style="text-align:center"><img src="' + esc(S.sheet.src) + '" alt="" style="max-width:100%;max-height:70vh;border-radius:10px"></div>';
  h += '<div class="sheet-ft"><div class="grow"></div><button class="btn" data-act="sheetClose">' + esc(t('common.close')) + '</button></div>';
  h += '</div></div>';
  return h;
}
