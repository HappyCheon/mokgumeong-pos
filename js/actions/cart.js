/* 장바구니 · 옵션 담기 · 주문 취소 */
'use strict';

/* ---------- 개별 동작 ---------- */
function vibrate() { if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} } }

function addItemToCart(id) {
  if (!S.order) { return; }
  var it = itemById(id);
  if (!it) { return; }
  if (it.sold_out) { vibrate(); showToast(t('order.sold') + ': ' + itemName(it)); return; }
  var gl = groupsOf(id);
  var hasOpts = false;
  for (var i = 0; i < gl.length; i++) { if (gl[i].opts.length) { hasOpts = true; } }
  if (hasOpts) { openOptionSheet(id, null); return; }
  var line = pushLine({ menu_item_id: id, name_ko: it.name_ko, name_id: it.name_id,
    unit_price: num(it.price), qty: 1, opts: [], note: '', line_discount: 0 });
  openCartOnAdd(line ? line.id : null);
  saveOrder(); render(); focusNewCartLine();
}

function optPick(gid, oid, maxn) {
  var sh = S.sheet;
  if (!sh || !sh.sel) { return; }
  if (!sh.sel[gid]) { sh.sel[gid] = []; }
  var arr = sh.sel[gid], idx = -1;
  for (var i = 0; i < arr.length; i++) { if (arr[i] === oid) { idx = i; } }
  if (idx >= 0) {
    arr.splice(idx, 1);
  } else {
    if (maxn <= 1) { sh.sel[gid] = [oid]; }
    else if (arr.length < maxn) { arr.push(oid); }
    else { showToast(t('opt.max', { n: maxn })); }
  }
  render();
}

function optAddToCart() {
  var sh = S.sheet, it = itemById(sh.itemId);
  var chk = optCheck();
  if (!chk.ok) { showToast(chk.msg); return; }
  var opts = selectedOptionObjects();
  var unit = num(it.price);
  for (var i = 0; i < opts.length; i++) { unit += num(opts[i].price_delta); }
  if (sh.lineId) {
    var ln = lineById(sh.lineId);
    if (ln && lineIsSent(ln)) {
      /* 주방에 이미 보낸 줄: 주방에 알릴 변경으로 남긴다 */
      var before = kSnap(ln), oldQty = num(ln.qty);
      var sameKind = kSameSnap(before, kSnap({ name_ko: ln.name_ko, name_id: ln.name_id, opts: opts, note: sh.memo || '' }, 0));
      if (sameKind && sh.qty > oldQty) {
        /* 같은 메뉴를 더 시킴 → 늘어난 만큼 새 줄(전송 전)로 */
        var add = pushLine({ menu_item_id: ln.menu_item_id, name_ko: ln.name_ko, name_id: ln.name_id,
          unit_price: ln.unit_price, qty: sh.qty - oldQty, opts: opts, note: sh.memo || '', line_discount: 0 });
        openCartOnAdd(add ? add.id : null);
      } else if (sameKind && sh.qty < oldQty) {
        audit('void_item', S.order.id, { name: ln.name_ko, qty: oldQty - sh.qty, total: lineUnitTotal(ln) * (oldQty - sh.qty) }, null);
        kitchenNoteCancel(ln, oldQty - sh.qty);
        ln.qty = sh.qty;
        openCartOnAdd(ln.id);
      } else if (!sameKind) {
        ln.opts = opts; ln.qty = sh.qty; ln.note = sh.memo || ''; ln.unit_price = num(it.price);
        kitchenNoteChange(ln, before);
        openCartOnAdd(ln.id);
      }
    } else if (ln) {
      ln.opts = opts; ln.qty = sh.qty; ln.note = sh.memo || ''; ln.unit_price = num(it.price);
      openCartOnAdd(sh.lineId);
    }
  } else {
    var line = pushLine({ menu_item_id: sh.itemId, name_ko: it.name_ko, name_id: it.name_id,
      unit_price: num(it.price), qty: sh.qty, opts: opts, note: sh.memo || '', line_discount: 0 });
    openCartOnAdd(line ? line.id : null);
  }
  S.sheet = null;
  saveOrder(); render(); focusNewCartLine();
  vibrate();
}

function removeLine(id) {
  for (var i = 0; i < S.lines.length; i++) {
    if (S.lines[i].id === id) { S.lines.splice(i, 1); break; }
  }
}

function voidOrder() {
  if (!S.order) { return; }
  requirePerm('order.void', function (approver) {
    askConfirm(t('order.voidTitle'), t('order.voidMsg'), t('common.yes'), function () {
      var now = Date.now();
      var ticket = kitchenVoidAll(now);   /* 주방에 보낸 메뉴가 있으면 취소 전표 */
      S.order.status = 'voided';
      S.order.closed_at = now;
      audit('void_order', S.order.id, null, null, { by: approver.id });
      for (var i = 0; i < S.lines.length; i++) { S.lines[i].status = 'voided'; S.lines[i].void_reason = 'void_order'; }
      dbPut('orders', S.order).then(replaceLines).then(function () {
        showToast(t('order.voidDone'));
        return goTables();
      }).then(function () {
        if (ticket) { S.sheet = { type: 'kitchenVoid', text: ticket }; render(); }
      });
    });
  });
}
