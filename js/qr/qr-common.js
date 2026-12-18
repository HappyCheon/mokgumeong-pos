/* 테이블 QR 주문 — 매장 POS 와 손님 주문 화면(order.html)이 같이 쓰는 부분

   흐름
   1) 테이블마다 QR(주소 order.html?t=테이블&k=토큰). 토큰은 사장이 설정에서 새로 만들 수 있다(예전 QR 무효).
   2) 손님이 메뉴를 담아 보내면 "요청"(qr_requests, status 'pending')만 생긴다. 주문 · 매출에는 아직 없다.
   3) 직원이 POS 에서 확인 → 받기: 그 테이블 주문에 "전송 전" 줄로 담김 → 직원이 주방 전송(F8).
      거절: 이유와 함께 손님 화면에 표시.
   4) 가격은 손님 화면이 보낸 값을 믿지 않는다. 받을 때 POS 메뉴 가격으로 다시 계산한다.

   저장 위치
   - 클라우드 전: 같은 브라우저의 IndexedDB (시연용: 같은 PC 에서 POS 와 손님 화면을 탭 두 개로 열어 본다)
   - 클라우드 후: Supabase qr_requests 표 + 함수(qr_menu · qr_submit · qr_status). 손님은 로그인 없이 토큰으로만. */
'use strict';

var QR_MAX_ITEMS = 30;       /* 한 번에 보낼 수 있는 줄 수 */
var QR_MAX_QTY = 20;         /* 한 줄 최대 수량 */
var QR_MAX_PENDING = 3;      /* 한 테이블에서 아직 확인 안 된 요청 최대 */
var QR_NOTE_MAX = 120;

function qrNewToken() {
  var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', out = '', i;
  var rnd = new Uint8Array(12);
  if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(rnd); }
  else { for (i = 0; i < rnd.length; i++) { rnd[i] = Math.floor(Math.random() * 256); } }
  for (i = 0; i < rnd.length; i++) { out += abc.charAt(rnd[i] % abc.length); }
  return out;
}

/* 손님이 보낸 내용을 정리 (모르는 칸 버리기 · 수량 · 메모 길이 제한) */
function qrCleanItems(items) {
  var out = [];
  for (var i = 0; i < (items || []).length && out.length < QR_MAX_ITEMS; i++) {
    var it = items[i] || {};
    var qty = Math.floor(num(it.qty));
    if (!it.menu_item_id || qty < 1) { continue; }
    var ops = [];
    for (var j = 0; j < (it.option_ids || []).length && j < 10; j++) { ops.push(String(it.option_ids[j])); }
    out.push({ menu_item_id: String(it.menu_item_id), qty: Math.min(qty, QR_MAX_QTY), option_ids: ops,
      note: String(it.note || '').slice(0, QR_NOTE_MAX) });
  }
  return out;
}
function qrCleanRequest(r) {
  return {
    id: r.id || uuid(), kind: r.kind === 'call' ? 'call' : 'order',
    table_no: Math.floor(num(r.table_no)), items: r.kind === 'call' ? [] : qrCleanItems(r.items),
    note: String(r.note || '').slice(0, QR_NOTE_MAX), lang: r.lang === 'ko' || r.lang === 'en' ? r.lang : 'id',
    status: 'pending', created_at: r.created_at || Date.now(), est_total: num(r.est_total),
    handled_at: null, handled_by: '', reason: '', order_id: null, origin: r.origin || 'local'
  };
}

/* 시연(같은 브라우저) 모드: 손님 화면 → IndexedDB. 같은 확인을 클라우드에서는 qr_submit 함수가 한다 */
function qrLocalCheck(tableNo, token) {
  return dbGet('settings', 'app').then(function (st) {
    var q = st && st.qr;
    if (!q || !q.enabled) { return { ok: false, why: 'off', st: st }; }
    if (!q.tokens || !token || q.tokens[tableNo] !== token) { return { ok: false, why: 'badqr', st: st }; }
    if (!q.only_open) { return { ok: true, st: st }; }
    return dbByIndex('orders', 'status', 'open').then(function (open) {
      for (var i = 0; i < open.length; i++) { if (num(open[i].table_no) === num(tableNo)) { return { ok: true, st: st }; } }
      return { ok: false, why: 'notopen', st: st };
    });
  });
}
function qrLocalSubmit(req, token) {
  var r = qrCleanRequest(req);
  if (r.kind === 'order' && !r.items.length) { return Promise.reject(new Error('empty')); }
  return qrLocalCheck(r.table_no, token).then(function (c) {
    if (!c.ok) { throw new Error(c.why); }
    return dbByIndex('qr_requests', 'table_no', r.table_no);
  }).then(function (list) {
    var pend = 0;
    for (var i = 0; i < list.length; i++) { if (list[i].status === 'pending') { pend++; } }
    if (pend >= QR_MAX_PENDING) { throw new Error('toomany'); }
    return dbPut('qr_requests', r);
  }).then(function () {
    qrPing();
    return r;
  });
}
/* 같은 PC 의 다른 탭(POS)에 바로 알림 */
function qrPing() {
  try { if (window.BroadcastChannel) { var bc = new BroadcastChannel('mgpos-qr'); bc.postMessage({ at: Date.now() }); bc.close(); } } catch (e) { /* */ }
}
