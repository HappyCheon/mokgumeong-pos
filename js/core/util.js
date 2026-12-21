/* 작은 도구 (날짜 · 숫자 · 금액 표시) */
'use strict';

/* ------------------------------------------------------------
   2) 작은 도구들
   ------------------------------------------------------------ */
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function pad3(n) { n = String(n); while (n.length < 3) { n = '0' + n; } return n; }
function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;')
    .split('"').join('&quot;').split("'").join('&#39;');
}
function uuid() {
  var r = '';
  for (var i = 0; i < 4; i++) { r += Math.random().toString(36).slice(2, 6); }
  return 'id-' + Date.now().toString(36) + '-' + r;
}
function num(v, def) {
  var n = parseInt(v, 10);
  if (isNaN(n)) { return def === undefined ? 0 : def; }
  return n;
}
function ymd(d) { return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()); }
function ymdDash(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function parseYmd(s) {
  var y = num(s.slice(0, 4)), m = num(s.slice(4, 6)), dd = num(s.slice(6, 8));
  return new Date(y, m - 1, dd);
}
function fmtNum(n) {
  n = Math.round(num(n));
  var neg = n < 0; if (neg) { n = -n; }
  var s = String(n), out = '', c = 0;
  for (var i = s.length - 1; i >= 0; i--) {
    out = s.charAt(i) + out; c++;
    if (c % 3 === 0 && i > 0) { out = '.' + out; }
  }
  return (neg ? '-' : '') + out;
}
function money(n) { return 'Rp ' + fmtNum(n); }
function moneyShort(n) {
  n = num(n);
  if (n >= 1000000) { return 'Rp ' + (Math.round(n / 100000) / 10) + ' jt'; }
  return money(n);
}
function krwOf(n, rate) {
  if (!rate) { return ''; }
  var v = Math.round(num(n) / rate / 100) * 100;
  var s = String(v), out = '', c = 0;
  for (var i = s.length - 1; i >= 0; i--) { out = s.charAt(i) + out; c++; if (c % 3 === 0 && i > 0) { out = ',' + out; } }
  return '₩' + out;
}
function hm(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function hms(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
function minutesSince(ts) { return Math.max(0, Math.floor((Date.now() - ts) / 60000)); }
function dateLabel(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
    ' (' + t('misc.wd' + d.getDay()) + ')';
}

/* 영업일 경계(기본 04:00) */
function cutoffMinutes(text) {
  var m = /^(\d{1,2}):(\d{2})$/.exec(String(text || '04:00'));
  if (!m) { return 240; }
  return num(m[1]) * 60 + num(m[2]);
}
function businessDateOf(ts, cutoff) {
  var d = new Date(ts);
  var mins = d.getHours() * 60 + d.getMinutes();
  if (mins < cutoffMinutes(cutoff)) { d.setDate(d.getDate() - 1); }
  return ymd(d);
}
function addDays(base, n) { var d = new Date(base.getTime()); d.setDate(d.getDate() + n); return d; }
function startOfWeek(d) {
  var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var wd = x.getDay(); /* 0=일 */
  var back = (wd === 0 ? 6 : wd - 1);
  return addDays(x, -back);
}
function monthStart(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
