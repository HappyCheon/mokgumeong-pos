/* 결제 수단 · 결제 단말(은행) · 연동 방식 등록부
   - 결제 수단: 현금 · 카드 · QRIS 는 지금 사용, 전자지갑은 자리만 둔다.
   - 결제 단말: 은행별 EDC (BCA · Mandiri · BRI). 목록은 설정(사장)에서 관리한다 → S.settings.terminals
   - 연동 방식(제공자): 지금은 'manual'(단말에서 결제하고 POS에는 승인번호만 기록).
     카드사·결제 대행사가 정해지면 같은 모양으로 registerPayProvider() 해서 붙인다. */
'use strict';

var PAY_METHODS = [];
var PAY_METHOD = {};
function registerPayMethod(def) {
  if (!PAY_METHOD[def.id]) { PAY_METHODS.push(def); }
  PAY_METHOD[def.id] = def;
}
/* terminal: 은행 단말을 골라야 하는지 · ref: 단말 전표 번호 이름(승인번호 / 참조번호) · rcpt: 영수증 낱말 */
registerPayMethod({ id: 'cash', label: 'pm.cash', rcpt: 'tunai', terminal: false, ready: true });
registerPayMethod({ id: 'card', label: 'pm.card', rcpt: 'kartu', terminal: true, ref: 'pay.approval', ready: true });
registerPayMethod({ id: 'qris', label: 'pm.qris', rcpt: 'qris', terminal: true, ref: 'pay.reference', ready: true });
registerPayMethod({ id: 'ewallet', label: 'pm.ewallet', rcpt: 'ewallet', terminal: false, ready: false });

var PAY_PROVIDERS = [];
function registerPayProvider(def) { PAY_PROVIDERS.push(def); }
/* ready:false 는 화면에 "준비 중"으로만 보인다 */
registerPayProvider({ id: 'manual', label: 'pv.manual', ready: true });
registerPayProvider({ id: 'ecr', label: 'pv.ecr', ready: false });
registerPayProvider({ id: 'qris_dynamic', label: 'pv.qrisDyn', ready: false });
registerPayProvider({ id: 'ewallet', label: 'pv.ewallet', ready: false });

function defaultTerminals() {
  return [
    { id: 't_bca', bank: 'BCA', methods: ['card', 'qris'], provider: 'manual', active: true },
    { id: 't_mandiri', bank: 'Mandiri', methods: ['card', 'qris'], provider: 'manual', active: true },
    { id: 't_bri', bank: 'BRI', methods: ['card', 'qris'], provider: 'manual', active: true }
  ];
}
/* 옛 설정에 단말 목록이 없으면 기본 3개를 넣는다. 바뀌었으면 true */
function ensurePaySettings(st) {
  if (st && !st.terminals) { st.terminals = defaultTerminals(); return true; }
  return false;
}
function terminalsOf() { return (S.settings && S.settings.terminals) || []; }
function terminalById(id) {
  var l = terminalsOf();
  for (var i = 0; i < l.length; i++) { if (l[i].id === id) { return l[i]; } }
  return null;
}
function activeTerminals(method) {
  var out = [], l = terminalsOf();
  for (var i = 0; i < l.length; i++) {
    if (l[i].active !== false && (!method || (l[i].methods || []).indexOf(method) >= 0)) { out.push(l[i]); }
  }
  return out;
}
/* 결제 기록의 은행 이름: 기록에 남긴 이름이 먼저 (단말을 지운 뒤에도 남도록) */
function paymentBank(p) {
  if (p.bank) { return p.bank; }
  var tm = terminalById(p.terminal_id);
  return tm ? tm.bank : (p.method === 'cash' ? '' : (p.terminal_id || ''));
}
function payMethodLabel(m) { return PAY_METHOD[m] ? t(PAY_METHOD[m].label) : String(m || ''); }
function payMethodNeedsTerminal(m) { return !!(PAY_METHOD[m] && PAY_METHOD[m].terminal); }
/* 단말이 하나뿐이면 미리 골라 둔다. 여러 개면 직원이 직접 고른다(은행별 정산이 맞도록) */
function defaultTerminalFor(m) {
  if (!payMethodNeedsTerminal(m)) { return ''; }
  var l = activeTerminals(m);
  return l.length === 1 ? l[0].id : '';
}
function newPayState(method) {
  var m = method || 'card';
  return { charge: 0, intent: null, approval: '', msg: '', busy: false, method: m, terminal: defaultTerminalFor(m) };
}
