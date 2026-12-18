/* 메뉴 · 옵션 그룹 관리 */
'use strict';

/* ---------- 메뉴 ---------- */
function openMenuEdit(id) {
  var it = id ? itemById(id) : null;
  S.form = {
    name_ko: it ? it.name_ko : '', name_id: it ? it.name_id : '',
    price: it ? num(it.price) : 0,
    category_id: it ? it.category_id : (S.categories.length ? S.categories[0].id : ''),
    sold_out: it ? !!it.sold_out : false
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
      price: num(f.price), sold_out: !!f.sold_out, active: true,
      sort_order: S.items.length + 1, created_at: Date.now(), updated_at: Date.now()
    };
  } else {
    it = itemById(sh.itemId);
    if (!it) { return; }
    var before = { price: it.price };
    it.category_id = f.category_id; it.name_ko = f.name_ko || f.name_id; it.name_id = f.name_id || f.name_ko;
    it.price = num(f.price); it.sold_out = !!f.sold_out; it.updated_at = Date.now();
    if (num(before.price) !== num(it.price)) {
      audit('price_change', it.id, before, { price: it.price });
    }
  }
  dbPut('menu_items', it).then(loadCatalog).then(function () {
    S.sheet = null; render(); showToast(t('mn.saved'));
  });
}
function menuDelete(id) {
  var it = itemById(id);
  if (!it) { return; }
  it.active = false; it.updated_at = Date.now();
  dbPut('menu_items', it).then(loadCatalog).then(function () {
    S.sheet = null; render(); showToast(t('mn.deleted'));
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
    required: !!g.required, min_select: num(g.min_select), max_select: num(g.max_select), optRows: rows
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
    sort_order: S.groups.length + 1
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
