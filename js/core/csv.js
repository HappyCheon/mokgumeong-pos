/* CSV 만들기 */
'use strict';

/* ------------------------------------------------------------
   5) CSV
   ------------------------------------------------------------ */
function csvCell(v) {
  var s = String(v === null || v === undefined ? '' : v);
  if (s.indexOf('"') >= 0 || s.indexOf(',') >= 0 || s.indexOf('\n') >= 0) {
    return '"' + s.split('"').join('""') + '"';
  }
  return s;
}
function csvOfRows(rows) {
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], cells = [];
    for (var j = 0; j < r.length; j++) { cells.push(csvCell(r[j])); }
    out.push(cells.join(','));
  }
  return out.join('\r\n');
}
