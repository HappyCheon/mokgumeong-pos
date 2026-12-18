/* PIN · 잠금 · 확인 */
'use strict';

/* ---------- PIN · 잠금 ---------- */
/* 권한 확인은 auth/permissions.js 의 requirePerm() 을 쓴다.
   askPin(제목, 권한이름, cb): 그 권한을 가진 사람의 PIN을 받아 cb(그 사람) — 화면 주인은 바뀌지 않는다 */
function askPin(title, mode, cb) {
  S.pin = { title: title, mode: mode || 'settings', value: '', err: '', cb: cb };
  render();
}
function findStaffByPin(pin) {
  var h = pinHash(pin);
  for (var i = 0; i < S.staffList.length; i++) {
    if (S.staffList[i].active !== false && S.staffList[i].pin_hash === h) { return S.staffList[i]; }
  }
  return null;
}
function pinKeyPress(k) {
  if (S.locked) {
    if (!S.pin) { S.pin = { title: t('lk.title'), mode: 'any', value: '', err: '', cb: null }; }
    var lk = S.pin;
    if (k === '⌫') { lk.value = lk.value.slice(0, lk.value.length - 1); lk.err = ''; render(); return; }
    if (k === 'ok') {
      var found = findStaffByPin(lk.value);
      if (!found) { lk.value = ''; lk.err = t('lk.wrong'); vibrate(); render(); return; }
      var changed = !S.staff || S.staff.id !== found.id;
      S.staff = found; S.screenActor = null;
      S.locked = false; S.pin = null; S.lastActivity = Date.now();
      audit('login', found.id, null, null, { role: found.role });
      remindBackup(found);
      if (changed && ADMIN_SCREENS.indexOf(S.screen) >= 0) { return goTables(); }
      render();
      return;
    }
    if (/^[0-9]$/.test(k) && lk.value.length < 4) { lk.value += k; render(); }
    return;
  }
  var p = S.pin;
  if (!p) { return; }
  if (k === '⌫') { p.value = p.value.slice(0, p.value.length - 1); p.err = ''; render(); return; }
  if (k === 'ok') { attemptPin(); return; }
  if (/^[0-9]$/.test(k) && p.value.length < 4) { p.value += k; render(); }
}
function attemptPin() {
  var p = S.pin;
  var staff = findStaffByPin(p.value);
  if (!staff) { p.value = ''; p.err = t('lk.wrong'); vibrate(); render(); return; }
  if (p.mode !== 'any' && !can(staff, p.mode)) { p.value = ''; p.err = t('auth.denied'); vibrate(); render(); return; }
  var cb = p.cb;
  S.pin = null;
  render();
  if (cb) { cb(staff); }
}
function lockKeyPress(k) { pinKeyPress(k); }
function unlockApp() {
  S.locked = false;
  S.pin = null;
  render();
}

/* 확인 모달 */
function askConfirm(title, msg, okLabel, fn) {
  S.confirm = { title: title, msg: msg, ok: okLabel, fn: fn };
  render();
}

