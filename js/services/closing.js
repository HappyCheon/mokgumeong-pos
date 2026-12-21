/* 마감 집계 · CSV · 마감표 */
'use strict';

/* ============================================================
   24) 마감 · 매출
   ============================================================ */
function loadClosing() {
  var r = closingRange();
  return Promise.all([dbAll('orders'), dbAll('payments'), dbAll('order_items'), dbAll('audit_log'), dbAll('payment_intents')])
    .then(function (res) {
      var orders = res[0], payments = res[1], items = res[2], logs = res[3], intents = res[4];
      var inRange = function (d) { return d >= r.from && d <= r.to; };
      var ords = {}, paidIds = {}, reconMap = {}, i;
      var d = {
        sales_total: 0, order_count: 0, guest_count: 0, dinein_count: 0, takeaway_count: 0,
        sales_card: 0, card_count: 0, sales_cash: 0, cash_count: 0, sales_qris: 0, qris_count: 0, recon: [],
        tax_total: 0, service_total: 0, discount_total: 0, rounding_total: 0,
        avg_ticket: 0, void_count: 0, void_amount: 0, void_times: [], discount_over_count: 0,
        pending_count: 0, pending: [], top: [], range: r
      };
      for (i = 0; i < orders.length; i++) {
        var o = orders[i];
        ords[o.id] = o;
        if (!inRange(o.business_date)) { continue; }
        if (o.status === 'paid') {
          paidIds[o.id] = true;
          d.order_count++;
          d.sales_total += num(o.grand_total);
          d.guest_count += num(o.guest_count);
          d.tax_total += num(o.tax_total);
          d.service_total += num(o.service_total);
          d.discount_total += num(o.discount_total);
          d.rounding_total += num(o.rounding_adj);
          if (o.channel === 'takeaway') { d.takeaway_count++; } else { d.dinein_count++; }
        } else if (o.status === 'voided') {
          d.void_count++;
          d.void_amount += num(o.grand_total);
          d.void_times.push(hm(o.closed_at || o.updated_at));
        }
      }
      for (i = 0; i < payments.length; i++) {
        var p = payments[i];
        if (p.status === 'voided') { continue; }
        if (!paidIds[p.order_id]) { continue; }
        if (p.method === 'cash') { d.sales_cash += num(p.amount); d.cash_count++; continue; }
        if (p.method === 'qris') { d.sales_qris += num(p.amount); d.qris_count++; }
        else { d.sales_card += num(p.amount); d.card_count++; }
        reconAdd(reconMap, p.terminal_id || paymentBank(p) || '?', paymentBank(p), p.method === 'qris' ? 'qris' : 'card', num(p.amount));
      }
      d.recon = reconList(reconMap);
      var qtyByKey = {}, nameOfKey = {};
      for (i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.status === 'voided') { continue; }
        if (!paidIds[it.order_id]) { continue; }
        d.discount_total += num(it.line_discount);   /* 메뉴 한 줄 할인도 할인 합계에 (주문 할인은 위에서) */
        var mkey = it.menu_item_id || (it.name_ko || it.name_id || '?');
        qtyByKey[mkey] = (qtyByKey[mkey] || 0) + num(it.qty);
        nameOfKey[mkey] = { name_ko: it.name_ko || '', name_id: it.name_id || '' };
      }
      var arr = [];
      for (var k in qtyByKey) {
        if (qtyByKey.hasOwnProperty(k)) {
          arr.push({ name_ko: nameOfKey[k].name_ko, name_id: nameOfKey[k].name_id, qty: qtyByKey[k] });
        }
      }
      arr.sort(function (a, b) { return b.qty - a.qty; });
      d.top = arr.slice(0, 3);
      d.avg_ticket = d.order_count ? Math.round(d.sales_total / d.order_count) : 0;
      /* 단말로 보냈는데 결과가 기록되지 않은 건 */
      for (i = 0; i < intents.length; i++) {
        var it2 = intents[i];
        if (it2.status !== 'sent' && it2.status !== 'requested') { continue; }
        var po = ords[it2.order_id];
        if (!po || !inRange(po.business_date)) { continue; }
        d.pending_count++;
        d.pending.push({ order_no: po.order_no, amount: num(it2.amount), at: it2.sent_at });
      }
      for (i = 0; i < logs.length; i++) {
        var lg = logs[i];
        if (lg.action === 'discount_over' && inRange(businessDateOf(lg.at, S.settings.business_day_cutoff))) {
          d.discount_over_count++;
        }
      }
      return d;
    });
}
/* 단말 대조 줄: 은행 단말 × 수단(카드 · QRIS) */
function reconAdd(map, termId, bank, method, amt) {
  var key = termId + '|' + method;
  var r = map[key] || (map[key] = { key: key, terminal_id: termId, bank: bank || termId, method: method, ours: 0, n: 0 });
  r.ours += amt; r.n += (amt ? 1 : 0);
  return r;
}
/* 쓰는 단말은 기록이 없어도 줄을 보여 준다 (단말 전표에 금액이 있으면 바로 차액이 보이게) */
function reconList(map) {
  var out = [], used = {}, l = terminalsOf(), i, j, k;
  for (i = 0; i < l.length; i++) {
    var ms = l[i].methods || [];
    for (j = 0; j < ms.length; j++) {
      k = l[i].id + '|' + ms[j];
      if (l[i].active === false && !map[k]) { continue; }
      out.push(map[k] || reconAdd(map, l[i].id, l[i].bank, ms[j], 0));
      used[k] = true;
    }
  }
  for (k in map) { if (map.hasOwnProperty(k) && !used[k]) { out.push(map[k]); } }
  return out;
}
function reconRow(key) {
  var l = (S.closing.data && S.closing.data.recon) || [];
  for (var i = 0; i < l.length; i++) { if (l[i].key === key) { return l[i]; } }
  return null;
}
function reconRowName(r) { return r ? r.bank + ' ' + payMethodLabel(r.method) : ''; }
/* 입력한 단말 정산 금액 · 차액 (입력 전이면 null) */
function reconTheirs(r) { var v = S.closing.recon[r.key]; return (v === undefined || v === '') ? null : num(v); }
function reconDiff(r) { var v = reconTheirs(r); return v === null ? null : v - num(r.ours); }

function refreshClosing() {
  return loadClosing().then(function (d) { S.closing.data = d; render(); });
}

function closingCsvRows() {
  return Promise.all([dbAll('orders'), dbAll('payments')]).then(function (res) {
    var orders = res[0], pays = res[1], i, j;
    var byOrder = {};
    for (i = 0; i < pays.length; i++) {
      var p = pays[i];
      if (!byOrder[p.order_id]) { byOrder[p.order_id] = []; }
      byOrder[p.order_id].push(p);
    }
    var rows = [[
      'order_no', 'business_date', 'paid_at', 'table', 'channel', 'guests', 'status',
      'subtotal', 'discount', 'service', 'tax', 'rounding', 'grand_total',
      'method', 'bank', 'paid_amount', 'approval_no', 'staff_id'
    ]];
    for (i = 0; i < orders.length; i++) {
      var o = orders[i];
      if (!o.business_date || o.business_date < S.closing.data.range.from || o.business_date > S.closing.data.range.to) { continue; }
      var ps = byOrder[o.id] || [];
      if (!ps.length) {
        rows.push([o.order_no, o.business_date, o.closed_at ? new Date(o.closed_at).toISOString() : '',
          o.table_no || '', o.channel, num(o.guest_count), o.status, num(o.subtotal), num(o.discount_total),
          num(o.service_total), num(o.tax_total), num(o.rounding_adj), num(o.grand_total), '', '', '', '', o.staff_id || '']);
      }
      for (j = 0; j < ps.length; j++) {
        rows.push([o.order_no, o.business_date, new Date(ps[j].paid_at).toISOString(),
          o.table_no || '', o.channel, num(o.guest_count), o.status, num(o.subtotal), num(o.discount_total),
          num(o.service_total), num(o.tax_total), num(o.rounding_adj), num(o.grand_total),
          ps[j].method, paymentBank(ps[j]), num(ps[j].amount), ps[j].approval_no || '', ps[j].staff_id || '']);
      }
    }
    return rows;
  });
}

function downloadText(name, text, mime) {
  var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
}

function closingCsv() {
  closingCsvRows().then(function (rows) {
    var csv = '\ufeff' + csvOfRows(rows);
    downloadText('pos-' + S.closing.data.range.from + '_' + S.closing.data.range.to + '.csv', csv, 'text/csv;charset=utf-8');
    showToast(t('cl.csv'));
  });
}

function closingPrintText() {
  var d = S.closing.data, out = [], w = 32;
  out.push(centered(fit(storeName(), w), w));
  out.push(centered(d.range.from + ' ~ ' + d.range.to, w));
  out.push(sepLine(w));
  out.push(twoCol(t('cl.sales'), fmtNum(d.sales_total), w));
  out.push(twoCol(t('common.cnt'), String(d.order_count), w));
  out.push(twoCol(t('cl.avg'), fmtNum(d.avg_ticket), w));
  out.push(twoCol(t('cl.guests', { n: d.guest_count }), '', w));
  out.push(sepLine(w));
  out.push(twoCol(t('cl.cashWord') + ' (' + d.cash_count + ')', fmtNum(d.sales_cash), w));
  out.push(twoCol(t('cl.cardWord') + ' (' + d.card_count + ')', fmtNum(d.sales_card), w));
  out.push(twoCol('QRIS (' + d.qris_count + ')', fmtNum(d.sales_qris), w));
  out.push(sepLine(w));
  out.push(twoCol(t('cl.tax'), fmtNum(d.tax_total), w));
  out.push(twoCol(t('cl.service'), fmtNum(d.service_total), w));
  out.push(twoCol(t('cl.disc'), fmtNum(d.discount_total), w));
  out.push(sepLine(w));
  for (var ri = 0; ri < d.recon.length; ri++) {
    var rr = d.recon[ri], df = reconDiff(rr);
    if (!rr.ours && df === null) { continue; }   /* 쓰지 않은 단말 줄은 마감표에서 뺀다 */
    out.push(twoCol(reconRowName(rr) + ' (' + rr.n + ')', fmtNum(rr.ours), w));
    if (df !== null) {
      out.push(twoCol('  ' + t('cl.terminal'), fmtNum(reconTheirs(rr)), w));
      out.push(twoCol('  ' + t('cl.diff'), (df > 0 ? '+' : '') + fmtNum(df), w));
    }
  }
  out.push(twoCol(t('cl.float'), fmtNum(num(S.closing.float)), w));
  out.push(twoCol(t('cl.counted'), S.closing.counted === '' ? '-' : fmtNum(S.closing.counted), w));
  out.push(sepLine(w));
  out.push(centered(hm(Date.now()) + ' ' + (S.staff ? staffLabel(S.staff) : ''), w));
  return out.join('\n');
}
