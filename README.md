# 수라바야 목구멍 삼겹살 · 매장 POS 테스트판

수라바야 '목구멍 삼겹살' 매장용 POS의 웹 테스트판입니다. 브라우저에서 바로 열어 사용할 수 있습니다.

- 지금 주소: https://happycheon.github.io/mokgumeong-pos/ (나중에 Cloudflare Pages로 옮길 예정)
- 기본 설정: 매장명 `목구멍 삼겹살 수라바야`, PBJT 10%, 서비스 0%, 테이블 8, 영수증 이미지 저장, 한국어/인도네시아어 전환
- 테스트판 배지·샘플 메뉴가 포함되어 있으며, 데이터는 사용 중인 기기의 브라우저 저장소(IndexedDB)에만 저장됩니다.

## 폴더 구조

순수 HTML · CSS · JavaScript(빌드 도구 없음). `index.html`이 css와 js 파일을 순서대로 불러옵니다.
js 파일은 불러오는 순서가 중요하므로 새 파일은 `index.html`의 알맞은 자리에 추가합니다.

```
index.html            뼈대 + css/js 불러오기
css/
  base.css            기본 색·글꼴, 머리줄, 공통 버튼
  screens.css         화면별 모양
  components.css      오버레이 · 시트 · 키패드
  responsive.css      세로 화면 · 모바일 장바구니 서랍
  print.css           영수증 · 마감표 인쇄
js/
  core/               설정값, 번역 함수, 도구, 금액 계산, 영수증 글자, CSV, 앱 상태
  i18n/               화면 문구 (ko.js 한국어, id.js 인도네시아어)
  data/               저장 창구 (store.js) + 저장 방식 (store-idb.js, store-local.js), 샘플 데이터
  auth/               PIN
  ui/                 화면 틀, 오버레이, 시트, 창, 키패드, 장바구니 서랍, 이벤트 연결
  screens/            화면별 그리기 (테이블 · 주문 · 결제 · 영수증 · 마감 · 메뉴 · 직원 · 설정)
  services/           메뉴/주문 읽기·저장, 감사 로그, 인쇄, 마감 집계, 백업
  payment/            결제 처리
  actions/            버튼 동작 (dispatch.js 가 분기)
  app.js              시작 · 타이머
  start.js            앱 시작 호출 (항상 마지막)
```

## 저장 창구

화면·동작 코드는 `dbPut / dbGet / dbDel / dbAll / dbByIndex / dbClear`만 씁니다.
실제 저장 방식은 `registerStoreBackend(이름, { open, withStore })`로 등록하며,
나중에 클라우드(Supabase)는 `js/data/store-cloud.js`를 만들어 같은 방식으로 붙입니다.

## 내 PC에서 띄우기

```
python -m http.server 8123
```

브라우저에서 http://localhost:8123 을 엽니다.

## 로그인 · 권한

- 켤 때와 잠금을 풀 때 PIN을 넣은 사람의 권한으로 시작합니다. 역할은 직원 · 점장 · 사장입니다.
- 할 수 있는 일은 `js/auth/permissions.js`의 `PERMS` 표 한 곳에서 정합니다.
- 권한이 없는 일은 권한 있는 사람의 PIN으로 **그 한 번만** 승인합니다. 화면 주인은 바뀌지 않고, 승인은 감사 로그에 남습니다.
- 주방에 보낸 메뉴(`printed_at`)의 수정 · 삭제는 점장 · 사장 승인이 필요합니다. 보내기 전 메뉴는 바로 고칩니다.
- 테스트판 기본 PIN(사장 1234 · 점장 데위 3333 · 리나 1111 · 수미 2222)은 설정의 "테스트 모드"가 켜져 있을 때만 화면에 보입니다.
