# 상세 보고서 분석 계약

종합 현황과 선택한 상세 탭은 서버의 report-intelligence, collaboration-economics, report-html 모듈로 생성한다. 공개 샘플은 server/fixtures/report-sample.mjs의 가상 원본을 같은 모듈로 처리한다. 재생성 명령은 node server/scripts/generate-report-sample.mjs 이다.

## 실제 실행 경로

- Meta 광고 실행은 소재·일별 Insights와 페이지네이션을 수집한다. Google Ads는 ad_group_ad의 소재·일별 결과를 요청한다. 기존 기본 쿼리 함수는 호환성을 유지한다.
- ad-report-service에서 계정·캠페인·광고세트·소재·일별 계층을 계산한다. 통화와 기여기간별로 분리한다. 미분류 비용을 유지하고 매출·전환 누락을 0으로 대체하지 않는다.
- Excel 검색광고 결과는 전체 원본 행을 서버에 전달한다. 서버가 비용·매출·전환과 비율을 다시 계산하고, 원본은 100행씩 서버 전용 하위 문서에 저장한다. 예전 요약 전용 결과에는 원본이 없으므로 상세 검색어 분석을 복원하지 않는다.
- POST /v1/workspaces/{workspaceId}/detailed-report 는 Firebase 인증 후 소유권, 프로젝트, 선택한 완료 결과를 검증한다. projectId, reportIds 최대 12개, sections 배열을 받는다. 중복 분석·매체 결과의 이중 집계를 거부하고 no-store HTML을 반환한다.
- 고객 화면 아카이브에서 프로젝트와 저장 결과·탭을 선택해 HTML을 내려받는다.

## 판단 기준

ROAS·CTR·CPC·CPA·CPM은 원수치 합계에서 계산한다. 분모 0과 데이터 누락은 산출 불가로 구분한다. 검색어는 기본 최소 클릭 20회·구매 3건을 사용하며 목표 CPA·ROAS가 없으면 확대·낭비를 단정하지 않는다. 이 숫자는 운영 정책으로 조정 가능한 초기값이다.

진정도는 전달된 Apps Script의 포맷별 최소 5개, 상위 10개 평균, 댓글 품질, 조회/팔로워 및 급등 신호를 적용한다. 평소 조회 중앙값, 팬덤, PPL 비용과 공구 추산을 추가한다. 고객별 과거 기준 사례는 workspaces/{workspaceId}/analysisReferences/collaboration에 서버 전용으로 저장한다. cases 항목은 platform, sales, median이고 updatedAt을 함께 기록한다. 실제 이름·매출 사례는 공개 소스에 포함하지 않는다. 같은 플랫폼 3건 미만이면 전체 사례를 사용하며 혼합 상태를 기록한다.

검색량 주간 합산은 같은 브랜드·출처·추정 기준·단위만 합친다. 중복 날짜를 거부하며 7일이 온전히 관찰되지 않은 주는 null이다.

## 연결이 필요한 수집 범위

- GFA 원본 수집, Meta 소재 이미지·3초 시청률·설정 일정, Google의 일부 캠페인 유형 전용 수집은 추가 연결이 필요하다.
- 네이버 첫 화면 점유 엔진은 surfaceMeasurements의 slots를 계산한다. slot의 id, surface, owned, ad와 keyword별 monthlyVolume, fitness, fitnessReason을 사용한다. 기존 네이버 블로그·웹 API 순위를 첫 화면 점유로 바꾸지 않는다. 실제 슬롯 수집원 연결은 별도 작업이다.
- 후보 정렬 엔진은 YouTube·Instagram·X·Threads를 지원하지만 현재 기존 실행의 실제 수집은 YouTube이다. 나머지 플랫폼 수집원과 운영자 API 분리는 연결 전이다.
- 브랜드 검색 저장 결과의 daily를 통합 보고서로 변환한다. 관찰 여부가 없는 예전 결과의 0은 실제 0과 누락을 구별할 수 없어 불확실한 날짜로 처리한다. 콘텐츠 제작 결과 연계는 연결 전이다.
- 정기 결제·월요일 스케줄·이메일 발송은 이 변경의 상세 보고서 생성 경로와 별도 연결이 필요하다.
