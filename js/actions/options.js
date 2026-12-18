/* 옵션 시트 열기 */
'use strict';

/* ============================================================
   21) 옵션 시트
   ============================================================ */
function openOptionSheet(itemId, lineId) {
  var it = itemById(itemId);
  if (!it) { return; }
  var sel = {}, i, j;
  var gl = groupsOf(itemId);
  for (i = 0; i < gl.length; i++) { sel[gl[i].g.id] = []; }
  var qty = 1, memo = '';
  if (lineId) {
    var ln = lineById(lineId);
    if (ln) {
      qty = ln.qty; memo = ln.note || '';
      var ops = ln.opts || [];
      for (j = 0; j < ops.length; j++) {
        for (i = 0; i < gl.length; i++) {
          for (var k = 0; k < gl[i].opts.length; k++) {
            if (gl[i].opts[k].id === ops[j].option_id) { sel[gl[i].g.id].push(ops[j].option_id); }
          }
        }
      }
    }
  } else {
    /* 필수 그룹이 1개 선택이면 첫 항목을 미리 골라 둔다 */
    for (i = 0; i < gl.length; i++) {
      if (gl[i].g.required && gl[i].opts.length && num(gl[i].g.max_select) <= 1) {
        sel[gl[i].g.id] = [gl[i].opts[0].id];
      }
    }
  }
  S.sheet = { type: 'options', itemId: itemId, lineId: lineId || null, sel: sel, qty: qty, memo: memo };
  render();
}
