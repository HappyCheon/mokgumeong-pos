/* 번역 함수 t() · 이름 표시 · 테이블 번호 도우미 */
'use strict';

var LANG = 'ko';

function t(k, vars) {
  var dict = I18N[LANG] || I18N.ko;
  var s = dict[k];
  if (s === undefined) { s = I18N.ko[k]; }
  if (s === undefined) { return k; }
  if (vars) {
    for (var p in vars) {
      if (Object.prototype.hasOwnProperty.call(vars, p)) {
        s = s.split('{' + p + '}').join(String(vars[p]));
      }
    }
  }
  return s;
}

/* 화면 언어에 따라 <html lang>과 브라우저 탭 제목도 바꾼다 */
function syncDocLang() {
  try {
    document.documentElement.lang = (LANG === 'id') ? 'id' : 'ko';
    document.title = t('app.title') + ' · ' + t('test.badge');
  } catch (e) { }
}
/* 매장 이름: 화면 언어에 맞는 이름을 우선 보여 준다 */
function storeName() {
  var st = S.settings || {};
  if (LANG === 'id') { return st.store_name_id || st.store_name || ''; }
  return st.store_name || st.store_name_id || '';
}
/* 샘플 직원 이름: 인도네시아어 화면에서는 익숙한 표기로 */
var STAFF_NAME_ID = { '사장': 'Pemilik', '데위': 'Dewi', '리나': 'Lina', '수미': 'Sumi' };
function staffDisplayName(s, lang) {
  if (!s) { return ''; }
  lang = lang || LANG;
  if (lang === 'id' && STAFF_NAME_ID[s.name]) { return STAFF_NAME_ID[s.name]; }
  return s.name || '';
}
function staffLabel(s) { return staffDisplayName(s, LANG); }
/* 할인 사유: 저장된 값이 한/인 어느 쪽이어도 현재 언어로 보여 준다 */
function reasonKeyOf(r) {
  if (!r) { return ''; }
  var keys = ['disc.r1', 'disc.r2', 'disc.r3', 'disc.r4'], i;
  for (i = 0; i < keys.length; i++) {
    if (r === keys[i] || r === I18N.ko[keys[i]] || r === I18N.id[keys[i]]) { return keys[i]; }
  }
  return r;
}
function reasonLabel(r) {
  if (!r) { return ''; }
  var k = reasonKeyOf(r), keys = ['disc.r1', 'disc.r2', 'disc.r3', 'disc.r4'];
  for (var i = 0; i < keys.length; i++) { if (k === keys[i]) { return t(k); } }
  return r;
}
/* 테이블 수: settings.table_count 가 기준 (없는 옛 데이터는 table_numbers 길이로) */
function tableCount(st) {
  st = st || S.settings || {};
  var n = num(st.table_count, 0);
  if (n < 1 && st.table_numbers && st.table_numbers.length) { n = st.table_numbers.length; }
  return Math.max(1, n);
}
/* 테이블 번호 목록: 항상 1, 2, 3, …, N 으로 연속 */
function tableList(st) {
  var n = tableCount(st), arr = [], i;
  for (i = 1; i <= n; i++) { arr.push(i); }
  return arr;
}
/* settings.table_numbers 를 1..N 으로 맞춘다. minCount(사용 중인 테이블 번호 등)가 더 크면 그때까지 살린다.
   바뀐 내용이 있으면 true 를 돌려준다. */
function syncTableNumbers(st, minCount) {
  st = st || S.settings || {};
  var n = Math.max(1, tableCount(st), num(minCount, 1));
  var same = (num(st.table_count, 0) === n) && !!(st.table_numbers && st.table_numbers.length === n);
  var arr = [], i;
  for (i = 1; i <= n; i++) {
    arr.push(i);
    if (same && num(st.table_numbers[i - 1]) !== i) { same = false; }
  }
  st.table_count = n;
  st.table_numbers = arr;
  return !same;
}
