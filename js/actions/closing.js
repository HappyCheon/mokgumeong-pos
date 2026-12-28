/* 마감 확정 */
'use strict';

/* ---------- 마감 ---------- */
function closingFinalize() {
  requirePerm('closing.today', function (who) {
    askConfirm(t('cl.confirmTitle'), t(can(who, 'backup') ? 'cl.confirmMsg' : 'cl.confirmMsgOnly', { d: S.closing.data.range.from }), t('common.yes'), function () {
      var d = S.closing.data;
      var row = {
        id: d.range.from + '_' + d.range.to,
        business_date: d.range.from,
        range_to: d.range.to,
        opening_float: num(S.closing.float),
        cash_counted: S.closing.counted === '' ? null : num(S.closing.counted),
        cash_difference: S.closing.counted === '' ? null : (num(S.closing.counted) - (num(S.closing.float) + num(d.sales_cash))),
        sales_card: num(d.sales_card), sales_cash: num(d.sales_cash), sales_qris: num(d.sales_qris), sales_platform: 0,
        sales_total: num(d.sales_total),
        tax_total: num(d.tax_total), service_total: num(d.service_total), discount_total: num(d.discount_total),
        rounding_total: num(d.rounding_total),
        card_approved_count: num(d.card_count), qris_count: num(d.qris_count),
        /* 은행 단말 × 수단별 대조 (입력하지 않은 줄은 theirs/diff = null) */
        recon: reconSnapshot(d),
        terminal_batch_total: reconTotals(d).theirs,
        card_difference: reconTotals(d).diff,
        order_count: num(d.order_count), guest_count: num(d.guest_count),
        void_count: num(d.void_count), void_amount: num(d.void_amount),
        closed_at: Date.now(), closed_by: who ? who.id : '', closed_by_name: who ? who.name : '',
        note: '', backup_file: ''
      };
      dbPut('daily_closings', row).then(function () {
        return audit('closing', row.id, null, row);
      }).then(function () {
        /* 전체 백업 파일에는 직원 PIN 해시 · 감사 로그까지 들어가므로 사장만, 암호를 걸어 내려받는다 */
        if (!can(who, 'backup')) { showToast(t('cl.doneNoBackup')); return; }
        showToast(t('cl.doneAskBackup'));
        openBackupExport(function (name) {
          row.backup_file = name;
          dbPut('daily_closings', row);
        });
      });
    });
  });
}

function reconSnapshot(d) {
  var out = [];
  for (var i = 0; i < d.recon.length; i++) {
    var r = d.recon[i];
    out.push({ terminal_id: r.terminal_id, bank: r.bank, method: r.method, ours: num(r.ours), count: r.n,
      theirs: reconTheirs(r), diff: reconDiff(r) });
  }
  return out;
}
/* 입력한 줄만 더한다. 하나도 없으면 null */
function reconTotals(d) {
  var th = null, df = null;
  for (var i = 0; i < d.recon.length; i++) {
    var v = reconTheirs(d.recon[i]);
    if (v === null) { continue; }
    th = (th || 0) + v; df = (df || 0) + reconDiff(d.recon[i]);
  }
  return { theirs: th, diff: df };
}
