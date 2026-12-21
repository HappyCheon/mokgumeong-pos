/* 오버레이 틀 · 시트 분기 */
'use strict';

/* ============================================================
   18) 오버레이 (시트 · 키패드 · PIN · 확인 · 잠금)
   ============================================================ */
function renderOverlay() {
  var h = '';
  if (S.sheet) { h += renderSheet(); }
  /* 잠금 화면은 renderLock 이 PIN 입력까지 그린다(같은 S.pin 을 쓰므로 중복으로 그리지 않는다) */
  if (S.pin && !S.locked) { h += renderPin(); }
  if (S.keypad) { h += renderKeypad(); }
  if (S.confirm) { h += renderConfirm(); }
  if (S.locked) { h += renderLock(); }
  return h;
}

function sheetHead(title, right) {
  return '<div class="sheet-hd"><div class="h">' + esc(title) + '</div>' + (right || '') +
    '<button class="btn sm" data-act="sheetClose">' + esc(t('common.close')) + '</button></div>';
}
function dots(n) {
  var s = '';
  for (var i = 0; i < n; i++) { s += '●'; }
  return s;
}

/* ---------- 시트 분기 ---------- */
function renderSheet() {
  var sh = S.sheet;
  if (sh.type === 'options') { return sheetOptions(); }
  if (sh.type === 'discount') { return sheetDiscount(); }
  if (sh.type === 'cash') { return sheetCash(); }
  if (sh.type === 'kitchen') { return sheetKitchen(); }
  if (sh.type === 'kitchenVoid') { return sheetKitchenVoid(sh); }
  if (sh.type === 'menuEdit') { return sheetMenuEdit(); }
  if (sh.type === 'groupEdit') { return sheetGroupEdit(); }
  if (sh.type === 'catManage') { return sheetCatManage(); }
  if (sh.type === 'staffEdit') { return sheetStaffEdit(); }
  if (sh.type === 'admin') { return sheetAdmin(); }
  if (sh.type === 'puPhoto') { return sheetPuPhoto(); }
  if (sh.type === 'backupPass') { return sheetBackupPass(); }
  if (sh.type === 'qrInbox') { return sheetQrInbox(); }
  if (sh.type === 'welcome') { return sheetWelcome(); }
  return '';
}
