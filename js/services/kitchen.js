/* 주방 전표 · 주방에 알릴 변경 (취소 · 바뀜)

   - 주방 전표는 화면 언어와 상관없이 "인도네시아어 / 한국어" 를 같이 쓴다.
   - 이미 주방에 보낸 메뉴를 줄이거나 · 지우거나 · 옵션/메모를 바꾸면
     order.kitchen_changes 에 적어 두고, 다음 주방 전송 때 "BATAL / 취소", "UBAH / 변경" 으로 함께 보낸다.
*/
'use strict';

/* "Soju / 소주" (둘이 같거나 한쪽만 있으면 하나만) */
function kBi(id, ko) {
  id = String(id || ''); ko = String(ko || '');
  if (!id) { return ko; }
  if (!ko || id === ko) { return id; }
  return id + ' / ' + ko;
}
/* 메모 버튼 글자: 주방이 읽도록 두 언어로 넣는다 */
function memoChipText(k) {
  return kBi(I18N.id && I18N.id[k], I18N.ko && I18N.ko[k]);
}

/* 줄의 지금 모습 (변경 기록용) */
function kSnap(ln, qty) {
  var ops = [], src = ln.opts || [];
  for (var i = 0; i < src.length; i++) { ops.push({ name_ko: src[i].name_ko, name_id: src[i].name_id }); }
  return { qty: qty === undefined ? num(ln.qty) : qty, name_ko: ln.name_ko, name_id: ln.name_id, opts: ops, note: ln.note || '' };
}
function kSnapText(sn, out) {
  out.push(sn.qty + ' x ' + kBi(sn.name_id, sn.name_ko));
  for (var j = 0; j < (sn.opts || []).length; j++) { out.push('   - ' + kBi(sn.opts[j].name_id, sn.opts[j].name_ko)); }
  if (sn.note) { out.push('   * ' + sn.note); }
}
function kSameSnap(a, b) {
  if (!a || !b || (a.note || '') !== (b.note || '') || a.opts.length !== b.opts.length) { return false; }
  for (var i = 0; i < a.opts.length; i++) { if (a.opts[i].name_ko !== b.opts[i].name_ko) { return false; } }
  return true;
}

function kitchenPendingChanges() {
  var out = [], ch = (S.order && S.order.kitchen_changes) || [];
  for (var i = 0; i < ch.length; i++) { if (!ch[i].sent_at) { out.push(ch[i]); } }
  return out;
}
/* 보낸 줄에서 qty 개를 뺐다 (같은 줄의 아직 안 보낸 취소가 있으면 합친다) */
function kitchenNoteCancel(ln, qty) {
  if (!S.order || !lineIsSent(ln) || qty <= 0) { return; }
  var pend = kitchenPendingChanges();
  for (var i = 0; i < pend.length; i++) {
    if (pend[i].kind === 'cancel' && pend[i].line_id === ln.id) { pend[i].item.qty += qty; pend[i].at = Date.now(); return; }
  }
  if (!S.order.kitchen_changes) { S.order.kitchen_changes = []; }
  S.order.kitchen_changes.push({ id: uuid(), at: Date.now(), kind: 'cancel', line_id: ln.id, item: kSnap(ln, qty), sent_at: null });
}
/* 보낸 줄의 옵션 · 메모 · 수량이 바뀌었다 (before → 지금) */
function kitchenNoteChange(ln, before) {
  if (!S.order || !lineIsSent(ln)) { return; }
  var after = kSnap(ln);
  if (kSameSnap(before, after) && before.qty === after.qty) { return; }
  if (!S.order.kitchen_changes) { S.order.kitchen_changes = []; }
  S.order.kitchen_changes.push({ id: uuid(), at: Date.now(), kind: 'change', line_id: ln.id, before: before, after: after, sent_at: null });
}

function kitchenUnsentCount() {
  var n = kitchenPendingChanges().length;
  for (var i = 0; i < S.lines.length; i++) {
    if (S.lines[i].status !== 'voided' && !lineIsSent(S.lines[i])) { n++; }
  }
  return n;
}
/* onlyNew: 아직 주방에 안 보낸 줄 + 아직 안 보낸 변경만 */
function kitchenTicketText(onlyNew) {
  var o = S.order, d = new Date(), out = [], i;
  out.push('== ' + (o.table_no ? kBi('MEJA ' + o.table_no, '테이블 ' + o.table_no) : kBi('BAWA PULANG', '포장')) + ' ==');
  out.push('#' + o.order_no + '  ' + hm(d));
  out.push('--------------------------');
  var newCnt = 0;
  for (i = 0; i < S.lines.length; i++) {
    var ln = S.lines[i];
    if (ln.status === 'voided') { continue; }
    if (onlyNew && lineIsSent(ln)) { continue; }
    kSnapText(kSnap(ln), out);
    newCnt++;
  }
  if (onlyNew) {
    var pend = kitchenPendingChanges(), cancels = [], changes = [];
    for (i = 0; i < pend.length; i++) { (pend[i].kind === 'cancel' ? cancels : changes).push(pend[i]); }
    if (cancels.length) {
      if (newCnt) { out.push(''); }
      out.push('** ' + kBi('BATAL', '취소') + ' **');
      for (i = 0; i < cancels.length; i++) { kSnapText(cancels[i].item, out); }
    }
    if (changes.length) {
      if (newCnt || cancels.length) { out.push(''); }
      out.push('** ' + kBi('UBAH', '변경') + ' **');
      for (i = 0; i < changes.length; i++) {
        if (i) { out.push(''); }
        kSnapText(changes[i].before, out);
        out.push('   ->');
        kSnapText(changes[i].after, out);
      }
    }
  }
  out.push('--------------------------');
  return out.join('\n');
}
/* 주방 전송: 새 줄과 변경을 보냄 표시. 보낸 개수 */
/* 주문 전체 취소: 주방에 이미 보낸 메뉴(+ 아직 안 보낸 한 줄 취소)를 모두 취소 전표로.
   보낼 것이 없으면 ''. 주문 기록에도 남긴다(kitchen_changes, 보낸 시각 = now) */
function kitchenVoidAll(now) {
  var o = S.order, items = [], i;
  if (!o) { return ''; }
  var pend = kitchenPendingChanges();
  for (i = 0; i < pend.length; i++) {
    if (pend[i].kind === 'cancel') { items.push(pend[i].item); }
    pend[i].sent_at = now;
  }
  if (!o.kitchen_changes) { o.kitchen_changes = []; }
  for (i = 0; i < S.lines.length; i++) {
    var ln = S.lines[i];
    if (ln.status === 'voided' || !lineIsSent(ln)) { continue; }
    var sn = kSnap(ln);
    items.push(sn);
    o.kitchen_changes.push({ id: uuid(), at: now, kind: 'cancel', line_id: ln.id, item: sn, sent_at: now });
  }
  if (!items.length) { return ''; }
  var d = new Date(now), out = [];
  out.push('== ' + (o.table_no ? kBi('MEJA ' + o.table_no, '테이블 ' + o.table_no) : kBi('BAWA PULANG', '포장')) + ' ==');
  out.push('#' + o.order_no + '  ' + hm(d));
  out.push('--------------------------');
  out.push('** ' + kBi('BATAL SEMUA', '전체 취소') + ' **');
  for (i = 0; i < items.length; i++) { kSnapText(items[i], out); }
  out.push('--------------------------');
  return out.join('\n');
}
function kitchenMarkSent(now) {
  var n = 0, i;
  for (i = 0; i < S.lines.length; i++) {
    if (S.lines[i].status !== 'voided' && !lineIsSent(S.lines[i])) { S.lines[i].printed_at = now; n++; }
  }
  var pend = kitchenPendingChanges();
  for (i = 0; i < pend.length; i++) { pend[i].sent_at = now; n++; }
  return n;
}
