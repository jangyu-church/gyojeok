/*
 * 교적부 설정 — 교회마다 이 파일만 고치면 됩니다.
 *
 * API_URL : 구글 Apps Script 웹 앱 주소 (README 의 3단계에서 복사)
 *           비워 두면 '데모 모드'로 열립니다. (예시 교인 데이터, 이 기기에만 저장)
 * CHURCH_NAME : 로그인 화면에 보일 교회 이름 (로그인 후에는 구글 시트 '설정'의 교회이름이 쓰입니다)
 * KAKAO_JS_KEY : 카카오 지도 JavaScript 키 (README '카카오맵 연결' 참고). 비우면 임시 지도(OpenStreetMap)로 표시
 */
window.GYOJEOK_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbwIJSYD87pBcrKVqFnLzMG0lUxSscm-5y_O0aIilyH1U8bXOjX_6U2TS1WogN9PPtBd/exec',
  CHURCH_NAME: '장유중앙교회',
  KAKAO_JS_KEY: '77f150bc3c468e06c67c9aa9fa0edf6b'
};
