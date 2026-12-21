/* 테이블 선택 화면 */
'use strict';

/* ------------------------------------------------------------
   10) 테이블 선택
   ------------------------------------------------------------ */
function renderTables() {
  var st = S.settings, o, busy = 0, ti, n, h = '';
  var tables = tableList(st);
  for (ti = 0; ti < tables.length; ti++) { if (S.tableOrders[tables[ti]]) { busy++; } }
  h += '<div id="tablesWrap">';
  if (STORAGE === 'ls') {
    h += '<div class="banner warn" style="margin:10px 16px 0">' + esc(t('misc.lsWarn')) + '</div>';
  } else if (STORAGE === 'mem') {
    h += '<div class="banner warn" style="margin:10px 16px 0">' + esc(t('misc.memWarn')) + '</div>';
  }
  h += '<div class="sumline"><span>' + esc(t('tables.sum', { t: tables.length, b: busy, e: tables.length - busy })) + '</span>' +
    '<span class="tiny muted delhint">' + esc(t('tables.delHint')) + '</span></div>';

  /* 테이블: 번호는 항상 1..N 연속. 개별 삭제 버튼은 없고 하단 - 테이블로 맨 뒤 1개만 줄인다 */
  h += '<div class="grid4">';
  for (ti = 0; ti < tables.length; ti++) {
    n = tables[ti];
    o = S.tableOrders[n];
    if (!o) {
      h += '<button class="tcard" data-act="openTable" data-n="' + n + '">' + qrTableMark(n) +
        '<span class="no">' + n + '</span><span class="st">' + esc(t('tables.empty')) + '</span></button>';
    } else {
      h += '<button class="tcard busy" data-act="openTable" data-n="' + n + '">' + qrTableMark(n) +
        '<span class="no">' + n + '</span>' +
        '<span class="st">' + minutesSince(o.opened_at) + ' ' + esc(t('common.min')) + '</span>' +
        '<span class="amt">' + fmtNum(o.grand_total) + '</span></button>';
    }
  }
  h += '</div>';

  if (S.takeawayOrders.length) {
    h += '<div class="sumline" style="padding-top:0">' + esc(t('order.take')) + '</div>';
    h += '<div class="chips" style="padding:0 16px 12px">';
    for (var i = 0; i < S.takeawayOrders.length; i++) {
      var to = S.takeawayOrders[i];
      h += '<button class="chip" data-act="openOrder" data-id="' + to.id + '">#' + to.order_no + ' · ' + fmtNum(to.grand_total) + '</button>';
    }
    h += '</div>';
  }
  h += '</div>';
  return h;
}

/* 테이블 삭제: 항상 맨 뒤(마지막 번호 N번) 1개만 줄인다. 빈 테이블일 때만, 1개 남으면 막는다 */
function deleteLastTable() {
  var st = S.settings;
  var list = tableList(st);
  var n = list[list.length - 1];
  if (list.length <= 1) { showToast(t('tables.delLast')); return Promise.resolve(); }
  if (S.tableOrders[n]) { showToast(t('tables.delBusy', { n: n })); return Promise.resolve(); }
  askConfirm(t('tables.delTitle'), t('tables.delMsg', { n: n }), t('common.del'), function () {
    var next = [];
    for (var j = 0; j < list.length - 1; j++) { next.push(list[j]); }
    st.table_numbers = next;
    st.table_count = next.length;
    st.updated_at = Date.now();
    dbPut('settings', st).then(function () {
      return audit('table_delete', 'table-' + n, { table_no: n }, null);
    }).then(function () { return refreshTables(); }).then(function () {
      showToast(t('tables.delDone', { n: n }));
    });
  });
  return Promise.resolve();
}

/* QR 요청이 기다리는 테이블 표시 */
function qrTableMark(n) {
  var c = qrPendingOfTable(n);
  return c ? '<span class="qrmark">📱 ' + c + '</span>' : '';
}
