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
  if (el.id === 'menuSearch') {
    /* 검색은 메뉴 격자만 다시 그린다 (입력칸 포커스 유지) */
    S.menuQuery = el.value;
    var grid = document.getElementById('menuGrid');
    if (grid) { grid.innerHTML = renderMenuGrid(); }
    return;
  }
  if (el.id === 'mnSearch') {
    /* 메뉴 관리 검색: 목록만 다시 그린다 (입력칸 포커스 유지) */
    S.menu.q = el.value;
    var ml = document.getElementById('mnList');
    if (ml) { ml.innerHTML = renderMenuList(); }
    var mc = document.getElementById('mnCount');
    if (mc) { mc.textContent = t('mn.count', { n: menuFiltered().length }); }
    return;
  }
  var pf = el.getAttribute('data-pu');
  if (pf) { puDraftSet(pf, el.value); return; }
  var b = el.getAttribute('data-bind');
  if (!b) { return; }
  var cm = /^c(ko|id)_(\d+)$/.exec(b);
  if (cm && S.form.cats && S.form.cats[num(cm[2])]) {
    S.form.cats[num(cm[2])][cm[1] === 'ko' ? 'name_ko' : 'name_id'] = el.value;
    return;
  }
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
  if (!el || !el.getAttribute) { return; }
  /* 재료 매입: 입력 초안 · 거래처/품목 바로 저장 · 영수증 사진 */
  var pf = el.getAttribute('data-pu');
  if (pf) {
    puDraftSet(pf, el.value);
    if (pf === 'ingredient_id') { safe(puIngredientPicked); }
    else if (pf === 'supplier_id') { render(); }
    return;
  }
  var ms = el.getAttribute('data-master');
  if (ms) { safe(function () { return puMasterSet(ms, el.value); }); return; }
  if (el.id === 'puPhotoFile' && el.files && el.files.length) { safe(function () { return puPhotoPicked(el.files[0]); }); return; }
  if (!el.id) { return; }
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
/* ---------- 키보드 (카운터 PC) ----------
   숫자 · Backspace · Enter : 열려 있는 PIN / 키패드 / 현금 / 할인 입력
   F1 테이블 · F2 메뉴 검색 · F6 할인 · F8 주방 전송 · F9 결제(주문 화면) / 승인 완료(결제 화면) · Esc 닫기 · 뒤로 */
/* 메뉴 검색 지우기 (focus: 검색칸에 커서 두기) */
function clearMenuSearch(focus) {
  S.menuQuery = '';
  var g = document.getElementById('menuGrid'); if (g) { g.innerHTML = renderMenuGrid(); }
  var q = document.getElementById('menuSearch');
  if (q) { q.value = ''; if (focus) { q.focus(); } }
}
function keyToPad(e) {
  if (/^[0-9]$/.test(e.key)) { return e.key; }
  if (e.key === 'Backspace') { return '⌫'; }
  if (e.key === 'Delete') { return 'clear'; }
  if (e.key === 'Enter' || e.key === 'NumpadEnter') { return 'ok'; }
  return null;
}
function inTextField(el) {
  if (!el || !el.tagName) { return false; }
  var tg = el.tagName.toLowerCase();
  return tg === 'textarea' || tg === 'select' || (tg === 'input' && el.type !== 'button' && el.type !== 'checkbox');
}
document.addEventListener('keydown', function (e) {
  if (!S.settings) { return; }
  touchActivity();
  var k = keyToPad(e);
  /* 1) 잠금 · PIN */
  if (S.locked || S.pin) {
    if (e.key === 'Escape' && S.pin && !S.locked) { e.preventDefault(); doAction('pinCancel', {}); return; }
    if (k) { e.preventDefault(); safe(function () { pinKeyPress(k); }); }
    return;
  }
  /* 2) 확인 창 */
  if (S.confirm) {
    if (e.key === 'Enter') { e.preventDefault(); doAction('cfYes', {}); }
    else if (e.key === 'Escape') { e.preventDefault(); doAction('cfNo', {}); }
    return;
  }
  /* 3) 숫자 키패드 */
  if (S.keypad) {
    if (e.key === 'Escape') { e.preventDefault(); doAction('kpClose', {}); return; }
    if (k) { e.preventDefault(); keypadPress(k); }
    return;
  }
  /* 4) 시트 (현금 · 할인 · 그 밖) */
  if (S.sheet) {
    if (e.key === 'Escape') { e.preventDefault(); doAction('sheetClose', {}); return; }
    if (S.sheet.type === 'backupPass' && e.key === 'Enter') {
      e.preventDefault();
      if (S.sheet.mode === 'export' && e.target && e.target.id === 'bkPass1') { var p2 = document.getElementById('bkPass2'); if (p2) { p2.focus(); return; } }
      doAction('backupPassOk', {});
      return;
    }
    if (inTextField(e.target)) { return; }
    if (S.sheet.type === 'cash' && k) {
      e.preventDefault();
      if (k === 'ok') { var acc = document.querySelector('[data-act="cashAccept"]'); if (acc && !acc.disabled) { doAction('cashAccept', {}); } }
      else { safe(function () { cashKeyPress(k); }); }
      return;
    }
    if (S.sheet.type === 'discount' && k) {
      e.preventDefault();
      if (k === 'ok') { doAction('discApply', {}); } else { safe(function () { discKeyPress(k); }); }
      return;
    }
    if (S.sheet.type === 'kitchen' && (e.key === 'Enter' || e.key === 'F8')) { e.preventDefault(); doAction('kitchenSend', {}); return; }
    return;
  }
  /* 클라우드 기기 계정: 비밀번호 칸에서 Enter = 로그인 */
  if (e.key === 'Enter' && e.target && e.target.id === 'se_cloud_pass') { e.preventDefault(); doAction('cloudSignIn', {}); return; }
  /* 5) 화면 단축키 */
  var scr = S.screen;
  switch (e.key) {
    case 'F1':
      e.preventDefault();
      if (scr === 'payment') { doAction('navBack', {}); doAction('navBack', {}); }   /* 결제 → 주문(저장) → 테이블 */
      else if (scr !== 'tables') { doAction('navBack', {}); }
      return;
    case 'F2':
      e.preventDefault();
      if (scr === 'order') { var q = document.getElementById('menuSearch'); if (q) { q.focus(); q.select(); } }
      return;
    case 'F6': if (scr === 'order') { e.preventDefault(); doAction('openDiscount', {}); } return;
    case 'F8': if (scr === 'order') { e.preventDefault(); doAction('openKitchen', {}); } return;
    case 'F9':
      if (scr === 'order') { e.preventDefault(); doAction('openPayment', {}); }
      else if (scr === 'payment') { e.preventDefault(); doAction('payApprove', {}); }
      return;
    case 'Escape':
      /* 검색어가 있으면 Esc는 검색어만 지운다 */
      if (scr === 'order' && S.menuQuery) { e.preventDefault(); clearMenuSearch(true); return; }
      if (inTextField(e.target) && e.target.value) {
        e.target.value = '';
        if (e.target.getAttribute('data-pu')) { puDraftSet(e.target.getAttribute('data-pu'), ''); }
        return;
      }
      if (scr !== 'tables') { e.preventDefault(); doAction('navBack', {}); }
      return;
    case 'Enter':
      /* 매입 입력칸에서 Enter = 저장 */
      if (scr === 'purchase' && e.target && e.target.getAttribute && e.target.getAttribute('data-pu') && e.target.tagName.toLowerCase() === 'input') {
        e.preventDefault();
        puDraftSet(e.target.getAttribute('data-pu'), e.target.value);
        doAction('puSave', {});
        return;
      }
      /* 검색 결과가 하나뿐이면 Enter로 담는다 */
      if (scr === 'order' && e.target && e.target.id === 'menuSearch') {
        var cards = document.querySelectorAll('#menuGrid .mcard');
        if (cards.length === 1) {
          e.preventDefault();
          doAction('addItem', { id: cards[0].getAttribute('data-id') });
          if (!S.sheet) { clearMenuSearch(true); }   /* 옵션 없는 메뉴: 바로 다음 메뉴를 칠 수 있게 */
        }
      }
      return;
    default: return;
  }
});
document.addEventListener('touchstart', function () { touchActivity(); }, { passive: true });
