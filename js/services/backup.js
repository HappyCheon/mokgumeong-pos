/* 백업 내보내기 · 읽기 (사장 전용, 암호화)

   - 전체 백업 파일에는 주문 · 결제 · 메뉴 · 직원 PIN 해시 · 감사 기록 · 매입 · 설정이 모두 들어간다.
     그래서 사장(권한 'backup')만 만들고, 항상 암호를 걸어 내려받는다.
   - 암호화: 브라우저 내장 WebCrypto. 암호 → PBKDF2(SHA-256, 210,000회) → AES-GCM 256.
     암호는 어디에도 저장하지 않는다. 잃어버리면 그 파일은 열 수 없다.
   - 직원 · 점장은 전체 백업을 만들 수 없다. 세무용 자료는 services/tax.js (매출 · 세금만).
   - 예전(1단계 이전) 암호 없는 .json 백업도 복원은 된다. */
'use strict';

var BACKUP_FORMAT = 'mgpos-backup-enc-1';
var BACKUP_KDF_ITER = 210000;

function cryptoReady() {
  return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues && window.TextEncoder && window.TextDecoder);
}
function bytesToB64(u8) {
  var s = '', CH = 0x8000;
  for (var i = 0; i < u8.length; i += CH) { s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); }
  return btoa(s);
}
function b64ToBytes(b64) {
  var s = atob(b64), u8 = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) { u8[i] = s.charCodeAt(i); }
  return u8;
}
function deriveBackupKey(pass, salt, iter) {
  var enc = new TextEncoder();
  return crypto.subtle.importKey('raw', enc.encode(String(pass)), 'PBKDF2', false, ['deriveKey']).then(function (base) {
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  });
}
function encryptBackup(obj, pass) {
  var salt = crypto.getRandomValues(new Uint8Array(16));
  var iv = crypto.getRandomValues(new Uint8Array(12));
  return deriveBackupKey(pass, salt, BACKUP_KDF_ITER).then(function (key) {
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  }).then(function (ct) {
    return {
      format: BACKUP_FORMAT, app: APP_ID, version: APP_VERSION, created_at: new Date().toISOString(),
      kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: BACKUP_KDF_ITER, salt: bytesToB64(salt) },
      cipher: { name: 'AES-GCM', iv: bytesToB64(iv) },
      data: bytesToB64(new Uint8Array(ct))
    };
  });
}
/* 암호가 틀리면 AES-GCM 이 실패한다 → Error('wrongpass') */
function decryptBackup(env, pass) {
  if (!cryptoReady()) { return Promise.reject(new Error('nocrypto')); }
  var salt = b64ToBytes(env.kdf.salt), iv = b64ToBytes(env.cipher.iv);
  return deriveBackupKey(pass, salt, num(env.kdf.iterations) || BACKUP_KDF_ITER).then(function (key) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, b64ToBytes(env.data));
  }).then(function (pt) {
    return JSON.parse(new TextDecoder().decode(pt));
  }, function () { throw new Error('wrongpass'); });
}

/* 전체 데이터 모으기 */
function collectBackupData() {
  var names = storeNames(), jobs = [];
  for (var i = 0; i < names.length; i++) { jobs.push(dbAll(names[i])); }
  return Promise.all(jobs).then(function (res) {
    var data = { app: APP_ID, version: APP_VERSION, db_ver: DB_VER, exported_at: new Date().toISOString(), counts: {} };
    for (var j = 0; j < names.length; j++) { data[names[j]] = res[j]; data.counts[names[j]] = res[j].length; }
    return data;
  });
}

/* 사장 암호로 잠근 전체 백업 파일을 내려받는다. 파일 이름을 돌려준다 */
function exportBackup(pass) {
  if (!can(actor(), 'backup')) { showToast(t('auth.denied')); return Promise.resolve(null); }
  if (!cryptoReady()) { showToast(t('bk.noCrypto')); return Promise.resolve(null); }
  var counts = null, now = new Date();
  var name = 'mokgumeong-backup-' + ymd(now) + '-' + pad2(now.getHours()) + pad2(now.getMinutes()) + '.mgbak';
  var prev = { at: S.settings.last_backup_at || null, name: S.settings.last_backup_name || '' };
  /* 백업 안의 설정에도 "이 백업 시각"이 들어가도록 먼저 적어 둔다 (실패하면 되돌린다) */
  S.settings.last_backup_at = now.getTime();
  S.settings.last_backup_name = name;
  return dbPut('settings', S.settings).then(collectBackupData).then(function (data) {
    counts = data.counts;
    return encryptBackup(data, pass);
  }).then(function (env) {
    downloadText(name, JSON.stringify(env), 'application/octet-stream');
    return audit('backup_export', name, null, { counts: counts, encrypted: true });
  }).then(function () { return name; }).catch(function (e) {
    S.settings.last_backup_at = prev.at; S.settings.last_backup_name = prev.name;
    dbPut('settings', S.settings);
    throw e;
  });
}

/* 파일 읽기: 암호화된 백업이면 { encrypted: true, env }, 예전 평문이면 { encrypted: false, data } */
function importBackup(file) {
  return new Promise(function (resolve, reject) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var obj = JSON.parse(String(fr.result));
        if (obj && obj.format === BACKUP_FORMAT && obj.data) { resolve({ encrypted: true, env: obj }); return; }
        if (obj && obj.settings) { resolve({ encrypted: false, data: obj }); return; }
        reject(new Error('bad'));
      } catch (e) { reject(e); }
    };
    fr.onerror = function () { reject(new Error('read')); };
    fr.readAsText(file);
  });
}

/* 복원: 지금 데이터를 모두 지우고 백업 내용으로 바꾼다 */
function restoreBackupData(data) {
  if (!data || !data.settings || (data.app && data.app !== APP_ID)) { return Promise.reject(new Error('bad')); }
  var names = storeNames(), jobs = [];
  for (var i = 0; i < names.length; i++) { jobs.push(dbClear(names[i])); }
  return Promise.all(jobs).then(function () {
    var puts = [];
    for (var j = 0; j < names.length; j++) {
      var rows = data[names[j]] || [];
      for (var k = 0; k < rows.length; k++) { puts.push(dbPut(names[j], rows[k])); }
    }
    return Promise.all(puts);
  }).then(function () {
    return audit('backup_restore', data.exported_at || '', null, { counts: data.counts || null });
  });
}

/* 마지막 백업이 며칠 전인지 (없으면 null) */
function daysSinceBackup() {
  var at = S.settings && S.settings.last_backup_at;
  if (!at) { return null; }
  return Math.floor((Date.now() - at) / 86400000);
}
