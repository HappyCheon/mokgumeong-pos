/* PIN 해시 */
'use strict';

/* PIN 해시 (테스트판: 브라우저 안에서만 쓰는 간단 해시) */
function pinHash(pin) {
  var s = 'hbpos$' + String(pin), h1 = 5381, h2 = 52711, i;
  for (i = 0; i < s.length; i++) { h1 = ((h1 * 33) ^ s.charCodeAt(i)) >>> 0; }
  for (i = s.length - 1; i >= 0; i--) { h2 = ((h2 * 31) + s.charCodeAt(i)) >>> 0; }
  return ('0000000' + h1.toString(16)).slice(-8) + ('0000000' + h2.toString(16)).slice(-8);
}
