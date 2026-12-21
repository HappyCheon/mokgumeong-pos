/* 영수증 글자 만들기 */
'use strict';

/* ------------------------------------------------------------
   4) 영수증 텍스트
   ------------------------------------------------------------ */
function receiptWidth() { return 32; }
function fit(s, n) {
  s = String(s === null || s === undefined ? '' : s);
  if (s.length > n) { return s.slice(0, n); }
  return s;
}
function twoCol(left, right, w) {
  w = w || receiptWidth();
  left = String(left === null || left === undefined ? '' : left);
  right = String(right === null || right === undefined ? '' : right);
  var sp = w - left.length - right.length;
  if (sp < 1) { left = fit(left, Math.max(0, w - right.length - 1)); sp = w - left.length - right.length; }
  return left + new Array(sp + 1).join(' ') + right;
}
function centered(s, w) {
  w = w || receiptWidth();
  s = fit(s, w);
  var sp = Math.floor((w - s.length) / 2);
  if (sp < 0) { sp = 0; }
  return new Array(sp + 1).join(' ') + s;
}
function sepLine(w) { return new Array((w || receiptWidth()) + 1).join('-'); }

/* ord: 주문, lines: 항목+옵션, pays: 결제, settings, staffName */
function receiptLines(ord, lines, pays, st, staffName) {
  var w = receiptWidth();
  var out = [];
  var rid = (st.receipt_language || 'id');
  var L = function (idKey) { var m = idLabels[rid] || idLabels.id; return m[idKey] || idLabels.id[idKey]; };

  var snFirst = (rid === 'ko') ? (st.store_name || st.store_name_id || '') : (st.store_name_id || st.store_name || '');
  var snSecond = (rid === 'ko') ? (st.store_name_id || '') : (st.store_name || '');
  out.push(centered(fit(String(snFirst).toUpperCase(), w), w));
  if (snSecond && snSecond !== snFirst) { out.push(centered(fit(snSecond, w), w)); }
  if (st.address) {
    var parts = String(st.address).match(/.{1,32}/g) || [];
    for (var a = 0; a < parts.length; a++) { out.push(centered(parts[a], w)); }
  }
  if (st.phone) { out.push(centered((rid === 'ko' ? '전화 ' : 'Tel ') + st.phone, w)); }
  if (st.tax_id) { out.push(centered('NPWP ' + st.tax_id, w)); }
  out.push(sepLine(w));

  var d = new Date(ord.opened_at || Date.now());
  out.push(twoCol('No ' + ord.order_no, (ord.table_no ? (rid === 'ko' ? '테이블 ' : 'Meja ') + ord.table_no : (rid === 'ko' ? '포장' : 'Bungkus')), w));
  out.push(twoCol(pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + hm(ord.opened_at),
    L('kasir') + ': ' + (staffName || '-'), w));
  out.push(sepLine(w));

  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i];
    if (ln.status === 'voided') { continue; }
    var nm = ln.name_id || ln.name_ko || '';
    if (rid === 'ko') { nm = ln.name_ko || ln.name_id; }
    var q = (ln.qty > 1 ? ln.qty + ' x ' : '    ');
    var ldisc = num(ln.line_discount);
    /* 줄 금액은 할인 전으로 적고, 할인은 아래 줄에 따로 (소계와 맞도록) */
    out.push(twoCol(fit(q + nm, w - 11), fmtNum(lineTotal(ln) + ldisc), w));
    var ops = ln.opts || [];
    for (var j = 0; j < ops.length; j++) {
      var onm = (rid === 'ko' ? (ops[j].name_ko || ops[j].name_id) : (ops[j].name_id || ops[j].name_ko));
      var extra = num(ops[j].price_delta);
      /* 추가 금액은 오른쪽에 따로 (길어도 잘리지 않게) */
      out.push(extra ? twoCol('    - ' + onm, '+' + fmtNum(extra), w) : '    - ' + fit(onm, w - 6));
    }
    if (ln.note) { out.push('    * ' + fit(receiptNote(ln.note, rid), w - 6)); }
    if (ldisc > 0) { out.push(twoCol('    ' + L('diskon'), '-' + fmtNum(ldisc), w)); }
  }
  out.push(sepLine(w));
  out.push(twoCol(L('subtotal'), fmtNum(ord.subtotal), w));
  if (num(ord.order_discount) > 0) { out.push(twoCol(L('diskon') + ' -', fmtNum(ord.order_discount), w)); }
  if (num(ord.service_total) > 0) {
    out.push(twoCol(L('service') + ' ' + (num(st.service_rate_bp) / 100) + '%', fmtNum(ord.service_total), w));
  }
  if (num(ord.tax_total) > 0) {
    out.push(twoCol(String(st.tax_label || 'PBJT') + ' ' + (num(st.tax_rate_bp) / 100) + '%' + (st.tax_inclusive ? ' (incl)' : ''), fmtNum(ord.tax_total), w));
  }
  if (num(ord.rounding_adj) !== 0) { out.push(twoCol(L('pembulatan'), (num(ord.rounding_adj) > 0 ? '+' : '') + fmtNum(ord.rounding_adj), w)); }
  out.push(twoCol(L('total'), fmtNum(ord.grand_total), w));
  out.push(sepLine(w));

  for (var p = 0; p < (pays || []).length; p++) {
    var pm = pays[p];
    if (pm.status === 'voided') { continue; }
    var lab = L(PAY_METHOD[pm.method] ? PAY_METHOD[pm.method].rcpt : 'kartu');
    var bk = paymentBank(pm);
    if (bk) { lab += ' ' + bk; }
    out.push(twoCol(L('bayar') + ': ' + lab, fmtNum(pm.amount), w));
    if (pm.method !== 'cash' && pm.approval_no) {
      out.push('  ' + (pm.method === 'qris' ? 'ref' : L('approval')) + ' ' + pm.approval_no);
    }
    if (pm.method === 'cash' && pm.note) {
      /* 받은 돈 · 거스름돈 (결제 기록에는 recv=… change=… 로 남아 있다) */
      var cm = /recv=(-?\d+)\s+change=(-?\d+)/.exec(pm.note);
      if (cm) {
        out.push(twoCol('  ' + L('diterima'), fmtNum(num(cm[1])), w));
        out.push(twoCol('  ' + L('kembali'), fmtNum(num(cm[2])), w));
      } else {
        out.push('  ' + fit(pm.note, w - 2));
      }
    }
  }
  out.push(sepLine(w));
  out.push(centered(st.receipt_footer || L('thanks'), w));
  return out;
}
var idLabels = {
  id: { kasir: 'Kasir', subtotal: 'Subtotal', service: 'Servis', pajak: 'Pajak', pembulatan: 'Pembulatan',
    total: 'TOTAL', diskon: 'Diskon', tunai: 'TUNAI', kartu: 'KARTU', qris: 'QRIS', ewallet: 'E-WALLET', approval: 'approval',
    bayar: 'Bayar', thanks: 'Terima kasih', diterima: 'Diterima', kembali: 'Kembali' },
  ko: { kasir: '직원', subtotal: '소계', service: '서비스', pajak: '세금', pembulatan: '반올림',
    total: '합계', diskon: '할인', tunai: '현금', kartu: '카드', qris: 'QRIS', ewallet: '전자지갑', approval: '승인',
    bayar: '결제', thanks: '감사합니다', diterima: '받은 돈', kembali: '거스름돈' },
  en: { kasir: 'Cashier', subtotal: 'Subtotal', service: 'Service', pajak: 'Tax', pembulatan: 'Rounding',
    total: 'TOTAL', diskon: 'Discount', tunai: 'CASH', kartu: 'CARD', qris: 'QRIS', ewallet: 'E-WALLET', approval: 'approval',
    bayar: 'Paid', thanks: 'Thank you', diterima: 'Received', kembali: 'Change' }
};
/* 메모 버튼 글자는 주방용으로 "인니어 / 한국어" 두 언어로 들어 있다. 영수증에는 영수증 언어 하나만 */
function receiptNote(note, rid) {
  var s = String(note || ''), lang = (rid === 'ko') ? 'ko' : 'id';
  for (var i = 1; i <= 4; i++) {
    var k = 'opt.chip' + i, bi = memoChipText(k), one = (I18N[lang] && I18N[lang][k]) || '';
    if (bi && one && bi !== one) { s = s.split(bi).join(one); }
  }
  return s;
}
function receiptText(lines) { return lines.join('\n'); }
