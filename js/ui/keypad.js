/* 키패드 동작 */
'use strict';

/* ============================================================
   25) 키패드
   ============================================================ */
function openKeypad(opts) {
  S.keypad = {
    title: opts.title || '', hint: opts.hint || '', kind: opts.kind || 'int',
    value: (opts.value === undefined || opts.value === null) ? '' : String(opts.value),
    max: opts.max || (opts.kind === 'percent' ? 3 : 9),
    dirty: false, onOk: opts.onOk
  };
  render();
}
function keypadPress(k) {
  var kp = S.keypad;
  if (!kp) { return; }
  if (k === 'clear') { kp.value = ''; kp.dirty = true; render(); return; }
  if (k === '⌫') { kp.value = kp.value.slice(0, kp.value.length - 1); kp.dirty = true; render(); return; }
  if (k === 'ok') {
    var fn = kp.onOk;
    var raw = kp.value;
    S.keypad = null;
    if (fn) { fn(raw === '' ? '0' : raw); } else { render(); }
    return;
  }
  if (k === '00' || k === '000' || k === '0' || /^[0-9]$/.test(k)) {
    /* 미리 채워 둔 값은 첫 입력에서 지운다(계산기처럼) */
    var nv = (kp.dirty || kp.value === '') ? (kp.value + k) : k;
    if (kp.kind === 'money' || kp.kind === 'int' || kp.kind === 'percent') {
      nv = nv.replace(/^0+(?=\d)/, '');
    }
    if (nv.length > kp.max) { return; }
    kp.value = nv;
    kp.dirty = true;
    render();
  }
}
