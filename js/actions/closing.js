/* 마감 확정 */
'use strict';

/* ---------- 마감 ---------- */
function closingFinalize() {
  requirePerm('closing.today', function (who) {
    askConfirm(t('cl.confirmTitle'), t('cl.confirmMsg', { d: S.closing.data.range.from }), t('common.yes'), function () {
      var d = S.closing.data;
      var row = {
        id: d.range.from + '_' + d.range.to,
        business_date: d.range.from,
        range_to: d.range.to,
        opening_float: num(S.closing.float),
        cash_counted: S.closing.counted === '' ? null : num(S.closing.counted),
        cash_difference: S.closing.counted === '' ? null : (num(S.closing.counted) - (num(S.closing.float) + num(d.sales_cash))),
        sales_card: num(d.sales_card), sales_cash: num(d.sales_cash), sales_platform: 0,
        sales_total: num(d.sales_total),
        tax_total: num(d.tax_total), service_total: num(d.service_total), discount_total: num(d.discount_total),
        rounding_total: num(d.rounding_total),
        card_approved_count: num(d.card_count),
        terminal_batch_total: S.closing.terminal === '' ? null : num(S.closing.terminal),
        card_difference: S.closing.terminal === '' ? null : (num(S.closing.terminal) - num(d.sales_card)),
        order_count: num(d.order_count), guest_count: num(d.guest_count),
        void_count: num(d.void_count), void_amount: num(d.void_amount),
        closed_at: Date.now(), closed_by: who ? who.id : '',
        note: '', backup_file: ''
      };
      dbPut('daily_closings', row).then(function () {
        audit('closing', row.id, null, row);
        /* 전체 백업 파일에는 직원 PIN 해시 · 감사 로그까지 들어가므로 사장만 내려받는다 */
        return can(who, 'backup') ? exportBackup() : null;
      }).then(function (name) {
        row.backup_file = name || '';
        return dbPut('daily_closings', row);
      }).then(function () {
        showToast(row.backup_file ? t('cl.done') : t('cl.doneNoBackup'));
      });
    });
  });
}
