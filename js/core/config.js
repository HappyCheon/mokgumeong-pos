/* ============================================================
   매장 POS 테스트판 — 로직 (화면 없음, 순수 계산/데이터)
   ES5 문법으로 작성: 태블릿 구형 크롬에서도 그대로 돈다.
   ============================================================ */
'use strict';

var APP_ID = 'haengbok-pos';
var APP_VERSION = '1.0-test-20261218';
var DB_NAME = 'haengbok_pos';
var DB_VER = 4;   /* 2: 매입(suppliers · ingredients · purchases) · 3: 클라우드 대기열(sync_outbox) · 4: QR 주문(qr_requests) */
