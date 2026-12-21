/* 직원 관리 */
'use strict';

/* ---------- 직원 ---------- */
function openStaffEdit(id) {
  var s = null, i;
  for (i = 0; i < S.staffList.length; i++) { if (S.staffList[i].id === id) { s = S.staffList[i]; } }
  S.form = {
    staffId: id || null, name: s ? s.name : '', role: s ? s.role : 'staff',
    pin_len: s ? 4 : 0, pin: '', discount_limit_bp: s ? num(s.discount_limit_bp) : 500
  };
  S.sheet = { type: 'staffEdit', staffId: id || null, isNew: !s };
  render();
}
function staffSave() {
  var f = S.form, sh = S.sheet;
  if (!f.name) { showToast(t('st.name')); return; }
  var row;
  if (sh.isNew) {
    if (!f.pin || f.pin.length !== 4) { showToast(t('st.needPin')); return; }
    row = { id: uuid(), name: f.name, role: f.role, pin_hash: pinHash(f.pin),
      discount_limit_bp: num(f.discount_limit_bp), active: true, failed_pin_count: 0, locked_until: 0 };
  } else {
    row = null;
    for (var i = 0; i < S.staffList.length; i++) { if (S.staffList[i].id === sh.staffId) { row = S.staffList[i]; } }
    if (!row) { return; }
    if (row.role === 'owner' && f.role !== 'owner') {
      /* 사장이 한 명도 없으면 설정 · 직원 관리를 아무도 못 연다 */
      var owners = 0;
      for (var k = 0; k < S.staffList.length; k++) {
        if (S.staffList[k].role === 'owner' && S.staffList[k].active !== false) { owners++; }
      }
      if (owners <= 1) { showToast(t('st.lastOwner')); return; }
    }
    row.name = f.name; row.role = f.role; row.discount_limit_bp = num(f.discount_limit_bp);
    if (f.pin && f.pin.length === 4) { row.pin_hash = pinHash(f.pin); }
  }
  dbPut('staff', row).then(loadCatalog).then(function () {
    S.sheet = null; render(); showToast(t('st.saved'));
  });
}
