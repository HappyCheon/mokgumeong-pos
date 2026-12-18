/* 버튼 동작 분기 doAction() */
'use strict';

/* ============================================================
   26) 액션 분기
   ============================================================ */
function safe(fn) {
  try { var r = fn(); if (r && r.catch) { r.catch(function (e) { showToast('⚠ ' + (e && e.message ? e.message : e)); }); } }
  catch (e) { showToast('⚠ ' + (e && e.message ? e.message : e)); }
}

/* 주방에 보낸 줄은 점장·사장 승인 뒤에만 고친다 (보내기 전 줄은 바로) */
function withLineEdit(ln, fn) {
  if (!ln) { return; }
  if (!lineIsSent(ln)) { fn(null); return; }
  if (S.sheet && S.sheet.approvedLine === ln.id) { fn(S.sheet.approvedBy || null); return; }
  requirePerm('order.editSent', function (approver) {
    audit('edit_sent_line', S.order ? S.order.id : '', { line: ln.id, name: ln.name_ko, qty: ln.qty }, null,
      { approver_id: approver.id });
    fn(approver);
  });
}

function doAction(act, d) {
  var st = S.settings;
  switch (act) {
    /* 공통 */
    case 'navBack':
      if (S.screen === 'payment') { S.screen = 'order'; S.pay = { charge: 0, intent: null, approval: '', msg: '' }; render(); }
      else if (S.screen === 'receipt') { safe(goTables); }
      else if (S.screen === 'order') { safe(function () { return saveOrder().then(goTables); }); }
      else { safe(goTables); }
      break;
    case 'navSettings': S.sheet = { type: 'admin' }; render(); break;
    case 'lockNow': safe(lockScreen); break;
    case 'toggleLang':
      if (S.screen === 'settings') { collectSettings(); }
      safe(function () { return changeLanguage(LANG === 'ko' ? 'id' : 'ko'); });
      break;

    /* 모바일 장바구니 서랍 */
    case 'cartOpen': setCartOpen(true); break;
    case 'cartClose': setCartOpen(false); break;

    /* 관리 메뉴 */
    case 'adminClosing': S.sheet = null; requirePerm('closing.today', function () {
      S.screen = 'closing'; S.closing.period = 'today'; refreshClosing();
    }, { screen: true }); break;
    case 'adminMenu': S.sheet = null; requirePerm('menu.soldout', function () { S.screen = 'menu'; S.menu.page = 0; render(); }, { screen: true }); break;
    case 'adminStaff': S.sheet = null; requirePerm('staff.manage', function () { S.screen = 'staff'; render(); }, { screen: true }); break;
    case 'adminSettings': S.sheet = null; requirePerm('settings', function () { S.screen = 'settings'; render(); }, { screen: true }); break;
    case 'adminClose': S.sheet = null; render(); break;

    /* 테이블 */
    case 'openTable': safe(function () { return openTable(num(d.n)); }); break;
    case 'openOrder': safe(function () {
      return loadOrder(d.id).then(function () { S.screen = 'order'; S.activeCat = 'all'; S.cartOpen = true; render(); });
    }); break;
    case 'newTakeaway': safe(openTakeaway); break;
    case 'addTable': requirePerm('table.manage', function () {
      var tl = tableList(st), added = tl.length + 1;
      tl.push(added);
      st.table_numbers = tl; st.table_count = tl.length; st.updated_at = Date.now();
      safe(function () { return dbPut('settings', st).then(function () { showToast(t('tables.addedTable', { n: added })); render(); }); });
    }); break;
    case 'delTable': requirePerm('table.manage', function () { safe(function () { return deleteLastTable(); }); }); break;

    /* 주문 */
    case 'setCat': S.activeCat = d.id; render(); break;
    case 'addItem': safe(function () { addItemToCart(d.id); }); break;
    case 'lineOpen': safe(function () {
      var ln = lineById(d.id);
      withLineEdit(ln, function (approver) {
        openOptionSheet(ln.menu_item_id, ln.id);
        if (approver && S.sheet) { S.sheet.approvedLine = ln.id; S.sheet.approvedBy = approver; }
      });
    }); break;
    case 'lineInc': safe(function () {
      var ln = lineById(d.id);
      if (!ln) { return; }
      if (lineIsSent(ln)) {
        /* 이미 주방에 보낸 메뉴를 더 시키면 새 줄(전송 전)로 담는다 */
        var nl = pushLine({ menu_item_id: ln.menu_item_id, name_ko: ln.name_ko, name_id: ln.name_id,
          unit_price: ln.unit_price, qty: 1, opts: (ln.opts || []).slice(), note: ln.note || '', line_discount: 0 });
        openCartOnAdd(nl ? nl.id : null);
      } else { ln.qty++; }
      saveOrder(); render();
    }); break;
    case 'lineDec': safe(function () {
      var ln = lineById(d.id);
      withLineEdit(ln, function () {
        if (lineIsSent(ln)) { audit('void_item', S.order.id, { name: ln.name_ko, qty: 1, total: lineUnitTotal(ln) }, null); }
        ln.qty--;
        if (ln.qty <= 0) { removeLine(ln.id); }
        saveOrder(); render();
      });
    }); break;
    case 'lineDelete': safe(function () {
      var ln = lineById(d.id);
      withLineEdit(ln, function () {
        if (S.order) { audit('void_item', S.order.id, { name: ln.name_ko, qty: ln.qty, total: lineTotal(ln) }, null); }
        removeLine(ln.id); S.sheet = null; saveOrder(); render();
        showToast(t('void.itemDone'));
      });
    }); break;
    case 'openKitchen': S.sheet = { type: 'kitchen' }; render(); break;
    case 'kitchenSend': safe(function () {
      var now = Date.now(), n = 0;
      for (var i = 0; i < S.lines.length; i++) {
        if (S.lines[i].status !== 'voided' && !lineIsSent(S.lines[i])) { S.lines[i].printed_at = now; n++; }
      }
      if (!n) { S.sheet = null; render(); return; }
      audit('kitchen_send', S.order.id, null, null, { lines: n });
      S.sheet = null;
      return saveOrder().then(function () { render(); showToast(t('order.kitchenSent')); });
    }); break;
    case 'openDiscount': openDiscountSheet(null); break;
    case 'openPayment': safe(openPayment); break;
    case 'lineDiscount': (function () {
      var ln = lineById(d.id);
      withLineEdit(ln, function () { S.sheet = null; openDiscountSheet(d.id); });
    })(); break;
    case 'guestKeypad': openKeypad({
      title: t('order.guestTitle'), kind: 'int', value: S.order ? num(S.order.guest_count) : 2, max: 2,
      onOk: function (v) {
        if (!S.order) { return; }
        S.order.guest_count = Math.max(1, num(v)); saveOrder(); render();
      }
    }); break;
    case 'voidOrder': safe(voidOrder); break;

    /* 옵션 시트 */
    case 'optPick': safe(function () { optPick(d.g, d.o, num(d.max)); }); break;
    case 'optQty': safe(function () {
      var sh = S.sheet; sh.qty = Math.max(1, sh.qty + num(d.d)); render();
    }); break;
    case 'optMemoChip': safe(function () {
      var sh = S.sheet;
      sh.memo = sh.memo ? (sh.memo + ', ' + d.v) : d.v;
      render();
    }); break;
    case 'optAdd': safe(optAddToCart); break;
    case 'sheetClose': S.sheet = null; render(); break;

    /* 할인 */
    case 'discTarget': S.sheet.target = d.v; render(); break;
    case 'discMode': S.sheet.mode = d.v; S.sheet.value = ''; render(); break;
    case 'discKey': safe(function () { discKeyPress(d.k); }); break;
    case 'discReason': S.sheet.reason = d.v; render(); break;
    case 'discApply': safe(applyDiscount); break;
    case 'discRemove': safe(removeDiscount); break;

    /* 결제 */
    case 'payCopy': safe(copyAmount); break;
    case 'paySend': safe(paySend); break;
    case 'payApprovalKeypad': openKeypad({
      title: t('pay.approval'), kind: 'code', value: S.pay.approval, max: 8,
      onOk: function (v) { S.pay.approval = (v && v !== '0') ? String(v) : ''; render(); }
    }); break;
    case 'payDecline': safe(function () { resolveIntent('declined', t('pay.declinedLog')); }); break;
    case 'payCanceled': safe(function () { resolveIntent('canceled', t('pay.canceledLog')); }); break;
    case 'payTimeout': safe(function () { resolveIntent('timeout', t('pay.timeoutLog')); }); break;
    case 'payApprove': safe(payApprove); break;
    case 'payLater': S.screen = 'order'; S.cartOpen = false; S.pay = { charge: 0, intent: null, approval: '', msg: '' }; render(); break;
    case 'paySplitKeypad': openKeypad({
      title: t('pay.split'), kind: 'money', value: curCharge(), max: 9,
      onOk: function (v) { S.pay.charge = Math.min(num(v), remaining()); render(); }
    }); break;
    case 'openCash': S.sheet = { type: 'cash', recv: '' }; render(); break;
    case 'cashKey': safe(function () { cashKeyPress(d.k); }); break;
    case 'cashAccept': safe(completeCashPayment); break;

    /* 영수증 */
    case 'rcptClose': safe(goTables); break;
    case 'rcptPrint': doPrint(S.printHTML || ''); break;
    case 'rcptImage': saveReceiptImage(); break;

    /* 마감 */
    case 'closingPeriod':
      if (d.p === 'today') { S.closing.period = d.p; safe(refreshClosing); break; }
      requirePerm('sales.history', function () { S.closing.period = d.p; safe(refreshClosing); });
      break;
    case 'closingTerminal': openKeypad({
      title: t('cl.terminalEnter'), kind: 'money', value: S.closing.terminal, max: 10,
      onOk: function (v) { S.closing.terminal = String(v); render(); }
    }); break;
    case 'closingFloat': openKeypad({
      title: t('cl.floatEnter'), kind: 'money', value: S.closing.float, max: 10,
      onOk: function (v) { S.closing.float = String(v); render(); }
    }); break;
    case 'closingCounted': openKeypad({
      title: t('cl.countedEnter'), kind: 'money', value: S.closing.counted, max: 10,
      onOk: function (v) { S.closing.counted = String(v); render(); }
    }); break;
    case 'closingCsv': safe(closingCsv); break;
    case 'closingPrint': doPrint(esc(closingPrintText())); break;
    case 'closingFinalize': safe(closingFinalize); break;

    /* 메뉴 */
    case 'menuCat': S.menu.cat = d.id; S.menu.page = 0; render(); break;
    case 'menuPage': S.menu.page = Math.max(0, S.menu.page + num(d.d)); render(); break;
    case 'menuSoldout': safe(function () { toggleSoldOut(d.id); }); break;
    case 'menuNew': requirePerm('menu.manage', function () { openMenuEdit(null); }); break;
    case 'menuEdit': requirePerm('menu.manage', function () { openMenuEdit(d.id); }); break;
    case 'mnCat': S.form.category_id = d.id; render(); break;
    case 'mnSoldoutToggle': S.form.sold_out = !S.form.sold_out; render(); break;
    case 'mnPriceKeypad': openKeypad({
      title: t('mn.price'), kind: 'money', value: S.form.price || 0, max: 9,
      onOk: function (v) { S.form.price = num(v); render(); }
    }); break;
    case 'mnSave': safe(menuSave); break;
    case 'mnDelete': safe(function () { menuDelete(d.id); }); break;
    case 'grpAdd': safe(function () { groupNew(S.sheet.itemId); }); break;
    case 'grpEdit': safe(function () { groupEdit(d.id); }); break;
    case 'grpSave': safe(groupSave); break;
    case 'grpReq': S.form.required = !S.form.required; render(); break;
    case 'grpMin': S.form.min_select = Math.max(0, num(S.form.min_select) + num(d.d)); render(); break;
    case 'grpMax': S.form.max_select = Math.max(1, num(S.form.max_select) + num(d.d)); render(); break;
    case 'grpDel': safe(function () { groupDelete(d.id); }); break;
    case 'goptAdd': safe(function () { S.form.optRows.push({ id: null, name_ko: '', name_id: '', price_delta: 0 }); render(); }); break;
    case 'goptDel': safe(function () {
      var i = num(d.i); S.form.optRows.splice(i, 1); render();
    }); break;
    case 'goptPrice': openKeypad({
      title: t('mn.optPrice'), kind: 'money', value: (S.form.optRows[num(d.i)] || {}).price_delta || 0, max: 9,
      onOk: function (v) { S.form.optRows[num(d.i)].price_delta = num(v); render(); }
    }); break;

    /* 직원 */
    case 'staffNew': openStaffEdit(null); break;
    case 'staffEdit': openStaffEdit(d.id); break;
    case 'stfRole': S.form.role = d.v; render(); break;
    case 'stfPinKeypad': openKeypad({
      title: t('st.pin'), kind: 'pin', value: '', max: 4,
      onOk: function (v) {
        if (String(v).length !== 4) { showToast(t('st.needPin')); return; }
        S.form.pin = String(v); S.form.pin_len = 4; render();
      }
    }); break;
    case 'stfLimitKeypad': openKeypad({
      title: t('st.limit'), kind: 'percent', value: Math.round(num(S.form.discount_limit_bp) / 100), max: 3,
      onOk: function (v) { S.form.discount_limit_bp = num(v) * 100; render(); }
    }); break;
    case 'stfSave': safe(staffSave); break;

    /* 설정 */
    case 'toggleSetting': safe(function () { toggleSetting(d.k); }); break;
    case 'settingsSave': safe(settingsSave); break;
    case 'backupExport': safe(function () { exportBackup(); }); break;
    case 'resetData': safe(function () {
      askConfirm(t('se.reset'), t('se.resetConfirm'), t('common.yes'), function () {
        var names = ['settings', 'categories', 'menu_items', 'option_groups', 'options', 'orders',
          'order_items', 'order_item_options', 'payment_intents', 'payments', 'discounts',
          'daily_closings', 'staff', 'audit_log', 'counters'];
        var jobs = [];
        for (var i = 0; i < names.length; i++) { jobs.push(dbClear(names[i])); }
        Promise.all(jobs).then(function () { return seedAll(); }).then(function () {
          S.settings = null;
          location.reload();
        });
      });
    }); break;
    case 'backupPick': safe(function () {
      var f = document.getElementById('backupFile'); if (f) { f.click(); }
    }); break;

    /* PIN · 잠금 · 확인 */
    case 'pinKey': safe(function () { pinKeyPress(d.k); }); break;
    case 'pinCancel': S.pin = null; render(); break;
    case 'lockKey': safe(function () { lockKeyPress(d.k); }); break;
    case 'kpKey': keypadPress(d.k); break;
    case 'kpOk': keypadPress('ok'); break;
    case 'kpClose': S.keypad = null; render(); break;
    case 'cfYes': safe(function () { var fn = S.confirm.fn; S.confirm = null; if (fn) { fn(); } else { render(); } }); break;
    case 'cfNo': S.confirm = null; render(); break;
    case 'welcomeStart':
      S.sheet = null; st.first_run_done = true;
      safe(function () { return dbPut('settings', st).then(function () { render(); }); });
      break;
    default: break;
  }
}
