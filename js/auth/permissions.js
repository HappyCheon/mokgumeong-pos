/* 권한표 · 승인 · 화면 잠금

   역할: staff(직원) · manager(점장) · owner(사장)
   - 할 수 있는 일은 PERMS 표 한 곳에서만 정한다.
   - 권한이 없으면 권한 있는 사람의 PIN을 받아 "그 동작 한 번만" 허락한다.
     (화면 주인 S.staff 는 바뀌지 않는다. 누가 승인했는지는 감사 로그에 남는다.)
   - 관리 화면(마감 · 메뉴 · 직원 · 설정)을 승인으로 열었으면, 그 화면에 있는 동안만
     승인한 사람(S.screenActor)이 일하는 사람으로 본다. 테이블 화면으로 돌아가거나 잠그면 풀린다.
*/
'use strict';

var ROLES = ['staff', 'manager', 'owner'];
var ALL_ROLES = ROLES;
var MGR_UP = ['manager', 'owner'];
var OWNER_ONLY = ['owner'];

var PERMS = {
  'order.take': ALL_ROLES,          /* 주문 받기 · 전송 전 메뉴 수정 */
  'pay.take': ALL_ROLES,            /* 결제 받기 */
  'menu.soldout': ALL_ROLES,        /* 품절 표시 */
  'order.editSent': MGR_UP,         /* 주방 전송 후 메뉴 수정 · 삭제 */
  'order.void': MGR_UP,             /* 주문 전체 취소 */
  'discount.overLimit': MGR_UP,     /* 할인 한도를 넘는 할인 */
  'closing.today': MGR_UP,          /* 일일 마감 · 오늘 매출 */
  'table.manage': MGR_UP,           /* 테이블 추가 · 삭제 */
  'purchase.entry': MGR_UP,         /* 매입 입력 · 오늘 자기 기록 보기 · 고치기 */
  'purchase.report': OWNER_ONLY,    /* 매입 전체 기록 · 집계 · 거래처/품목 관리 */
  'sales.history': OWNER_ONLY,      /* 지난 매출 전체 */
  'menu.manage': OWNER_ONLY,        /* 메뉴 추가 · 삭제 · 가격 */
  'staff.manage': OWNER_ONLY,       /* 직원 · PIN */
  'settings': OWNER_ONLY,           /* 설정 */
  'backup': OWNER_ONLY,             /* 전체 백업 · 복원 */
  'tax.export': OWNER_ONLY,        /* 세무 신고용 매출 자료 (매출 · 세금만). 세무 담당 역할은 7단계에서 */
  'audit.view': OWNER_ONLY          /* 감사 로그 */
};

/* 관리 화면: 잠그거나 사람이 바뀌면 테이블 화면으로 돌아간다 */
var ADMIN_SCREENS = ['closing', 'menu', 'staff', 'settings', 'purchase', 'backup'];

function roleLabel(role) {
  if (role === 'owner') { return t('st.owner'); }
  if (role === 'manager') { return t('st.manager'); }
  return t('st.staff');
}

function can(staff, perm) {
  var roles = PERMS[perm];
  if (!roles || !staff) { return false; }
  return roles.indexOf(staff.role) >= 0;
}

/* 지금 일하는 사람: 승인으로 연 관리 화면이면 승인한 사람, 아니면 로그인한 사람 */
function actor() { return S.screenActor || S.staff; }

/* "점장 또는 사장 PIN이 필요합니다" */
function needPinText(perm) {
  var roles = PERMS[perm] || OWNER_ONLY, names = [];
  for (var i = 0; i < roles.length; i++) {
    if (roles[i] !== 'staff') { names.push(roleLabel(roles[i])); }
  }
  return t('auth.need', { r: names.join(t('auth.or')) });
}

/* 권한이 있으면 바로 fn(사람), 없으면 권한 있는 사람의 PIN을 받아 그 한 번만 fn(승인자)
   opts.screen = true  : 관리 화면 열기 — 승인자를 그 화면에 있는 동안의 일하는 사람으로 둔다 */
function requirePerm(perm, fn, opts) {
  opts = opts || {};
  var who = actor();
  if (can(who, perm)) { fn(who); return; }
  askPin(opts.title || needPinText(perm), perm, function (approver) {
    audit('approval', S.order ? S.order.id : '', null, null,
      { perm: perm, approver_id: approver.id, approver_role: approver.role, staff_id: S.staff ? S.staff.id : '' });
    if (opts.screen) { S.screenActor = approver; }
    fn(approver);
  });
}

/* 화면 잠금: 관리 화면이면 테이블 화면으로 돌린 뒤 잠근다 */
function lockScreen() {
  S.screenActor = null;
  S.sheet = null; S.keypad = null; S.confirm = null; S.pin = null;
  S.locked = true;
  if (ADMIN_SCREENS.indexOf(S.screen) >= 0) { S.screen = 'tables'; return goTables(); }
  render();
  return Promise.resolve();
}

/* 테스트판 기본 PIN 안내 (설정의 test_mode 가 켜져 있을 때만 화면에 보인다) */
function testPinHint() {
  return t('lk.hint', { a: '1234', d: '3333', b: '1111', c: '2222' });
}

/* 주방 전송 여부 */
function lineIsSent(ln) { return !!(ln && ln.printed_at); }
