/* 테이블 QR 주문 — 매장 POS 쪽 (요청 확인 · 받기 · 거절 · 직원 호출)
   공통 규칙은 js/qr/qr-common.js 맨 위 설명 참고 */
'use strict';

var QR_POLL_MS = 5000;
var QR_REASONS = ['soldout', 'staff', 'closed', 'other'];

function ensureQrSettings(st) {
  if (!st) { return false; }
  var ch = false;
  if (!st.qr) { st.qr = { enabled: false, only_open: true, base_url: '', tokens: {} }; ch = true; }
  var list = tableList(st);
  for (var i = 0; i < list.length; i++) {
    if (!st.qr.tokens[list[i]]) { st.qr.tokens[list[i]] = qrNewToken(); ch = true; }
  }
  return ch;
}
function qrOn() { return !!(S.settings && S.settings.qr && S.settings.qr.enabled); }

/* 손님 주문 화면 주소. 설치 때 실제 도메인을 settings.qr.base_url 에 넣는다 */
function qrBaseUrl() {
  var b = S.settings && S.settings.qr && S.settings.qr.base_url;
  if (b) { return String(b).replace(/\/+$/, '') + '/order.html'; }
  return location.origin + location.pathname.replace(/[^\/]*$/, '') + 'order.html';
}
function qrUrlFor(tableNo) {
  var tok = S.settings.qr.tokens[tableNo] || '';
  return qrBaseUrl() + '?t=' + encodeURIComponent(tableNo) + '&k=' + encodeURIComponent(tok);
}

/* 클라우드가 켜져 있으면 서버의 새 요청을 이 기기로 가져온다 */
function qrCloudActive() {
  var c = cloudCfg();
  return !!(c.enabled && cloudConfigured(c) && c.store_id && cloudSession());
}
function qrPullCloud() {
  if (!qrCloudActive()) { return Promise.resolve(); }
  return cloudQrPending(cloudCfg()).then(function (rows) {
    var jobs = [];
    for (var i = 0; i < (rows || []).length; i++) {
      (function (r) {
        jobs.push(dbGet('qr_requests', r.id).then(function (ex) {
          if (ex) {   /* 여기서는 이미 처리했는데 그때 인터넷이 끊겨 서버에 못 알린 것: 다시 알린다 */
            if (ex.status !== 'pending') { return cloudQrMark(cloudCfg(), ex.id, ex.status, ex.reason || '', ex.order_id || null).catch(function () {}); }
            return;
          }
          var c = qrCleanRequest({ id: r.id, kind: r.kind, table_no: r.table_no, items: r.items, note: r.note, lang: r.lang,
            created_at: Date.parse(r.created_at) || Date.now(), est_total: r.est_total, origin: 'cloud' });
          return dbPut('qr_requests', c);
        }));
      })(rows[i]);
    }
    return Promise.all(jobs);
  }, function () { /* 다음 차례에 다시 */ });
}

/* 대기 중 요청 읽기 → S.qrPending. 새로 들어오면 소리 + 알림 */
function qrRefresh() {
  if (!S.settings || !qrOn()) { S.qrPending = []; return Promise.resolve(); }
  return qrPullCloud().then(function () { return dbByIndex('qr_requests', 'status', 'pending'); }).then(function (list) {
    list.sort(function (a, b) { return a.created_at - b.created_at; });
    var before = {}, i, fresh = 0;
    for (i = 0; i < (S.qrPending || []).length; i++) { before[S.qrPending[i].id] = true; }
    for (i = 0; i < list.length; i++) { if (!before[list[i].id]) { fresh++; } }
    var changed = list.length !== (S.qrPending || []).length || fresh > 0;
    S.qrPending = list;
    if (fresh > 0 && S.staff && !S.locked) {
      qrBeep();
      var last = list[list.length - 1];
      showToast(t(last.kind === 'call' ? 'qr.newCall' : 'qr.newOrder', { n: last.table_no }));
    } else if (changed) { qrRenderSoft(); }
  });
}
/* 입력 중일 때는 화면 전체를 다시 그리지 않는다 */
function qrRenderSoft() {
  var a = document.activeElement;
  if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && !(S.sheet && S.sheet.type === 'qrInbox')) { return; }
  if (S.keypad || S.pin || S.confirm) { return; }
  render();
}
function qrBeep() {
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { return; }
    var ac = new Ctx(), o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.15;
    o.connect(g); g.connect(ac.destination); o.start();
    o.frequency.setValueAtTime(660, ac.currentTime + 0.15);
    o.stop(ac.currentTime + 0.32);
    setTimeout(function () { try { ac.close(); } catch (e) { /* */ } }, 600);
  } catch (e) { /* 소리 못 내면 화면 알림만 */ }
}
function startQrTimer() {
  S.qrPending = [];
  qrRefresh();
  setInterval(function () { if (qrOn()) { qrRefresh(); } }, QR_POLL_MS);
  try {
    if (window.BroadcastChannel) { new BroadcastChannel('mgpos-qr').onmessage = function () { qrRefresh(); }; }
  } catch (e) { /* */ }
}
function qrPendingOfTable(n) {
  var c = 0;
  for (var i = 0; i < (S.qrPending || []).length; i++) { if (num(S.qrPending[i].table_no) === num(n)) { c++; } }
  return c;
}

/* 요청 줄을 POS 메뉴로 풀어 보기 (가격은 POS 메뉴 기준) */
function qrResolve(req) {
  var out = { lines: [], skipped: [], total: 0 };
  for (var i = 0; i < (req.items || []).length; i++) {
    var r = req.items[i], it = itemById(r.menu_item_id);
    if (!it || it.active === false) { out.skipped.push({ name: '?', why: 'gone' }); continue; }
    if (it.sold_out) { out.skipped.push({ name: itemName(it), why: 'soldout' }); continue; }
    var gl = groupsOf(it.id), opts = [], unit = num(it.price);
    for (var j = 0; j < (r.option_ids || []).length; j++) {
      for (var g = 0; g < gl.length; g++) {
        for (var k = 0; k < gl[g].opts.length; k++) {
          var o = gl[g].opts[k];
          if (o.id === r.option_ids[j]) {
            opts.push({ option_id: o.id, name_ko: o.name_ko, name_id: o.name_id, price_delta: num(o.price_delta) });
            unit += num(o.price_delta);
          }
        }
      }
    }
    var ln = { menu_item_id: it.id, name_ko: it.name_ko, name_id: it.name_id, unit_price: num(it.price),
      qty: r.qty, opts: opts, note: r.note || '', line_discount: 0, source: 'qr' };
    out.lines.push(ln);
    out.total += unit * r.qty;
  }
  return out;
}

function qrMark(req, status, extra) {
  req.status = status;
  req.handled_at = Date.now();
  req.handled_by = S.staff ? S.staff.id : '';
  for (var k in (extra || {})) { if (extra.hasOwnProperty(k)) { req[k] = extra[k]; } }
  return dbPut('qr_requests', req).then(function () {
    if (req.origin === 'cloud' && qrCloudActive()) {
      return cloudQrMark(cloudCfg(), req.id, status, req.reason || '', req.order_id || null).catch(function () {
        showToast(t('qr.cloudMarkFail'));
      });
    }
  }).then(function () {
    qrPing();
    return qrRefresh();
  });
}

/* 받기: 테이블 주문(없으면 새로)에 "전송 전" 줄로 담고 그 주문 화면을 연다 */
var _qrAccepting = {};   /* 버튼을 빠르게 두 번 눌러도 한 번만 담는다 */
function qrAccept(id) {
  if (_qrAccepting[id]) { return Promise.resolve(); }
  _qrAccepting[id] = true;
  return qrAcceptOnce(id).then(function (r) { delete _qrAccepting[id]; return r; }, function (e) { delete _qrAccepting[id]; throw e; });
}
function qrAcceptOnce(id) {
  var req, res;
  return dbGet('qr_requests', id).then(function (r) {
    req = r;
    if (!req || req.status !== 'pending') { showToast(t('qr.already')); return null; }
    res = qrResolve(req);
    if (!res.lines.length) { showToast(t('qr.nothing')); return null; }
    return refreshTables().then(function () {
      var ex = S.tableOrders[req.table_no];
      if (ex) {
        return loadOrder(ex.id).then(function () {
          S.screen = 'order'; S.activeCat = 'all'; S.cartOpen = true;
        });
      }
      return createOrder('dinein', req.table_no);
    }).then(function () {
      var first = null;
      for (var i = 0; i < res.lines.length; i++) {
        var ln = pushLine(res.lines[i]);
        if (!ln.source) { ln.source = 'qr'; }
        if (!first) { first = ln.id; }
      }
      S.sheet = null; S.cartNew = first;
      return saveOrder();
    }).then(function () {
      audit('qr_accept', req.id, null, { table: req.table_no, order: S.order.order_no, lines: res.lines.length,
        skipped: res.skipped.length, total: res.total });
      return qrMark(req, 'accepted', { order_id: S.order.id });
    }).then(function () {
      var msg = t('qr.accepted', { n: req.table_no });
      if (res.skipped.length) {
        var names = [];
        for (var i = 0; i < res.skipped.length; i++) { names.push(res.skipped[i].name); }
        msg += ' · ' + t('qr.skipped', { s: names.join(', ') });
      }
      render();
      showToast(msg);
      return refreshTables();
    });
  });
}
function qrReject(id, reason) {
  return dbGet('qr_requests', id).then(function (req) {
    if (!req || req.status !== 'pending') { showToast(t('qr.already')); return; }
    audit('qr_reject', req.id, null, { table: req.table_no, reason: reason });
    return qrMark(req, 'rejected', { reason: reason }).then(function () { render(); showToast(t('qr.rejected', { n: req.table_no })); });
  });
}
function qrCallDone(id) {
  return dbGet('qr_requests', id).then(function (req) {
    if (!req || req.status !== 'pending') { return; }
    return qrMark(req, 'done', {}).then(function () { render(); });
  });
}

/* 테이블 QR 새로 만들기: 예전 QR 은 더 이상 주문이 안 된다 */
function qrRegenToken(n) {
  S.settings.qr.tokens[n] = qrNewToken();
  return dbPut('settings', S.settings).then(function () {
    audit('qr_token', String(n), null, null);
    render(); showToast(t('qr.regenDone', { n: n }));
  });
}

/* A4 인쇄: 테이블마다 카드 한 장 */
function qrPrintSheet() {
  var st = S.settings, list = tableList(st), h = '<div class="qrsheet">';
  for (var i = 0; i < list.length; i++) {
    var n = list[i];
    h += '<div class="qrcard"><div class="qs">' + esc(st.store_name_id || st.store_name || '') + '</div>' +
      '<div class="qt">MEJA ' + n + '</div>' + qrSvg(qrUrlFor(n), 300) +
      '<div class="qh">Scan untuk pesan · 스캔해서 주문 · Scan to order</div>' +
      '<div class="qf">Pesanan dikonfirmasi oleh staf</div></div>';
  }
  h += '</div>';
  audit('qr_print', '', null, { tables: list.length });
  doPrint(h);
}
