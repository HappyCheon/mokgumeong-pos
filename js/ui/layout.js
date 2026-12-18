/* 화면 틀 (머리줄 · 본문 · 아래줄) */
'use strict';

/* ------------------------------------------------------------
   9) 공통 조각
   ------------------------------------------------------------ */
function render() {
  var app = document.getElementById('app');
  if (!app) { return; }
  if (!S.settings) {
    app.innerHTML = '<div class="empty" style="margin:auto">' + esc(S.dbError || '…') + '</div>';
    return;
  }
  app.innerHTML = renderHeader() + renderBody() + renderFooter();
  /* 모바일 장바구니 서랍: 상태가 바뀔 때만 클래스를 바꿔 미끄러지는 동작을 살린다 */
  var wantOpen = !!S.cartOpen, isOpen = app.classList.contains('cart-open');
  if (wantOpen && !isOpen) {
    app.classList.remove('cart-open');
    var _reflow = app.offsetWidth; /* 강제 리플로우: 닫힌 위치에서 출발해야 미끄러지는 동작이 보인다 */
    if (_reflow >= 0) { app.classList.add('cart-open'); }
  } else if (!wantOpen && isOpen) {
    app.classList.remove('cart-open');
  }
  var ov = document.getElementById('overlay');
  var ovHtml = renderOverlay();
  ov.className = ovHtml ? 'has' : '';
  ov.innerHTML = ovHtml;
  var tt = document.getElementById('toast');
  tt.innerHTML = S.toast ? '<div class="toast">' + esc(S.toast) + '</div>' : '';
}

function renderHeader() {
  var h = '';
  var back = (S.screen !== 'tables');
  var title = '', sub = '';
  var st = S.settings;
  if (S.screen === 'tables') {
    title = storeName();
    sub = dateLabel(new Date());
  } else if (S.screen === 'order' && S.order) {
    title = S.order.table_no
      ? (t('order.tableNo', { n: S.order.table_no }) + ' · ' + t('order.guests', { n: S.order.guest_count || 0 }))
      : (t('order.take') + ' #' + S.order.order_no);
    sub = '#' + S.order.order_no;
  } else if (S.screen === 'payment' && S.order) {
    title = t('pay.title') + ' · ' + (S.order.table_no ? t('order.tableNo', { n: S.order.table_no }) : t('order.take'));
    sub = '#' + S.order.order_no;
  } else if (S.screen === 'receipt' && S.order) {
    title = t('rc.title');
    sub = '#' + S.order.order_no;
  } else if (S.screen === 'closing') {
    title = t('cl.title');
    sub = dateLabel(new Date());
  } else if (S.screen === 'menu') {
    title = t('mn.title');
    sub = storeName();
  } else if (S.screen === 'staff') {
    title = t('st.title');
    sub = storeName();
  } else if (S.screen === 'settings') {
    title = t('se.title');
    sub = storeName();
  } else if (S.screen === 'backup') {
    title = t('bk.title');
    sub = storeName();
  } else if (S.screen === 'purchase') {
    title = t('pu.title');
    sub = can(actor(), 'purchase.report') ? storeName() : t('pu.mineToday');
  }

  h += '<header id="hdr" data-screen="' + esc(S.screen) + '">';
  if (back) { h += '<button class="back" data-act="navBack" aria-label="' + esc(t('common.back')) + '">←</button>'; }
  else { h += '<span class="logo" aria-hidden="true">' + esc(String(storeName()).charAt(0)) + '</span>'; }
  h += '<div class="titles"><div class="t1">' + esc(title) + '</div><div class="t2">' + esc(sub) + '</div></div>';
  if (S.screen === 'order') {
    h += '<div class="who" id="saveState">' + esc(S.savedMsg || t('order.saved')) + '</div>';
  }
  h += syncBadge();
  h += qrHeaderBtn();
  h += '<span class="badge">' + esc(t('test.badge')) + '</span>';
  h += '<span class="who">' + esc(S.staff ? (staffLabel(S.staff) === roleLabel(S.staff.role) ? staffLabel(S.staff) : staffLabel(S.staff) + ' · ' + roleLabel(S.staff.role)) : '-') + '</span>';
  h += '<span class="clock" id="clock">' + esc(S.clock) + '</span>';
  /* 자물쇠 상태: 해제(열림) = 🔓, 잠금(보호) = 🔒 */
  var lockTip = S.locked ? t('lk.lockedTip') : t('lk.unlockedTip');
  h += '<button class="hbtn lk' + (S.locked ? ' lk-locked' : ' lk-open') + '" data-act="lockNow" data-lock-state="' +
    (S.locked ? 'locked' : 'open') + '" title="' + esc(lockTip) + '" aria-label="' + esc(lockTip) + '">' +
    (S.locked ? '🔒' : '🔓') + '</button>';
  h += '<button class="hbtn lang" data-act="toggleLang" title="' + esc(t('se.lang')) + '" aria-label="' + esc(t('se.lang')) + '">' +
    (LANG === 'ko' ? 'ID' : 'KO') + '</button>';
  h += '<button class="hbtn" data-act="navSettings" title="' + esc(t('se.title')) + '" aria-label="' + esc(t('se.title')) + '">⚙</button>';
  h += '</header>';
  return h;
}

function renderBody() {
  if (S.screen === 'tables') { return renderTables(); }
  if (S.screen === 'order') { return renderOrder(); }
  if (S.screen === 'payment') { return renderPayment(); }
  if (S.screen === 'receipt') { return renderReceipt(); }
  if (S.screen === 'closing') { return renderClosing(); }
  if (S.screen === 'menu') { return renderMenu(); }
  if (S.screen === 'staff') { return renderStaff(); }
  if (S.screen === 'settings') { return renderSettings(); }
  if (S.screen === 'purchase') { return renderPurchase(); }
  if (S.screen === 'backup') { return renderBackup(); }
  return '<div class="empty">…</div>';
}

/* 아래줄 단축키 안내: [키, 문구키] 묶음들 */
function shortcutHint() {
  var h = '';
  for (var i = 0; i < arguments.length; i++) {
    h += '<span><b>' + esc(arguments[i][0]) + '</b>' + esc(t(arguments[i][1])) + '</span>';
  }
  return h;
}

function renderFooter() {
  var st = S.settings, h = '<footer id="ftr">';
  if (S.screen === 'tables') {
    h += '<div class="grow small tstats">' + esc(t('tables.today', { n: S.todayStats.count, amt: money(S.todayStats.total) })) + '</div>';
    h += '<button class="btn lg" data-act="newTakeaway">' + esc(t('tables.takeaway')) + '</button>';
    h += '<button class="btn lg" data-act="addTable">' + esc(t('tables.addtable')) + '</button>';
    h += '<button class="btn lg danger" data-act="delTable">' + esc(t('tables.deltable')) + '</button>';
  } else if (S.screen === 'order') {
    var tot = S.totals ? S.totals.grand_total : 0;
    h += '<button class="btn" data-act="openKitchen"><span class="lbl-full">' + esc(t('order.kitchen')) + '</span><span class="lbl-short">' + esc(t('order.kitchenShort')) + '</span> <kbd class="lbl-full">F8</kbd></button>';
    h += '<button class="btn" data-act="openDiscount">' + esc(t('order.discount')) + ' <kbd class="lbl-full">F6</kbd></button>';
    h += '<button class="btn danger" data-act="voidOrder"><span class="lbl-full">' + esc(t('order.void')) + '</span><span class="lbl-short">' + esc(t('order.voidShort')) + '</span></button>';
    h += '<div class="sp keys">' + shortcutHint(['F1', 'keys.tables'], ['F2', 'keys.search'], ['Esc', 'keys.back']) + '</div>';
    h += '<button class="btn main" data-act="openPayment">' + esc(t('order.pay')) + '&nbsp; ' + fmtNum(tot) + ' <kbd class="lbl-full">F9</kbd></button>';
  } else if (S.screen === 'payment') {
    h += '<button class="btn lg" data-act="payLater">' + esc(t('pay.later')) + '</button>';
    h += '<div class="sp keys">' + shortcutHint(['Esc', 'keys.back']) + '</div>';
    h += '<button class="btn main" data-act="payApprove">' +
      esc(S.pay.method === 'cash' ? t('pay.cashTake') : t('pay.approve')) + ' <kbd class="lbl-full">F9</kbd></button>';
  } else if (S.screen === 'receipt') {
    h += '<div class="grow"></div>';
    h += '<button class="btn lg" data-act="rcptClose">' + esc(t('rc.close')) + '</button>';
    h += '<button class="btn lg" data-act="rcptPrint">' + esc(t('rc.print')) + '</button>';
    h += '<button class="btn main" data-act="rcptImage">' + esc(t('rc.image')) + '</button>';
  } else if (S.screen === 'closing') {
    h += '<button class="btn lg" data-act="closingCsv">' + esc(t('cl.csv')) + '</button>';
    h += '<button class="btn lg" data-act="closingPrint">' + esc(t('cl.print')) + '</button>';
    h += '<div class="sp"></div>';
    h += '<button class="btn main" data-act="closingFinalize">' + esc(t('cl.finalize')) + '</button>';
  } else if (S.screen === 'menu') {
    h += '<button class="btn lg" data-act="menuPage" data-d="-1">◀</button>';
    h += '<div class="small">' + (S.menu.page + 1) + ' / ' + Math.max(1, Math.ceil(menuFiltered().length / 8)) + '</div>';
    h += '<button class="btn lg" data-act="menuPage" data-d="1">▶</button>';
    h += '<div class="sp"></div>';
    h += '<button class="btn main" data-act="menuNew">' + esc(t('mn.add')) + '</button>';
  } else if (S.screen === 'staff') {
    h += '<div class="grow"></div>';
    h += '<button class="btn main" data-act="staffNew">' + esc(t('st.add')) + '</button>';
  } else if (S.screen === 'settings') {
    h += '<div class="grow small muted">' + esc(t('misc.testInfo')) + '</div>';
    h += '<button class="btn main" data-act="settingsSave">' + esc(t('se.save')) + '</button>';
  } else if (S.screen === 'backup') {
    h += '<div class="sp keys">' + shortcutHint(['Esc', 'keys.back']) + '</div>';
  } else if (S.screen === 'purchase') {
    h += '<div class="sp keys">' + shortcutHint(['Enter', 'pu.keySave'], ['Esc', 'keys.back']) + '</div>';
    if (can(actor(), 'purchase.report') && S.purchase.tab !== 'master') {
      h += '<button class="btn lg" data-act="puCsv">' + esc(t('cl.csv')) + '</button>';
    }
  }
  h += '</footer>';
  return h;
}
