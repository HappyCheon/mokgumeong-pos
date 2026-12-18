/* 모바일 장바구니 서랍 */
'use strict';

/* ============================================================
   26-b) 모바일 장바구니 서랍 (열기/닫기 · 스와이프 · 새 항목 보이기)
   ============================================================ */
function narrowScreen() { return window.innerWidth <= 900; }

function setCartOpen(open) {
  S.cartOpen = !!open;
  var app = document.getElementById('app');
  if (app) { if (open) { app.classList.add('cart-open'); } else { app.classList.remove('cart-open'); } }
  var pane = document.getElementById('cartPane');
  if (pane) { pane.style.transition = ''; pane.style.transform = ''; }
  var bk = document.getElementById('cartBk');
  if (bk) { bk.style.opacity = ''; }
}

/* 메뉴를 담으면 서랍을 열고 그 항목을 표시한다 */
function openCartOnAdd(lineId) {
  S.cartNew = lineId || null;
  S.cartOpen = true;
}

function focusNewCartLine() {
  if (!S.cartNew) { return; }
  var id = S.cartNew;
  var pane = document.getElementById('cartPane');
  if (!pane) { return; }
  var all = pane.querySelectorAll('.line'), el = null, i;
  for (i = 0; i < all.length; i++) {
    if (all[i].getAttribute('data-line') === id) { el = all[i]; break; }
  }
  if (el && el.scrollIntoView) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { }
    var list = pane.querySelector('.cart-list');
    if (list && el.offsetTop > 0 && el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight + 8;
    }
  }
  setTimeout(function () {
    var p2 = document.getElementById('cartPane');
    if (p2) {
      var xs = p2.querySelectorAll('.line.new');
      for (var k = 0; k < xs.length; k++) { xs[k].classList.remove('new'); }
    }
    if (S.cartNew === id) { S.cartNew = null; }
  }, 2400);
}

/* 손가락 스와이프: 오른쪽으로 밀면 닫힘, 오른쪽 가장자리에서 왼쪽으로 밀면 열림 */
var _cdrag = null;
var CD_POINTER = !!(window.PointerEvent);

function cdStart(ev) {
  if (!narrowScreen() || S.screen !== 'order' || !S.order) { return; }
  var t0 = CD_POINTER ? ev : (ev.touches && ev.touches[0]);
  if (!t0) { return; }
  if (CD_POINTER && ev.isPrimary === false) { return; }
  if (CD_POINTER && ev.pointerType === 'mouse' && ev.buttons !== 1) { return; }
  var pane = document.getElementById('cartPane');
  if (!pane) { return; }
  var inPane = pane.contains(ev.target);
  var nearEdge = t0.clientX >= (window.innerWidth - 32);
  if (S.cartOpen ? !inPane : !nearEdge) { return; }
  _cdrag = {
    x0: t0.clientX, y0: t0.clientY, dx: 0, dir: null, open0: !!S.cartOpen,
    pane: pane, bk: document.getElementById('cartBk'), w: pane.offsetWidth || 300
  };
}

function cdMove(ev) {
  if (!_cdrag) { return; }
  var t = CD_POINTER ? ev : (ev.touches && ev.touches[0]);
  if (!t) { _cdrag = null; return; }
  var dx = t.clientX - _cdrag.x0, dy = t.clientY - _cdrag.y0;
  if (!_cdrag.dir) {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { return; }
    if (Math.abs(dx) <= Math.abs(dy)) { _cdrag = null; return; }
    if ((_cdrag.open0 && dx < 0) || (!_cdrag.open0 && dx > 0)) { _cdrag = null; return; }
    _cdrag.dir = 'x';
  }
  if (ev.cancelable) { ev.preventDefault(); }
  _cdrag.dx = dx;
  var w = _cdrag.w, tx, op;
  if (_cdrag.open0) { tx = Math.max(0, dx); op = Math.max(0, 1 - tx / w); }
  else { tx = Math.max(0, w + dx); op = Math.min(1, Math.max(0, (-dx) / w)); }
  _cdrag.pane.style.transition = 'none';
  _cdrag.pane.style.transform = 'translateX(' + tx + 'px)';
  if (_cdrag.bk) { _cdrag.bk.style.opacity = String(op); }
}

function cdEnd() {
  if (!_cdrag) { return; }
  var d = _cdrag;
  _cdrag = null;
  if (d.pane) { d.pane.style.transition = ''; }
  if (d.bk) { d.bk.style.opacity = ''; }
  if (d.dir !== 'x') { d.pane.style.transform = ''; return; }
  if (d.open0) { setCartOpen(d.dx < d.w * 0.33); }
  else { setCartOpen((-d.dx) > d.w * 0.22); }
}

if (CD_POINTER) {
  document.addEventListener('pointerdown', cdStart, { passive: true });
  document.addEventListener('pointermove', cdMove, { passive: false });
  document.addEventListener('pointerup', cdEnd, { passive: true });
  document.addEventListener('pointercancel', cdEnd, { passive: true });
} else {
  document.addEventListener('touchstart', cdStart, { passive: true });
  document.addEventListener('touchmove', cdMove, { passive: false });
  document.addEventListener('touchend', cdEnd, { passive: true });
  document.addEventListener('touchcancel', cdEnd, { passive: true });
}
