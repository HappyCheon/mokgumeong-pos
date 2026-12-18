/* 재료 매입 버튼 동작 */
'use strict';

function openPurchase() {
  S.screen = 'purchase';
  S.purchase.tab = 'list';
  S.purchase.period = 'today';
  S.purchase.report = null;
  S.purchase.draft = newPurchaseDraft();
  return ensurePurchaseMasters().then(loadPurchases).then(function () { render(); });
}
function refreshPurchase() {
  if (S.purchase.tab === 'report') { return loadPurchaseReport().then(function () { render(); }); }
  if (S.purchase.tab === 'master') { return loadPurchaseMasters().then(function () { render(); }); }
  return loadPurchases().then(function () { render(); });
}
function puTab(k) {
  if (k !== 'list' && !can(actor(), 'purchase.report')) { showToast(t('auth.denied')); return; }
  S.purchase.tab = k;
  return refreshPurchase();
}
function puPeriod(p) {
  if (!can(actor(), 'purchase.report')) { return; }
  S.purchase.period = p;
  return refreshPurchase();
}

/* 입력칸 → 초안 (다시 그리지 않는다. 금액 칸만 바로 고친다) */
function puDraftSet(field, value) {
  var d = S.purchase.draft;
  if (!d) { return; }
  if (field === 'business_date') { value = String(value || '').replace(/-/g, ''); if (!/^\d{8}$/.test(value)) { return; } }
  d[field] = value;
  if (field === 'qty' || field === 'unit_price') {
    var el = document.getElementById('pu_amount');
    if (el) { el.textContent = money(draftAmount(d)); }
  }
}
/* 품목을 고르면 단가 · 거래처를 지난 매입에서 채운다 */
function puIngredientPicked() {
  var d = S.purchase.draft, ing = ingredientById(d.ingredient_id);
  if (!ing) { render(); return; }
  return lastPurchaseOf(ing.id).then(function (last) {
    if (last) {
      d.unit_price = String(num(last.unit_price));
      if (!d.supplier_id && supplierById(last.supplier_id)) { d.supplier_id = last.supplier_id; }
    } else if (ing.ref_price) {
      d.unit_price = String(num(ing.ref_price));
    }
    render();
    var q = document.querySelector('[data-pu="qty"]');
    if (q) { q.focus(); }
  });
}
function puEdit(id) {
  return dbGet('purchases', id).then(function (p) {
    if (!canEditPurchase(p)) { showToast(t('auth.denied')); return; }
    S.purchase.draft = { id: p.id, business_date: p.business_date, supplier_id: p.supplier_id, ingredient_id: p.ingredient_id,
      qty: String(p.qty), unit_price: String(num(p.unit_price)), pay_method: p.pay_method, memo: p.memo || '', photo: p.photo || '' };
    render();
  });
}
function puPhotoPicked(file) {
  return readPhotoFile(file).then(function (src) {
    S.purchase.draft.photo = src;
    render();
  }, function () { showToast(t('pu.photoFail')); });
}
function puPhotoView(id, which) {
  if (which === 'draft') { S.sheet = { type: 'puPhoto', src: S.purchase.draft.photo }; render(); return; }
  return dbGet('purchases', id).then(function (p) {
    if (p && p.photo) { S.sheet = { type: 'puPhoto', src: p.photo }; render(); }
  });
}

/* ---------- 거래처 · 품목 (사장) ---------- */
function puMasterStore(k) { return k === 'sup' ? 'suppliers' : 'ingredients'; }
function puMasterAdd(k) {
  if (!can(actor(), 'purchase.report')) { showToast(t('auth.denied')); return; }
  var rec = (k === 'sup')
    ? { id: 'sp_' + uuid().slice(0, 8), name: t('pu.newSupplier'), phone: '', memo: '', active: true }
    : { id: 'ig_' + uuid().slice(0, 8), name_ko: t('pu.newItem'), name_id: '', unit: 'kg', category: 'etc', ref_price: 0, active: true };
  return dbPut(puMasterStore(k), rec).then(function () {
    audit('purchase_master', rec.id, null, rec);
    return loadPurchaseMasters();
  }).then(function () { render(); });
}
function puMasterActive(k, id) {
  if (!can(actor(), 'purchase.report')) { showToast(t('auth.denied')); return; }
  return dbGet(puMasterStore(k), id).then(function (r) {
    if (!r) { return; }
    r.active = (r.active === false);
    return dbPut(puMasterStore(k), r);
  }).then(loadPurchaseMasters).then(function () { render(); });
}
/* 입력칸에서 벗어날 때 바로 저장 (data-master="sup|ing:아이디:필드") */
function puMasterSet(spec, value) {
  var m = /^(sup|ing):([^:]+):(\w+)$/.exec(spec || '');
  if (!m || !can(actor(), 'purchase.report')) { return; }
  var v = String(value || '').trim();
  if ((m[3] === 'name' || m[3] === 'name_ko') && !v) { return; }
  return dbGet(puMasterStore(m[1]), m[2]).then(function (r) {
    if (!r || r[m[3]] === v) { return; }
    var old = r[m[3]];
    r[m[3]] = v;
    return dbPut(puMasterStore(m[1]), r).then(function () {
      audit('purchase_master', r.id, { field: m[3], value: old }, { field: m[3], value: v });
      return loadPurchaseMasters();
    }).then(function () { showToast(t('common.saved')); });
  });
}
