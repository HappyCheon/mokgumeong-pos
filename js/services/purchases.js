/* 재료 매입: 거래처 · 품목 · 매입 기록 · 집계
   - 매입 입력: 점장 · 사장 (purchase.entry). 점장은 "오늘 자기가 넣은 기록"만 보고 고친다.
   - 전체 기록 · 집계 · 거래처/품목 관리: 사장만 (purchase.report).
   - 지우기는 기록을 없애지 않고 status 'voided' 로 남긴다 (감사 로그에도 남는다). */
'use strict';

/* 품목 분류 (고정) */
var PU_CATS = [
  { id: 'meat', ko: '정육', id_: 'Daging' },
  { id: 'veg', ko: '채소', id_: 'Sayur' },
  { id: 'korean', ko: '한국식품 · 양념', id_: 'Bahan Korea' },
  { id: 'drink', ko: '주류 · 음료', id_: 'Minuman' },
  { id: 'supply', ko: '숯 · 소모품', id_: 'Arang · Perlengkapan' },
  { id: 'etc', ko: '기타', id_: 'Lainnya' }
];
/* 매입 대금 지급 방법 */
var PU_PAY = ['cash', 'transfer', 'card', 'credit'];

function puCatName(id) {
  for (var i = 0; i < PU_CATS.length; i++) { if (PU_CATS[i].id === id) { return LANG === 'id' ? PU_CATS[i].id_ : PU_CATS[i].ko; } }
  return id || '-';
}
function puPayName(m) { return t('pu.pay.' + (m || 'cash')); }
function ingName(g) { return g ? ((LANG === 'id' ? (g.name_id || g.name_ko) : (g.name_ko || g.name_id)) || '') : ''; }

/* ---------- 테스트판 샘플 (거래처 · 품목이 하나도 없을 때만) ---------- */
function samplePurchaseMasters() {
  var sup = [
    { id: 'sp_meat', name: '정육 거래처 A', phone: '', memo: 'Daging babi', active: true },
    { id: 'sp_veg', name: '채소 거래처 B', phone: '', memo: 'Pasar sayur', active: true },
    { id: 'sp_kr', name: '한국식품 거래처 C', phone: '', memo: 'Bahan Korea', active: true },
    { id: 'sp_drink', name: '주류 · 음료 거래처 D', phone: '', memo: 'Minuman', active: true }
  ];
  var ing = [
    ['ig_samg', '삼겹살', 'Samcan babi', 'kg', 'meat', 120000],
    ['ig_moks', '목살', 'Leher babi', 'kg', 'meat', 115000],
    ['ig_lettuce', '상추', 'Selada', 'kg', 'veg', 30000],
    ['ig_perilla', '깻잎', 'Daun perilla', 'ikat', 'veg', 8000],
    ['ig_garlic', '마늘', 'Bawang putih', 'kg', 'veg', 40000],
    ['ig_kimchi', '김치', 'Kimchi', 'kg', 'korean', 60000],
    ['ig_ssamjang', '쌈장', 'Ssamjang', 'kg', 'korean', 90000],
    ['ig_rice', '쌀', 'Beras', 'kg', 'korean', 15000],
    ['ig_soju', '소주', 'Soju', 'botol', 'drink', 75000],
    ['ig_beer', '맥주', 'Bir Bintang', 'botol', 'drink', 32000],
    ['ig_cola', '콜라', 'Coca-Cola', 'kaleng', 'drink', 7000],
    ['ig_charcoal', '숯', 'Arang', 'karung', 'supply', 150000]
  ];
  var ings = [];
  for (var i = 0; i < ing.length; i++) {
    ings.push({ id: ing[i][0], name_ko: ing[i][1], name_id: ing[i][2], unit: ing[i][3], category: ing[i][4],
      ref_price: ing[i][5], active: true });
  }
  return { suppliers: sup, ingredients: ings };
}
function ensurePurchaseMasters() {
  if (!S.settings || !S.settings.test_mode) { return loadPurchaseMasters(); }
  return dbAll('ingredients').then(function (l) {
    if (l.length) { return null; }
    var m = samplePurchaseMasters(), jobs = [], i;
    for (i = 0; i < m.suppliers.length; i++) { jobs.push(dbPut('suppliers', m.suppliers[i])); }
    for (i = 0; i < m.ingredients.length; i++) { jobs.push(dbPut('ingredients', m.ingredients[i])); }
    /* 집계 화면을 보여 줄 수 있게 샘플 매입 몇 건 (메모에 '샘플') */
    var today = parseYmd(todayBizDate()), now = Date.now();
    var smp = [
      [0, 'sp_meat', 'ig_samg', 20, 118000, 'cash', 's_mgr'],
      [0, 'sp_veg', 'ig_lettuce', 5, 30000, 'transfer', 's_mgr'],
      [-2, 'sp_drink', 'ig_soju', 48, 74000, 'credit', 's_owner'],
      [-2, 'sp_kr', 'ig_kimchi', 10, 60000, 'transfer', 's_owner'],
      [-3, 'sp_meat', 'ig_moks', 15, 115000, 'transfer', 's_owner']
    ];
    for (i = 0; i < smp.length; i++) {
      var su = null, ig = null, j;
      for (j = 0; j < m.suppliers.length; j++) { if (m.suppliers[j].id === smp[i][1]) { su = m.suppliers[j]; } }
      for (j = 0; j < m.ingredients.length; j++) { if (m.ingredients[j].id === smp[i][2]) { ig = m.ingredients[j]; } }
      var at = now + smp[i][0] * 86400000 - (smp.length - i) * 60000;
      jobs.push(dbPut('purchases', {
        id: uuid(), business_date: ymd(addDays(today, smp[i][0])), supplier_id: su.id, supplier_name: su.name,
        ingredient_id: ig.id, name_ko: ig.name_ko, name_id: ig.name_id, category: ig.category, unit: ig.unit,
        qty: smp[i][3], unit_price: smp[i][4], amount: smp[i][3] * smp[i][4], pay_method: smp[i][5],
        memo: '샘플', photo: '', status: 'ok', staff_id: smp[i][6], created_at: at, updated_at: at, updated_by: smp[i][6]
      }));
    }
    return Promise.all(jobs);
  }).then(loadPurchaseMasters);
}
function loadPurchaseMasters() {
  return Promise.all([dbAll('suppliers'), dbAll('ingredients')]).then(function (r) {
    r[0].sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    r[1].sort(function (a, b) {
      var ca = puCatIndex(a.category), cb = puCatIndex(b.category);
      return ca !== cb ? ca - cb : String(a.name_ko).localeCompare(String(b.name_ko));
    });
    S.suppliers = r[0];
    S.ingredients = r[1];
  });
}
function puCatIndex(id) { for (var i = 0; i < PU_CATS.length; i++) { if (PU_CATS[i].id === id) { return i; } } return 99; }
function supplierById(id) { for (var i = 0; i < (S.suppliers || []).length; i++) { if (S.suppliers[i].id === id) { return S.suppliers[i]; } } return null; }
function ingredientById(id) { for (var i = 0; i < (S.ingredients || []).length; i++) { if (S.ingredients[i].id === id) { return S.ingredients[i]; } } return null; }

/* ---------- 입력 초안 ---------- */
function todayBizDate() { return businessDateOf(Date.now(), S.settings.business_day_cutoff); }
function newPurchaseDraft(keep) {
  var d = { id: '', business_date: todayBizDate(), supplier_id: '', ingredient_id: '', qty: '', unit_price: '',
    pay_method: 'cash', memo: '', photo: '' };
  if (keep) { d.supplier_id = keep.supplier_id; d.pay_method = keep.pay_method; d.business_date = keep.business_date; }
  return d;
}
function draftAmount(d) { return Math.round(num(parseFloat(d.qty) || 0) * num(d.unit_price)); }

/* 품목을 고르면: 단가는 그 품목의 마지막 매입 단가 (없으면 기준 단가), 거래처가 비었으면 마지막 거래처 */
function lastPurchaseOf(ingId) {
  return dbAll('purchases').then(function (l) {
    var best = null;
    for (var i = 0; i < l.length; i++) {
      if (l[i].ingredient_id !== ingId || l[i].status === 'voided') { continue; }
      if (!best || num(l[i].created_at) > num(best.created_at)) { best = l[i]; }
    }
    return best;
  });
}

/* ---------- 보이는 기록 ---------- */
/* 점장: 오늘 자기 기록만 · 사장: 고른 기간 전체 */
function purchaseScope() {
  var who = actor();
  if (can(who, 'purchase.report')) {
    var r = purchaseRange();
    return { from: r.from, to: r.to, staff_id: null, label: r.label };
  }
  var d = todayBizDate();
  return { from: d, to: d, staff_id: who ? who.id : '-', label: t('pu.mineToday') };
}
function purchaseRange() {
  var keep = S.closing.period;
  S.closing.period = S.purchase.period;
  var r = closingRange();
  S.closing.period = keep;
  return r;
}
function loadPurchases() {
  var sc = purchaseScope();
  return dbAll('purchases').then(function (l) {
    var out = [];
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (p.business_date < sc.from || p.business_date > sc.to) { continue; }
      if (sc.staff_id && p.staff_id !== sc.staff_id) { continue; }
      out.push(p);
    }
    out.sort(function (a, b) { return (b.business_date + b.created_at) > (a.business_date + a.created_at) ? 1 : -1; });
    S.purchase.list = out;
    S.purchase.scope = sc;
    return out;
  });
}
function canEditPurchase(p) {
  var who = actor();
  if (!p || p.status === 'voided') { return false; }
  if (can(who, 'purchase.report')) { return true; }
  return can(who, 'purchase.entry') && who && p.staff_id === who.id && p.business_date === todayBizDate();
}

/* ---------- 저장 · 취소 ---------- */
function savePurchase() {
  var d = S.purchase.draft, who = actor();
  if (!can(who, 'purchase.entry')) { showToast(t('auth.denied')); return Promise.resolve(false); }
  var sup = supplierById(d.supplier_id), ing = ingredientById(d.ingredient_id);
  var qty = parseFloat(d.qty) || 0, price = num(d.unit_price), amt = draftAmount(d);
  if (!sup) { showToast(t('pu.needSupplier')); return Promise.resolve(false); }
  if (!ing) { showToast(t('pu.needItem')); return Promise.resolve(false); }
  if (!(qty > 0) || amt <= 0) { showToast(t('pu.needQty')); return Promise.resolve(false); }
  /* 점장은 오늘 날짜로만 넣는다 */
  if (!can(who, 'purchase.report')) { d.business_date = todayBizDate(); }
  var old = null;
  var getOld = d.id ? dbGet('purchases', d.id) : Promise.resolve(null);
  return getOld.then(function (o) {
    old = o;
    if (old && !canEditPurchase(old)) { showToast(t('auth.denied')); return false; }
    var now = Date.now();
    var rec = {
      id: old ? old.id : uuid(),
      business_date: d.business_date || todayBizDate(),
      supplier_id: sup.id, supplier_name: sup.name,
      ingredient_id: ing.id, name_ko: ing.name_ko, name_id: ing.name_id, category: ing.category, unit: ing.unit,
      qty: qty, unit_price: price, amount: amt,
      pay_method: d.pay_method || 'cash', memo: d.memo || '', photo: d.photo || '',
      status: 'ok',
      staff_id: old ? old.staff_id : (who ? who.id : ''),
      created_at: old ? old.created_at : now, updated_at: now, updated_by: who ? who.id : ''
    };
    return dbPut('purchases', rec).then(function () {
      var slim = function (x) { if (!x) { return null; } var c = {}; for (var k in x) { if (k !== 'photo') { c[k] = x[k]; } } c.has_photo = !!x.photo; return c; };
      return audit(old ? 'purchase_edit' : 'purchase_add', rec.id, slim(old), slim(rec));
    }).then(function () {
      showToast(old ? t('pu.updated') : t('pu.saved', { amt: money(amt) }));
      S.purchase.draft = newPurchaseDraft(rec);
      return loadPurchases();
    }).then(function () { render(); return true; });
  });
}
function voidPurchase(id) {
  return dbGet('purchases', id).then(function (p) {
    if (!canEditPurchase(p)) { showToast(t('auth.denied')); return; }
    askConfirm(t('pu.void'), t('pu.voidMsg', { name: p.name_ko, amt: money(p.amount) }), t('common.del'), function () {
      p.status = 'voided'; p.voided_at = Date.now(); p.voided_by = actor() ? actor().id : '';
      dbPut('purchases', p).then(function () {
        return audit('purchase_void', p.id, { amount: p.amount, name: p.name_ko }, null);
      }).then(function () {
        if (S.purchase.draft.id === id) { S.purchase.draft = newPurchaseDraft(); }
        return loadPurchases();
      }).then(function () { showToast(t('pu.voided')); render(); });
    });
  });
}

/* ---------- 사진 (영수증): 긴 변 1280px JPEG 로 줄여서 기록 안에 담는다 ---------- */
function readPhotoFile(file) {
  return new Promise(function (resolve, reject) {
    var fr = new FileReader();
    fr.onerror = function () { reject(new Error('read')); };
    fr.onload = function () {
      var img = new Image();
      img.onerror = function () { reject(new Error('image')); };
      img.onload = function () {
        var max = 1280, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(fr.result);
    };
    fr.readAsDataURL(file);
  });
}

/* ---------- 집계 (사장) ---------- */
function loadPurchaseReport() {
  var r = purchaseRange();
  return Promise.all([dbAll('purchases'), dbAll('orders')]).then(function (res) {
    var ps = res[0], ords = res[1], i;
    var rep = { range: r, total: 0, count: 0, bySup: {}, byCat: {}, byPay: {}, byItem: {}, sales_net: 0, sales_total: 0 };
    for (i = 0; i < ps.length; i++) {
      var p = ps[i];
      if (p.status === 'voided' || p.business_date < r.from || p.business_date > r.to) { continue; }
      rep.total += num(p.amount); rep.count++;
      puBump(rep.bySup, p.supplier_id || p.supplier_name, p.supplier_name, p.amount);
      puBump(rep.byCat, p.category, puCatName(p.category), p.amount);
      puBump(rep.byPay, p.pay_method, puPayName(p.pay_method), p.amount);
      var it = puBump(rep.byItem, p.ingredient_id, (LANG === 'id' ? (p.name_id || p.name_ko) : p.name_ko), p.amount);
      it.qty = (it.qty || 0) + num(parseFloat(p.qty) || 0); it.unit = p.unit;
    }
    for (i = 0; i < ords.length; i++) {
      var o = ords[i];
      if (o.status !== 'paid' || o.business_date < r.from || o.business_date > r.to) { continue; }
      rep.sales_total += num(o.grand_total);
      rep.sales_net += num(o.grand_total) - num(o.tax_total);
    }
    /* 매출 대비 매입 비율 (세금 뺀 매출 기준) */
    rep.ratio = rep.sales_net > 0 ? Math.round(rep.total * 1000 / rep.sales_net) / 10 : null;
    rep.sup = puSorted(rep.bySup); rep.cat = puSorted(rep.byCat); rep.pay = puSorted(rep.byPay);
    rep.items = puSorted(rep.byItem).slice(0, 8);
    rep.credit = rep.byPay.credit ? rep.byPay.credit.amt : 0;
    S.purchase.report = rep;
    return rep;
  });
}
function puBump(map, key, label, amt) {
  var k = key || '-';
  var e = map[k] || (map[k] = { key: k, label: label || k, amt: 0, n: 0 });
  e.amt += num(amt); e.n++;
  return e;
}
function puSorted(map) {
  var out = [];
  for (var k in map) { if (map.hasOwnProperty(k)) { out.push(map[k]); } }
  out.sort(function (a, b) { return b.amt - a.amt; });
  return out;
}

function purchaseCsv() {
  var r = purchaseRange();
  return dbAll('purchases').then(function (l) {
    var rows = [['business_date', 'created_at', 'supplier', 'item_ko', 'item_id', 'category', 'qty', 'unit', 'unit_price', 'amount',
      'pay_method', 'status', 'staff_id', 'memo', 'has_photo']];
    l.sort(function (a, b) { return a.created_at - b.created_at; });
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (p.business_date < r.from || p.business_date > r.to) { continue; }
      rows.push([p.business_date, new Date(p.created_at).toISOString(), p.supplier_name, p.name_ko, p.name_id, p.category,
        p.qty, p.unit, num(p.unit_price), num(p.amount), p.pay_method, p.status, p.staff_id, p.memo || '', p.photo ? 'Y' : '']);
    }
    downloadText('purchases-' + r.from + '_' + r.to + '.csv', '\ufeff' + csvOfRows(rows), 'text/csv;charset=utf-8');
    showToast(t('cl.csv'));
  });
}
