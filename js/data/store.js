/* 저장 창구 (화면 코드는 여기 함수만 쓴다)

   화면·동작 코드는 dbPut / dbGet / dbDel / dbAll / dbByIndex / dbClear 만 부른다.
   실제로 어디에 저장하는지는 "저장 방식(백엔드)"이 정한다.
     - idb   : 이 기기의 IndexedDB (기본)         → store-idb.js
     - ls    : 이 기기의 localStorage (IndexedDB 불가 시) → store-local.js
     - mem   : localStorage도 막혔을 때, 이번 화면에서만 (ls 방식을 메모리로)
     - cloud : 나중에 Supabase를 붙일 자리 (store-cloud.js 를 만들어 등록)

   새 저장 방식은 registerStoreBackend(이름, { open, withStore }) 로 등록한다.
     open()                       → Promise (쓸 수 있으면 resolve)
     withStore(이름, 모드, fn)    → fn(store) 가 돌려준 요청의 결과를 Promise 로
       store 는 put / get / delete / clear / getAll / index(필드).getAll(값) 을 가진다.
*/
'use strict';

/* 저장 공간(테이블) 목록 · 키 · 색인 */
var DB_STORES = [
  { name: 'settings', key: 'id' },
  { name: 'categories', key: 'id' },
  { name: 'menu_items', key: 'id', idx: [['category_id', 'category_id', false]] },
  { name: 'option_groups', key: 'id', idx: [['menu_item_id', 'menu_item_id', false]] },
  { name: 'options', key: 'id', idx: [['group_id', 'group_id', false]] },
  { name: 'orders', key: 'id', idx: [['business_date', 'business_date', false], ['status', 'status', false]] },
  { name: 'order_items', key: 'id', idx: [['order_id', 'order_id', false]] },
  { name: 'order_item_options', key: 'id', idx: [['order_item_id', 'order_item_id', false]] },
  { name: 'payment_intents', key: 'id', idx: [['order_id', 'order_id', false]] },
  { name: 'payments', key: 'id', idx: [['order_id', 'order_id', false], ['intent_id', 'intent_id', true]] },
  { name: 'discounts', key: 'id', idx: [['order_id', 'order_id', false]] },
  { name: 'daily_closings', key: 'id' },
  { name: 'staff', key: 'id' },
  { name: 'audit_log', key: 'id', idx: [['at', 'at', false]] },
  { name: 'counters', key: 'key' },
  /* 5단계: 재료 매입 (DB_VER 2) */
  { name: 'suppliers', key: 'id' },
  { name: 'ingredients', key: 'id' },
  { name: 'purchases', key: 'id', idx: [['business_date', 'business_date', false], ['staff_id', 'staff_id', false]] },
  /* 7단계: 클라우드로 보낼 변경 대기열 (DB_VER 3). 키 = '저장공간:아이디' 라서 같은 줄을 여러 번 고쳐도 한 건만 남는다 */
  { name: 'sync_outbox', key: 'id', idx: [['at', 'at', false]] },
  /* 8단계: 테이블 QR 주문 요청 (DB_VER 4). 직원이 받기 · 거절하기 전까지 status 'pending' */
  { name: 'qr_requests', key: 'id', idx: [['status', 'status', false], ['table_no', 'table_no', false]] }
];
/* 모든 저장 공간 이름 (백업 · 복원 · 초기화가 함께 쓴다) */
function storeNames() {
  var out = [];
  for (var i = 0; i < DB_STORES.length; i++) { out.push(DB_STORES[i].name); }
  return out;
}

var STORAGE = 'idb';        /* 지금 쓰는 저장 방식: 'idb' | 'ls' | 'mem' */
var STORE_BACKENDS = {};

function registerStoreBackend(name, impl) { STORE_BACKENDS[name] = impl; }
function storeBackend() {
  var key = (STORAGE === 'mem') ? 'ls' : STORAGE;   /* mem 은 ls 방식을 메모리로만 쓴다 */
  return STORE_BACKENDS[key];
}

function withStore(name, mode, fn) {
  return storeBackend().withStore(name, mode, fn);
}
/* 쓰기 · 지우기는 클라우드 대기열에도 적는다 (services/sync.js 의 syncTrack). 읽기는 그대로 */
function dbPut(name, obj) {
  return withStore(name, 'readwrite', function (s) { return s.put(obj); }).then(function () {
    if (typeof syncTrack === 'function') { syncTrack(name, 'put', obj[keyPathOfStore(name)]); }
    return obj;
  });
}
function dbGet(name, key) {
  return withStore(name, 'readonly', function (s) { return s.get(key); }).then(function (v) { return v || null; });
}
function dbDel(name, key) {
  return withStore(name, 'readwrite', function (s) { return s.delete(key); }).then(function () {
    if (typeof syncTrack === 'function') { syncTrack(name, 'del', key); }
    return true;
  });
}
function dbAll(name) {
  return withStore(name, 'readonly', function (s) { return s.getAll(); }).then(function (v) { return v || []; });
}
function dbByIndex(name, index, value) {
  return withStore(name, 'readonly', function (s) { return s.index(index).getAll(value); }).then(function (v) { return v || []; });
}
function dbClear(name) {
  return withStore(name, 'readwrite', function (s) { return s.clear(); }).then(function () { return true; });
}

function keyPathOfStore(name) {
  for (var i = 0; i < DB_STORES.length; i++) { if (DB_STORES[i].name === name) { return DB_STORES[i].key; } }
  return 'id';
}
/* IndexedDB를 쓸 수 있는지 확인하고, 안 되면 localStorage로 넘어간다 */
function storageProbe() {
  return STORE_BACKENDS.idb.open().then(function () { STORAGE = 'idb'; })
    .catch(function () {
      STORAGE = 'ls';
      try { window.localStorage.setItem('haengbok_pos_probe', '1'); window.localStorage.removeItem('haengbok_pos_probe'); }
      catch (e) { STORAGE = 'mem'; }
    });
}
