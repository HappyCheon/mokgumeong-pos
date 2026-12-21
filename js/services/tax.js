/* 세무 신고용 매출 자료 (PBJT · Bapenda Surabaya)

   원칙: 결제가 끝난 매출은 모두 들어간다. 빼거나 줄이는 기능은 없다 (이중 장부 금지).
   - 들어가는 것: 영수증별 날짜 · 번호 · 시각 · 금액(소계 · 할인 · 서비스 · 과세표준 DPP · PBJT · 반올림 · 합계) · 결제 수단.
     취소(BATAL)된 주문도 줄은 남기고 합계에서만 뺀다 (취소가 있었다는 사실이 보이게).
   - 들어가지 않는 것: 직원 · PIN · 감사 기록 · 매입 · 원가 같은 내부 자료.
   - 결제가 안 끝난 주문은 아직 매출이 아니므로 빠진다. 화면에 건수를 보여 준다. */
'use strict';

/* 월 고르기: 0 = 이번 달, 1 = 지난달, 2 = 두 달 전 */
function taxMonthRange(back) {
  var bd = parseYmd(todayBizDate());
  var first = new Date(bd.getFullYear(), bd.getMonth() - num(back), 1);
  var last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  var to = ymd(last) > ymd(bd) ? ymd(bd) : ymd(last);
  return { from: ymd(first), to: to, label: first.getFullYear() + '-' + pad2(first.getMonth() + 1), back: num(back) };
}

function loadTaxData(range) {
  return Promise.all([dbAll('orders'), dbAll('payments')]).then(function (res) { return taxDataFrom(res[0], res[1], range); });
}
/* 계산만 (원격 열람 화면도 같이 쓴다). 주문에 pay_text 가 있으면(클라우드 세무 뷰) 그것을 결제 칸에 쓴다 */
function taxDataFrom(orders, pays, range) {
    var byOrder = {}, i;
    for (i = 0; i < pays.length; i++) {
      var p = pays[i];
      if (p.status === 'voided') { continue; }
      (byOrder[p.order_id] = byOrder[p.order_id] || []).push(p);
    }
    var d = { range: range, rows: [], days: {}, sum: taxZero(), voided: 0, open: 0 };
    orders.sort(function (a, b) { return String(a.order_no).localeCompare(String(b.order_no)); });
    for (i = 0; i < orders.length; i++) {
      var o = orders[i];
      if (!o.business_date || o.business_date < range.from || o.business_date > range.to) { continue; }
      if (o.status !== 'paid' && o.status !== 'voided') { d.open++; continue; }
      var ps = byOrder[o.id] || [], pm = o.pay_text ? [o.pay_text] : [];
      for (var j = 0; j < ps.length; j++) {
        var bk = paymentBank(ps[j]);
        pm.push(ps[j].method + (bk ? ' ' + bk : '') + ' ' + num(ps[j].amount));
      }
      var row = {
        date: o.business_date, no: o.order_no, time: hm(o.closed_at || o.updated_at || o.created_at),
        status: o.status === 'paid' ? 'LUNAS' : 'BATAL', channel: o.channel === 'takeaway' ? 'bungkus' : ('meja ' + (o.table_no || '')),
        subtotal: num(o.subtotal), discount: num(o.discount_total), service: num(o.service_total),
        dpp: num(o.grand_total) - num(o.tax_total) - num(o.rounding_adj), tax: num(o.tax_total),
        rounding: num(o.rounding_adj), total: num(o.grand_total), pay: pm.join(' / ')
      };
      d.rows.push(row);
      if (row.status === 'LUNAS') {
        taxAdd(d.sum, row);
        taxAdd(d.days[row.date] = d.days[row.date] || taxZero(), row);
      } else { d.voided++; }
    }
    return d;
}
function taxZero() { return { n: 0, subtotal: 0, discount: 0, service: 0, dpp: 0, tax: 0, rounding: 0, total: 0 }; }
function taxAdd(s, r) {
  s.n++; s.subtotal += r.subtotal; s.discount += r.discount; s.service += r.service;
  s.dpp += r.dpp; s.tax += r.tax; s.rounding += r.rounding; s.total += r.total;
}

/* CSV: 영수증별 줄 + 빈 줄 + 날짜별 합계 + 월 합계 (인도네시아어 머리글) */
function taxCsvText(d, settings) {
  var st = settings || S.settings;
  var rows = [
    ['LAPORAN PENJUALAN (PBJT)', st.store_name_id || st.store_name, 'NPWPD/NPWP: ' + (st.tax_id || '-'), d.range.from + ' s/d ' + d.range.to],
    ['Tarif ' + (st.tax_label || 'PBJT') + ' ' + (num(st.tax_rate_bp) / 100) + '%' + (st.tax_inclusive ? ' (termasuk harga)' : ''), 'Dibuat ' + new Date().toISOString()],
    [],
    ['tanggal', 'no_struk', 'jam', 'status', 'meja', 'subtotal', 'diskon', 'servis', 'dpp', 'pajak', 'pembulatan', 'total', 'pembayaran']
  ];
  for (var i = 0; i < d.rows.length; i++) {
    var r = d.rows[i];
    rows.push([r.date, r.no, r.time, r.status, r.channel, r.subtotal, r.discount, r.service, r.dpp, r.tax, r.rounding, r.total, r.pay]);
  }
  rows.push([]);
  rows.push(['REKAP HARIAN (hanya LUNAS)']);
  rows.push(['tanggal', 'jumlah_struk', 'subtotal', 'diskon', 'servis', 'dpp', 'pajak', 'pembulatan', 'total']);
  var keys = Object.keys(d.days).sort();
  for (var k = 0; k < keys.length; k++) {
    var s = d.days[keys[k]];
    rows.push([keys[k], s.n, s.subtotal, s.discount, s.service, s.dpp, s.tax, s.rounding, s.total]);
  }
  var m = d.sum;
  rows.push(['TOTAL', m.n, m.subtotal, m.discount, m.service, m.dpp, m.tax, m.rounding, m.total]);
  rows.push([]);
  rows.push(['struk BATAL (tidak dihitung)', d.voided]);
  return '\ufeff' + csvOfRows(rows);
}
function taxExport() {
  if (!can(actor(), 'tax.export')) { showToast(t('auth.denied')); return Promise.resolve(); }
  var range = taxMonthRange(S.backup.taxBack);
  return loadTaxData(range).then(function (d) {
    var name = 'pbjt-penjualan-' + range.label + '.csv';
    downloadText(name, taxCsvText(d), 'text/csv;charset=utf-8');
    return audit('tax_export', range.label, null, { from: range.from, to: range.to, receipts: d.sum.n, tax: d.sum.tax, total: d.sum.total });
  }).then(function () { showToast(t('bk.taxDone')); });
}
