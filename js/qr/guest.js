/* 손님 주문 화면 (order.html?t=테이블&k=토큰) — 휴대폰용
   - 메뉴 보기 · 담기(옵션 · 메모) · 보내기 · 직원 부르기 · 내 요청 상태(확인 중 / 받음 / 거절)
   - 보낸 내용은 "요청"일 뿐, 직원이 POS 에서 받아야 주문이 된다.
   - GUEST_CLOUD(js/qr/guest-config.js)에 주소가 있으면 Supabase, 없으면 같은 브라우저 데이터(시연) */
'use strict';

var GT = {
  id: {
    table: 'Meja {n}', call: 'Panggil staf', callSent: 'Staf dipanggil. Mohon tunggu sebentar.',
    all: 'Semua', soldout: 'Habis', add: 'Tambah', required: 'Wajib', pickMax: 'Pilih maks. {n}', pickMin: 'Pilih {g}',
    note: 'Catatan (opsional)', notePh: 'mis. tanpa bawang', qty: 'Jumlah',
    cart: 'Pesanan saya', viewCart: 'Lihat pesanan', items: '{n} item', empty: 'Belum ada pesanan',
    orderNote: 'Catatan untuk staf', send: 'Kirim pesanan', sending: 'Mengirim…',
    est: 'Perkiraan total', estHint: 'Termasuk {tax}. Total akhir dihitung oleh kasir.',
    confirmHint: 'Pesanan akan dicek staf dulu sebelum dimasak.',
    sentTitle: 'Pesanan terkirim', sentMsg: 'Staf akan mengecek pesanan Anda. Status muncul di atas layar.',
    st_pending: 'Menunggu konfirmasi staf', st_accepted: 'Diterima ✓ sedang disiapkan', st_rejected: 'Tidak diterima',
    st_done: 'Selesai', myReq: 'Pesanan saya', callReq: 'Panggil staf',
    r_soldout: 'menu habis — staf akan datang', r_staff: 'staf akan datang ke meja', r_closed: 'dapur sudah tutup', r_other: 'silakan tanya staf',
    e_off: 'Pemesanan lewat QR sedang tidak aktif. Silakan panggil staf.',
    e_badqr: 'QR ini sudah tidak berlaku. Silakan minta QR baru ke staf.',
    e_notopen: 'Meja belum dibuka. Staf akan segera membantu Anda.',
    e_toomany: 'Pesanan sebelumnya sedang dicek. Mohon tunggu sebentar.',
    e_empty: 'Pilih menu dulu.', e_net: 'Koneksi bermasalah. Coba lagi.', e_noqr: 'Silakan scan QR di meja.',
    close: 'Tutup', ok: 'OK', demo: 'Mode demo (data di perangkat ini)'
  },
  ko: {
    table: '{n}번 테이블', call: '직원 호출', callSent: '직원을 불렀습니다. 잠시만 기다려 주세요.',
    all: '전체', soldout: '품절', add: '담기', required: '필수', pickMax: '최대 {n}개', pickMin: '{g}을(를) 골라 주세요',
    note: '요청 사항 (선택)', notePh: '예: 양파 빼 주세요', qty: '수량',
    cart: '내 주문', viewCart: '주문 보기', items: '{n}개', empty: '담은 메뉴가 없습니다',
    orderNote: '직원에게 남길 말', send: '주문 보내기', sending: '보내는 중…',
    est: '예상 금액', estHint: '{tax} 포함. 최종 금액은 계산대에서 정합니다.',
    confirmHint: '직원이 확인한 뒤 조리를 시작합니다.',
    sentTitle: '주문을 보냈습니다', sentMsg: '직원이 확인합니다. 진행 상태는 화면 위에 나옵니다.',
    st_pending: '직원 확인 중', st_accepted: '받았습니다 ✓ 준비 중', st_rejected: '받지 못했습니다',
    st_done: '완료', myReq: '내 주문', callReq: '직원 호출',
    r_soldout: '품절 메뉴가 있어 직원이 갑니다', r_staff: '직원이 테이블로 갑니다', r_closed: '주방 마감', r_other: '직원에게 문의해 주세요',
    e_off: '지금은 QR 주문을 받지 않습니다. 직원을 불러 주세요.',
    e_badqr: '지난 QR 입니다. 직원에게 새 QR 을 요청해 주세요.',
    e_notopen: '아직 테이블이 열리지 않았습니다. 직원이 곧 도와드립니다.',
    e_toomany: '앞 주문을 확인하고 있습니다. 잠시만 기다려 주세요.',
    e_empty: '메뉴를 먼저 담아 주세요.', e_net: '연결이 불안정합니다. 다시 시도해 주세요.', e_noqr: '테이블의 QR 을 찍어 주세요.',
    close: '닫기', ok: '확인', demo: '시연 모드 (이 기기의 데이터)'
  },
  en: {
    table: 'Table {n}', call: 'Call staff', callSent: 'Staff has been called. Please wait a moment.',
    all: 'All', soldout: 'Sold out', add: 'Add', required: 'Required', pickMax: 'Choose up to {n}', pickMin: 'Choose {g}',
    note: 'Request (optional)', notePh: 'e.g. no onion', qty: 'Qty',
    cart: 'My order', viewCart: 'View order', items: '{n} items', empty: 'Nothing added yet',
    orderNote: 'Note for staff', send: 'Send order', sending: 'Sending…',
    est: 'Estimated total', estHint: 'Includes {tax}. Final amount is set at the cashier.',
    confirmHint: 'Staff will check your order before cooking.',
    sentTitle: 'Order sent', sentMsg: 'Staff will check your order. Status is shown at the top.',
    st_pending: 'Waiting for staff', st_accepted: 'Accepted ✓ preparing', st_rejected: 'Not accepted',
    st_done: 'Done', myReq: 'My orders', callReq: 'Call staff',
    r_soldout: 'sold out item — staff is coming', r_staff: 'staff is coming to your table', r_closed: 'kitchen closed', r_other: 'please ask staff',
    e_off: 'QR ordering is off now. Please call staff.',
    e_badqr: 'This QR is no longer valid. Please ask staff for a new one.',
    e_notopen: 'Your table is not open yet. Staff will help you shortly.',
    e_toomany: 'Your previous order is being checked. Please wait.',
    e_empty: 'Please add a menu item first.', e_net: 'Connection problem. Please try again.', e_noqr: 'Please scan the QR on your table.',
    close: 'Close', ok: 'OK', demo: 'Demo mode (data on this device)'
  }
};

var G = {
  lang: 'id', table: 0, token: '', mode: 'local', ready: false, err: '',
  st: null, cats: [], items: [], groups: [], options: [],
  cat: 'all', cart: [], note: '', sheet: null, busy: false, sent: [], status: {}, toast: ''
};

function gt(k, v) {
  var s = (GT[G.lang] && GT[G.lang][k]) || GT.id[k] || k;
  for (var p in (v || {})) { if (v.hasOwnProperty(p)) { s = s.split('{' + p + '}').join(String(v[p])); } }
  return s;
}
function gName(o) {
  if (!o) { return ''; }
  if (G.lang === 'ko') { return o.name_ko || o.name_id; }
  return o.name_id || o.name_ko;
}
function gSub(o) {
  if (!o) { return ''; }
  return G.lang === 'ko' ? (o.name_id || '') : (o.name_ko || '');
}
function gItem(id) { for (var i = 0; i < G.items.length; i++) { if (G.items[i].id === id) { return G.items[i]; } } return null; }
function gGroups(itemId) {
  var out = [];
  for (var i = 0; i < G.groups.length; i++) {
    var g = G.groups[i];
    if (g.menu_item_id !== itemId) { continue; }
    var opts = [];
    for (var j = 0; j < G.options.length; j++) { if (G.options[j].group_id === g.id && G.options[j].active !== false) { opts.push(G.options[j]); } }
    if (opts.length) { out.push({ g: g, opts: opts }); }
  }
  return out;
}
function gOpt(id) { for (var i = 0; i < G.options.length; i++) { if (G.options[i].id === id) { return G.options[i]; } } return null; }
function gSentKey() { return 'mgqr_sent_' + G.table + '_' + G.token; }

/* ---------- 읽기 ---------- */
function gLoad() {
  var q = {};
  location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
    var p = kv.split('='); if (p[0]) { q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }
  });
  G.table = Math.floor(num(q.t)); G.token = q.k || '';
  var nav = (navigator.language || '').slice(0, 2);
  G.lang = q.lang || (nav === 'ko' ? 'ko' : (nav === 'id' ? 'id' : (nav === 'en' ? 'en' : 'id')));
  try { G.sent = JSON.parse(sessionStorage.getItem(gSentKey()) || '[]'); } catch (e) { G.sent = []; }
  if (!G.table || !G.token) { G.err = 'noqr'; gRender(); return; }
  G.mode = (window.GUEST_CLOUD && GUEST_CLOUD.url) ? 'cloud' : 'local';
  var p = G.mode === 'cloud' ? gLoadCloud() : gLoadLocal();
  p.then(function () { G.ready = true; gRender(); gPoll(); }, function (e) {
    G.err = (e && e.message) || 'net'; gRender();
  });
}
function gLoadLocal() {
  return storageProbe().then(function () { return qrLocalCheck(G.table, G.token); }).then(function (c) {
    if (!c.ok) { throw new Error(c.why); }
    G.st = c.st;
    return Promise.all([dbAll('categories'), dbAll('menu_items'), dbAll('option_groups'), dbAll('options')]);
  }).then(function (r) { gSetCatalog(r[0], r[1], r[2], r[3]); });
}
function gLoadCloud() {
  return cloudRpc(GUEST_CLOUD, 'qr_menu', { p_store: GUEST_CLOUD.store_id, p_table: G.table, p_token: G.token }).then(function (r) {
    if (!r || !r.ok) { throw new Error((r && r.why) || 'net'); }
    G.st = r.settings || {};
    gSetCatalog(r.categories || [], r.items || [], r.groups || [], r.options || []);
  });
}
function gSetCatalog(cats, items, groups, options) {
  var by = function (a, b) { return num(a.sort_order) - num(b.sort_order); };
  var hiddenCat = {};
  cats.forEach(function (c) { if (c.active === false) { hiddenCat[c.id] = true; } });
  G.items = items.filter(function (i) { return i.active !== false && i.qr_hidden !== true && !hiddenCat[i.category_id]; }).sort(by);
  var used = {};
  G.items.forEach(function (i) { used[i.category_id] = true; });
  G.cats = cats.filter(function (c) { return used[c.id] && c.active !== false; }).sort(by);
  G.groups = groups.sort(by); G.options = options.sort(by);
}

/* ---------- 금액 (POS 와 같은 계산식, 표시용) ---------- */
function gLineUnit(c) {
  var it = gItem(c.menu_item_id), u = it ? num(it.price) : 0;
  for (var i = 0; i < c.option_ids.length; i++) { var o = gOpt(c.option_ids[i]); if (o) { u += num(o.price_delta); } }
  return u;
}
function gTotals() {
  var lines = G.cart.map(function (c) {
    var it = gItem(c.menu_item_id);
    return { unit_price: it ? num(it.price) : 0, qty: c.qty, line_discount: 0, status: 'ordered',
      opts: c.option_ids.map(function (id) { var o = gOpt(id); return { price_delta: o ? num(o.price_delta) : 0 }; }) };
  });
  return computeTotals(lines, null, G.st || {});
}
function gCount() { var n = 0; G.cart.forEach(function (c) { n += c.qty; }); return n; }

/* ---------- 그리기 ---------- */
function gRender() {
  document.documentElement.lang = G.lang;
  var h = '<header class="ghd"><div class="gs">' + esc((G.st && (G.st.store_name_id || G.st.store_name)) || 'Mokgumeong') + '</div>';
  if (G.table) { h += '<div class="gtb">' + esc(gt('table', { n: G.table })) + '</div>'; }
  h += '<div class="glang">';
  ['id', 'ko', 'en'].forEach(function (l) { h += '<button data-g="lang" data-k="' + l + '" class="' + (G.lang === l ? 'on' : '') + '">' + l.toUpperCase() + '</button>'; });
  h += '</div></header>';
  if (G.err) {
    h += '<div class="gerr"><div class="gi">⚠</div><div>' + esc(gt('e_' + G.err) === 'e_' + G.err ? gt('e_net') : gt('e_' + G.err)) + '</div></div>';
    document.getElementById('app').innerHTML = h; return;
  }
  if (!G.ready) { document.getElementById('app').innerHTML = h + '<div class="gload">…</div>'; return; }
  if (G.mode === 'local') { h += '<div class="gdemo">' + esc(gt('demo')) + '</div>'; }
  h += gStatusHtml();
  h += '<div class="gbar"><button class="gcall" data-g="call">🔔 ' + esc(gt('call')) + '</button></div>';
  h += '<nav class="gcats"><button data-g="cat" data-k="all" class="' + (G.cat === 'all' ? 'on' : '') + '">' + esc(gt('all')) + '</button>';
  G.cats.forEach(function (c) { h += '<button data-g="cat" data-k="' + esc(c.id) + '" class="' + (G.cat === c.id ? 'on' : '') + '">' + esc(gName(c)) + '</button>'; });
  h += '</nav><main class="glist">';
  G.cats.forEach(function (c) {
    if (G.cat !== 'all' && G.cat !== c.id) { return; }
    var its = G.items.filter(function (i) { return i.category_id === c.id; });
    if (!its.length) { return; }
    h += '<h2>' + esc(gName(c)) + '</h2>';
    its.forEach(function (it) {
      var inCart = 0; G.cart.forEach(function (x) { if (x.menu_item_id === it.id) { inCart += x.qty; } });
      h += '<div class="gitem' + (it.sold_out ? ' so' : '') + '"><div class="gn"><b>' + esc(gName(it)) + '</b><span>' + esc(gSub(it)) + '</span>' +
        '<em>Rp ' + fmtNum(it.price) + '</em></div>' +
        (it.sold_out ? '<span class="gso">' + esc(gt('soldout')) + '</span>'
          : '<button class="gadd" data-g="add" data-k="' + esc(it.id) + '">' + (inCart ? '<i>' + inCart + '</i>' : '+') + '</button>') + '</div>';
    });
  });
  h += '</main>';
  if (G.cart.length) {
    h += '<button class="gcartbar" data-g="cart"><span>🛒 ' + esc(gt('items', { n: gCount() })) + '</span><b>Rp ' + fmtNum(gTotals().grand_total) +
      '</b><span>' + esc(gt('viewCart')) + ' ›</span></button>';
  }
  if (G.sheet) { h += '<div class="gbk" data-g="close"></div><div class="gsheet">' + gSheetHtml() + '</div>'; }
  if (G.toast) { h += '<div class="gtoast">' + esc(G.toast) + '</div>'; }
  document.getElementById('app').innerHTML = h;
}
function gStatusHtml() {
  if (!G.sent.length) { return ''; }
  var h = '<div class="gstat"><b>' + esc(gt('myReq')) + '</b>';
  G.sent.slice(-4).forEach(function (s) {
    var st = G.status[s.id] || { status: 'pending' };
    h += '<div class="gsr ' + esc(st.status) + '"><span>' + esc(hm(s.at)) + ' · ' + esc(s.kind === 'call' ? gt('callReq') : gt('items', { n: s.n })) + '</span>' +
      '<span>' + esc(gt('st_' + st.status)) + (st.status === 'rejected' && st.reason ? ' — ' + esc(gt('r_' + st.reason)) : '') + '</span></div>';
  });
  return h + '</div>';
}
function gSheetHtml() {
  var sh = G.sheet, h = '';
  if (sh.type === 'opt') {
    var it = gItem(sh.itemId), gl = gGroups(sh.itemId), unit = num(it.price);
    h += '<div class="gsh"><div><b>' + esc(gName(it)) + '</b><span>' + esc(gSub(it)) + '</span></div><button data-g="close">✕</button></div>';
    gl.forEach(function (x) {
      var g = x.g, sel = sh.sel[g.id] || [], max = num(g.max_select) || (g.required ? 1 : x.opts.length);
      h += '<div class="ggrp"><div class="ggh">' + esc(gName(g)) + (g.required ? ' <span class="greq">' + esc(gt('required')) + '</span>' : '') +
        (max > 1 ? ' <span class="gmx">' + esc(gt('pickMax', { n: max })) + '</span>' : '') + '</div>';
      x.opts.forEach(function (o) {
        var on = sel.indexOf(o.id) >= 0;
        if (on) { unit += num(o.price_delta); }
        h += '<button class="gop' + (on ? ' on' : '') + '" data-g="opt" data-k="' + esc(g.id) + '" data-o="' + esc(o.id) + '" data-m="' + max + '">' +
          '<span>' + esc(gName(o)) + '</span>' + (num(o.price_delta) ? '<em>+' + fmtNum(o.price_delta) + '</em>' : '') + '</button>';
      });
      h += '</div>';
    });
    h += '<label class="gfl">' + esc(gt('note')) + '<input id="gNote" maxlength="' + QR_NOTE_MAX + '" placeholder="' + esc(gt('notePh')) + '" value="' + esc(sh.note || '') + '"></label>';
    h += '<div class="gqty"><span>' + esc(gt('qty')) + '</span><button data-g="sq" data-k="-1">−</button><b>' + sh.qty + '</b><button data-g="sq" data-k="1">+</button></div>';
    h += '<button class="gmain" data-g="optAdd">' + esc(gt('add')) + ' · Rp ' + fmtNum(unit * sh.qty) + '</button>';
  } else if (sh.type === 'cart') {
    h += '<div class="gsh"><div><b>' + esc(gt('cart')) + '</b></div><button data-g="close">✕</button></div>';
    if (!G.cart.length) { h += '<div class="gempty">' + esc(gt('empty')) + '</div>'; }
    G.cart.forEach(function (c, i) {
      var it = gItem(c.menu_item_id), ops = c.option_ids.map(function (id) { return gName(gOpt(id)); }).filter(Boolean).join(', ');
      h += '<div class="gcl"><div class="gn"><b>' + esc(gName(it)) + '</b>' + (ops ? '<span>' + esc(ops) + '</span>' : '') +
        (c.note ? '<span>“' + esc(c.note) + '”</span>' : '') + '<em>Rp ' + fmtNum(gLineUnit(c) * c.qty) + '</em></div>' +
        '<div class="gq"><button data-g="cq" data-k="' + i + '" data-o="-1">−</button><b>' + c.qty + '</b><button data-g="cq" data-k="' + i + '" data-o="1">+</button></div></div>';
    });
    if (G.cart.length) {
      var T = gTotals(), st = G.st || {};
      h += '<label class="gfl">' + esc(gt('orderNote')) + '<input id="gOrderNote" maxlength="' + QR_NOTE_MAX + '" value="' + esc(G.note) + '"></label>';
      h += '<div class="gtot"><span>' + esc(gt('est')) + '</span><b>Rp ' + fmtNum(T.grand_total) + '</b></div>';
      h += '<div class="ghint">' + esc(gt('estHint', { tax: (st.tax_label || 'PBJT') + ' ' + num(st.tax_rate_bp) / 100 + '%' })) + '<br>' + esc(gt('confirmHint')) + '</div>';
      h += '<button class="gmain" data-g="send"' + (G.busy ? ' disabled' : '') + '>' + esc(G.busy ? gt('sending') : gt('send')) + '</button>';
    }
  } else if (sh.type === 'sent') {
    h += '<div class="gdone"><div class="gi">✓</div><b>' + esc(gt('sentTitle')) + '</b><p>' + esc(gt('sentMsg')) + '</p>' +
      '<button class="gmain" data-g="close">' + esc(gt('ok')) + '</button></div>';
  }
  return h;
}

/* ---------- 동작 ---------- */
function gToast(msg) {
  G.toast = msg; gRender();
  clearTimeout(gToast._t); gToast._t = setTimeout(function () { G.toast = ''; gRender(); }, 2600);
}
function gOpenItem(id) {
  var it = gItem(id);
  if (!it || it.sold_out) { return; }
  if (!gGroups(id).length) { gAddToCart(id, [], '', 1); gToast('+ ' + gName(it)); return; }
  G.sheet = { type: 'opt', itemId: id, sel: {}, qty: 1, note: '' };
  gRender();
}
function gAddToCart(id, optIds, note, qty) {
  for (var i = 0; i < G.cart.length; i++) {
    var c = G.cart[i];
    if (c.menu_item_id === id && c.note === note && c.option_ids.join('|') === optIds.join('|')) { c.qty = Math.min(QR_MAX_QTY, c.qty + qty); return; }
  }
  if (G.cart.length >= QR_MAX_ITEMS) { return; }
  G.cart.push({ menu_item_id: id, option_ids: optIds, note: note, qty: qty });
}
function gOptAdd() {
  var sh = G.sheet, gl = gGroups(sh.itemId), ids = [];
  sh.note = (document.getElementById('gNote') || {}).value || '';
  for (var i = 0; i < gl.length; i++) {
    var g = gl[i].g, sel = sh.sel[g.id] || [];
    var min = g.required ? Math.max(1, num(g.min_select)) : num(g.min_select);
    if (sel.length < min) { gToast(gt('pickMin', { g: gName(g) })); return; }
    ids = ids.concat(sel);
  }
  gAddToCart(sh.itemId, ids, sh.note.trim(), sh.qty);
  G.sheet = null; gRender();
}
function gSend() {
  if (G.busy) { return; }
  G.note = (document.getElementById('gOrderNote') || {}).value || G.note;
  if (!G.cart.length) { gToast(gt('e_empty')); return; }
  var req = { kind: 'order', table_no: G.table, items: G.cart, note: G.note, lang: G.lang, est_total: gTotals().grand_total };
  G.busy = true; gRender();
  gSubmit(req).then(function (id) {
    G.sent.push({ id: id, at: Date.now(), kind: 'order', n: gCount() });
    gSaveSent();
    G.cart = []; G.note = ''; G.busy = false; G.sheet = { type: 'sent' }; gRender();
  }, function (e) {
    G.busy = false; G.sheet = null;
    var w = e && e.message; gToast(GT.id['e_' + w] ? gt('e_' + w) : gt('e_net'));
  });
}
function gCall() {
  gSubmit({ kind: 'call', table_no: G.table, items: [], lang: G.lang }).then(function (id) {
    G.sent.push({ id: id, at: Date.now(), kind: 'call', n: 0 }); gSaveSent();
    gToast(gt('callSent'));
  }, function (e) { var w = e && e.message; gToast(GT.id['e_' + w] ? gt('e_' + w) : gt('e_net')); });
}
function gSubmit(req) {
  if (G.mode === 'cloud') {
    var r = qrCleanRequest(req);
    return cloudRpc(GUEST_CLOUD, 'qr_submit', { p_store: GUEST_CLOUD.store_id, p_table: G.table, p_token: G.token,
      p_kind: r.kind, p_items: r.items, p_note: r.note, p_lang: r.lang, p_est: r.est_total }).then(function (res) {
      if (!res || !res.ok) { throw new Error((res && res.why) || 'net'); }
      return res.id;
    });
  }
  return qrLocalSubmit(req, G.token).then(function (r) { return r.id; });
}
function gSaveSent() {
  G.sent = G.sent.slice(-10);
  try { sessionStorage.setItem(gSentKey(), JSON.stringify(G.sent)); } catch (e) { /* */ }
}
/* 내 요청 상태: 4초마다 */
function gPoll() {
  setInterval(function () {
    var open = G.sent.filter(function (s) { var st = G.status[s.id]; return !st || st.status === 'pending'; });
    if (!open.length) { return; }
    var p;
    if (G.mode === 'cloud') {
      p = cloudRpc(GUEST_CLOUD, 'qr_status', { p_store: GUEST_CLOUD.store_id, p_table: G.table, p_token: G.token,
        p_ids: open.map(function (s) { return s.id; }) });
    } else {
      p = Promise.all(open.map(function (s) { return dbGet('qr_requests', s.id); }));
    }
    p.then(function (rows) {
      var ch = false;
      (rows || []).forEach(function (r) {
        if (!r) { return; }
        var prev = G.status[r.id];
        if (!prev || prev.status !== r.status) { ch = true; }
        G.status[r.id] = { status: r.status, reason: r.reason || '' };
      });
      var a = document.activeElement;
      if (ch && !(a && a.tagName === 'INPUT')) { gRender(); }
    }, function () { /* 다음에 */ });
  }, 4000);
}

document.addEventListener('click', function (e) {
  var el = e.target.closest ? e.target.closest('[data-g]') : null;
  if (!el) { return; }
  var a = el.getAttribute('data-g'), k = el.getAttribute('data-k');
  if (a === 'lang') { G.lang = k; gRender(); }
  else if (a === 'cat') { G.cat = k; gRender(); window.scrollTo(0, 0); }
  else if (a === 'add') { gOpenItem(k); }
  else if (a === 'close') { if (e.target !== el && el.classList.contains('gbk')) { return; } G.sheet = null; gRender(); }
  else if (a === 'opt') {
    var sh = G.sheet, o = el.getAttribute('data-o'), max = num(el.getAttribute('data-m')) || 1;
    sh.note = (document.getElementById('gNote') || {}).value || sh.note;
    var sel = sh.sel[k] || [], ix = sel.indexOf(o);
    if (ix >= 0) { sel.splice(ix, 1); } else if (max <= 1) { sel = [o]; } else if (sel.length < max) { sel.push(o); } else { gToast(gt('pickMax', { n: max })); }
    sh.sel[k] = sel; gRender();
  }
  else if (a === 'sq') { G.sheet.note = (document.getElementById('gNote') || {}).value || G.sheet.note; G.sheet.qty = Math.max(1, Math.min(QR_MAX_QTY, G.sheet.qty + num(k))); gRender(); }
  else if (a === 'optAdd') { gOptAdd(); }
  else if (a === 'cart') { G.sheet = { type: 'cart' }; gRender(); }
  else if (a === 'cq') {
    G.note = (document.getElementById('gOrderNote') || {}).value || G.note;
    var c = G.cart[num(k)];
    if (c) { c.qty += num(el.getAttribute('data-o')); if (c.qty < 1) { G.cart.splice(num(k), 1); } if (c.qty > QR_MAX_QTY) { c.qty = QR_MAX_QTY; } }
    gRender();
  }
  else if (a === 'send') { gSend(); }
  else if (a === 'call') { gCall(); }
});
gLoad();
