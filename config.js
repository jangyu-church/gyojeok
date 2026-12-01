/*
 * 교적부 설정 — 교회마다 이 파일만 고치면 됩니다.
 *
 * FIREBASE : 파이어베이스 웹 앱 설정 (콘솔 → 프로젝트 설정 → 내 앱). 넣으면 구글 로그인 + Firestore 로 저장합니다.
 *            교인은 members 보관함, 나머지는 members/_gyojeok 아래에 저장합니다.
 * LEGACY_API_URL : 예전 구글 시트(Apps Script) 교적부 주소. '설정 → 구글 시트에서 옮겨오기'에만 씁니다.
 * API_URL : FIREBASE 를 쓰지 않을 때의 구글 Apps Script 웹 앱 주소. 둘 다 비우면 '데모 모드'.
 * CHURCH_NAME : 로그인 화면에 보일 교회 이름 (로그인 후에는 설정의 교회 이름이 쓰입니다)
 * KAKAO_JS_KEY : 카카오 지도 JavaScript 키. 비우면 임시 지도(OpenStreetMap)로 표시
 */
window.GYOJEOK_CONFIG = {
  FIREBASE: {
    apiKey: 'AIzaSyBYm3i5AjPnpjUMOLByKuUCK_yHHCja0-8',
    authDomain: 'pastoral-compass-plan.firebaseapp.com',
    projectId: 'pastoral-compass-plan',
    storageBucket: 'pastoral-compass-plan.firebasestorage.app',
    messagingSenderId: '842426448257',
    appId: '1:842426448257:web:f8ed6c0d926ef7770c5080'
  },
  LEGACY_API_URL: 'https://script.google.com/macros/s/AKfycbwIJSYD87pBcrKVqFnLzMG0lUxSscm-5y_O0aIilyH1U8bXOjX_6U2TS1WogN9PPtBd/exec',
  API_URL: '',
  CHURCH_NAME: '장유중앙교회',
  KAKAO_JS_KEY: '9adf7f06880c6bb47f3201530a260615'
};
