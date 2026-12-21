/* 주문 만들기 · 읽기 · 저장 */
'use strict';

/* ---------- 주문 ---------- */
function nextOrderNo() {
  var bd = businessDateOf(Date.now(), S.settings.business_day_cutoff);
  var key = 'order_seq:' + bd;
  return dbGet('counters', key).then(function (c) {
    var n = c ? num(c.value) : 0;
    n = n + 1;
    return dbPut('counters', { key: key, value: n }).then(function () { return bd + '-' + pad3(n); });
  });
}

function createOrder(channel, tableNo) {
  return nextOrderNo().then(function (no) {
    var now = Date.now();
    var o = {
      id: uuid(), order_no: no,
      business_date: businessDateOf(now, S.settings.business_day_cutoff),
      table_no: tableNo || null, channel: channel || 'dinein', guest_count: 2,
      status: 'open', subtotal: 0, discount_total: 0, service_total: 0, tax_total: 0,
      rounding_adj: 0, grand_total: 0, discount: null, note: '',
      opened_at: now, closed_at: null, device_id: S.settings.device_id,
      staff_id: S.staff ? S.staff.id : '', updated_at: now
    };
    return dbPut('orders', o).then(function () {
      S.order = o; S.lines = []; S.paidTotal = 0; S.payments = [];
      S.savedMsg = t('order.saved') + ' ✓';
      recompute(); S.screen = 'order'; S.activeCat = 'all'; S.cartOpen = false;   /* 빈 주문: 휴대폰에서 서랍이 메뉴를 가리지 않게 */
      render();
      return refreshTables();
    });
  });
}

/* 다시 불러온 옵션 순서: 저장한 순서(sort_order), 예전 기록은 메뉴의 옵션 그룹 순서 */
function optRowOrder(a, b) {
  if (a.sort_order !== undefined && b.sort_order !== undefined) { return num(a.sort_order) - num(b.sort_order); }
  return optCatalogRank(a.option_id) - optCatalogRank(b.option_id);
}
function optCatalogRank(oid) {
  var o = null, i;
  for (i = 0; i < S.options.length; i++) { if (S.options[i].id === oid) { o = S.options[i]; } }
  if (!o) { return 9999; }
  for (i = 0; i < S.groups.length; i++) { if (S.groups[i].id === o.group_id) { return num(S.groups[i].sort_order) * 100 + num(o.sort_order); } }
  return 9999;
}
function loadOrder(id) {
  return dbGet('orders', id).then(function (o) {
    S.order = o;
    return dbByIndex('order_items', 'order_id', id);
  }).then(function (rows) {
    rows.sort(function (a, b) { return num(a.sort_order) - num(b.sort_order); });
    var jobs = [], i;
    for (i = 0; i < rows.length; i++) { jobs.push(dbByIndex('order_item_options', 'order_item_id', rows[i].id)); }
    return Promise.all(jobs).then(function (optLists) {
      S.lines = [];
      for (var k = 0; k < rows.length; k++) {
        var r = rows[k], ops = [];
        optLists[k].sort(optRowOrder);
        for (var j = 0; j < optLists[k].length; j++) {
          var oo = optLists[k][j];
          ops.push({ option_id: oo.option_id, name_ko: oo.name_ko, name_id: oo.name_id, price_delta: num(oo.price_delta) });
        }
        S.lines.push({
          id: r.id, menu_item_id: r.menu_item_id, name_ko: r.name_ko, name_id: r.name_id,
          unit_price: num(r.unit_price_snapshot), qty: num(r.qty), opts: ops,
          line_discount: num(r.line_discount), note: r.note || '', status: r.status || 'ordered',
          sort_order: num(r.sort_order), printed_at: r.printed_at || null, source: r.source || null
        });
      }
      recompute();
      return dbByIndex('payments', 'order_id', id);
    });
  }).then(function (pays) {
    S.payments = pays;
    S.paidTotal = paidTotalOf(pays);
  });
}

/* 메뉴를 하나도 안 담고 나간 주문은 지운다 (테이블을 잘못 눌렀을 때 "사용 중"으로 남지 않게).
   방금 받은 주문 번호가 마지막 번호면 번호도 되돌려 빈 번호가 생기지 않게 한다. */
function discardEmptyOrder() {
  var o = S.order;
  if (!o || o.status !== 'open') { return Promise.resolve(false); }
  for (var i = 0; i < S.lines.length; i++) { if (S.lines[i].status !== 'voided') { return Promise.resolve(false); } }
  if ((S.payments && S.payments.length) || num(S.paidTotal) > 0) { return Promise.resolve(false); }
  var seq = parseInt(String(o.order_no || '').split('-').pop(), 10);
  var key = 'order_seq:' + o.business_date;
  return dbDel('orders', o.id).then(function () { return dbGet('counters', key); }).then(function (c) {
    if (c && seq && num(c.value) === seq) { return dbPut('counters', { key: key, value: seq - 1 }); }
  }).then(function () { return true; });
}

function replaceLines() {
  return dbByIndex('order_items', 'order_id', S.order.id).then(function (old) {
    var jobs = [];
    for (var i = 0; i < old.length; i++) {
      jobs.push(dbByIndex('order_item_options', 'order_item_id', old[i].id).then(function (os) {
        var j2 = [];
        for (var j = 0; j < os.length; j++) { j2.push(dbDel('order_item_options', os[j].id)); }
        return Promise.all(j2);
      }));
      jobs.push(dbDel('order_items', old[i].id));
    }
    return Promise.all(jobs);
  }).then(function () {
    var jobs = [];
    for (var i = 0; i < S.lines.length; i++) {
      var ln = S.lines[i];
      jobs.push(dbPut('order_items', {
        id: ln.id, order_id: S.order.id, menu_item_id: ln.menu_item_id,
        name_ko: ln.name_ko, name_id: ln.name_id, unit_price_snapshot: ln.unit_price,
        options_total: lineOptSum(ln), qty: ln.qty, line_discount: num(ln.line_discount),
        line_total: lineTotal(ln), note: ln.note || '', status: ln.status || 'ordered',
        void_reason: ln.void_reason || null, printed_at: ln.printed_at || null, source: ln.source || null,
        sort_order: i
      }));
      var ops = ln.opts || [];
      for (var j = 0; j < ops.length; j++) {
        jobs.push(dbPut('order_item_options', {
          id: uuid(), order_item_id: ln.id, option_id: ops[j].option_id,
          name_ko: ops[j].name_ko, name_id: ops[j].name_id, price_delta: num(ops[j].price_delta), qty: 1, sort_order: j
        }));
      }
    }
    return Promise.all(jobs);
  });
}

function saveOrder() {
  if (!S.order) { return Promise.resolve(); }
  recompute();
  S.order.updated_at = Date.now();
  S.savedMsg = t('order.saving');
  var el = document.getElementById('saveState');
  if (el) { el.textContent = S.savedMsg; }
  return dbPut('orders', S.order).then(replaceLines).then(function () {
    S.savedMsg = t('order.saved') + ' ✓';
    var el2 = document.getElementById('saveState');
    if (el2) { el2.textContent = S.savedMsg; }
  }).catch(function () {
    S.savedMsg = '⚠ ' + t('common.error');
    var el3 = document.getElementById('saveState');
    if (el3) { el3.textContent = S.savedMsg; }
  });
}

function pushLine(line) {
  line.id = line.id || uuid();
  line.status = line.status || 'ordered';
  line.line_discount = num(line.line_discount);
  /* 같은 메뉴 + 같은 옵션 + 같은 메모면 수량만 올린다 */
  for (var i = 0; i < S.lines.length; i++) {
    var a = S.lines[i];
    if (a.status === 'voided' || lineIsSent(a)) { continue; }   /* 주방에 보낸 줄에는 합치지 않는다 */
    if (a.menu_item_id === line.menu_item_id && !num(a.line_discount) && !num(line.line_discount) &&
      (a.note || '') === (line.note || '') && sameOptions(a.opts, line.opts)) {
      a.qty += num(line.qty);
      return a;
    }
  }
  S.lines.push(line);
  return line;
}
function sameOptions(a, b) {
  a = a || []; b = b || [];
  if (a.length !== b.length) { return false; }
  for (var i = 0; i < a.length; i++) { if (a[i].option_id !== b[i].option_id) { return false; } }
  return true;
}
function lineById(id) {
  for (var i = 0; i < S.lines.length; i++) { if (S.lines[i].id === id) { return S.lines[i]; } }
  return null;
}
/* 줄 할인 전 금액 (줄 할인의 기준) */
function lineGrossOf(id) {
  var ln = lineById(id);
  return ln ? lineUnitTotal(ln) * num(ln.qty) : 0;
}
function lineTotalOf(id) {
  var ln = lineById(id);
  return ln ? lineTotal(ln) : 0;
}
