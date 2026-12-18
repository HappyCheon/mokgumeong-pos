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
      var ords = {}, paidIds = {}, i;
      var d = {
        sales_total: 0, order_count: 0, guest_count: 0, dinein_count: 0, takeaway_count: 0,
        sales_card: 0, card_count: 0, sales_cash: 0, cash_count: 0,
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
        if (p.method === 'cash') { d.sales_cash += num(p.amount); d.cash_count++; }
        else { d.sales_card += num(p.amount); d.card_count++; }
      }
      var qtyByKey = {}, nameOfKey = {};
      for (i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.status === 'voided') { continue; }
        if (!paidIds[it.order_id]) { continue; }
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
      'method', 'paid_amount', 'approval_no', 'staff_id'
    ]];
    for (i = 0; i < orders.length; i++) {
      var o = orders[i];
      if (!o.business_date || o.business_date < S.closing.data.range.from || o.business_date > S.closing.data.range.to) { continue; }
      var ps = byOrder[o.id] || [];
      if (!ps.length) {
        rows.push([o.order_no, o.business_date, o.closed_at ? new Date(o.closed_at).toISOString() : '',
          o.table_no || '', o.channel, num(o.guest_count), o.status, num(o.subtotal), num(o.discount_total),
          num(o.service_total), num(o.tax_total), num(o.rounding_adj), num(o.grand_total), '', '', '', o.staff_id || '']);
      }
      for (j = 0; j < ps.length; j++) {
        rows.push([o.order_no, o.business_date, new Date(ps[j].paid_at).toISOString(),
          o.table_no || '', o.channel, num(o.guest_count), o.status, num(o.subtotal), num(o.discount_total),
          num(o.service_total), num(o.tax_total), num(o.rounding_adj), num(o.grand_total),
          ps[j].method, num(ps[j].amount), ps[j].approval_no || '', ps[j].staff_id || '']);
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
  out.push(twoCol(t('cl.cardWord') + ' (' + d.card_count + ')', fmtNum(d.sales_card), w));
  out.push(twoCol(t('cl.cashWord') + ' (' + d.cash_count + ')', fmtNum(d.sales_cash), w));
  out.push(sepLine(w));
  out.push(twoCol(t('cl.tax'), fmtNum(d.tax_total), w));
  out.push(twoCol(t('cl.service'), fmtNum(d.service_total), w));
  out.push(twoCol(t('cl.disc'), fmtNum(d.discount_total), w));
  out.push(sepLine(w));
  out.push(twoCol(t('cl.terminal'), S.closing.terminal === '' ? '-' : fmtNum(S.closing.terminal), w));
  out.push(twoCol(t('cl.diff'), S.closing.terminal === '' ? '-' : fmtNum(num(S.closing.terminal) - num(d.sales_card)), w));
  out.push(twoCol(t('cl.float'), fmtNum(num(S.closing.float)), w));
  out.push(twoCol(t('cl.counted'), S.closing.counted === '' ? '-' : fmtNum(S.closing.counted), w));
  out.push(sepLine(w));
  out.push(centered(hm(Date.now()) + ' ' + (S.staff ? staffLabel(S.staff) : ''), w));
  return out.join('\n');
}
