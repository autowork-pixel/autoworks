import { readFileSync, writeFileSync } from 'node:fs';
import { FREE_SEARCH_PLAN as free, STARTER_PLAN as plan } from '../server/src/plan-catalog.mjs';

const number = n => n.toLocaleString('ko-KR');
const source = readFileSync('public/index.html','utf8');
const navigation = source.match(/<!-- public-navigation:start -->([\s\S]*?)<!-- public-navigation:end -->/)[1]
  .replace(/href="#sample" data-demo-target="(search|ads|content|creative|influencer|searchads)"/g, (_, tab) => `href="./index.html?demo=${tab}#sample" data-demo-target="${tab}"`).replaceAll('href="#sample"','href="./index.html#sample"').replaceAll('href="#reportPreviewTitle"','href="./index.html#reportPreviewTitle"');
const footer = source.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)[0];
const html = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>요금제 | 오토웍스</title><meta name="description" content="검색량·광고 성과·검색 노출·소재 트렌드·인플루언서·검색광고까지. 오토웍스 단일 멤버십의 월 요금과 이용 범위를 확인하세요.">
<link rel="canonical" href="https://www.autoworks.kr/pricing.html"><meta property="og:title" content="브랜드 분석, 하나의 멤버십으로 | 오토웍스"><meta property="og:description" content="브랜드 하나에 집중하는 단일 요금제. 월 ${number(plan.priceKrw)}원, 부가세 포함.">
<link rel="preload" href="./PretendardVariable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="./public-navigation.css?v=20261207-categories1"><link rel="stylesheet" href="./pricing.css?v=20261215-uniform-faq"><link rel="stylesheet" href="./typography.css?v=20261207-type1"><script src="./public-navigation.js?v=20261214-searchads" defer></script>
<link rel="stylesheet" href="./brand-identity.css?v=20261214-oti"></head><body class="pricing-page"><a class="pricing-skip" href="#pricingMain">본문 바로가기</a>
<header class="pricing-header"><a class="pricing-brand aw-brand" href="./index.html"><img class="aw-oti-logo" src="./oti-guide-v1.png" alt="" width="48" height="48">오토웍스</a>${navigation}<a class="pricing-login" href="./index.html#getting-started">시작하기</a></header>
<main id="pricingMain" class="pricing-main">
  <header class="pricing-intro"><p class="pricing-eyebrow">오토웍스 요금제</p><h1>브랜드 분석에 필요한 것,<br>하나의 멤버십으로.</h1><p>검색에서 광고, 다음 소재와 협업 후보까지.<br>필요한 분석을 골라 웹에서 확인하세요.</p></header>
  <section class="pricing-offer" aria-label="단일 멤버십">
    <div class="pricing-promise"><span class="pricing-label">한 브랜드에 집중하는 분석</span><h2>검색에서 광고까지,<br>흩어진 결과를 함께 보세요.</h2><p>관심이 어디서 생겼는지, 광고는 어떤 결과를 만들었는지.<br>데이터를 읽고 다음에 할 일을 찾는 데 집중하세요.</p>
      <ul class="pricing-reasons"><li><span>01</span><div><h3>브랜드의 변화를 한눈에</h3><p>브랜드와 제품명, 경쟁사를 같은 기준으로 살펴봐요.</p></div></li><li><span>02</span><div><h3>숫자 다음의 행동까지</h3><p>결과의 의미와 다음에 점검할 항목을 함께 확인해요.</p></div></li><li><span>03</span><div><h3>필요한 분석부터 차근차근</h3><p>광고 계정은 광고 분석이 필요할 때 연결하세요.</p></div></li></ul>
      <div class="pricing-oti"><img src="./oti-guide-v1.png" alt="마케팅 분석 동료 오티" width="1280" height="1280"><p><b>처음이라면 무료로 먼저 살펴보세요.</b><span>브랜드 검색량 월 ${number(free.runLimit)}회 · 키워드 조회 ${number(free.keywordLookupLimit)}개</span><a href="./index.html#overview">무료 검색량 분석하기 ↗</a></p></div>
    </div>
    <article class="pricing-card" data-plan-id="${plan.planId}" data-monthly-price="${plan.priceKrw}" data-run-limit="${plan.runLimit}" data-keyword-limit="${plan.keywordLookupLimit}">
      <div class="pricing-card-top"><span>유료 요금제는 하나</span><span class="pricing-plan-tag">월 구독</span></div><h2>오토웍스 멤버십</h2><p class="pricing-card-lead">우리 브랜드를 꾸준히 살펴보는 시작.</p><p class="pricing-amount"><strong>${number(plan.priceKrw)}</strong><span>원 / 월</span></p><p class="pricing-tax">부가세 포함 · 신규 구독 기준 · 매월 자동결제</p>
      <dl class="pricing-limits"><div><dt>등록 브랜드</dt><dd>${plan.projectLimit}개</dd></div><div><dt>공통 분석 실행</dt><dd>월 ${number(plan.runLimit)}회</dd></div><div><dt>검색 키워드 조회</dt><dd>월 ${number(plan.keywordLookupLimit)}개</dd></div></dl>
      <ul class="pricing-includes"><li>6개 분석 항목 중 필요한 항목 선택</li><li>분석 결과 열람과 기록 확인</li><li>통합 분석 결과 HTML 저장·인쇄/PDF 저장</li></ul>
      <a class="pricing-primary" href="./index.html#getting-started">브랜드 등록하고 시작하기 <span aria-hidden="true">↗</span></a><p class="pricing-checkout-note">브랜드 등록만으로 결제되지 않아요.<br>로그인 후 제공 항목과 결제 조건을 확인하세요.</p>
    </article>
  </section>
  <section class="pricing-scope" aria-labelledby="scopeHeading"><div class="pricing-section-heading"><span class="pricing-label">이런 분석을 할 수 있어요</span><h2 id="scopeHeading">우리 브랜드에 필요한 항목을 골라보세요.</h2><p>연결한 계정과 제공된 데이터에 따라 분석할 수 있는 항목이 달라져요.</p></div>
    <div class="pricing-scope-grid"><article><span class="pricing-icon mint" aria-hidden="true">01</span><h3>브랜드 검색량 추이</h3><p>브랜드와 제품을 찾는 관심이<br>어떻게 달라지는지 확인해요.</p><ul><li>브랜드·등록한 SKU 검색어 분석</li><li>경쟁 브랜드와 검색량 비교</li><li>최근 브랜드 언급 콘텐츠</li></ul><span class="pricing-requirement">등록한 브랜드·검색어 기준</span></article><article><span class="pricing-icon blue" aria-hidden="true">02</span><h3>디스플레이 광고</h3><p>어디에 비용을 썼고,<br>어떤 소재가 구매를 만들었는지 봐요.</p><ul><li>캠페인·광고세트·소재별 성과</li><li>전주 대비 지출·구매·ROAS 비교</li><li>기존 소재 진단과 수정 추천</li></ul><span class="pricing-requirement">광고 계정 연결 또는 성과 파일 필요</span></article><article><span class="pricing-icon mint" aria-hidden="true">03</span><h3>네이버 검색 노출</h3><p>브랜드 연관키워드에서<br>우리 브랜드가 보이는 자리를 살펴요.</p><ul><li>등록 검색어별 블로그·웹문서 검색</li><li>블로그·웹문서 검색 API 결과 확인</li><li>키워드별 부족한 영역과 보강 제안</li></ul><span class="pricing-requirement">확인한 검색 화면·수집 범위 기준</span></article><article><span class="pricing-icon lilac" aria-hidden="true">04</span><h3>광고 소재 트렌드</h3><p>경쟁사와 동종 업계의 광고를 읽고<br>우리 브랜드의 다음 소재를 준비해요.</p><ul><li>공개 광고·영상 원본과 링크</li><li>첫 장면·메시지·전개 방식 분석</li><li>브랜드에 맞는 신규 소재 아이디어</li></ul><span class="pricing-requirement">공개 원본과 확보된 자료 기준</span></article><article><span class="pricing-icon lilac" aria-hidden="true">05</span><h3>인플루언서 후보</h3><p>우리 제품과 맞는 후보를 찾고<br>추천 이유까지 함께 비교해요.</p><ul><li>브랜드·선택 키워드별 후보 탐색</li><li>계정·원본 링크·공개 반응 비교</li><li>제품 관련성과 협업 검토 근거</li></ul><span class="pricing-requirement">지원 채널과 수집된 공개 정보 기준</span></article><article><span class="pricing-icon blue" aria-hidden="true">06</span><h3>검색광고</h3><p>클릭을 모으는 검색어와<br>구매를 만드는 검색어를 나눠봐요.</p><ul><li>캠페인·광고그룹·키워드별 성과</li><li>광고비·구매·구매당 비용 비교</li><li>검색어·제외 후보·입찰 점검 제안</li></ul><span class="pricing-requirement">광고 계정 연결 또는 성과 자료 필요</span></article></div>
    <aside class="pricing-usage"><strong>이용 범위를 확인해 주세요.</strong><p>월 ${number(plan.runLimit)}회는 선택한 수집 작업이 함께 사용하는 공통 실행 한도입니다. 기능마다 ${number(plan.runLimit)}회씩 제공되지 않습니다. 한 화면에서 여러 수집 작업을 실행하면 각각 차감됩니다. 검색 키워드 조회는 월 ${number(plan.keywordLookupLimit)}개까지 별도로 계산합니다. <a href="#usageAllowance">아래 이용량 FAQ에서 차감 예시를 확인하세요.</a> 공개 콘텐츠 수집용 API 비용은 멤버십에 포함이며, 연결·수집된 데이터 범위에서 분석합니다.</p><p>분석 결과를 웹에서 확인하고, 통합 결과를 HTML 또는 인쇄/PDF로 저장할 수 있어요. AI 에이전트 개발과 콘텐츠·이미지·영상의 실제 제작은 멤버십에 포함되지 않습니다.</p></aside>
  </section>
  <section class="pricing-agent"><div><span class="pricing-label">맞춤 제작은 별도 문의</span><h2>우리 업무에 맞는 AI 에이전트가 필요하다면</h2><p>반복 업무와 사용 중인 도구를 알려주세요. 제작 범위·일정·비용을 별도로 안내해드립니다.</p></div><a class="pricing-primary" href="./index.html#agent">AI 에이전트 제작 문의 ↗</a></section>
  <section class="pricing-faq" aria-labelledby="faqHeading"><h2 id="faqHeading">시작하기 전에 궁금한 점</h2>
    <details id="usageAllowance"><summary>월 ${number(plan.priceKrw)}원으로 얼마나 분석할 수 있나요?</summary><div class="pricing-faq-answer"><p><strong>등록 브랜드 ${plan.projectLimit}개, 공통 분석 실행 월 ${number(plan.runLimit)}회, 검색 키워드 조회 월 ${number(plan.keywordLookupLimit)}개</strong>를 제공합니다. 두 한도 중 하나에 도달하면 해당 한도가 필요한 새 분석을 진행할 수 없습니다.</p><p>공통 실행은 브랜드 검색량·브랜드 언급·광고 성과·검색 노출·트렌드 수집·인플루언서 후보이 함께 사용합니다. 기능별로 100회씩 제공하거나 영상 분석을 별도로 무제한 제공하는 상품은 아닙니다.</p><p>무료 이용 후 같은 달에 유료로 전환하면 이미 사용한 양을 포함해 유료 한도를 적용합니다. 예를 들어 무료로 20회 사용했다면 유료 전환 후 같은 달에 남은 공통 실행은 80회입니다.</p></div></details>
    <details><summary>기능별로 몇 회씩 차감되나요?</summary><div class="pricing-faq-answer"><p>화면의 탭 수가 아니라 <strong>새로 실행하는 수집·분석 작업 수</strong>를 계산합니다. 한 번의 ‘분석하기’에서 여러 작업을 선택하면 아래 기준을 합산합니다.</p><div class="pricing-faq-table" tabindex="0" role="region" aria-label="분석 기능별 실행 차감 기준"><table><thead><tr><th scope="col">분석 항목</th><th scope="col">공통 실행 차감</th><th scope="col">예시</th></tr></thead><tbody>
      <tr><th scope="row">01 브랜드 검색량 추이</th><td>검색량 수집 1회, 브랜드 언급 수집은 별도 1회</td><td>검색량과 언급을 함께 갱신하면 2회</td></tr>
      <tr><th scope="row">02 디스플레이 광고</th><td>광고 플랫폼별 성과 수집 1회, 성과 파일 분석 저장 1회</td><td>Meta와 Google을 각각 수집하면 2회</td></tr>
      <tr><th scope="row">03 네이버 검색 노출</th><td>선택한 키워드 묶음 점검 요청당 1회</td><td>같은 조건으로 새 점검을 3번 요청하면 3회</td></tr>
      <tr><th scope="row">04 광고 소재 트렌드</th><td>검색어별 광고 라이브러리 1회 + YouTube 1회</td><td>현재 선택한 공개 광고 검색 1회와 카테고리 YouTube 탐색 1회를 함께 실행하면 총 2회</td></tr>
      <tr><th scope="row">05 인플루언서 후보</th><td>플랫폼별 후보 탐색 요청당 1회</td><td>YouTube·Instagram·X를 각각 탐색하면 3회. 한 요청에서 최대 10명이며 조건·공개 정보에 따라 적을 수 있습니다.</td></tr>
      <tr><th scope="row">06 검색광고</th><td>선택한 광고 플랫폼의 성과 수집 요청당 1회</td><td>네이버 검색광고를 새로 수집하면 1회</td></tr>
    </tbody></table></div><p>같은 저장 결과의 상세 화면을 열거나 탭을 바꾸는 것은 새 실행이 아닙니다. ‘새로 수집’ 또는 AI 분석을 다시 요청하면 별도 실행입니다. 동일 요청이 중복 접수되어 기존 결과가 반환된 경우는 중복 차감하지 않습니다.</p></div></details>
    <details><summary>여러 항목을 한 번에 선택하면 어떻게 차감하나요?</summary><div class="pricing-faq-answer"><p>실행 버튼 위에 선택한 작업 수와 예상 공통 실행량을 표시합니다. 예를 들어 5개 작업을 매주 실행하면 4주에 20회입니다. 재실행도 새 수집이며, 저장된 결과 열람과 HTML 저장은 실행량을 차감하지 않습니다.</p></div></details>
    <details><summary>검색 키워드 조회 2,000개는 어떻게 계산하나요?</summary><div class="pricing-faq-answer"><p>브랜드 검색량을 수집할 때 <strong>자사 브랜드·경쟁 브랜드·등록한 SKU/서브 키워드를 합친 중복 제거 검색어 수</strong>를 계산합니다. 한 요청에는 최대 20개 검색어가 들어갑니다.</p><p>예를 들어 검색어 10개를 한 번 조회하면 공통 실행 1회와 검색 키워드 조회 10개가 차감됩니다. 같은 10개를 다시 수집하면 실행 1회·키워드 10개가 추가로 차감됩니다. 2,000개는 등록 가능한 고유 키워드 수나 조회 결과 글 수를 뜻하지 않습니다.</p></div></details>
    <details><summary>언제 초기화되고, 남은 양은 이월되나요?</summary><div class="pricing-faq-answer"><p><strong>한국시간 매월 1일 00시</strong>에 새 월의 사용량 집계가 시작되며, 남은 양은 이월되지 않습니다. 결제일 기준 30일마다 초기화되는 방식은 아닙니다. 구독이 활성 상태인 기간에 사용할 수 있고, 내 계정의 ‘이번 달 사용량’에서 사용량을 확인할 수 있습니다.</p></div></details>
    <details><summary>외부 수집·AI 분석에도 추가 한도가 있나요?</summary><div class="pricing-faq-answer"><p>공통 실행 한도와 별도로 외부 작업은 월 200단위까지 제공합니다. 공개 광고·YouTube 참고 영상·YouTube 후보는 각 1단위, Instagram 후보는 최대 하위 수집을 반영해 12단위, X 후보는 11단위, 브랜드 언급은 5단위, 소재 AI 분석은 4단위입니다.</p><p>24시간 이내 같은 조건의 성공 결과는 다시 수집하지 않고 재사용하며 실행량과 외부 작업을 추가 차감하지 않습니다. 실패 후 재시도는 새로운 작업으로 계산합니다. 외부 한도에 도달해도 저장된 결과는 계속 열 수 있습니다. 이 단위는 수집·분석 작업 제한이며 고객에게 별도 외부 API 요금을 청구하는 기준이 아닙니다.</p></div></details>
    <details><summary>실패한 분석과 한도 초과는 어떻게 처리하나요?</summary><div class="pricing-faq-answer"><p>실행이 접수되어 수집·분석을 진행한 요청은 <strong>결과가 없거나 외부 제공자 오류로 실패해도 실행 횟수에 포함</strong>됩니다. 실행 전 권한·입력·한도 검사에서 거절된 요청은 차감하지 않습니다. 검색어 조회를 예약한 뒤 실행한 요청은 해당 검색어 수도 사용량에 포함됩니다.</p><p>한도 초과 요청은 차단되며, 오토웍스가 초과 실행료를 자동 청구하지 않습니다. 다음 달까지 저장 결과를 활용할 수 있습니다. 구독 만료 후 열람 권한은 구독 상태와 결과 접근 권한을 따릅니다.</p></div></details>
    <details><summary>결과를 다시 보거나 HTML·PDF로 저장해도 차감되나요?</summary><div class="pricing-faq-answer"><p>저장된 결과 열람·탭 전환·저장된 자료로 통합 결과 보기·HTML 저장·인쇄/PDF 저장 자체는 새 수집·AI 실행 횟수에서 차감하지 않습니다. 다만 결과를 갱신하려고 수집이나 AI 분석을 새로 실행하면 차감됩니다.</p></div></details>
    <details><summary>API 연결이나 외부 이용료가 별도로 필요한가요?</summary><div class="pricing-faq-answer"><p>광고 성과 분석에는 해당 광고 계정 연결 또는 성과 자료가 필요합니다. SNS·YouTube 공개 콘텐츠 수집 연결은 운영자가 관리합니다. 고객은 광고 성과에 필요한 본인의 광고 계정만 연결합니다.</p><p><strong>공개 콘텐츠 수집용 API 비용은 멤버십에 포함</strong>입니다. 고객에게 공개 콘텐츠 수집용 API의 별도 결제나 키 등록을 요구하지 않습니다. 멤버십 잔여량이 있어도 제공자의 할당량·권한·잔액 제한으로 실행되지 않을 수 있습니다. 이미지·영상의 실제 생성과 AI 에이전트 맞춤 개발은 멤버십에 포함되지 않습니다.</p></div></details>
    <details><summary>무료로 먼저 이용할 수 있나요?</summary><p>브랜드 검색량은 무료 이용 범위에서 월 ${number(free.runLimit)}회, 키워드 조회 ${number(free.keywordLookupLimit)}개까지 이용할 수 있어요. 필요한 로그인과 연결 정보는 실행 화면에서 안내합니다.</p></details>
    <details><summary>기존 구독도 금액이 바뀌나요?</summary><p>기존 구독은 별도 변경 동의 전까지 약정된 금액으로 갱신됩니다. 신규 구독과 해지 후 재가입은 현재 표시된 요금이 적용됩니다.</p></details>
    <details><summary>해지와 환불은 어떻게 하나요?</summary><p>구독 상태와 다음 결제일은 내 계정에서 확인할 수 있어요. 자세한 기준은 <a href="./refund.html">결제·취소 및 환불 안내</a>를 확인해 주세요.</p></details>
  </section>
</main>${footer}</body></html>`;
writeFileSync('public/pricing.html',html);
console.log(`Single public membership generated: ${plan.planId} / ${plan.priceKrw} KRW`);

