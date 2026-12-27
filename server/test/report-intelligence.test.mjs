import assert from "node:assert/strict";
import test from "node:test";
import { aggregateMetrics, analyzeDisplay, analyzeSearch, analyzeVisibility, rankCandidates, weeklySearchSeries } from "../src/report-intelligence.mjs";
import { estimateCollaboration, median, audienceFit } from "../src/collaboration-economics.mjs";
import { normalizeWeeklyAdReport } from "../src/weekly-ad-report.mjs";
import { createDetailedReportService, normalizeDetailedReportRequest } from "../src/detailed-report-service.mjs";
import { renderDetailedReport } from "../src/report-html.mjs";
import { createSampleModel } from "../fixtures/report-sample.mjs";

test("합계 비율을 원수치로 재계산하고 미측정을 0으로 바꾸지 않는다",()=>{
  const rows=[{impressions:100,clicks:10,cost:100,conversions:1,revenue:300},{impressions:900,clicks:10,cost:900,conversions:1,revenue:700}];
  assert.equal(aggregateMetrics(rows).roas,100);
  assert.equal(aggregateMetrics(rows).ctr,2);
  rows[1].revenue=null;
  assert.equal(aggregateMetrics(rows).roas,null);
  assert.equal(aggregateMetrics(rows).unmeasuredCost,900);
});
test("광고 계층은 통화와 기여기간을 분리하고 미분류 비용을 보존한다",()=>{
  const rows=[{platform:"meta-ads",currency:"KRW",attributionWindow:"7d",cost:100},{platform:"meta-ads",currency:"USD",attributionWindow:"7d",cost:20}];
  const result=analyzeDisplay(rows);
  assert.equal(result.partitions.length,2);
  assert.equal(result.partitions[0].hierarchy[0].id,"미분류");
  assert.equal(result.partitions[0].hierarchy[0].metrics.cost,100);
});
test("검색어 0원과 소표본은 확대 대상으로 보내지 않는다",()=>{
  const result=analyzeSearch([{campaign:"A",keyword:"zero",impr:100,click:30,cost:0,conv:5,revenue:10000},{campaign:"A",keyword:"small",impr:100,click:1,cost:100,conv:1,revenue:5000},{campaign:"A",keyword:"check",impr:1000,click:30,cost:30000,conv:0,revenue:0}],{targetCpa:10000,targetRoas:300});
  assert.equal(result.expansion.length,0);
  assert.equal(result.priorities[0].keyword,"check");
});
test("노출 분모는 중복 슬롯을 제거하며 광고를 구분한다",()=>{
  const result=analyzeVisibility([{keyword:"가글",slots:[{id:"1",surface:"blog",owned:true,ad:false},{id:"1",surface:"blog",owned:true,ad:false},{id:"2",surface:"ad",owned:true,ad:true},{id:"3",surface:"blog",owned:false,ad:false}]}]);
  assert.equal(result.totalSlots,3);
  assert.equal(result.share,2/3*100);
  assert.equal(result.organicShare,1/3*100);
  assert.equal(result.rows[0].organicOnlyShare,50);
  assert.deepEqual(result.rows[0].surfaces.map(surface=>[surface.surface,surface.ownedSlots,surface.totalSlots]),[["blog",1,2],["ad",1,1]]);
  assert.equal(result.rows[0].recommendation,"근거 보완");
});
test("불완전한 주와 서로 다른 추정 기준은 합치지 않는다",()=>{
  const rows=Array.from({length:6},(_,i)=>({brand:"A",date:"2026-11-"+(23+i),value:10,basis:"estimate",unit:"count",source:"A"}));
  assert.equal(weeklySearchSeries(rows)[0].weeks[0].value,null);
  assert.throws(()=>weeklySearchSeries([...rows,rows[0]]));
});
test("후보는 실제 플랫폼 도메인만 허용하고 동일 계정을 중복 제거한다",()=>{
  const rows=[{platform:"X",url:"https://x.com/example",description:"가글"},{platform:"X",url:"https://x.com/example?x=1",description:"가글"},{platform:"X",url:"https://evil.example/x"}];
  const result=rankCandidates(rows,{brand:"A",keywords:["가글"]});
  assert.equal(result.length,1);
  assert.equal(result[0].relevance,1);
});
test("중앙값·공구 기준 부재·시청자 분류는 전달된 기준을 적용한다",()=>{
  assert.equal(median([10,20]),15);
  const input={platform:"youtube",followers:100,medianViews:100,verdict:"진성 소통",fandom:{ownerReplyRatio:.05,lowRatio:0}};
  assert.equal(estimateCollaboration(input).groupBuy.base,null);
  const result=estimateCollaboration({...input,references:{updatedAt:"2026-12-01",cases:[{platform:"youtube",sales:1000,median:100},{platform:"youtube",sales:2000,median:100},{platform:"youtube",sales:3000,median:100}]}});
  assert.equal(result.groupBuy.base,2500);
  assert.equal(result.ppl.referenceCost,1000);
  assert.equal(audienceFit({format:"스토리",relation:"가족",persona:true}).level,"상");
  assert.equal(audienceFit(null).level,"확인 불가");
});
test("Excel 원본으로 서버 합계를 다시 계산하고 누락된 행을 거부한다",()=>{
  const m={impr:100,click:10,cost:1000,conv:2,revenue:5000,ctr:999,cpc:999,cvr:999,roas:999};
  const request={projectId:"project-a",idempotencyKey:"request-key-0000001",sourceName:"ads.xlsx",sheet:"광고",analysis:{rowCount:1,total:m,campaigns:[],waste:[],winners:[],rawRows:[{name:"검색어",campaign:"A",...m}]}};
  const result=normalizeWeeklyAdReport(request);
  assert.equal(result.analysis.total.roas,500);
  assert.equal(result.analysis.total.ctr,10);
  assert.throws(()=>normalizeWeeklyAdReport({...request,analysis:{...request.analysis,rowCount:2}}));
});
test("상세 보고서는 선택한 원본과 사용자 컨텍스트로 생성하고 HTML을 이스케이프한다",async()=>{
  const input=normalizeDetailedReportRequest({projectId:"project-a",reportIds:["report-a"],sections:["display"]});
  const service=createDetailedReportService({repository:{loadDetailedReportSources:async args=>{assert.equal(args.uid,"user-a");return {project:{brandName:"<script>bad</script>",keywords:[]},reports:[]};}}});
  const html=await service.render({workspaceId:"workspace-a",uid:"user-a",input});
  assert.match(html,/&lt;script&gt;/);
  assert.equal(html.includes("<script>bad</script>"),false);
  assert.match(html,/상세 원본이 없습니다/);
  assert.throws(()=>normalizeDetailedReportRequest({...input,reportIds:["../other"]}));
});
test("통합 샘플은 결론을 먼저 제시하고 메인 여섯 항목 순서로 상세 계층을 생성한다",()=>{
  const html=renderDetailedReport(createSampleModel());
  assert.equal((html.match(/role="tabpanel"/g)||[]).length,7);
  assert.match(html,/검색어별로 무엇을 조정할까요/);
  assert.match(html,/광고세트/);
  assert.doesNotMatch(html,/검색량 × 브랜드 적합성/);
  assert.match(html,/검색 영역별 점유/);
  assert.match(html,/날짜별 광고비와 매출/);
  assert.match(html,/소재를 선택해 자세히 보기/);
  assert.match(html,/3초 시청률/);
  assert.match(html,/최근 14일/);
  assert.match(html,/가격비교/);
  assert.match(html,/플러스스토어/);
  assert.match(html,/인플루언서 탭/);
  assert.doesNotMatch(html,/id="tab-references"|id="tab-production"/);
  assert.match(html,/data-search-scope/);
  assert.match(html,/전체 주차 실적/);
  assert.match(html,/data-focus-section="trends"/);
  assert.doesNotMatch(html,/report-weekly-focus|focus-copy/);
  assert.doesNotMatch(html,/id="tab-summary"|id="panel-summary"/);
  assert.equal((html.match(/class="report-takeaway"/g)||[]).length,5);
  assert.equal((html.match(/class="report-panel">(?:<div class="creative-response">)?<header class="report-takeaway/g)||[]).length,5);
  assert.deepEqual([...html.matchAll(/data-tab="([^"]+)"/g)].map(match=>match[1]).slice(0,6),['trends','display','search','seo','creative','influencers']);
  assert.match(html,/먼저 이렇게 해보세요/);
  const axisTicks=[...html.matchAll(/<text class="chart-y-tick"[^>]*>([^<]+)<\/text>/g)];
  assert.ok(axisTicks.length>0);
  assert.ok(axisTicks.every(match=>!match[1].includes(".")&&match[0].includes('text-anchor="end"')));
  assert.doesNotMatch(html,/계정 진정도|의심 점수|조회수 작업 의심/);
  assert.match(html,/이전 동일 기간과 비교해 검색량/);
  assert.match(html,/AI 에이전트 제작 문의/);
});

test("검색량 그래프는 일별·주간·채널 순서이고 각 그래프의 수치를 해석한다",()=>{
  const html=renderDetailedReport(createSampleModel());
  const panel=html.slice(html.indexOf('id="panel-trends"'),html.indexOf('id="panel-display"'));
  const daily=panel.indexOf('<h2>일별 수치</h2>'),weekly=panel.indexOf('<h3>주간 합계로 보는 긴 흐름</h3>'),channels=panel.indexOf('<h3>채널별 시장 언급');
  assert.ok(daily>=0&&weekly>daily&&channels>weekly);
  assert.equal((panel.match(/이 숫자의 의미/g)||[]).length,3);
  assert.ok(panel.includes('주간 검색량은 2,650회에서 2,840회'));
  assert.ok(panel.includes('최근 주에 확인된 브랜드 언급은 279건'));
  assert.doesNotMatch(html,/핵심 결론|완전한 7일의 같은 출처·단위·추정 기준만 비교합니다/);
  assert.ok(html.includes('비교 검색어−자사 검색량입니다.'));
});

 test("디스플레이는 성과·캠페인·실행 제안을 먼저 보여주고 원본은 접는다",()=> {
  const model=createSampleModel(),html=renderDetailedReport(model);
  const panel=html.slice(html.indexOf('id="panel-display"'),html.indexOf('id="panel-seo"'));
  assert.ok(panel.indexOf('kpis')<panel.indexOf('display-efficiency'));
  assert.ok(panel.indexOf('display-efficiency')<panel.indexOf('creative-explorer'));
  assert.match(panel,/이전 동일 기간/);
  assert.doesNotMatch(panel,/Google Ads|네이버 GFA|카카오모먼트/);
  const incomplete=renderDetailedReport({...model,displayRows:model.displayRows.map(row=>({...row,revenue:null}))});
  assert.match(incomplete,/일부 성과만 확인된 상태/);
  assert.match(panel,/<details class="block display-raw">/);
  assert.doesNotMatch(panel,/집계 기준과 누락된 데이터 확인/);
  assert.doesNotMatch(panel,/어느 범위까지 믿을 수 있나요|다른 대상의 실행 제안 보기/);
  const missing=renderDetailedReport({...model,previousDisplayRows:[]});
  assert.match(missing,/전주 비교 불가/);
});

test("두 주 메타 예시는 원본 주간 합계와 동일하고 효율·규모 변화를 구분한다",()=> {
 const model=createSampleModel(),sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0);
 assert.equal(sum(model.previousDisplayRows,'cost'),1536649);
 assert.equal(sum(model.displayRows,'cost'),745064);
 assert.equal(sum(model.previousDisplayRows,'revenue'),1450340);
 assert.equal(sum(model.displayRows,'revenue'),1216320);
 assert.equal(sum(model.previousDisplayRows,'conversions'),62);
 assert.equal(sum(model.displayRows,'conversions'),55);
 const h=renderDetailedReport(model),p=h.slice(h.indexOf('id="panel-display"'),h.indexOf('id="panel-seo"'));
 assert.doesNotMatch(p,/제공된 두 주 Meta HTML|우리 브랜드 광고계정 ·|2026-11-24 ~ 2026-11-30 →|클릭률 1.5% →|소재 4개 예시|관찰일 |소재 원본과 설정은/);
 assert.match(p,/이전 동일 기간 1,536,649원 · -51.5%/);
 assert.match(p,/\+68.9%p/);
 assert.match(p,/효율은 좋아졌지만 매출 총액은 줄었어요/);
 assert.match(p,/26개에서 12개/);
 assert.match(p,/목표 200%에는 아직 못 미쳐요/);
});

test("디스플레이·소재 탭의 카드와 우측 상세 패널은 고유 ID로 연결된다",()=>{
 const html=renderDetailedReport(createSampleModel()),ids=[...html.matchAll(/id="(creative-detail-[^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.some(id=>id.startsWith('creative-detail-display-0-')));
 for(const match of html.matchAll(/aria-controls="(creative-detail-[^"]+)"/g))assert.ok(ids.includes(match[1]));
 assert.match(html,/button.closest\("\.creative-explorer"\)/);
});

test("미리보기 소재 카드는 네 개이고 모두 구체적인 예시 분석을 제공한다",()=>{
 const m=createSampleModel(),h=renderDetailedReport(m),p=h.slice(h.indexOf('id="panel-display"'),h.indexOf('id="panel-seo"'));
 assert.equal((p.match(/data-creative="/g)||[]).length,4);
 assert.equal((p.match(/class="creative-detail block"/g)||[]).length,4);
 for(const text of ['실제 사용 장면','제품 소개 영상','혜택 안내 영상','고객 후기 영상','직접 써봤어요','숫자로 확인한 근거','이번 주 해볼 일','다음 주 확인'])assert.ok(p.includes(text),text);
 assert.ok(!p.includes('추가 확인이 필요해요'));
 const live=renderDetailedReport({...m,isSample:false}),livePanel=live.slice(live.indexOf('id="panel-display"'),live.indexOf('id="panel-seo"'));
 assert.ok((livePanel.match(/data-creative="/g)||[]).length>4);
 assert.ok(!livePanel.includes('직접 써봤어요'));
});

test('모든 탭은 중복 목록 없이 요약과 먼저 할 일을 같은 양식으로 보여준다',()=>{
 const model=createSampleModel(),html=renderDetailedReport(model);
 const panels=[...html.matchAll(/<section role="tabpanel"[^>]*id="panel-([^"]+)"[^>]*>([\s\S]*?)(?=<section role="tabpanel"|<\/main>)/g)];
 assert.ok(panels.length>=7);assert.ok(!html.includes('report-weekly-focus'));
 for(const [,id,body] of panels){if(id==='agent'){assert.match(body,/AI 에이전트/);continue;}if(id==='creative'){assert.match(body,/최신 트렌드 콘텐츠/);assert.doesNotMatch(body,/집행 중으로 표시/);continue;}const summary=body.match(/<header class="report-takeaway[^"]*"[\s\S]*?<\/header>/)?.[0];assert.ok(summary,id);assert.ok(summary.includes('data-focus-section="'+id+'"'));assert.match(summary,/<h2>/);assert.match(summary,/먼저 이렇게 해보세요/);if(id!=='creative')assert.equal((body.match(/<header class="report-takeaway/g)||[]).length,1);}
 const missing=renderDetailedReport({...model,availability:{seo:false}}).match(/data-focus-section="seo"[\s\S]*?<\/header>/)[0];assert.match(missing,/자료가 부족/);
});
