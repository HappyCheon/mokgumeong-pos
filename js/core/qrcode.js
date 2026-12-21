/* QR 코드 만들기 (외부 라이브러리 없이) — 테이블 주문 QR 인쇄용

   - 바이트 모드, 오류 정정 M(약 15% 가려져도 읽힘), 버전 1~15 자동 선택
   - 표준(ISO/IEC 18004) 절차: 데이터 → 리드-솔로몬 오류 정정 → 블록 섞기 → 배치 → 마스크 8종 중 벌점이 가장 낮은 것
   - qrMatrix(text) → { size, get(x, y) }, qrSvg(text, px) → <svg> 문자열 */
'use strict';

var QR_ECC_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];   /* 블록당 오류 정정 바이트 */
var QR_BLK_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];                  /* 블록 수 */

function qrUtf8(str) {
  var out = [], s = unescape(encodeURIComponent(String(str)));
  for (var i = 0; i < s.length; i++) { out.push(s.charCodeAt(i)); }
  return out;
}
function qrRawModules(ver) {
  var r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    var na = Math.floor(ver / 7) + 2;
    r -= (25 * na - 10) * na - 55;
    if (ver >= 7) { r -= 36; }
  }
  return r;
}
function qrDataCodewords(ver) { return Math.floor(qrRawModules(ver) / 8) - QR_ECC_M[ver] * QR_BLK_M[ver]; }

function qrGfMul(x, y) {
  var z = 0;
  for (var i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11D);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xFF;
}
function qrRsDivisor(degree) {
  var res = [], i, j, root = 1;
  for (i = 0; i < degree - 1; i++) { res.push(0); }
  res.push(1);
  for (i = 0; i < degree; i++) {
    for (j = 0; j < res.length; j++) {
      res[j] = qrGfMul(res[j], root);
      if (j + 1 < res.length) { res[j] ^= res[j + 1]; }
    }
    root = qrGfMul(root, 0x02);
  }
  return res;
}
function qrRsRemainder(data, div) {
  var res = [], i, k;
  for (i = 0; i < div.length; i++) { res.push(0); }
  for (k = 0; k < data.length; k++) {
    var f = data[k] ^ res.shift();
    res.push(0);
    for (i = 0; i < div.length; i++) { res[i] ^= qrGfMul(div[i], f); }
  }
  return res;
}

function qrMatrix(text) {
  var bytes = qrUtf8(text), ver, i, j;
  for (ver = 1; ver <= 15; ver++) {
    var ccBits = ver <= 9 ? 8 : 16;
    if (4 + ccBits + bytes.length * 8 <= qrDataCodewords(ver) * 8) { break; }
  }
  if (ver > 15) { throw new Error('qr: text too long'); }
  var size = ver * 4 + 17;

  /* 1) 데이터 비트 */
  var bits = [];
  function push(val, len) { for (var b = len - 1; b >= 0; b--) { bits.push((val >>> b) & 1); } }
  push(4, 4);
  push(bytes.length, ver <= 9 ? 8 : 16);
  for (i = 0; i < bytes.length; i++) { push(bytes[i], 8); }
  var cap = qrDataCodewords(ver) * 8;
  push(0, Math.min(4, cap - bits.length));
  push(0, (8 - bits.length % 8) % 8);
  for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) { push(pad, 8); }
  var data = [];
  for (i = 0; i < bits.length; i += 8) {
    var v = 0;
    for (j = 0; j < 8; j++) { v = (v << 1) | bits[i + j]; }
    data.push(v);
  }

  /* 2) 오류 정정 + 블록 섞기 */
  var nb = QR_BLK_M[ver], eccLen = QR_ECC_M[ver], raw = Math.floor(qrRawModules(ver) / 8);
  var nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = qrRsDivisor(eccLen), blocks = [], k = 0;
  for (i = 0; i < nb; i++) {
    var dat = data.slice(k, k + shortLen - eccLen + (i < nShort ? 0 : 1));
    k += dat.length;
    var ecc = qrRsRemainder(dat, div);
    if (i < nShort) { dat.push(0); }
    blocks.push(dat.concat(ecc));
  }
  var cw = [];
  for (i = 0; i < blocks[0].length; i++) {
    for (j = 0; j < blocks.length; j++) {
      if (i !== shortLen - eccLen || j >= nShort) { cw.push(blocks[j][i]); }
    }
  }

  /* 3) 기능 패턴 */
  var mod = [], fn = [];
  for (i = 0; i < size; i++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
  function setF(x, y, dark) { mod[y][x] = !!dark; fn[y][x] = true; }
  for (i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
  function finder(cx, cy) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) { setF(x, y, d !== 2 && d !== 4); }
      }
    }
  }
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  var al = [];
  if (ver > 1) {
    var na = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2;
    al = [6];
    for (var pos = size - 7; al.length < na; pos -= step) { al.splice(1, 0, pos); }
  }
  for (i = 0; i < al.length; i++) {
    for (j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) { continue; }
      for (var ay = -2; ay <= 2; ay++) {
        for (var ax = -2; ax <= 2; ax++) { setF(al[i] + ax, al[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1); }
      }
    }
  }
  function drawFormat(mask) {
    var d = (0 << 3) | mask, rem = d;   /* M = 0 */
    for (var q = 0; q < 10; q++) { rem = (rem << 1) ^ ((rem >>> 9) * 0x537); }
    var b = ((d << 10) | rem) ^ 0x5412;
    function bit(n) { return ((b >>> n) & 1) !== 0; }
    for (q = 0; q <= 5; q++) { setF(8, q, bit(q)); }
    setF(8, 7, bit(6)); setF(8, 8, bit(7)); setF(7, 8, bit(8));
    for (q = 9; q < 15; q++) { setF(14 - q, 8, bit(q)); }
    for (q = 0; q < 8; q++) { setF(size - 1 - q, 8, bit(q)); }
    for (q = 8; q < 15; q++) { setF(8, size - 15 + q, bit(q)); }
    setF(8, size - 8, true);
  }
  drawFormat(0);
  if (ver >= 7) {
    var rv = ver;
    for (i = 0; i < 12; i++) { rv = (rv << 1) ^ ((rv >>> 11) * 0x1F25); }
    var vb = (ver << 12) | rv;
    for (i = 0; i < 18; i++) {
      var bt = ((vb >>> i) & 1) !== 0, a = size - 11 + i % 3, c = Math.floor(i / 3);
      setF(a, c, bt); setF(c, a, bt);
    }
  }

  /* 4) 데이터 배치 (오른쪽 아래부터 두 줄씩 지그재그) */
  var bi = 0;
  for (var right = size - 1; right >= 1; right -= 2) {
    if (right === 6) { right = 5; }
    for (var vert = 0; vert < size; vert++) {
      for (j = 0; j < 2; j++) {
        var x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && bi < cw.length * 8) {
          mod[y][x] = ((cw[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0;
          bi++;
        }
      }
    }
  }

  /* 5) 마스크: 8개 다 해 보고 벌점이 가장 낮은 것 */
  function maskBit(m, x, y) {
    switch (m) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return x * y % 2 + x * y % 3 === 0;
      case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
      default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
    }
  }
  function applyMask(m) {
    for (var yy = 0; yy < size; yy++) {
      for (var xx = 0; xx < size; xx++) { if (!fn[yy][xx] && maskBit(m, xx, yy)) { mod[yy][xx] = !mod[yy][xx]; } }
    }
  }
  function penalty() {
    var p = 0, x2, y2, run, dark = 0;
    function lineScore(get) {
      var s = 0, r = 1, prev = get(0), q, str = prev ? '1' : '0';
      for (q = 1; q < size; q++) {
        var cur = get(q);
        str += cur ? '1' : '0';
        if (cur === prev) { r++; } else { if (r >= 5) { s += 3 + r - 5; } r = 1; prev = cur; }
      }
      if (r >= 5) { s += 3 + r - 5; }
      var w = '0000' + str + '0000', at = 0;
      while ((at = w.indexOf('1011101', at)) >= 0) {
        if (w.substr(at - 4, 4) === '0000' || w.substr(at + 7, 4) === '0000') { s += 40; }
        at++;
      }
      return s;
    }
    for (y2 = 0; y2 < size; y2++) { p += lineScore(function (q) { return mod[y2][q]; }); }
    for (x2 = 0; x2 < size; x2++) { p += lineScore(function (q) { return mod[q][x2]; }); }
    for (y2 = 0; y2 < size - 1; y2++) {
      for (x2 = 0; x2 < size - 1; x2++) {
        run = mod[y2][x2];
        if (run === mod[y2][x2 + 1] && run === mod[y2 + 1][x2] && run === mod[y2 + 1][x2 + 1]) { p += 3; }
      }
    }
    for (y2 = 0; y2 < size; y2++) { for (x2 = 0; x2 < size; x2++) { if (mod[y2][x2]) { dark++; } } }
    var total = size * size;
    p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
    return p;
  }
  var best = 0, bestP = Infinity;
  for (var m = 0; m < 8; m++) {
    applyMask(m); drawFormat(m);
    var pp = penalty();
    if (pp < bestP) { bestP = pp; best = m; }
    applyMask(m);   /* 되돌리기 (XOR 이라 두 번 하면 원래대로) */
  }
  applyMask(best); drawFormat(best);
  return { size: size, version: ver, mask: best, get: function (x, y) { return mod[y][x]; } };
}

/* SVG (흰 여백 4칸 포함). px = 한 변 픽셀 */
function qrSvg(text, px) {
  var q = qrMatrix(text), n = q.size + 8, d = '';
  for (var y = 0; y < q.size; y++) {
    for (var x = 0; x < q.size; x++) {
      if (q.get(x, y)) { d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'; }
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" width="' + (px || 200) + '" height="' + (px || 200) +
    '" shape-rendering="crispEdges"><rect width="' + n + '" height="' + n + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
}
