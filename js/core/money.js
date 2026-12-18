/* 금액 계산 (소계 · 할인 · 서비스 · 세금 · 반올림) */
'use strict';

/* ------------------------------------------------------------
   3) 금액 계산  (설계 초안 5.4와 같은 순서)
   ------------------------------------------------------------ */
function roundTo(v, rule) {
  v = num(v);
  if (rule === '100') { return Math.round(v / 100) * 100; }
  if (rule === '500') { return Math.round(v / 500) * 500; }
  return Math.round(v);
}
function lineOptSum(line) {
  var s = 0, arr = line.opts || [];
  for (var i = 0; i < arr.length; i++) { s += num(arr[i].price_delta); }
  return s;
}
function lineUnitTotal(line) { return num(line.unit_price) + lineOptSum(line); }
function lineTotal(line) {
  if (line.status === 'voided') { return 0; }
  return lineUnitTotal(line) * num(line.qty) - num(line.line_discount);
}
function discountAmount(disc, base) {
  if (!disc) { return 0; }
  var v = num(disc.value);
  var amt = (disc.type === 'percent') ? Math.round(base * v / 10000) : v;
  if (amt < 0) { amt = 0; }
  if (amt > base) { amt = base; }
  return amt;
}

/* items: 장바구니 줄 배열, orderDisc: {type,value} 또는 null, settings */
function computeTotals(items, orderDisc, settings) {
  var subtotal = 0, i;
  for (i = 0; i < items.length; i++) { subtotal += lineTotal(items[i]); }
  var od = orderDisc ? discountAmount(orderDisc, subtotal) : 0;
  var discounted = subtotal - od;
  var svcBp = num(settings.service_rate_bp);
  var taxBp = num(settings.tax_rate_bp);
  var service = Math.round(discounted * svcBp / 10000);
  var taxBase = settings.service_taxable ? (discounted + service) : discounted;
  var tax, total;
  if (settings.tax_inclusive) {
    tax = Math.round(taxBase * taxBp / (10000 + taxBp));
    total = taxBase;
  } else {
    tax = Math.round(taxBase * taxBp / 10000);
    total = discounted + service + tax;
  }
  var grand = roundTo(total, settings.rounding);
  return {
    subtotal: subtotal,
    order_discount: od,
    discounted: discounted,
    service_total: service,
    tax_base: taxBase,
    tax_total: tax,
    total_before_round: total,
    rounding_adj: grand - total,
    grand_total: grand
  };
}

function paidTotalOf(payments) {
  var s = 0;
  for (var i = 0; i < (payments || []).length; i++) {
    if (payments[i].status !== 'voided') { s += num(payments[i].amount); }
  }
  return s;
}
