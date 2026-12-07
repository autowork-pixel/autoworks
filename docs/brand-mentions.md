# 최근 7일 브랜드 언급

PR #63의 `brand-mention-runs`는 등록된 프로젝트 브랜드를 최근 7×24시간 동안 검색합니다. 로그인한 소유자, 유효한 유료 구독, 운영 차단 상태, 월간 실행 한도를 확인한 뒤 한 번만 예약·정산합니다. 결과는 고객 워크스페이스에 저장하고 종합 화면과 상세 탭에서 함께 표시합니다.

연결된 고객 API만 사용합니다. YouTube 최신 검색은 최대 50건, 네이버 블로그 최신 검색은 최대 100건, 인스타그램은 브랜드 해시태그 1개의 게시물 최대 50건, Threads·X는 키워드 검색 최대 50건을 확인합니다. Instagram 전체 본문 검색이나 전체 시장 언급량을 의미하지 않습니다. X 수집기는 검색 색인을 이용합니다. 페이지 추가 수집은 하지 않습니다.

게시물 URL과 날짜를 검증하고 브랜드명이 본문·제목에서 확인되는 결과를 남깁니다. 추적 매개변수를 제거한 동일 원본 URL은 한 건으로 셉니다. 초·밀리초 타임스탬프를 처리하며 화면 게시일은 한국 시간입니다. 네이버 블로그는 날짜만 제공되므로 한국 시간 자정으로 기간과 비교합니다.

미연결·수집 오류·인식할 수 없는 응답은 미집계입니다. 정상 응답에서 조건에 맞는 게시물이 없을 때만 0건입니다. API 시도는 응답 성공 여부와 별개로 기록하므로 전체 수집 실패도 사용량에서 누락되지 않습니다. 키 복호화 실패처럼 실제 공급자 호출 전 실패는 API 호출 수를 증가시키지 않습니다. API 키와 공급자 오류 원문은 저장 결과에 포함하지 않습니다.

공급자 입력·출력 확인 기준:

- [Instagram 입력](https://apify.com/apify/instagram-scraper/input-schema)
- [Threads 입력·출력](https://apify.com/corvuslab/threads-scraper)
- [X 검색 입력과 색인 범위](https://apify.com/scrapersdelight/x-tweet-search-scraper/input-schema)
- [YouTube 검색 API](https://developers.google.com/youtube/v3/docs/search/list)
- [네이버 블로그 검색 API](https://developers.naver.com/docs/serviceapi/search/blog/blog.md)

검증은 공급자 응답을 대체한 서버 테스트와 데스크톱·모바일 화면으로 수행했습니다. 실제 고객 자격정보를 이용한 유료 외부 수집은 이번 수정 검증에 포함하지 않았습니다.
