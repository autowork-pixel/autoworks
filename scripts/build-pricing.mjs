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
<link rel="stylesheet" href="./public-navigation.css?v=20261207-categories1"><link rel="stylesheet" href="./pricing.css?v=20261214-six"><link rel="stylesheet" href="./typography.css?v=20261207-type1"><script src="./public-navigation.js?v=20261214-searchads" defer></script>
<link rel="stylesheet" href="./brand-identity.css?v=20261214-oti"></head><body class="pricing-page"><a class="pricing-skip" href="#pricingMain">본문 바로가기</a>
<header class="pricing-header"><a class="pricing-brand aw-brand" href="./index.html"><img class="aw-oti-logo" src="./oti-guide-v1.png" alt="" width="48" height="48">오토웍스</a>${navigation}<a class="pricing-login" href="./index.html#getting-started">시작하기</a></header>
<main id="pricingMain" class="pricing-main">
  <header class="pricing-intro"><p class="pricing-eyebrow">오토웍스 요금제</p><h1>브랜드 분석에 필요한 것,<br>하나의 멤버십으로.</h1><p>검색에서 광고, 다음 소재와 협업 후보까지.<br>필요한 분석을 골라 웹에서 확인하세요.</p></header>
  <section class="pricing-offer" aria-label="단일 멤버십">
    <div class="pricing-promise"><span class="pricing-label">한 브랜드에 집중하는 분석</span><h2>검색에서 광고까지,<br>흩어진 결과를 함께 보세요.</h2><p>관심이 어디서 생겼는지, 광고는 어떤 결과를 만들었는지.<br>데이터를 읽고 다음에 할 일을 찾는 데 집중하세요.</p>
      <ul class="pricing-reasons"><li><span>01</span><div><h3>브랜드의 변화를 한눈에</h3><p>브랜드와 제품명, 경쟁사를 같은 기준으로 살펴봐요.</p></div></li><li><span>02</span><div><h3>숫자 다음의 행동까지</h3><p>결과의 의미와 다음에 점검할 항목을 함께 확인해요.</p></div></li><li><span>03</span><div><h3>필요한 분석부터 차근차근</h3><p>광고 계정은 광고 분석이 필요할 때 연결하세요.</p></div></li></ul>
      <div class="pricing-oti"><img src="./oti-guide-v1.png" alt="마케팅 분석 동료 오티" width="1280" height="1280"><p><b>처음이라면 무료로 먼저 살펴보세요.</b><span>브랜드 검색량 월 ${number(free.runLimit)}회 · 키워드 조회 ${number(free.keywordLookupLimit)}개</span><a href="./brand-search.html">무료 검색량 분석하기 ↗</a></p></div>
    </div>
    <article class="pricing-card" data-plan-id="${plan.planId}" data-monthly-price="${plan.priceKrw}" data-run-limit="${plan.runLimit}" data-keyword-limit="${plan.keywordLookupLimit}">
      <div class="pricing-card-top"><span>유료 요금제는 하나</span><span class="pricing-plan-tag">월 구독</span></div><h2>오토웍스 멤버십</h2><p class="pricing-card-lead">우리 브랜드를 꾸준히 살펴보는 시작.</p><p class="pricing-amount"><strong>${number(plan.priceKrw)}</strong><span>원 / 월</span></p><p class="pricing-tax">부가세 포함 · 신규 구독 기준 · 매월 자동결제</p>
      <dl class="pricing-limits"><div><dt>등록 브랜드</dt><dd>${plan.projectLimit}개</dd></div><div><dt>검색량 조회</dt><dd>월 ${number(plan.runLimit)}회</dd></div><div><dt>키워드 조회</dt><dd>월 ${number(plan.keywordLookupLimit)}개</dd></div></dl>
      <ul class="pricing-includes"><li>6개 분석 항목 중 필요한 항목 선택</li><li>분석 결과 열람과 기록 확인</li><li>통합 분석 결과 HTML 저장·인쇄/PDF 저장</li></ul>
      <a class="pricing-primary" href="./index.html#getting-started">브랜드 등록하고 시작하기 <span aria-hidden="true">↗</span></a><p class="pricing-checkout-note">브랜드 등록만으로 결제되지 않아요.<br>로그인 후 제공 항목과 결제 조건을 확인하세요.</p>
    </article>
  </section>
  <section class="pricing-scope" aria-labelledby="scopeHeading"><div class="pricing-section-heading"><span class="pricing-label">이런 분석을 할 수 있어요</span><h2 id="scopeHeading">우리 브랜드에 필요한 항목을 골라보세요.</h2><p>연결한 계정과 제공된 데이터에 따라 분석할 수 있는 항목이 달라져요.</p></div>
    <div class="pricing-scope-grid"><article><span class="pricing-icon mint" aria-hidden="true">01</span><h3>브랜드 검색량 추이</h3><p>브랜드와 제품을 찾는 관심이<br>어떻게 달라지는지 확인해요.</p><ul><li>브랜드·등록한 SKU 검색어 분석</li><li>경쟁 브랜드와 검색량 비교</li><li>최근 브랜드 언급 콘텐츠</li></ul><span class="pricing-requirement">등록한 브랜드·검색어 기준</span></article><article><span class="pricing-icon blue" aria-hidden="true">02</span><h3>디스플레이 광고</h3><p>어디에 비용을 썼고,<br>어떤 소재가 구매를 만들었는지 봐요.</p><ul><li>캠페인·광고세트·소재별 성과</li><li>전주 대비 지출·구매·ROAS 비교</li><li>기존 소재 진단과 수정 추천</li></ul><span class="pricing-requirement">광고 계정 연결 또는 성과 파일 필요</span></article><article><span class="pricing-icon mint" aria-hidden="true">03</span><h3>네이버 검색 노출</h3><p>브랜드 연관키워드에서<br>우리 브랜드가 보이는 자리를 살펴요.</p><ul><li>연관키워드별 검색 화면 점검</li><li>쇼핑·클립·블로그 등 영역별 노출</li><li>키워드별 부족한 영역과 보강 제안</li></ul><span class="pricing-requirement">확인한 검색 화면·수집 범위 기준</span></article><article><span class="pricing-icon lilac" aria-hidden="true">04</span><h3>광고 소재 트렌드</h3><p>경쟁사와 동종 업계의 광고를 읽고<br>우리 브랜드의 다음 소재를 준비해요.</p><ul><li>공개 광고·영상 원본과 링크</li><li>첫 장면·메시지·전개 방식 분석</li><li>브랜드에 맞는 신규 소재 아이디어</li></ul><span class="pricing-requirement">공개 원본과 확보된 자료 기준</span></article><article><span class="pricing-icon lilac" aria-hidden="true">05</span><h3>인플루언서 후보</h3><p>우리 제품과 맞는 후보를 찾고<br>추천 이유까지 함께 비교해요.</p><ul><li>브랜드·선택 키워드별 후보 탐색</li><li>계정·원본 링크·공개 반응 비교</li><li>제품 관련성과 협업 검토 근거</li></ul><span class="pricing-requirement">지원 채널과 수집된 공개 정보 기준</span></article><article><span class="pricing-icon blue" aria-hidden="true">06</span><h3>검색광고</h3><p>클릭을 모으는 검색어와<br>구매를 만드는 검색어를 나눠봐요.</p><ul><li>캠페인·광고그룹·키워드별 성과</li><li>광고비·구매·구매당 비용 비교</li><li>검색어·제외 후보·입찰 점검 제안</li></ul><span class="pricing-requirement">광고 계정 연결 또는 성과 자료 필요</span></article></div>
    <aside class="pricing-usage"><strong>이용 범위를 확인해 주세요.</strong><p>표시된 월 한도는 검색량 분석 기준입니다. 6개 분석 전체를 각각 월 100회 제공한다는 뜻은 아닙니다. 다른 분석의 실행 범위와 필요한 연결 정보는 각 기능에서 안내합니다. 외부 API의 사용료와 한도는 별도이며, 연결·수집된 데이터 범위에서 분석합니다.</p><p>분석 결과를 웹에서 확인하고, 통합 결과를 HTML 또는 인쇄/PDF로 저장할 수 있어요. AI 에이전트 개발과 콘텐츠·이미지·영상의 실제 제작은 멤버십에 포함되지 않습니다.</p></aside>
  </section>
  <section class="pricing-agent"><div><span class="pricing-label">맞춤 제작은 별도 문의</span><h2>우리 업무에 맞는 AI 에이전트가 필요하다면</h2><p>반복 업무와 사용 중인 도구를 알려주세요. 제작 범위·일정·비용을 별도로 안내해드립니다.</p></div><a class="pricing-primary" href="./index.html#agent">AI 에이전트 제작 문의 ↗</a></section>
  <section class="pricing-faq" aria-labelledby="faqHeading"><h2 id="faqHeading">시작하기 전에 궁금한 점</h2><details><summary>무료로 먼저 이용할 수 있나요?</summary><p>브랜드 검색량은 무료 이용 범위에서 월 ${number(free.runLimit)}회, 키워드 조회 ${number(free.keywordLookupLimit)}개까지 이용할 수 있어요. 화면에서 필요한 로그인과 연결 정보를 안내합니다.</p></details><details><summary>광고 계정을 꼭 연결해야 하나요?</summary><p>광고 성과를 분석할 때 해당 광고 계정이나 분석 자료가 필요합니다. 광고 계정이 없어도 이용 가능한 검색량 분석부터 시작할 수 있어요.</p></details><details><summary>무제한으로 분석할 수 있나요?</summary><p>아니요. 검색량 조회와 키워드 조회에는 표시된 월 한도가 적용됩니다. 다른 분석은 기능별 지원 범위와 외부 API 한도를 따릅니다.</p></details><details><summary>기존 구독도 금액이 바뀌나요?</summary><p>기존 구독은 별도 변경 동의 전까지 약정된 금액으로 갱신됩니다. 신규 구독과 해지 후 재가입은 현재 표시된 요금이 적용됩니다.</p></details><details><summary>해지와 환불은 어떻게 하나요?</summary><p>구독 상태와 다음 결제일은 내 계정에서 확인할 수 있어요. 자세한 기준은 <a href="./refund.html">결제·취소 및 환불 안내</a>를 확인해 주세요.</p></details></section>
</main>${footer}</body></html>`;
writeFileSync('public/pricing.html',html);
console.log(`Single public membership generated: ${plan.planId} / ${plan.priceKrw} KRW`);
