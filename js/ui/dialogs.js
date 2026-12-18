/* PIN · 키패드 · 확인 · 잠금 창 */
'use strict';

/* ---------- PIN ---------- */
function renderPin() {
  var p = S.pin;
  var h = '<div class="ov center"><div class="sheet" style="max-width:480px">';
  h += '<div class="sheet-hd"><div class="h">' + esc(p.title) + '</div>' +
    '<button class="btn sm" data-act="pinCancel">' + esc(t('common.cancel')) + '</button></div>';
  h += '<div class="sheet-bd">';
  h += '<div class="pinbox">';
  for (var i = 0; i < 4; i++) { h += '<i class="' + (i < p.value.length ? 'on' : '') + '"></i>'; }
  h += '</div>';
  if (p.err) { h += '<div class="banner warn" style="margin-top:10px">' + esc(p.err) + '</div>'; }
  if (S.settings && S.settings.test_mode) {
    h += '<div class="tiny muted" style="margin-top:10px">' + esc(t('lk.hint', { a: '1234', b: '1111', c: '2222' })) + '</div>';
  }
  h += '<div class="kp">';
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'ok'];
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var label = key === 'ok' ? t('common.ok') : key;
    h += '<button' + (key === 'ok' ? ' class="fn"' : '') + ' data-act="pinKey" data-k="' + key + '">' + esc(label) + '</button>';
  }
  h += '</div>';
  h += '</div></div></div>';
  return h;
}

/* ---------- 키패드 ---------- */
function renderKeypad() {
  var k = S.keypad;
  var disp = '';
  if (k.kind === 'pin') { disp = dots(String(k.value).length); }
  else if (k.kind === 'percent') { disp = (k.value === '' ? '0' : k.value) + '%'; }
  else if (k.kind === 'money') { disp = fmtNum(k.value === '' ? 0 : k.value); }
  else if (k.kind === 'code') { disp = (k.value === '' ? '' : String(k.value)); }
  else { disp = (k.value === '' ? '0' : fmtNum(k.value)); }
  var h = '<div class="ov center"><div class="sheet" style="max-width:460px">';
  h += '<div class="sheet-hd"><div class="h">' + esc(k.title || '') + '</div>' +
    '<button class="btn sm" data-act="kpClose">' + esc(t('common.cancel')) + '</button></div>';
  h += '<div class="sheet-bd">';
  if (k.hint) { h += '<div class="tiny muted" style="margin-bottom:8px">' + esc(k.hint) + '</div>'; }
  h += '<div class="kpv">' + esc(disp) + '</div>';
  h += '<div class="kp">';
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', (k.kind === 'money' ? '000' : '00'), '0', '⌫'];
  for (var i = 0; i < keys.length; i++) {
    h += '<button data-act="kpKey" data-k="' + keys[i] + '">' + keys[i] + '</button>';
  }
  h += '<button class="fn" data-act="kpKey" data-k="clear">' + esc(t('common.clear')) + '</button>';
  h += '<button class="fn" data-act="kpOk" style="grid-column:span 2;background:#15803d;color:#fff;border-color:#15803d">' + esc(t('common.ok')) + '</button>';
  h += '</div>';
  h += '</div></div></div>';
  return h;
}

/* ---------- 확인 ---------- */
function renderConfirm() {
  var c = S.confirm;
  var h = '<div class="ov center"><div class="sheet" style="max-width:560px">';
  h += '<div class="sheet-hd"><div class="h">' + esc(c.title) + '</div></div>';
  h += '<div class="sheet-bd"><div style="font-size:21px;line-height:1.5">' + esc(c.msg) + '</div></div>';
  h += '<div class="sheet-ft"><button class="btn lg" data-act="cfNo">' + esc(t('common.no')) + '</button>' +
    '<div class="grow"></div><button class="btn main" data-act="cfYes">' + esc(c.ok || t('common.yes')) + '</button></div>';
  h += '</div></div>';
  return h;
}

/* ---------- 잠금 ---------- */
function renderLock() {
  var p = S.pin || { value: '', err: '' };
  var h = '<div class="ov center" style="background:rgba(17,24,39,.92)"><div class="sheet" style="max-width:480px">';
  h += '<div class="sheet-hd"><div class="h">🔒 ' + esc(t('lk.title')) + '</div></div>';
  h += '<div class="sheet-bd">';
  h += '<div class="pinbox">';
  for (var i = 0; i < 4; i++) { h += '<i class="' + (i < (p.value || '').length ? 'on' : '') + '"></i>'; }
  h += '</div>';
  if (p.err) { h += '<div class="banner warn" style="margin-top:10px">' + esc(p.err) + '</div>'; }
  if (S.settings && S.settings.test_mode) {
    h += '<div class="tiny muted" style="margin-top:10px">' + esc(t('lk.hint', { a: '1234', b: '1111', c: '2222' })) + '</div>';
  }
  h += '<div class="kp">';
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'ok'];
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    h += '<button' + (key === 'ok' ? ' class="fn"' : '') + ' data-act="lockKey" data-k="' + key + '">' +
      esc(key === 'ok' ? t('lk.unlock') : key) + '</button>';
  }
  h += '</div></div></div></div>';
  return h;
}
