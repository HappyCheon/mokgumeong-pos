/* 메뉴 · 옵션 그룹 관리 */
'use strict';

/* ---------- 메뉴 ---------- */
function openMenuEdit(id) {
  var it = id ? itemById(id) : null;
  S.form = {
    name_ko: it ? it.name_ko : '', name_id: it ? it.name_id : '',
    price: it ? num(it.price) : 0,
    cost: it ? num(it.cost) : 0,
    category_id: it ? it.category_id : (S.menu.cat !== 'all' && S.menu.cat !== 'stopped' ? S.menu.cat : (S.categories.length ? S.categories[0].id : '')),
    sold_out: it ? !!it.sold_out : false,
    qr_hidden: it ? !!it.qr_hidden : false
  };
  S.sheet = { type: 'menuEdit', itemId: id || null };
  render();
}
function menuSave() {
  var f = S.form, sh = S.sheet;
  if (!f.name_ko && !f.name_id) { showToast(t('mn.needName')); return; }
  if (!num(f.price)) { showToast(t('mn.needPrice')); return; }
  var isNew = !sh.itemId;
  var it;
  if (isNew) {
    it = {
      id: uuid(), category_id: f.category_id, name_ko: f.name_ko || f.name_id, name_id: f.name_id || f.name_ko,
      price: num(f.price), cost: num(f.cost), sold_out: !!f.sold_out, qr_hidden: !!f.qr_hidden, active: true,
      sort_order: maxSort(S.items) + 1, created_at: Date.now(), updated_at: Date.now()
    };
    audit('menu_add', it.id, null, { name: it.name_ko, price: it.price });
  } else {
    it = itemById(sh.itemId);
    if (!it) { return; }
    var before = { price: it.price, cost: num(it.cost) };
    it.category_id = f.category_id; it.name_ko = f.name_ko || f.name_id; it.name_id = f.name_id || f.name_ko;
    it.price = num(f.price); it.cost = num(f.cost); it.sold_out = !!f.sold_out; it.qr_hidden = !!f.qr_hidden; it.updated_at = Date.now();
    if (num(before.price) !== num(it.price)) {
      audit('price_change', it.id, { price: before.price }, { price: it.price });
    }
    if (num(before.cost) !== num(it.cost)) {
      audit('cost_change', it.id, { cost: before.cost }, { cost: it.cost });
    }
  }
  return dbPut('menu_items', it).then(loadCatalog).then(function () {
    if (isNew) {
      /* 새 메뉴는 저장 뒤 그대로 열어 두어 바로 옵션 그룹을 붙일 수 있게 한다 */
      S.sheet = { type: 'menuEdit', itemId: it.id };
      render(); showToast(t('mn.savedNew'));
      return;
    }
    S.sheet = null; render(); showToast(t('mn.saved'));
  });
}
function maxSort(list) {
  var m = 0;
  for (var i = 0; i < list.length; i++) { m = Math.max(m, num(list[i].sort_order)); }
  return m;
}
/* 메뉴 삭제 = 판매 중지 (지난 주문 · 매출 기록이 이 메뉴를 가리키므로 지우지 않는다). "판매 중지" 목록에서 다시 살린다 */
function menuDelete(id) {
  var it = itemById(id);
  if (!it) { return; }
  askConfirm(t('mn.delTitle'), t('mn.delMsg', { name: itemName(it) }), t('mn.delOk'), function () {
    it.active = false; it.updated_at = Date.now();
    audit('menu_delete', it.id, { name: it.name_ko, price: it.price }, null);
    safe(function () {
      return dbPut('menu_items', it).then(loadCatalog).then(function () {
        S.sheet = null; render(); showToast(t('mn.deleted'));
      });
    });
  });
}
function menuRestore(id) {
  var it = itemById(id);
  if (!it) { return; }
  it.active = true; it.updated_at = Date.now();
  audit('menu_restore', it.id, null, { name: it.name_ko, price: it.price });
  return dbPut('menu_items', it).then(loadCatalog).then(function () {
    if (!stoppedCount()) { S.menu.cat = 'all'; }
    render(); showToast(t('mn.restored'));
  });
}
/* 순서 바꾸기: 지금 보이는 목록에서 바로 위 · 아래 메뉴와 자리를 바꾼다 (주문 화면 순서도 같이 바뀜) */
function menuMove(id, dir) {
  var list = menuFiltered(), idx = -1, i;
  for (i = 0; i < list.length; i++) { if (list[i].id === id) { idx = i; } }
  var other = list[idx + dir];
  if (idx < 0 || !other) { return; }
  var all = S.items.slice(), a = all.indexOf(list[idx]), b = all.indexOf(other);
  all[a] = other; all[b] = list[idx];
  var jobs = [];
  for (i = 0; i < all.length; i++) {
    if (num(all[i].sort_order) !== i + 1) { all[i].sort_order = i + 1; jobs.push(dbPut('menu_items', all[i])); }
  }
  return Promise.all(jobs).then(loadCatalog).then(function () { render(); });
}

/* ---------- 카테고리 ---------- */
function openCatManage() {
  var rows = [];
  for (var i = 0; i < S.categories.length; i++) {
    var c = S.categories[i];
    rows.push({ id: c.id, name_ko: c.name_ko || '', name_id: c.name_id || '', active: c.active !== false, memo_chips: c.memo_chips !== false });
  }
  S.form = { cats: rows };
  S.sheet = { type: 'catManage' };
  render();
}
function catItemTotal(id) {
  var n = 0;
  for (var i = 0; i < S.items.length; i++) { if (S.items[i].category_id === id && S.items[i].active !== false) { n++; } }
  return n;
}
function catMove(i, dir) {
  var rows = S.form.cats, j = i + dir;
  if (j < 0 || j >= rows.length) { return; }
  var tmp = rows[i]; rows[i] = rows[j]; rows[j] = tmp;
  render();
}
function catSave() {
  var rows = S.form.cats, jobs = [], before = [], after = [], i;
  for (i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!String(r.name_ko).trim() && !String(r.name_id).trim()) {
      if (!r.id) { continue; }               /* 새 줄을 비워 두면 만들지 않는다 */
      showToast(t('mn.needName')); return;   /* 있던 카테고리는 이름을 비울 수 없다 */
    }
  }
  var sort = 0;
  for (i = 0; i < rows.length; i++) {
    var rr = rows[i];
    var ko = String(rr.name_ko).trim(), id = String(rr.name_id).trim();
    if (!ko && !id) { continue; }
    sort++;
    var old = rr.id ? catOf(rr.id) : null;
    var c = old || { id: uuid(), created_at: Date.now() };
    if (old) { before.push({ id: old.id, name: old.name_ko, active: old.active !== false, sort: old.sort_order }); }
    c.name_ko = ko || id; c.name_id = id || ko; c.active = !!rr.active; c.memo_chips = !!rr.memo_chips;
    c.sort_order = sort; c.updated_at = Date.now();
    after.push({ id: c.id, name: c.name_ko, active: c.active, sort: sort });
    jobs.push(dbPut('categories', c));
  }
  audit('category_change', '', before, after);
  return Promise.all(jobs).then(loadCatalog).then(function () {
    if (S.activeCat !== 'all' && !catOf(S.activeCat)) { S.activeCat = 'all'; }
    S.sheet = null; render(); showToast(t('mn.saved'));
  });
}
function toggleSoldOut(id) {
  var it = itemById(id);
  if (!it) { return; }
  it.sold_out = !it.sold_out; it.updated_at = Date.now();
  dbPut('menu_items', it).then(loadCatalog).then(function () { render(); });
}

/* ---------- 옵션 그룹 ---------- */
function groupNew(itemId) {
  S.form = {
    groupId: null, itemId: itemId, name_ko: '', name_id: '', required: false,
    min_select: 0, max_select: 1, optRows: []
  };
  S.sheet = { type: 'groupEdit' };
  render();
}
function groupEdit(gid) {
  var g = null, i;
  for (i = 0; i < S.groups.length; i++) { if (S.groups[i].id === gid) { g = S.groups[i]; } }
  if (!g) { return; }
  var rows = [];
  for (i = 0; i < S.options.length; i++) {
    if (S.options[i].group_id === gid) {
      rows.push({ id: S.options[i].id, name_ko: S.options[i].name_ko, name_id: S.options[i].name_id,
        price_delta: num(S.options[i].price_delta) });
    }
  }
  S.form = {
    groupId: gid, itemId: g.menu_item_id, name_ko: g.name_ko, name_id: g.name_id,
    required: !!g.required, min_select: num(g.min_select), max_select: num(g.max_select), optRows: rows,
    sort_order: num(g.sort_order)
  };
  S.sheet = { type: 'groupEdit' };
  render();
}
function groupSave() {
  var f = S.form;
  if (!f.name_ko && !f.name_id) { showToast(t('mn.needName')); return; }
  var gid = f.groupId || uuid();
  var grp = {
    id: gid, menu_item_id: f.itemId, name_ko: f.name_ko || f.name_id, name_id: f.name_id || f.name_ko,
    required: !!f.required, min_select: num(f.min_select), max_select: num(f.max_select) || 1,
    sort_order: f.sort_order || (maxSort(S.groups) + 1)
  };
  var jobs = [dbPut('option_groups', grp)];
  var rowIds = [];
  for (var i = 0; i < f.optRows.length; i++) {
    var r = f.optRows[i];
    if (!r.name_ko && !r.name_id) { continue; }
    var oid = r.id || uuid();
    rowIds.push(oid);
    jobs.push(dbPut('options', {
      id: oid, group_id: gid, name_ko: r.name_ko || r.name_id, name_id: r.name_id || r.name_ko,
      price_delta: num(r.price_delta), sort_order: i + 1, active: true
    }));
  }
  /* 지운 옵션 비활성 */
  for (var j = 0; j < S.options.length; j++) {
    if (S.options[j].group_id === gid) {
      var keep = false;
      for (var k = 0; k < rowIds.length; k++) { if (rowIds[k] === S.options[j].id) { keep = true; } }
      if (!keep) { var oo = S.options[j]; oo.active = false; jobs.push(dbPut('options', oo)); }
    }
  }
  Promise.all(jobs).then(loadCatalog).then(function () {
    openMenuEdit(f.itemId);
    showToast(t('mn.saved'));
  });
}
function groupDelete(gid) {
  var jobs = [];
  for (var i = 0; i < S.options.length; i++) {
    if (S.options[i].group_id === gid) { var o = S.options[i]; o.active = false; jobs.push(dbPut('options', o)); }
  }
  for (var j = 0; j < S.groups.length; j++) {
    if (S.groups[j].id === gid) {
      var g = S.groups[j]; g.active = false;
      jobs.push(dbDel('option_groups', gid));
    }
  }
  Promise.all(jobs).then(loadCatalog).then(function () {
    openMenuEdit(S.form.itemId);
  });
}
