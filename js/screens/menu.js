/* 메뉴 관리 화면 */
'use strict';

/* ------------------------------------------------------------
   15) 메뉴 관리
   S.menu = { cat: 'all' | 카테고리 id | 'stopped'(판매 중지 목록), q: 검색어 }
   - 목록은 한 번에 모두 보여 주고 스크롤한다.
   - 순서 화살표 · 원가는 메뉴를 고칠 수 있는 사람(사장)에게만 보인다.
   ------------------------------------------------------------ */
function menuQueryHit(it) {
  var q = String(S.menu.q || '').trim().toLowerCase();
  if (!q) { return true; }
  return String(it.name_ko || '').toLowerCase().indexOf(q) >= 0 || String(it.name_id || '').toLowerCase().indexOf(q) >= 0;
}
function menuFiltered() {
  var out = [], stopped = S.menu.cat === 'stopped';
  for (var i = 0; i < S.items.length; i++) {
    var it = S.items[i];
    if (stopped ? it.active !== false : it.active === false) { continue; }
    if (!stopped && S.menu.cat !== 'all' && it.category_id !== S.menu.cat) { continue; }
    if (!menuQueryHit(it)) { continue; }
    out.push(it);
  }
  return out;
}
function stoppedCount() {
  var n = 0;
  for (var i = 0; i < S.items.length; i++) { if (S.items[i].active === false) { n++; } }
  return n;
}
function renderMenu() {
  var h = '<div style="display:flex;flex-direction:column;flex:1;min-height:0">';
  h += '<div class="mnbar">';
  h += '<div class="tabs">';
  h += '<button class="tb' + (S.menu.cat === 'all' ? ' on' : '') + '" data-act="menuCat" data-id="all">' + esc(t('common.all')) + '</button>';
  for (var i = 0; i < S.categories.length; i++) {
    var c = S.categories[i];
    h += '<button class="tb' + (S.menu.cat === c.id ? ' on' : '') + (c.active === false ? ' dim' : '') + '" data-act="menuCat" data-id="' + esc(c.id) + '">' +
      esc(catName(c)) + (c.active === false ? ' · ' + esc(t('mn.catHidden')) : '') + '</button>';
  }
  var ns = stoppedCount();
  if (ns) {
    h += '<button class="tb' + (S.menu.cat === 'stopped' ? ' on' : '') + '" data-act="menuCat" data-id="stopped">' + esc(t('mn.stopped')) + ' ' + ns + '</button>';
  }
  h += '</div>';
  h += '<label class="msearch mnsearch"><span aria-hidden="true">⌕</span>' +
    '<input id="mnSearch" type="search" autocomplete="off" placeholder="' + esc(t('mn.search')) + '" value="' + esc(S.menu.q || '') + '"></label>';
  h += '</div>';
  h += '<div class="mlist" id="mnList">' + renderMenuList() + '</div></div>';
  return h;
}
function renderMenuList() {
  var h = '', list = menuFiltered(), owner = can(actor(), 'menu.manage');
  var stopped = S.menu.cat === 'stopped';
  var canMove = owner && !stopped && !String(S.menu.q || '').trim();
  for (var j = 0; j < list.length; j++) {
    var it = list[j];
    h += '<div class="mrow' + (it.sold_out ? ' soldrow' : '') + '">';
    if (canMove) {
      h += '<div class="mvbtns">' +
        '<button class="btn sm" data-act="menuMove" data-id="' + esc(it.id) + '" data-d="-1"' + (j === 0 ? ' disabled' : '') + ' aria-label="' + esc(t('mn.up')) + '">▲</button>' +
        '<button class="btn sm" data-act="menuMove" data-id="' + esc(it.id) + '" data-d="1"' + (j === list.length - 1 ? ' disabled' : '') + ' aria-label="' + esc(t('mn.down')) + '">▼</button></div>';
    }
    h += '<div class="nm">' + esc(itemName(it)) + '<div class="s">' + esc(itemSub(it)) + ' · ' + esc(catName(catOf(it.category_id))) +
      (it.qr_hidden ? ' · ' + esc(t('mn.qrHiddenTag')) : '') + '</div></div>';
    if (owner && num(it.cost) > 0) {
      h += '<div class="cost">' + esc(t('mn.costShort')) + ' ' + fmtNum(it.cost) +
        (num(it.price) > 0 ? ' · ' + Math.round(num(it.cost) / num(it.price) * 100) + '%' : '') + '</div>';
    }
    h += '<div class="p">' + fmtNum(it.price) + '</div>';
    if (stopped) {
      h += '<button class="btn sm" data-act="menuRestore" data-id="' + esc(it.id) + '">' + esc(t('mn.restore')) + '</button>';
    } else {
      h += '<button class="pill ' + (it.sold_out ? 'on' : 'off') + '" data-act="menuSoldout" data-id="' + esc(it.id) + '" title="' + esc(t('mn.soldoutHint')) + '">' +
        esc(it.sold_out ? t('mn.soldout') : t('mn.selling')) + '</button>';
      h += '<button class="btn sm" data-act="menuEdit" data-id="' + esc(it.id) + '">' + esc(t('common.edit')) + '</button>';
    }
    h += '</div>';
  }
  if (!list.length) { h += '<div class="empty">' + esc(t('common.none')) + '</div>'; }
  return h;
}
function catOf(id) {
  for (var i = 0; i < S.categories.length; i++) { if (S.categories[i].id === id) { return S.categories[i]; } }
  return null;
}
