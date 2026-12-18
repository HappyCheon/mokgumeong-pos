/* 클릭 · 입력 이벤트 연결 */
'use strict';

/* ============================================================
   28) 이벤트
   ============================================================ */
function closestAct(el) {
  var n = el;
  while (n && n !== document) {
    if (n.getAttribute && n.getAttribute('data-act')) { return n; }
    n = n.parentNode;
  }
  return null;
}
document.addEventListener('click', function (e) {
  var el = closestAct(e.target);
  if (!el) { return; }
  e.preventDefault();
  touchActivity();
  var act = el.getAttribute('data-act');
  var d = {};
  var attrs = ['n', 'id', 'k', 'v', 'p', 'd', 'g', 'o', 'max', 'i'];
  for (var i = 0; i < attrs.length; i++) {
    var v = el.getAttribute('data-' + attrs[i]);
    if (v !== null) { d[attrs[i]] = v; }
  }
  doAction(act, d);
});
document.addEventListener('input', function (e) {
  var el = e.target;
  if (!el || !el.getAttribute) { return; }
  var b = el.getAttribute('data-bind');
  if (!b) { return; }
  var m = /^g(ko|id)_(\d+)$/.exec(b);
  if (m && S.form.optRows && S.form.optRows[num(m[2])]) {
    var row = S.form.optRows[num(m[2])];
    if (m[1] === 'ko') { row.name_ko = el.value; } else { row.name_id = el.value; }
    return;
  }
  S.form[b] = el.value;
  if (S.sheet && S.sheet.type === 'options' && b === 'memo') { S.sheet.memo = el.value; }
});
document.addEventListener('change', function (e) {
  var el = e.target;
  if (!el || !el.id) { return; }
  if (el.id === 'backupFile' && el.files && el.files.length) { handleRestoreFile(el.files[0]); return; }
  if (el.id === 'se_lang') {
    /* 화면 언어는 고르는 즉시 바뀐다 */
    var prevUi = S.settings.ui_language || 'ko';
    collectSettings();
    var picked = S.settings.ui_language;
    S.settings.ui_language = prevUi;
    if (picked !== prevUi) { safe(function () { return changeLanguage(picked); }); }
    return;
  }
  if (el.id === 'se_receipt_lang') {
    /* 영수증 언어도 고르는 즉시 저장 */
    collectSettings();
    safe(function () {
      return dbPut('settings', S.settings).then(function () { render(); });
    });
    return;
  }
});
document.addEventListener('touchstart', function () { touchActivity(); }, { passive: true });
