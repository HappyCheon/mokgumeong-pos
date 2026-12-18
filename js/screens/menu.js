/* 메뉴 관리 화면 */
'use strict';

/* ------------------------------------------------------------
   15) 메뉴 관리
   ------------------------------------------------------------ */
function menuFiltered() {
  var out = [];
  for (var i = 0; i < S.items.length; i++) {
    var it = S.items[i];
    if (it.active === false) { continue; }
    if (S.menu.cat !== 'all' && it.category_id !== S.menu.cat) { continue; }
    out.push(it);
  }
  return out;
}
function renderMenu() {
  var h = '<div style="display:flex;flex-direction:column;flex:1;min-height:0">';
  h += '<div class="tabs" style="padding:10px 16px 0">';
  h += '<button class="tb' + (S.menu.cat === 'all' ? ' on' : '') + '" data-act="menuCat" data-id="all">' + esc(t('common.all')) + '</button>';
  for (var i = 0; i < S.categories.length; i++) {
    var c = S.categories[i];
    if (c.active === false) { continue; }
    h += '<button class="tb' + (S.menu.cat === c.id ? ' on' : '') + '" data-act="menuCat" data-id="' + esc(c.id) + '">' + esc(catName(c)) + '</button>';
  }
  h += '</div>';
  h += '<div class="mlist">';
  var list = menuFiltered();
  var start = S.menu.page * 8;
  for (var j = start; j < Math.min(list.length, start + 8); j++) {
    var it = list[j];
    h += '<div class="mrow">';
    h += '<div class="nm">' + esc(itemName(it)) + '<div class="s">' + esc(itemSub(it)) + ' · ' + esc(catName(catOf(it.category_id))) + '</div></div>';
    h += '<div class="p">' + fmtNum(it.price) + '</div>';
    h += '<button class="pill ' + (it.sold_out ? 'on' : 'off') + '" data-act="menuSoldout" data-id="' + esc(it.id) + '">' + esc(t('mn.soldout')) + '</button>';
    h += '<button class="btn sm" data-act="menuEdit" data-id="' + esc(it.id) + '">' + esc(t('common.edit')) + '</button>';
    h += '</div>';
  }
  if (!list.length) { h += '<div class="empty">' + esc(t('common.none')) + '</div>'; }
  h += '</div></div>';
  return h;
}
function catOf(id) {
  for (var i = 0; i < S.categories.length; i++) { if (S.categories[i].id === id) { return S.categories[i]; } }
  return null;
}
