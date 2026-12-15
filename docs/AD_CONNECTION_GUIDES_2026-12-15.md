# 광고 계정 연결 가이드

- Meta / 네이버 검색광고의 `발급·권한 안내`를 페이지 이탈 없는 단계별 dialog로 변경.
- 실제 Chrome 화면 8개를 필요한 메뉴 영역만 잘라 공개 안내 이미지로 사용. 브라우저 탭, URL의 계정 식별자, 계정명, 이메일, 앱/광고 ID, 광고 성과, 키를 포함하지 않음. 원본 전체 캡처는 저장소에 넣지 않음.
- Meta 8단계: 앱 목록 → 앱 준비 → 비즈니스 앱 연결 → 시스템 사용자 → 앱/광고 계정 할당 → ads_read 토큰 → 광고 계정 ID → 입력란 대응 및 실제 조회 확인.
- 네이버 4단계: 계정 책임자 → 도구 / SA API 사용 관리 → 라이선스·비밀키·고객 ID → 입력란 대응.
- 현재 열린 Meta 포트폴리오는 앱/시스템 사용자 없음, 시스템 사용자 추가 비활성. 네이버는 위임 운영 계정으로 API 설정 접근 제한. 실제로 접근하지 못한 발급/권한 화면은 캡처라고 표현하지 않고 공식 절차 설명임을 명시.
- 사용자/앱/키 생성, 자산 할당, 권한 변경, 기존 키 재발급, 실제 유료 분석은 실행하지 않음.
- Google Ads는 기존 공식 문서 링크 유지. 이번에 열린 계정과 캡처 범위에 포함되지 않음.
- dialog는 Escape/닫기/바깥 클릭으로 종료, 포커스 복귀. 계정 전환 또는 로그아웃 reset에서도 제거. 폼 값 읽기·임시 저장 없음.
- 현재는 직접 키를 입력하는 연결 방식. 고객의 Meta OAuth 동의 방식으로 바꾸는 별도 기능을 구현한 것은 아님.
- 검증: HTML/모듈 구문, 로컬 링크, 공개 파일 보안, API 연결, 로그인 상태 초기화 검사 통과. 가이드의 실제 입력 라벨 대응 및 이미지 존재 검사 2개 통과. 배포 후 로그인 세션에서 Meta/Naver dialog 진입, 단계 선택/이전/다음, 이미지 로딩, 마지막 입력 매핑, Escape 닫기 확인.

공식 기준:
- https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens/
- https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started
- https://ads.naver.com/help/faq/1670
