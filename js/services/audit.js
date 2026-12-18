/* 감사 로그 */
'use strict';

/* ---------- 감사 로그 ---------- */
function audit(action, targetId, before, after, extra) {
  var row = {
    id: uuid(), at: Date.now(), staff_id: S.staff ? S.staff.id : '', staff_name: S.staff ? S.staff.name : '',   /* 이름: 원격 열람은 직원 표를 못 보므로 */
    action: action, target_id: targetId || '', before_json: before ? JSON.stringify(before) : null,
    after_json: after ? JSON.stringify(after) : null, extra: extra || null
  };
  return dbPut('audit_log', row);
}
