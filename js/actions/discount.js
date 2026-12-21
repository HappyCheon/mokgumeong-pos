/* 할인 */
'use strict';

/* ---------- 할인 ---------- */
function openDiscountSheet(lineId) {
  var cur = S.order.discount || null;
  if (lineId) {
    /* 줄 할인: 그 줄에 이미 있는 할인(금액)으로 채운다 */
    var ln = lineById(lineId);
    cur = (ln && num(ln.line_discount) > 0) ? { type: 'amount', value: num(ln.line_discount), reason: ln.discount_reason || '' } : null;
  }
  S.sheet = {
    type: 'discount', lineId: lineId || null, target: lineId ? 'line' : 'order',
    mode: cur && cur.type === 'percent' ? 'percent' : 'fixed',
    value: '', reason: cur ? reasonKeyOf(cur.reason || '') : '', existing: !!cur
  };
  if (cur) { S.sheet.value = String(cur.type === 'percent' ? (num(cur.value) / 100) : num(cur.value)); }
  render();
}
function discKeyPress(k) {
  var sh = S.sheet;
  if (!sh) { return; }
  if (k === 'clear') { sh.value = ''; render(); return; }
  if (k === '⌫') { sh.value = sh.value.slice(0, sh.value.length - 1); render(); return; }
  var nv = String(sh.value || '') + k;
  nv = nv.replace(/^0+(?=\d)/, '');
  if (nv.length > (sh.mode === 'percent' ? 3 : 9)) { return; }
  sh.value = nv;
  render();
}
function applyDiscount() {
  var sh = S.sheet;
  if (!sh.value || num(sh.value) <= 0) { showToast(t('disc.needValue')); return; }
  if (!sh.reason) { showToast(t('disc.needReason')); return; }
  var base = sh.target === 'line' ? lineGrossOf(sh.lineId) : S.totals.subtotal;
  var value = sh.mode === 'percent' ? num(sh.value) * 100 : num(sh.value);
  var pctBp = sh.mode === 'percent' ? value : Math.round(num(sh.value) / Math.max(1, base) * 10000);
  var amt = discountAmount({ type: sh.mode === 'percent' ? 'percent' : 'amount', value: value }, base);
  var limit = num(S.settings.discount_limit_bp);
  var apply = function (approver) {
    if (sh.target === 'line') {
      var ln = lineById(sh.lineId);
      if (ln) { ln.line_discount = amt; ln.discount_reason = sh.reason; }
    } else {
      S.order.discount = { type: sh.mode === 'percent' ? 'percent' : 'amount', value: value, reason: sh.reason };
    }
    var drow = {
      id: uuid(), order_id: S.order.id, order_item_id: sh.target === 'line' ? sh.lineId : null,
      type: sh.mode === 'percent' ? 'percent' : 'amount', value: value, amount: amt,
      reason: sh.reason, approved_by: approver ? approver.id : (S.staff ? S.staff.id : ''), created_at: Date.now()
    };
    dbPut('discounts', drow);
    audit('discount', S.order.id, null, drow);
    if (pctBp > limit) { audit('discount_over', S.order.id, null, drow); }
    S.sheet = null;
    saveOrder(); render();
    showToast(t('disc.done'));
  };
  if (pctBp > limit) {
    requirePerm('discount.overLimit', apply, { title: t('disc.limit') });
  } else {
    apply();
  }
}
function removeDiscount() {
  var sh = S.sheet;
  if (sh && sh.target === 'line' && sh.lineId) {
    var ln = lineById(sh.lineId);
    if (ln) { ln.line_discount = 0; ln.discount_reason = ''; }
  } else if (S.order) { S.order.discount = null; }
  S.sheet = null;
  saveOrder(); render();
}
