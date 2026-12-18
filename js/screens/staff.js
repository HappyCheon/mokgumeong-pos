/* 직원 화면 */
'use strict';

/* ------------------------------------------------------------
   16) 직원
   ------------------------------------------------------------ */
function renderStaff() {
  var h = '<div style="display:flex;flex-direction:column;flex:1;min-height:0"><div class="mlist">';
  for (var i = 0; i < S.staffList.length; i++) {
    var s = S.staffList[i];
    if (s.active === false) { continue; }
    h += '<div class="mrow">';
    h += '<div class="nm">' + esc(staffLabel(s)) + '<div class="s">' +
      esc(s.role === 'owner' ? t('st.owner') : t('st.staff')) + ' · ' + esc(t('st.limit')) + ' ' + (num(s.discount_limit_bp) / 100) + '%</div></div>';
    h += '<div class="p mono">●●●●</div>';
    h += '<button class="btn sm" data-act="staffEdit" data-id="' + esc(s.id) + '">' + esc(t('common.edit')) + '</button>';
    h += '</div>';
  }
  h += '</div></div>';
  return h;
}
