/* 저장 방식 2: localStorage (IndexedDB를 못 쓸 때) */
'use strict';

var _lsData = null;

/* ---------- localStorage 백엔드 (file:// 등 IndexedDB를 못 쓸 때) ---------- */
function lsData() {
  if (_lsData) { return _lsData; }
  var raw = null;
  try { raw = window.localStorage.getItem('haengbok_pos_v1'); } catch (e) { raw = null; }
  if (raw) {
    try { _lsData = JSON.parse(raw); } catch (e2) { _lsData = null; }
  }
  if (!_lsData || !_lsData.stores) { _lsData = { stores: {} }; }
  return _lsData;
}
function lsSave() {
  try { window.localStorage.setItem('haengbok_pos_v1', JSON.stringify(_lsData)); }
  catch (e) { STORAGE = 'mem'; }
}
function lsBucket(name) {
  var d = lsData();
  if (!d.stores[name]) { d.stores[name] = {}; }
  return d.stores[name];
}
function lsReq(compute) {
  var r = { result: undefined, error: null, onsuccess: null, onerror: null };
  setTimeout(function () {
    try { compute(r); } catch (e) { r.error = e; }
    if (r.error) { if (r.onerror) { r.onerror({ target: r }); } }
    else if (r.onsuccess) { r.onsuccess({ target: r }); }
  }, 0);
  return r;
}
function lsStore(name) {
  var kp = keyPathOfStore(name);
  return {
    put: function (rec) {
      return lsReq(function (r) {
        var key = rec[kp];
        if (key === undefined) { throw new Error('no key'); }
        lsBucket(name)[String(key)] = JSON.parse(JSON.stringify(rec));
        lsSave();
        r.result = key;
      });
    },
    get: function (key) {
      return lsReq(function (r) {
        var rec = lsBucket(name)[String(key)];
        r.result = rec ? JSON.parse(JSON.stringify(rec)) : undefined;
      });
    },
    'delete': function (key) {
      return lsReq(function (r) {
        delete lsBucket(name)[String(key)];
        lsSave();
        r.result = undefined;
      });
    },
    clear: function () {
      return lsReq(function (r) {
        lsData().stores[name] = {};
        lsSave();
        r.result = undefined;
      });
    },
    getAll: function () {
      return lsReq(function (r) {
        var bag = lsBucket(name), out = [], k;
        for (k in bag) { if (bag.hasOwnProperty(k)) { out.push(JSON.parse(JSON.stringify(bag[k]))); } }
        r.result = out;
      });
    },
    index: function (field) {
      return {
        getAll: function (value) {
          return lsReq(function (r) {
            var bag = lsBucket(name), out = [], k;
            for (k in bag) {
              if (bag.hasOwnProperty(k)) {
                if (value === undefined || bag[k][field] === value) { out.push(JSON.parse(JSON.stringify(bag[k]))); }
              }
            }
            r.result = out;
          });
        }
      };
    }
  };
}
function lsWithStore(name, mode, fn) {
  return new Promise(function (resolve, reject) {
    var req;
    try { req = fn(lsStore(name)); } catch (e) { reject(e); return; }
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error); };
  });
}

registerStoreBackend('ls', { open: function () { return Promise.resolve(); }, withStore: lsWithStore });
