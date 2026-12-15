# Google Ads Cloud 접근 방식 정리

- 공식 Developer token sunset 안내(2026-12 확인)에 따라 신규 Google Ads API 연결에서 Developer Token 입력을 제거. 서버 암호화 페이로드는 과거 developerToken 필드를 선택값으로 받아 기존 저장 데이터를 계속 복호화할 수 있음. v26 조회 요청에서 developer-token 헤더는 전송하지 않음.
- 필수: OAuth Client ID, Client Secret, Refresh Token, 광고 고객 ID. loginCustomerId는 MCC 경유 시에만 선택 입력. 실제 계정 조회에는 OAuth 앱과 같은 Cloud 프로젝트의 API 활성화·production 접근 등급 승인도 필요.
- Google Ads 발급 안내를 같은 dialog에 7단계로 추가: 고객 ID, Cloud API 활성화, 실제 계정 API 접근 승인, OAuth 동의 설정, 웹 OAuth 클라이언트, OAuth Playground를 통한 Refresh Token, 입력 매핑과 조회 확인.
- 실제 Chrome 화면에서 API 메뉴, Google Ads API 검색/사용 버튼, Ads API Overview, OAuth 메뉴/클라이언트 생성 진입/웹 유형과 리디렉션 위치를 발췌. 개인 이메일·고객 ID·프로젝트 식별자·기존 OAuth 클라이언트 값은 공개 캡처에서 제외. 임시 원본 캡처는 즉시 삭제.
- 현재 열린 Cloud 프로젝트는 Google Ads API 사용 설정 전 상태였음. 활성화, Explorer 승인, OAuth 클라이언트 저장, 리디렉션 등록, 사용자 동의, 토큰 발급, 광고 재활성화, 유료 분석은 실행하지 않음.
- 고객 Google OAuth 원클릭 연동을 구현한 것은 아님. 현재 수동 OAuth 연결 방식이며 Google이 요구하는 사용자 인증/패스키는 사용자가 직접 진행해야 함. 서비스 계정 JSON 입력은 지원하지 않음.
- 검증: 서버 전체 396개 테스트 통과. 새 Cloud 자격정보 저장/복호화, 기존 developerToken 봉투 호환, developer-token/login-customer-id 헤더 생략, OAuth 갱신과 고객 ID 처리 테스트 포함. HTML, 연결 경계, 로그인 상태, 공개 파일 보안, 로컬 링크 검사와 가이드 입력 매핑/이미지 검사 통과.

공식 문서:
- https://developers.google.com/google-ads/api/docs/api-policy/developer-token
- https://developers.google.com/google-ads/api/docs/oauth/cloud-project
- https://developers.google.com/google-ads/api/docs/oauth/single-user-authentication
