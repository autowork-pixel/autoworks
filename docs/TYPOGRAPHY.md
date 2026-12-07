# 사이트 글꼴과 단일 공개 요금제

- 기준 글꼴: 공식 Pretendard v1.3.9 가변 글꼴을 수정 없이 `public/PretendardVariable.woff2`로 제공한다. 모든 공개 HTML은 `typography.css`를 불러온다. 라이선스와 저작권 고지는 해당 CSS 하단에 포함한다.
- 참고 화면을 확인했을 때 썸트렌드 about은 Pretendard, 블랙키위 pricing은 Noto Sans KR을 사용했다. 오토웍스는 Pretendard를 실제 로드하며, 예전의 시스템 글꼴 대체 렌더링을 해결한다.
- 데스크톱 기준: 메인 제목 최대 60px/700, 주요 섹션 제목 42px/650, 본문 16–18px/400, 메뉴 15px/500. 제목 자간은 주로 -0.025em, 메인 제목 -0.035em으로 이전 -0.065em보다 넓힌다. 모바일 제목은 30–40px 범위로 조정한다.
- 폰트 공식 배포 CSS: https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.css
- 폰트 원본: https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/variable/woff2/PretendardVariable.woff2

`npm run build:pricing`은 서버 `STARTER_PLAN`의 현재 가격·한도에서 단일 공개 요금제 페이지를 만든다. API의 기존 plan ID와 청구 금액은 변경하지 않는다. 스탠다드·프리미엄은 공개 판매 페이지에서 제외하며 기존 서버 카탈로그는 호환성을 위해 유지한다. 무료 범위는 `FREE_SEARCH_PLAN`에서 가져온다. 검색량 분석 한도를 전체 분석·콘텐츠 제작의 무제한 사용으로 설명하지 않는다.

`npm run test:pricing`은 공개 가격과 서버 설정의 불일치, 다중 유료 상품 노출, 공통 폰트 누락을 확인한다. 가격·한도를 변경하면 페이지를 다시 생성한다. 오티레터 작업은 보류 상태를 유지한다.
