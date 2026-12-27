import test from 'node:test';
import assert from 'node:assert/strict';
import {searchAdAnalysis,normalizeSearchRow,newSearchKeywords} from '../src/search-ad-analysis.mjs';
import {searchAdReport,searchAdTypeLabel} from '../src/search-ad-report.mjs';
import {normalizeWeeklyAdReport} from '../src/weekly-ad-report.mjs';
const base={platform:'naver-searchad',accountId:'a',currency:'KRW',attributionWindow:'클릭 후 7일',conversionEventType:'purchase',campaign:'일반_MO',adType:'WEB_SITE',keyword:'상품 추천',impressions:1000,clicks:100,cost:10000,conversions:5,revenue:30000,since:'2026-11-23',until:'2026-11-29'};
const analyze=(rows,extra={})=>searchAdAnalysis({brand:'우리 브랜드',searchRows:rows,...extra});
test('검색어 분할 행은 합산 후 비율을 재계산하고 비용 없는 브랜드검색·CPM은 평균에서 제외',()=>{
 const s=analyze([base,{...base,sku:'리필',cost:30000,revenue:30000,clicks:20},{...base,adType:'브랜드검색',cost:0,revenue:1e9},{...base,bidType:'CPM',cost:1e6,revenue:1e9}])[0];
 assert.equal(s.metrics.cost,40000);assert.equal(s.metrics.roas,150);assert.equal(s.keywords.length,1);assert.equal(s.keywords[0].metrics.cpc,40000/120);assert.equal(s.side.length,2);
});
test('미집계 전환은 0으로 바꾸지 않고 확대·전환 없음 판정을 막는다',()=>{
 const k=analyze([{...base,conversions:null,revenue:null}])[0].keywords[0];assert.equal(k.metrics.conversions,null);assert.equal(k.metrics.roas,null);assert.equal(k.decision,'추적 확인');assert.equal(k.issues.length,1);
});
test('소량 클릭에도 구체적 점검을 제안하되 비효율을 단정하지 않고 일반 검색어만 확대한다',()=>{
 let s=analyze([{...base,clicks:8,conversions:0,revenue:0}])[0];assert.equal(s.keywords[0].decision,'추가 지출 점검');assert.match(s.keywords[0].reason,/확정하지/);assert.doesNotMatch(s.keywords[0].action,/입찰가를 10% 낮춰/);
 s=analyze([{...base,keyword:'휴대 용품',cost:10000,revenue:100000,conversions:10},{...base,keyword:'일반 용품',cost:90000,revenue:0,conversions:0},{...base,keyword:'우리 브랜드 제품',cost:10000,revenue:1e6}])[0];
 assert.equal(s.keywords.find(k=>k.keyword==='휴대 용품').decision,'소규모 확대 검토');assert.ok(!s.keywords.find(k=>k.keyword.includes('우리 브랜드')).issues.some(i=>i.decision==='소규모 확대 검토'));
});
test('기기 분리 캠페인과 다른 광고유형은 중복으로 경고하지 않는다',()=>{
 assert.equal(analyze([base,{...base,campaign:'일반_PC'},{...base,campaign:'다른 캠페인',adType:'SHOPPING'}])[0].duplicates.length,0);
 assert.equal(analyze([{...base,cost:20000},{...base,campaign:'확장_MO',cost:20000}])[0].duplicates.length,1);
});
test('연속 완전 주·동일 계정 조건에서만 전주 비교한다',()=>{
 const previous={...base,since:'2026-11-16',until:'2026-11-22'};
 assert.equal(analyze([base],{previousSearchRows:[previous]})[0].canCompare,true);
 assert.equal(analyze([base],{previousSearchRows:[{...previous,accountId:'other'}]})[0].canCompare,false);
 assert.equal(analyze([{...base,date:'2026-11-23'}],{previousSearchRows:[previous]})[0].canCompare,false);
 assert.equal(analyze([{...base,attributionWindow:''}],{previousSearchRows:[previous]})[0].canCompare,false);
 assert.equal(normalizeSearchRow({...base,date:'2026-02-30'}).date,null);
});
test('광고유형 미제공은 상대 평균 추천을 보류하고 캠페인 합계에 검색어를 만들지 않는다',()=>{
 const s=analyze([{...base,keyword:null,adType:'',granularity:'campaign',name:undefined}])[0];assert.equal(s.keywordDataMissing,true);assert.equal(s.keywords.length,0);
 const html=searchAdReport({searchRows:[{...base,keyword:'<img onerror=x>'}]});assert.match(html,/&lt;img onerror=x&gt;/);assert.doesNotMatch(html,/<img onerror=x>/);assert.match(html,/data-search-filter="review"/);
});
test('연관 검색어는 기존·브랜드·높은 경쟁도·작은 검색량을 제외',()=>{
 assert.deepEqual(newSearchKeywords({brand:'우리 브랜드',searchRows:[base],searchKeywordSuggestions:[{keyword:'상품 추천',pc:200,mobile:300},{keyword:'우리 브랜드 가격',pc:200,mobile:300},{keyword:'보관법',pc:200,mobile:300,competition:'높음'},{keyword:'휴대 용품',pc:200,mobile:300,competition:'중간'}]}).map(r=>r.keyword),['휴대 용품']);
});
test('원본 저장은 기기·유형·상품·지면·전환 미집계를 보존하고 잘못된 수치를 거부',()=>{
 const raw={...base,impr:1000,click:100,conv:null,conversions:null,revenue:null,device:'MO',sku:'제품',placement:'검색'};
 const input={projectId:'p',idempotencyKey:'request-key-000001',sourceName:'sa.xlsx',sheet:'검색',analysis:{rowCount:1,rawRows:[raw],waste:[],winners:[]}};
 const out=normalizeWeeklyAdReport(input).analysis;assert.equal(out.total.conv,null);assert.equal(out.rawRows[0].sku,'제품');assert.equal(out.rawRows[0].adType,'WEB_SITE');assert.equal(out.rawRows[0].device,'MO');
 assert.throws(()=>normalizeWeeklyAdReport({...input,analysis:{...input.analysis,rawRows:[{...raw,clicks:1e16}]}}));
});



test('광고 유형은 캠페인과 검색어 표의 첫 열에서 원본 코드로 구분한다',()=>{
 const rows=[{...base,campaign:'브랜드검색이라고 이름 붙인 파워링크',adType:'WEB_SITE'},{...base,campaign:'쇼핑 캠페인',adType:'SHOPPING'},{...base,campaign:'브랜드 캠페인',adType:'BRAND_SEARCH',cost:0},{...base,campaign:'브랜드검색 이름만 있음',adType:null}];
 const h=searchAdReport({brand:'우리 브랜드',searchRows:rows});
 assert.match(h,/<th>광고 유형<\/th><th>캠페인 · 검색 의도<\/th>/);
 assert.match(h,/<th>광고 유형<\/th><th>검색어 · 캠페인<\/th>/);
 assert.match(h,/<tr><td><span class="sa-ad-type" title="WEB_SITE">파워링크<\/span><\/td><td>브랜드검색이라고 이름 붙인 파워링크/);
 assert.match(h,/<span class="sa-ad-type" title="SHOPPING">쇼핑검색<\/span>/);
 assert.match(h,/<span class="sa-ad-type" title="BRAND_SEARCH">브랜드검색<\/span>/);
 assert.match(h,/유형 미확인/);
 assert.equal(searchAdTypeLabel('POWER_CONTENTS'),'파워컨텐츠');
 assert.equal(searchAdTypeLabel('PLACE'),'플레이스');
 assert.equal(searchAdTypeLabel('NEW_UNKNOWN'),'유형 미확인');
});
