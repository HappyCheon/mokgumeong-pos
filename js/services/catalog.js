/* 메뉴·직원 읽기 · 샘플 넣기 · 테이블 현황 */
'use strict';

/* ============================================================
   19) 저장소 동작
   ============================================================ */
function loadCatalog() {
  return Promise.all([
    dbAll('categories'), dbAll('menu_items'), dbAll('option_groups'), dbAll('options'), dbAll('staff')
  ]).then(function (r) {
    S.categories = r[0].sort(function (a, b) { return num(a.sort_order) - num(b.sort_order); });
    S.items = r[1].sort(function (a, b) { return num(a.sort_order) - num(b.sort_order); });
    S.groups = r[2].sort(function (a, b) { return num(a.sort_order) - num(b.sort_order); });
    S.options = r[3].sort(function (a, b) { return num(a.sort_order) - num(b.sort_order); });
    S.staffList = r[4];
    if (S.staff) {
      for (var i = 0; i < S.staffList.length; i++) {
        if (S.staffList[i].id === S.staff.id) { S.staff = S.staffList[i]; }
      }
    }
  });
}

function seedAll() {
  var st = defaultSettings();
  var sd = sampleData();
  var jobs = [dbPut('settings', st)];
  var i;
  for (i = 0; i < sd.categories.length; i++) { jobs.push(dbPut('categories', sd.categories[i])); }
  for (i = 0; i < sd.items.length; i++) { jobs.push(dbPut('menu_items', sd.items[i])); }
  for (i = 0; i < sd.groups.length; i++) { jobs.push(dbPut('option_groups', sd.groups[i])); }
  for (i = 0; i < sd.options.length; i++) { jobs.push(dbPut('options', sd.options[i])); }
  for (i = 0; i < sd.staff.length; i++) {
    var s = sd.staff[i];
    jobs.push(dbPut('staff', { id: s.id, name: s.name, role: s.role, pin_hash: pinHash(s.pin),
      discount_limit_bp: s.discount_limit_bp, active: true, failed_pin_count: 0, locked_until: 0 }));
  }
  return Promise.all(jobs).then(function () { return st; });
}

function refreshTables() {
  var bd = businessDateOf(Date.now(), S.settings.business_day_cutoff);
  return Promise.all([
    dbByIndex('orders', 'status', 'open'),
    dbByIndex('orders', 'business_date', bd)
  ]).then(function (r) {
    var open = r[0], today = r[1], i;
    S.tableOrders = {};
    S.takeawayOrders = [];
    for (i = 0; i < open.length; i++) {
      if (open[i].table_no) { S.tableOrders[open[i].table_no] = open[i]; }
      else { S.takeawayOrders.push(open[i]); }
    }
    var cnt = 0, tot = 0;
    for (i = 0; i < today.length; i++) {
      if (today[i].status === 'paid') { cnt++; tot += num(today[i].grand_total); }
    }
    S.todayStats = { count: cnt, total: tot };
  });
}
