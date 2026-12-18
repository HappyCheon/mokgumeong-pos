/* 인쇄 · 영수증 이미지 */
'use strict';

/* ============================================================
   23) 영수증 · 인쇄 · 이미지
   ============================================================ */
function doPrint(html) {
  var pa = document.getElementById('printArea');
  pa.innerHTML = html || '';
  try { window.print(); } catch (e) { showToast('print: ' + e.message); }
}

function saveReceiptImage() {
  var lines = currentReceiptLines();
  var W = 440, fs = 17, lh = 24, pad = 24;
  var cv = document.createElement('canvas');
  cv.width = W * 2;
  cv.height = (lines.length * lh + pad * 2) * 2;
  var ctx = cv.getContext('2d');
  ctx.scale(2, 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, cv.height);
  ctx.fillStyle = '#111111';
  ctx.font = fs + 'px ui-monospace, Menlo, Consolas, monospace';
  ctx.textBaseline = 'top';
  for (var i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], pad, pad + i * lh);
  }
  try {
    var url = cv.toDataURL('image/png');
    var a = document.createElement('a');
    a.href = url;
    a.download = 'struk-' + S.order.order_no + '.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast(t('rc.imageDone'));
  } catch (e) {
    showToast('image: ' + e.message);
  }
}
