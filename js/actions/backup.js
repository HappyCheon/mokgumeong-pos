/* 백업 · 복원 · 세무 자료 버튼 동작 */
'use strict';

var BACKUP_MIN_PASS = 8;

function openBackupScreen() {
  S.screen = 'backup';
  return refreshTaxPreview();
}
function refreshTaxPreview() {
  S.backup.tax = null;
  render();
  return loadTaxData(taxMonthRange(S.backup.taxBack)).then(function (d) { S.backup.tax = d; render(); });
}

/* 암호 창 열기. onDone(파일이름) 은 마감에서 쓴다 */
function openBackupExport(onDone) {
  if (!can(actor(), 'backup')) { showToast(t('auth.denied')); return; }
  if (!cryptoReady()) { showToast(t('bk.noCrypto')); return; }
  S.sheet = { type: 'backupPass', mode: 'export', onDone: onDone || null, busy: false };
  render();
  focusSoon('bkPass1');
}
function focusSoon(id) { setTimeout(function () { var el = document.getElementById(id); if (el) { el.focus(); } }, 30); }

function backupPassOk() {
  var sh = S.sheet;
  if (!sh || sh.type !== 'backupPass' || sh.busy) { return; }
  var p1 = (document.getElementById('bkPass1') || {}).value || '';
  if (sh.mode === 'export') {
    var p2 = (document.getElementById('bkPass2') || {}).value || '';
    if (p1.length < BACKUP_MIN_PASS) { showToast(t('bk.passShort', { n: BACKUP_MIN_PASS })); return; }
    if (p1 !== p2) { showToast(t('bk.passDiff')); return; }
    sh.busy = true; render();
    return exportBackup(p1).then(function (name) {
      S.sheet = null; render();
      if (name) {
        showToast(t('bk.done', { name: name }));
        if (sh.onDone) { sh.onDone(name); }
      }
    }, function (e) { sh.busy = false; render(); throw e; });
  }
  /* 복원: 암호 풀기 → 확인 → 바꾸기 */
  if (!p1) { return; }
  sh.busy = true; render();
  return decryptBackup(sh.env, p1).then(function (data) {
    S.sheet = null;
    askRestore(data);
  }, function (e) {
    sh.busy = false; render(); focusSoon('bkPass1');
    showToast(e && e.message === 'nocrypto' ? t('bk.noCrypto') : t('bk.wrongPass'));
  });
}

/* 파일을 골랐을 때 */
function handleRestoreFile(file) {
  if (!file) { return; }
  if (!can(actor(), 'backup')) { showToast(t('auth.denied')); return; }
  importBackup(file).then(function (res) {
    if (res.encrypted) {
      S.sheet = { type: 'backupPass', mode: 'import', env: res.env, busy: false };
      render(); focusSoon('bkPass1');
    } else {
      askRestore(res.data);
    }
  }).catch(function () { showToast(t('se.badFile')); });
}
function askRestore(data) {
  var at = data.exported_at ? new Date(data.exported_at) : null;
  var when = (at && !isNaN(at.getTime())) ? (ymdDash(ymd(at)) + ' ' + hm(at.getTime())) : '?';
  var cnt = (data.orders || []).length;
  askConfirm(t('se.restore'), t('bk.restoreConfirm', { at: when, n: cnt }), t('common.yes'), function () {
    restoreBackupData(data).then(function () {
      showToast(t('se.restored'));
      setTimeout(function () { location.reload(); }, 900);
    }, function () { showToast(t('se.badFile')); });
  });
}

/* 사장이 로그인했는데 백업이 7일 넘게 없으면 알린다 */
function remindBackup(who) {
  if (!can(who, 'backup')) { return; }
  var d = daysSinceBackup();
  if (d !== null && d < 7) { return; }
  setTimeout(function () { showToast(d === null ? t('bk.remindNever') : t('bk.remind', { n: d })); }, 400);
}
