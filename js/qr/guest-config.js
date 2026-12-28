/* 클라우드 연결 주소 (설치 때 채운다). 손님 주문 화면이 쓰고, 매장 POS · 원격 열람 화면은 기본값으로 쓴다
   비워 두면 시연 모드: 같은 브라우저(이 PC)의 매장 데이터로 동작한다.
   anon key 는 공개용 키라 여기 두어도 된다. service_role 키는 절대 넣지 않는다. */
'use strict';
var GUEST_CLOUD = {
  url: 'https://bvfvmzrhneusucviacpc.supabase.co',
  anon_key: 'sb_publishable_kJmEamgwq_YdOvftTrdoxw_YOTHU9SS',
  store_id: '9b58ed32-6665-47a5-b427-1af5a8be382a'
};
