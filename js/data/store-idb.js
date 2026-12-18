/* 저장 방식 1: IndexedDB (기본) */
'use strict';

var _db = null;

function dbOpen() {
  return new Promise(function (resolve, reject) {
    if (_db) { resolve(_db); return; }
    if (typeof indexedDB === 'undefined') { reject(new Error('no indexedDB')); return; }
    var req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = function (e) {
      var d = e.target.result;
      for (var i = 0; i < DB_STORES.length; i++) {
        var spec = DB_STORES[i], store;
        if (!d.objectStoreNames.contains(spec.name)) {
          store = d.createObjectStore(spec.name, { keyPath: spec.key });
        } else {
          store = e.target.transaction.objectStore(spec.name);
        }
        var idx = spec.idx || [];
        for (var j = 0; j < idx.length; j++) {
          if (!store.indexNames.contains(idx[j][1])) {
            store.createIndex(idx[j][1], idx[j][0], { unique: !!idx[j][2] });
          }
        }
      }
    };
    req.onsuccess = function () { _db = req.result; resolve(_db); };
    req.onerror = function () { reject(req.error || new Error('db error')); };
  });
}
/* ---------- IndexedDB 백엔드 ---------- */
function idbWithStore(name, mode, fn) {
  return dbOpen().then(function (d) {
    return new Promise(function (resolve, reject) {
      var tx, store;
      try {
        tx = d.transaction(name, mode);
        store = tx.objectStore(name);
      } catch (e) { reject(e); return; }
      var req;
      try { req = fn(store); } catch (e2) { reject(e2); return; }
      tx.onerror = function () { reject(tx.error || new Error('tx')); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  });
}

registerStoreBackend('idb', { open: dbOpen, withStore: idbWithStore });
