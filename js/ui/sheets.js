/* 시트 (옵션 · 할인 · 현금 · 주방 전표 · 메뉴/직원 수정 · 관리 메뉴) */
'use strict';

/* ---------- 옵션 ---------- */
function groupsOf(itemId) {
  var out = [], i, j;
  for (i = 0; i < S.groups.length; i++) {
    if (S.groups[i].menu_item_id === itemId) {
      var g = S.groups[i];
      var opts = [];
      for (j = 0; j < S.options.length; j++) {
        if (S.options[j].group_id === g.id && S.options[j].active !== false) { opts.push(S.options[j]); }
      }
      out.push({ g: g, opts: opts });
    }
  }
  return out;
}
function optSelCount(sh, gid) { var a = sh.sel[gid]; return a ? a.length : 0; }
function optIsSelected(sh, gid, oid) {
  var a = sh.sel[gid];
  if (!a) { return false; }
  for (var i = 0; i < a.length; i++) { if (a[i] === oid) { return true; } }
  return false;
}
function sheetOptions() {
  var sh = S.sheet;
  var it = itemById(sh.itemId);
  if (!it) { return ''; }
  var gl = groupsOf(sh.itemId);
  var h = '<div class="ov"><div class="sheet">';
  h += sheetHead(itemName(it) + ' · ' + fmtNum(it.price));
  h += '<div class="sheet-bd">';
  for (var i = 0; i < gl.length; i++) {
    var g = gl[i].g, opts = gl[i].opts;
    var need = g.required ? Math.max(1, num(g.min_select)) : num(g.min_select);
    var maxn = num(g.max_select) || (g.required ? 1 : opts.length);
    h += '<div class="optgroup">';
    h += '<div class="gh">' + esc(LANG === 'id' ? (g.name_id || g.name_ko) : (g.name_ko || g.name_id)) +
      (g.required ? ' <span class="pill on" style="font-size:12px;padding:3px 8px">' + esc(t('opt.required')) + '</span>' : '') +
      (maxn > 1 ? ' <span class="tiny muted">' + esc(t('opt.max', { n: maxn })) + '</span>' : '') + '</div>';
    h += '<div class="optlist">';
    for (var j = 0; j < opts.length; j++) {
      var o = opts[j];
      var on = optIsSelected(sh, g.id, o.id);
      h += '<button class="opt' + (on ? ' on' : '') + '" data-act="optPick" data-g="' + esc(g.id) + '" data-o="' + esc(o.id) + '" data-max="' + maxn + '">' +
        '<span>' + esc(optName(o)) + '</span>' +
        (num(o.price_delta) ? '<span class="d">+' + fmtNum(o.price_delta) + '</span>' : '') + '</button>';
    }
    h += '</div></div>';
  }
  /* 수량 */
  var unit = num(it.price), sel = sh.sel;
  for (var gi = 0; gi < gl.length; gi++) {
    var gid = gl[gi].g.id, arr = sel[gid] || [];
    for (var k = 0; k < gl[gi].opts.length; k++) {
      for (var m = 0; m < arr.length; m++) {
        if (arr[m] === gl[gi].opts[k].id) { unit += num(gl[gi].opts[k].price_delta); }
      }
    }
  }
  h += '<div class="sep"></div>';
  h += '<div class="row"><div style="flex:1;font-weight:800">' + esc(t('common.qty')) + '</div>';
  h += '<button class="qbtn" data-act="optQty" data-d="-1">−</button>';
  h += '<div class="qn">' + sh.qty + '</div>';
  h += '<button class="qbtn" data-act="optQty" data-d="1">+</button></div>';
  /* 메모 */
  h += '<div class="kptitle" style="margin-top:12px">' + esc(t('opt.memo')) + '</div>';
  h += '<input class="inp txt" id="optMemo" data-bind="memo" value="' + esc(sh.memo || '') + '" placeholder="' + esc(t('opt.memoPh')) + '" style="width:100%">';
  h += '<div class="chips">';
  var chips = itemMemoChips(it) ? ['opt.chip1', 'opt.chip2', 'opt.chip3', 'opt.chip4'] : [];
  for (var c = 0; c < chips.length; c++) {
    /* 누르면 주방이 읽도록 "인도네시아어 / 한국어" 로 메모에 넣는다 */
    h += '<button class="chip" data-act="optMemoChip" data-v="' + esc(memoChipText(chips[c])) + '">' + esc(t(chips[c])) + '</button>';
  }
  h += '</div>';
  h += '</div>';
  /* footer */
  var valid = optCheck();
  var total = unit * sh.qty;
  /* 이미 담긴 줄을 고칠 때: 그 줄의 할인을 뺀 실제 금액으로 보여 준다 */
  var eln = sh.lineId ? lineById(sh.lineId) : null;
  if (eln && num(eln.line_discount) > 0) { total = Math.max(0, total - num(eln.line_discount)); }
  h += '<div class="sheet-ft">';
  if (sh.lineId) {
    h += '<button class="btn danger" data-act="lineDelete" data-id="' + esc(sh.lineId) + '">' + esc(t('opt.del')) + '</button>';
    h += '<button class="btn" data-act="lineDiscount" data-id="' + esc(sh.lineId) + '">' + esc(t('order.discount')) + '</button>';
  }
  h += '<div class="sp grow"></div>';
  h += '<button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button>';
  h += '<button class="btn main" data-act="optAdd"' + (valid.ok ? '' : ' disabled') + '>' +
    esc(t(sh.lineId ? 'opt.update' : 'opt.add')) + '&nbsp; ' + fmtNum(total) + '</button>';
  h += '</div>';
  if (!valid.ok) { h += '<div class="banner warn" style="margin:0 18px 12px">' + esc(valid.msg) + '</div>'; }
  h += '</div></div>';
  return h;
}
function optCheck() {
  var sh = S.sheet, gl = groupsOf(sh.itemId);
  for (var i = 0; i < gl.length; i++) {
    var g = gl[i].g;
    var n = optSelCount(sh, g.id);
    var min = g.required ? Math.max(1, num(g.min_select)) : num(g.min_select);
    var max = num(g.max_select) || (g.required ? 1 : 99);
    if (n < min) { return { ok: false, msg: t('opt.pick') + ' — ' + optName(g) }; }
    if (n > max) { return { ok: false, msg: t('opt.max', { n: max }) }; }
  }
  return { ok: true };
}
function optUnitPrice() {
  var sh = S.sheet, it = itemById(sh.itemId), unit = num(it.price);
  var gl = groupsOf(sh.itemId);
  for (var gi = 0; gi < gl.length; gi++) {
    var gid = gl[gi].g.id, arr = sh.sel[gid] || [];
    for (var k = 0; k < gl[gi].opts.length; k++) {
      for (var m = 0; m < arr.length; m++) {
        if (arr[m] === gl[gi].opts[k].id) { unit += num(gl[gi].opts[k].price_delta); }
      }
    }
  }
  return unit;
}
function selectedOptionObjects() {
  var sh = S.sheet, out = [];
  var gl = groupsOf(sh.itemId);
  for (var gi = 0; gi < gl.length; gi++) {
    var arr = sh.sel[gl[gi].g.id] || [];
    for (var k = 0; k < gl[gi].opts.length; k++) {
      for (var m = 0; m < arr.length; m++) {
        if (arr[m] === gl[gi].opts[k].id) {
          var o = gl[gi].opts[k];
          out.push({ option_id: o.id, name_ko: o.name_ko, name_id: o.name_id, price_delta: num(o.price_delta) });
        }
      }
    }
  }
  return out;
}

/* ---------- 할인 ---------- */
function sheetDiscount() {
  var sh = S.sheet, st = S.settings;
  var base = sh.target === 'line' ? lineGrossOf(sh.lineId) : (S.totals ? S.totals.subtotal : 0);
  var h = '<div class="ov"><div class="sheet" style="max-width:640px">';
  h += sheetHead(t('disc.title'));
  h += '<div class="sheet-bd">';
  h += '<div class="kptitle">' + esc(t('disc.target')) + '</div><div class="chips" style="margin-top:0">';
  h += '<button class="chip' + (sh.target === 'order' ? ' on' : '') + '" data-act="discTarget" data-v="order">' + esc(t('disc.orderAll')) + '</button>';
  h += '<button class="chip' + (sh.target === 'line' ? ' on' : '') + '" data-act="discTarget" data-v="line"' + (sh.lineId ? '' : ' disabled') + '>' + esc(t('disc.line')) + '</button>';
  h += '</div>';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('disc.mode')) + '</div><div class="chips" style="margin-top:0">';
  h += '<button class="chip' + (sh.mode === 'fixed' ? ' on' : '') + '" data-act="discMode" data-v="fixed">' + esc(t('disc.fixed')) + '</button>';
  h += '<button class="chip' + (sh.mode === 'percent' ? ' on' : '') + '" data-act="discMode" data-v="percent">' + esc(t('disc.percent')) + '</button>';
  h += '</div>';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('disc.reason')) + '</div>';
  h += '<div class="chips" style="margin-top:0">';
  var rs = ['disc.r1', 'disc.r2', 'disc.r3', 'disc.r4'];
  for (var r = 0; r < rs.length; r++) {
    var rk = reasonKeyOf(sh.reason);
    h += '<button class="chip' + (rk === rs[r] ? ' on' : '') + '" data-act="discReason" data-v="' + esc(rs[r]) + '">' + esc(t(rs[r])) + '</button>';
  }
  h += '</div>';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('disc.value')) + ' (max ' + fmtNum(base) + ')</div>';
  h += '<div class="kpv" style="min-height:64px;font-size:32px">' + (sh.mode === 'percent' ? esc(sh.value || '0') + '%' : esc(sh.value === '' ? '0' : fmtNum(sh.value))) + '</div>';
  h += '<div class="kp compact">';
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];
  for (var i = 0; i < keys.length; i++) {
    h += '<button data-act="discKey" data-k="' + keys[i] + '">' + keys[i] + '</button>';
  }
  h += '<button class="fn" data-act="discKey" data-k="clear">' + esc(t('common.clear')) + '</button>';
  h += '</div>';
  var amt = sh.mode === 'percent' ? Math.round(base * num(sh.value) / 10000) : num(sh.value);
  h += '<div class="banner" style="margin-top:10px">' + esc(t('order.discount')) + ': -' + fmtNum(amt) + '</div>';
  h += '</div>';
  h += '<div class="sheet-ft">';
  if (sh.existing) {
    h += '<button class="btn danger" data-act="discRemove">' + esc(t('disc.remove')) + '</button>';
  }
  h += '<div class="grow"></div>';
  h += '<button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button>';
  h += '<button class="btn main" data-act="discApply">' + esc(t('disc.apply')) + '</button>';
  h += '</div>';
  h += '</div></div>';
  return h;
}

/* ---------- 현금 ---------- */
function sheetCash() {
  var sh = S.sheet;
  var charge = num(S.pay.charge) > 0 ? Math.min(num(S.pay.charge), Math.max(0, num(S.order.grand_total) - num(S.paidTotal))) :
    Math.max(0, num(S.order.grand_total) - num(S.paidTotal));
  var recv = num(sh.recv);
  var change = recv - charge;
  var h = '<div class="ov"><div class="sheet" style="max-width:640px">';
  h += sheetHead(t('pay.cashTitle') + ' · ' + fmtNum(charge));
  h += '<div class="sheet-bd">';
  h += '<div class="kptitle">' + esc(t('pay.cashRecv')) + '</div>';
  h += '<div class="kpv">' + fmtNum(recv) + '</div>';
  h += '<div class="kp compact">';
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'];
  for (var i = 0; i < keys.length; i++) {
    h += '<button data-act="cashKey" data-k="' + keys[i] + '">' + keys[i] + '</button>';
  }
  h += '<button class="fn" data-act="cashKey" data-k="exact">' + esc(t('pay.exact')) + '</button>';
  h += '</div>';
  h += '<div class="banner ' + (change >= 0 ? 'ok' : 'warn') + '">' + esc(t('pay.change')) + ': <b>' + fmtNum(change) + '</b></div>';
  h += '</div>';
  h += '<div class="sheet-ft">';
  h += '<button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button>';
  h += '<div class="grow"></div>';
  h += '<button class="btn main" data-act="cashAccept"' + (change >= 0 ? '' : ' disabled') + '>' + esc(t('pay.cashOk')) + '</button>';
  h += '</div></div></div>';
  return h;
}

/* ---------- 주방 전표 ---------- */
/* kitchenUnsentCount · kitchenTicketText 는 services/kitchen.js */
function sheetKitchen() {
  var h = '<div class="ov"><div class="sheet" style="max-width:560px">';
  var nNew = kitchenUnsentCount();
  h += sheetHead(t('order.kitchenTitle') + (nNew ? ' · ' + t('order.kitchenNew', { n: nNew }) : ''));
  h += '<div class="sheet-bd">';
  if (!nNew) { h += '<div class="banner" style="margin-bottom:10px">' + esc(t('order.kitchenNone')) + '</div>'; }
  h += '<div class="rcpt">' + esc(kitchenTicketText(nNew > 0)) + '</div>' +
    '<div class="tiny muted" style="margin-top:10px">' + esc(t('order.kitchenNote')) + '</div></div>';
  h += '<div class="sheet-ft"><button class="btn" data-act="sheetClose">' + esc(t('common.close')) + '</button><div class="grow"></div>';
  if (nNew) { h += '<button class="btn main" data-act="kitchenSend">' + esc(t('order.kitchenSend')) + '</button>'; }
  h += '</div>';
  h += '</div></div>';
  return h;
}

/* 주문 전체 취소 후 나가는 취소 전표 */
function sheetKitchenVoid(sh) {
  var h = '<div class="ov"><div class="sheet" style="max-width:560px">';
  h += sheetHead(t('order.kitchenVoidTitle'));
  h += '<div class="sheet-bd"><div class="rcpt">' + esc(sh.text) + '</div>' +
    '<div class="tiny muted" style="margin-top:10px">' + esc(t('order.kitchenNote')) + '</div></div>';
  h += '<div class="sheet-ft"><button class="btn" data-act="kitchenVoidPrint">' + esc(t('rc.print')) + '</button><div class="grow"></div>';
  h += '<button class="btn main" data-act="sheetClose">' + esc(t('common.ok')) + '</button></div>';
  h += '</div></div>';
  return h;
}

/* ---------- 메뉴 수정 ---------- */
function sheetMenuEdit() {
  var sh = S.sheet, f = S.form;
  var isNew = !sh.itemId;
  var h = '<div class="ov"><div class="sheet" style="max-width:760px">';
  h += sheetHead(isNew ? t('mn.newItem') : t('mn.editItem'));
  h += '<div class="sheet-bd">';
  h += '<div class="kptitle">' + esc(t('mn.nameKo')) + '</div>';
  h += '<input class="inp txt" id="mn_name_ko" data-bind="name_ko" value="' + esc(f.name_ko || '') + '" style="width:100%">';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('mn.nameId')) + '</div>';
  h += '<input class="inp txt" id="mn_name_id" data-bind="name_id" value="' + esc(f.name_id || '') + '" style="width:100%">';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('mn.price')) + '</div>';
  h += '<button class="fieldval" style="width:100%;justify-content:flex-start" data-act="mnPriceKeypad">' + fmtNum(f.price || 0) + '</button>';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('mn.cat')) + '</div>';
  h += '<div class="chips" style="margin-top:0">';
  for (var i = 0; i < S.categories.length; i++) {
    var c = S.categories[i];
    if (c.active === false && f.category_id !== c.id) { continue; }
    h += '<button class="chip' + (f.category_id === c.id ? ' on' : '') + '" data-act="mnCat" data-id="' + esc(c.id) + '">' + esc(catName(c)) +
      (c.active === false ? ' · ' + esc(t('mn.catHidden')) : '') + '</button>';
  }
  h += '</div>';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('mn.cost')) + '</div>';
  h += '<button class="fieldval" style="width:100%;justify-content:flex-start" data-act="mnCostKeypad">' + fmtNum(f.cost || 0) +
    (num(f.cost) > 0 && num(f.price) > 0 ? '<span class="muted small" style="margin-left:12px">' + esc(t('mn.costRate')) + ' ' + Math.round(num(f.cost) / num(f.price) * 100) + '%</span>' : '') + '</button>';
  h += '<div class="tiny muted" style="margin-top:4px">' + esc(t('mn.costHint')) + '</div>';
  h += '<div class="row" style="margin-top:12px"><div class="grow">' + esc(t('mn.soldout')) + '</div>' +
    '<button class="sw ' + (f.sold_out ? 'on' : '') + '" data-act="mnSoldoutToggle">' + (f.sold_out ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="row" style="margin-top:8px"><div class="grow">' + esc(t('mn.qrHidden')) + '</div>' +
    '<button class="sw ' + (f.qr_hidden ? 'on' : '') + '" data-act="mnQrHidden">' + (f.qr_hidden ? 'ON' : 'OFF') + '</button></div>';

  if (!isNew) {
    h += '<div class="sep"></div>';
    h += '<div class="row"><div class="grow" style="font-weight:800">' + esc(t('mn.opts')) + '</div>' +
      '<button class="btn sm" data-act="grpAdd">' + esc(t('mn.addGroup')) + '</button></div>';
    var gl = groupsOf(sh.itemId);
    if (!gl.length) { h += '<div class="small muted" style="margin-top:8px">' + esc(t('mn.noOpt')) + '</div>'; }
    for (var g = 0; g < gl.length; g++) {
      var gg = gl[g].g;
      h += '<div class="mrow" style="margin-top:8px">' +
        '<div class="nm">' + esc(LANG === 'id' ? (gg.name_id || gg.name_ko) : (gg.name_ko || gg.name_id)) +
        (gg.required ? ' <span class="pill on" style="font-size:12px;padding:2px 8px">' + esc(t('mn.required')) + '</span>' : '') +
        '<div class="s">' + gl[g].opts.length + esc(t('common.ea')) + ' · ' + esc(t('mn.min')) + ' ' + num(gg.min_select) + ' / ' + esc(t('mn.max')) + ' ' + num(gg.max_select) + '</div></div>' +
        '<button class="btn sm" data-act="grpEdit" data-id="' + esc(gg.id) + '">' + esc(t('common.edit')) + '</button></div>';
    }
  }
  h += '</div>';
  h += '<div class="sheet-ft">';
  h += '<button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button>';
  h += '<div class="grow"></div>';
  if (!isNew) { h += '<button class="btn danger" data-act="mnDelete" data-id="' + esc(sh.itemId) + '">' + esc(t('mn.delOk')) + '</button>'; }
  h += '<button class="btn main" data-act="mnSave">' + esc(t('common.save')) + '</button>';
  h += '</div></div></div>';
  return h;
}

/* ---------- 카테고리 관리 ---------- */
function sheetCatManage() {
  var rows = S.form.cats;
  var h = '<div class="ov"><div class="sheet" style="max-width:900px">';
  h += sheetHead(t('mn.cats'));
  h += '<div class="sheet-bd">';
  h += '<div class="tiny muted" style="margin-bottom:10px;white-space:pre-line">' + esc(t('mn.catHint')) + '</div>';
  h += '<div class="catrow cathd"><span></span><span>' + esc(t('mn.nameKo')) + '</span><span>' + esc(t('mn.nameId')) + '</span>' +
    '<span>' + esc(t('mn.catShow')) + '</span><span>' + esc(t('mn.catMemo')) + '</span><span></span></div>';
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    h += '<div class="catrow' + (r.active ? '' : ' off') + '">';
    h += '<div class="mvbtns"><button class="btn sm" data-act="catMove" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + esc(t('mn.up')) + '">▲</button>' +
      '<button class="btn sm" data-act="catMove" data-i="' + i + '" data-d="1"' + (i === rows.length - 1 ? ' disabled' : '') + ' aria-label="' + esc(t('mn.down')) + '">▼</button></div>';
    h += '<input class="inp txt" data-bind="cko_' + i + '" value="' + esc(r.name_ko) + '" aria-label="' + esc(t('mn.nameKo')) + '">';
    h += '<input class="inp txt" data-bind="cid_' + i + '" value="' + esc(r.name_id) + '" aria-label="' + esc(t('mn.nameId')) + '">';
    h += '<button class="sw ' + (r.active ? 'on' : '') + '" data-act="catActive" data-i="' + i + '">' + esc(r.active ? t('mn.catShown') : t('mn.catHidden')) + '</button>';
    h += '<button class="sw memo ' + (r.memo_chips ? 'on' : '') + '" data-label="' + esc(t('mn.catMemo')) + '" data-act="catMemo" data-i="' + i + '">' + (r.memo_chips ? 'ON' : 'OFF') + '</button>';
    h += '<span class="tiny muted">' + (r.id ? esc(t('mn.count', { n: catItemTotal(r.id) })) : esc(t('mn.catNew'))) + '</span>';
    h += '</div>';
  }
  h += '<button class="btn sm" style="margin-top:10px" data-act="catAdd">' + esc(t('mn.catAdd')) + '</button>';
  h += '</div>';
  h += '<div class="sheet-ft"><button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button>' +
    '<div class="grow"></div><button class="btn main" data-act="catSave">' + esc(t('common.save')) + '</button></div>';
  h += '</div></div>';
  return h;
}

/* ---------- 직원 수정 ---------- */
function sheetStaffEdit() {
  var sh = S.sheet, f = S.form;
  var h = '<div class="ov"><div class="sheet" style="max-width:560px">';
  h += sheetHead(sh.staffId ? t('st.editStaff') : t('st.newStaff'));
  h += '<div class="sheet-bd">';
  h += '<div class="kptitle">' + esc(t('st.name')) + '</div>';
  h += '<input class="inp txt" id="stf_name" data-bind="name" value="' + esc(f.name || '') + '" style="width:100%">';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('st.role')) + '</div><div class="chips" style="margin-top:0">';
  h += '<button class="chip' + (f.role === 'owner' ? ' on' : '') + '" data-act="stfRole" data-v="owner">' + esc(t('st.owner')) + '</button>';
  h += '<button class="chip' + (f.role === 'manager' ? ' on' : '') + '" data-act="stfRole" data-v="manager">' + esc(t('st.manager')) + '</button>';
  h += '<button class="chip' + (f.role === 'staff' ? ' on' : '') + '" data-act="stfRole" data-v="staff">' + esc(t('st.staff')) + '</button>';
  h += '</div>';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('st.pin')) + '</div>';
  h += '<button class="fieldval" style="width:100%;justify-content:flex-start;letter-spacing:4px" data-act="stfPinKeypad">' + esc(dots(f.pin_len || 0)) + '</button>';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('st.limit')) + '</div>';
  h += '<button class="fieldval" style="width:100%;justify-content:flex-start" data-act="stfLimitKeypad">' + (num(f.discount_limit_bp) / 100) + '%</button>';
  h += '</div>';
  h += '<div class="sheet-ft"><button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button>' +
    '<div class="grow"></div><button class="btn main" data-act="stfSave">' + esc(t('common.save')) + '</button></div>';
  h += '</div></div>';
  return h;
}

/* ---------- 첫 실행 안내 ---------- */
function sheetWelcome() {
  var h = '<div class="ov center"><div class="sheet" style="max-width:640px">';
  h += '<div class="sheet-hd"><div class="h">' + esc(t('test.badge')) + ' · ' + esc(t('app.title')) + '</div></div>';
  h += '<div class="sheet-bd">';
  h += '<div style="font-size:19px;line-height:1.55">';
  h += '<div>' + esc(t('wel.sample')) + ': <b>' + esc(storeName()) + '</b></div>';
  h += esc(t('misc.testInfo'));
  if (S.settings && S.settings.test_mode) { h += '<div style="margin-top:10px">' + esc(testPinHint()) + '</div>'; }
  h += '<div style="margin-top:10px" class="small muted">' + esc(t('wel.tip')) + '</div>';
  h += '</div></div>';
  h += '<div class="sheet-ft"><button class="btn main" data-act="welcomeStart">' + esc(t('wel.start')) + '</button></div>';
  h += '</div></div>';
  return h;
}

/* ---------- 관리 메뉴 ---------- */
function sheetAdmin() {
  var s = S.staff || { name: '-', role: 'staff' };
  var h = '<div class="ov"><div class="sheet" style="max-width:560px">';
  h += sheetHead(t('app.title') + ' · ' + staffLabel(s) + ' (' + roleLabel(s.role) + ')');
  h += '<div class="sheet-bd">';
  var items = [
    ['adminClosing', t('cl.title')],
    ['adminPurchase', t('pu.title')],
    ['adminMenu', t('mn.title')],
    ['adminStaff', t('st.title')],
    ['adminBackup', t('bk.title')],
    ['adminSettings', t('se.title')]
  ];
  for (var i = 0; i < items.length; i++) {
    h += '<button class="btn lg" style="width:100%;margin-bottom:10px;justify-content:flex-start" data-act="' + items[i][0] + '">' +
      esc(items[i][1]) + '</button>';
  }
  h += '</div>';
  h += '<div class="sheet-ft"><button class="btn" data-act="adminClose">' + esc(t('common.close')) + '</button>' +
    '<div class="grow"></div><button class="btn" data-act="lockNow" data-lock-state="' + (S.locked ? 'locked' : 'open') + '">' +
    (S.locked ? '🔒' : '🔓') + ' ' + esc(t('lk.lockBtn')) + '</button></div>';
  h += '</div></div>';
  return h;
}

/* ---------- 옵션 그룹 수정 ---------- */
function sheetGroupEdit() {
  var f = S.form;
  var h = '<div class="ov"><div class="sheet" style="max-width:720px">';
  h += sheetHead(f.groupId ? t('mn.opts') : t('mn.addGroup'));
  h += '<div class="sheet-bd">';
  h += '<div class="kptitle">' + esc(t('mn.groupName')) + ' (KO)</div>';
  h += '<input class="inp txt" id="g_name_ko" data-bind="name_ko" value="' + esc(f.name_ko || '') + '" style="width:100%">';
  h += '<div class="kptitle" style="margin-top:10px">' + esc(t('mn.groupName')) + ' (ID)</div>';
  h += '<input class="inp txt" id="g_name_id" data-bind="name_id" value="' + esc(f.name_id || '') + '" style="width:100%">';
  h += '<div class="row" style="margin-top:12px"><div class="grow">' + esc(t('mn.required')) + '</div>' +
    '<button class="sw ' + (f.required ? 'on' : '') + '" data-act="grpReq">' + (f.required ? 'ON' : 'OFF') + '</button></div>';
  h += '<div class="row" style="margin-top:8px"><div class="grow">' + esc(t('mn.min')) + '</div>' +
    '<button class="qbtn" data-act="grpMin" data-d="-1">−</button><div class="qn">' + num(f.min_select) + '</div><button class="qbtn" data-act="grpMin" data-d="1">+</button></div>';
  h += '<div class="row" style="margin-top:8px"><div class="grow">' + esc(t('mn.max')) + '</div>' +
    '<button class="qbtn" data-act="grpMax" data-d="-1">−</button><div class="qn">' + num(f.max_select) + '</div><button class="qbtn" data-act="grpMax" data-d="1">+</button></div>';
  h += '<div class="sep"></div>';
  h += '<div class="row"><div class="grow" style="font-weight:800">' + esc(t('mn.addOpt')) + '</div>' +
    '<button class="btn sm" data-act="goptAdd">' + esc(t('mn.addOpt')) + '</button></div>';
  for (var i = 0; i < f.optRows.length; i++) {
    var r = f.optRows[i];
    h += '<div class="mrow" style="margin-top:8px">' +
      '<input class="inp" data-bind="gko_' + i + '" value="' + esc(r.name_ko || '') + '" placeholder="KO" style="width:120px">' +
      '<input class="inp" data-bind="gid_' + i + '" value="' + esc(r.name_id || '') + '" placeholder="ID" style="width:120px">' +
      '<button class="fieldval" style="flex:1" data-act="goptPrice" data-i="' + i + '">' + fmtNum(r.price_delta) + '</button>' +
      '<button class="btn sm danger" data-act="goptDel" data-i="' + i + '">✕</button></div>';
  }
  h += '</div>';
  h += '<div class="sheet-ft">';
  if (f.groupId) { h += '<button class="btn danger" data-act="grpDel" data-id="' + esc(f.groupId) + '">' + esc(t('common.del')) + '</button>'; }
  h += '<button class="btn" data-act="sheetClose">' + esc(t('common.cancel')) + '</button>';
  h += '<div class="grow"></div><button class="btn main" data-act="grpSave">' + esc(t('common.save')) + '</button></div>';
  h += '</div></div>';
  return h;
}
