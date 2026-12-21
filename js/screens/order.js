/* 주문 화면 */
'use strict';

/* ------------------------------------------------------------
   11) 주문 화면
   ------------------------------------------------------------ */
function itemById(id) {
  for (var i = 0; i < S.items.length; i++) { if (S.items[i].id === id) { return S.items[i]; } }
  return null;
}
function catName(c) {
  if (!c) { return ''; }
  return (LANG === 'id') ? (c.name_id || c.name_ko) : (c.name_ko || c.name_id);
}
function itemName(it) {
  if (!it) { return ''; }
  return (LANG === 'id') ? (it.name_id || it.name_ko) : (it.name_ko || it.name_id);
}
function itemSub(it) {
  if (!it) { return ''; }
  return (LANG === 'id') ? (it.name_ko || '') : (it.name_id || '');
}
function optName(o) {
  if (!o) { return ''; }
  return (LANG === 'id') ? (o.name_id || o.name_ko) : (o.name_ko || o.name_id);
}
function lineOptionText(line) {
  var a = [], ops = line.opts || [];
  for (var i = 0; i < ops.length; i++) {
    var nm = (LANG === 'id') ? (ops[i].name_id || ops[i].name_ko) : (ops[i].name_ko || ops[i].name_id);
    a.push(nm + (num(ops[i].price_delta) ? ' +' + fmtNum(ops[i].price_delta) : ''));
  }
  if (line.note) { a.push('*' + line.note); }
  return a.join(' · ');
}

/* 주문 화면에 나오는 메뉴: 판매 중지가 아니고, 카테고리를 숨기지 않은 것 */
function catById(id) {
  for (var i = 0; i < S.categories.length; i++) { if (S.categories[i].id === id) { return S.categories[i]; } }
  return null;
}
function itemOnSale(it) {
  if (!it || it.active === false) { return false; }
  var c = catById(it.category_id);
  return !(c && c.active === false);
}
/* 메모 빠른 버튼(소스 따로 · 맵게 …)을 이 메뉴에 보여 줄지: 카테고리 설정 (기본 보임) */
function itemMemoChips(it) {
  var c = it ? catById(it.category_id) : null;
  return !(c && c.memo_chips === false);
}
/* 카테고리별 판매 중 메뉴 수 */
function catItemCount(catId) {
  var n = 0;
  for (var i = 0; i < S.items.length; i++) {
    if (!itemOnSale(S.items[i])) { continue; }
    if (catId === 'all' || S.items[i].category_id === catId) { n++; }
  }
  return n;
}
function itemHasOptions(id) {
  var gl = groupsOf(id);
  for (var i = 0; i < gl.length; i++) { if (gl[i].opts.length) { return true; } }
  return false;
}
/* 검색어: 한국어 · 인도네시아어 이름 어느 쪽이든 (검색 중에는 카테고리와 상관없이 전체에서 찾는다) */
function menuMatches(it) {
  var q = String(S.menuQuery || '').trim().toLowerCase();
  if (!q) { return S.activeCat === 'all' || it.category_id === S.activeCat; }
  return String(it.name_ko || '').toLowerCase().indexOf(q) >= 0 || String(it.name_id || '').toLowerCase().indexOf(q) >= 0;
}
function renderMenuGrid() {
  var h = '', n = 0;
  for (var i = 0; i < S.items.length; i++) {
    var it = S.items[i];
    if (!itemOnSale(it) || !menuMatches(it)) { continue; }
    n++;
    var tag = it.sold_out ? t('order.sold') : (itemHasOptions(it.id) ? t('opt.title') : '');
    h += '<button class="mcard' + (it.sold_out ? ' sold' : '') + '" data-act="addItem" data-id="' + esc(it.id) + '">' +
      '<div><div class="nm">' + esc(itemName(it)) + '</div><div class="en">' + esc(itemSub(it)) + '</div></div>' +
      '<div class="foot"><span class="price">' + fmtNum(it.price) + '</span><span class="tag">' + esc(tag) + '</span></div></button>';
  }
  if (!n) { h += '<div class="empty" style="grid-column:1/-1">' + esc(t('order.searchNone')) + '</div>'; }
  return h;
}

function renderOrder() {
  if (!S.order) { return '<div class="empty">…</div>'; }
  var h = '', i, it, c;
  var cats = [{ id: 'all', name_ko: t('common.all'), name_id: t('common.all') }];
  for (i = 0; i < S.categories.length; i++) {
    if (S.categories[i].active !== false) { cats.push(S.categories[i]); }
  }
  h += '<div id="orderWrap">';

  /* 좌측 카테고리 탭 */
  h += '<div class="rail" role="tablist" aria-label="' + esc(t('mn.cat')) + '">';
  for (i = 0; i < cats.length; i++) {
    c = cats[i];
    h += '<button class="tab' + (S.activeCat === c.id ? ' on' : '') + '" data-act="setCat" data-id="' + esc(c.id) + '">' +
      '<span>' + esc(catName(c)) + '</span><span class="cnt">' + catItemCount(c.id) + '</span></button>';
  }
  h += '</div>';

  /* 메뉴: 검색 + 격자 */
  h += '<div id="menuPane">';
  h += '<label class="msearch"><span aria-hidden="true">⌕</span>' +
    '<input id="menuSearch" type="search" autocomplete="off" placeholder="' + esc(t('order.searchPh')) + '" value="' + esc(S.menuQuery || '') + '">' +
    '<span class="kbd">F2</span></label>';
  h += '<div id="menuGrid">' + renderMenuGrid() + '</div></div>';

  /* 장바구니 */
  h += '<div id="cartPane">';
  h += '<div class="cart-grab"><i></i></div>';
  h += '<div class="cart-hd"><span class="grow">' + esc(t('order.cart')) + '</span>' +
    '<button class="btn sm" data-act="guestKeypad">' + esc(t('order.guests', { n: num(S.order.guest_count) })) + '</button>' +
    '<span class="small muted">' + S.lines.length + esc(t('common.ea')) + '</span>' +
    '<button class="btn sm cart-x" data-act="cartClose" aria-label="' + esc(t('common.close')) + '">›</button></div>';
  h += '<div class="cart-list">';
  if (!S.lines.length) {
    h += '<div class="empty" style="padding:24px 8px;font-size:16px;white-space:pre-line">' + esc(t('order.cartEmpty')) + '</div>';
  }
  for (i = 0; i < S.lines.length; i++) {
    var ln = S.lines[i];
    if (ln.status === 'voided') { continue; }
    var sent = lineIsSent(ln);
    h += '<div class="line' + (S.cartNew && ln.id === S.cartNew ? ' new' : '') + (sent ? ' sent' : '') + '" data-line="' + esc(ln.id) + '">' +
      '<div class="nm" data-act="lineOpen" data-id="' + esc(ln.id) + '">' +
      '<div class="t">' + (ln.source === 'qr' ? '<span class="qrtag">QR</span>' : '') + esc((LANG === 'id') ? (ln.name_id || ln.name_ko) : (ln.name_ko || ln.name_id)) + '</div>' +
      (lineOptionText(ln) ? '<div class="o">' + esc(lineOptionText(ln)) + '</div>' : '') +
      '<div class="ks ' + (sent ? 'snt' : 'uns') + '">' + esc(sent ? t('order.sentAt', { t: hm(ln.printed_at) }) : t('order.unsent')) + '</div>' +
      '</div>' +
      '<button class="qbtn' + (sent ? ' lk' : '') + '" data-act="lineDec" data-id="' + esc(ln.id) + '">−</button>' +
      '<div class="qn">' + ln.qty + '</div>' +
      '<button class="qbtn" data-act="lineInc" data-id="' + esc(ln.id) + '">+</button>' +
      '<div class="lt">' + fmtNum(lineTotal(ln)) + '</div>' +
      '</div>';
  }
  h += '</div>';
  h += renderSummary();
  h += '</div>'; /* cartPane */
  /* 모바일: 서랍 바깥(어두운 영역) 누르면 닫힘 + 닫혔을 때 장바구니 요약 버튼 */
  var fabTotal = S.totals ? num(S.totals.grand_total) : computeTotals(S.lines, S.order.discount || null, S.settings).grand_total;
  h += '<div id="cartBk" data-act="cartClose"></div>';
  h += '<button id="cartFab" data-act="cartOpen">🛒 ' + S.lines.length + esc(t('common.ea')) +
    ' · ' + money(fabTotal) + ' ›</button>';
  h += '<button id="cartEdge" data-act="cartOpen" aria-label="' + esc(t('order.cart')) + '"><span>🛒</span><span class="chev">‹</span></button>';
  h += '</div>'; /* orderWrap */
  return h;
}

function renderSummary() {
  var st = S.settings, T = S.totals || computeTotals(S.lines, S.order ? S.order.discount : null, st);
  var h = '<div class="summary">';
  h += '<div class="r"><span>' + esc(t('order.subtotal')) + '</span><span class="v">' + fmtNum(T.subtotal) + '</span></div>';
  if (S.order && S.order.discount && num(T.order_discount) > 0) {
    var dl = S.order.discount;
    h += '<div class="r"><span>' + esc(t('order.discount')) +
      (dl.type === 'percent' ? ' ' + (num(dl.value) / 100) + '%' : '') +
      (dl.reason ? ' · ' + esc(reasonLabel(dl.reason)) : '') + '</span><span class="v">-' + fmtNum(T.order_discount) + '</span></div>';
  }
  if (num(st.service_rate_bp) > 0 || T.service_total > 0) {
    h += '<div class="r"><span>' + esc(t('order.service', { p: num(st.service_rate_bp) / 100 })) + '</span><span class="v">' + fmtNum(T.service_total) + '</span></div>';
  }
  h += '<div class="r"><span>' + esc(t('order.tax', { l: st.tax_label || 'PBJT', p: num(st.tax_rate_bp) / 100 })) + (st.tax_inclusive ? ' (' + esc(t('common.incl')) + ')' : '') + '</span><span class="v">' + fmtNum(T.tax_total) + '</span></div>';
  if (num(T.rounding_adj) !== 0) {
    h += '<div class="r"><span>' + esc(t('order.round')) + '</span><span class="v">' + (T.rounding_adj > 0 ? '+' : '') + fmtNum(T.rounding_adj) + '</span></div>';
  }
  h += '<div class="r total"><span>' + esc(t('order.total')) + '</span><span class="v">' + fmtNum(T.grand_total) + '</span></div>';
  if (st.krw_rate) {
    h += '<div class="r small muted"><span>' + esc(krwOf(T.grand_total, st.krw_rate)) + '</span><span></span></div>';
  }
  h += '</div>';
  return h;
}
