import test from 'node:test';
import assert from 'node:assert/strict';
import { creativeExplorer, metricCoverage } from '../src/report-presentation.mjs';
import { buildPlainRecommendations } from '../src/report-recommendations.mjs';

test('소재명이 같아도 다른 계정의 수정 제안을 붙이지 않는다', () => {
  const base = {platform:'meta-ads',currency:'KRW',attributionWindow:'7d',campaignId:'c',adGroupId:'g',adId:'ad',adName:'공통 이름',impressions:2000,clicks:30,cost:1000};
  const rows = [{...base,accountId:'a',videoStarts:1000,video3sViews:200},{...base,accountId:'b',videoStarts:1000,video3sViews:700}];
  const recommendations = buildPlainRecommendations({displayRows:rows});
  const html = creativeExplorer(rows,recommendations);
  const second = html.slice(html.indexOf('id="creative-detail-1"'));
  assert.match(html,/영상 시작 100회 중/);
  assert.doesNotMatch(second,/영상 시작 100회 중/);
  assert.match(second,/근거가 부족/);
});

test('확보 상태는 누락을 0으로 바꾸지 않고 원본 행 수를 표시한다', () => {
  const html = metricCoverage([{cost:0,revenue:0},{cost:100,revenue:null}]);
  assert.match(html,/광고비<\/b><strong>2 \/ 2행/);
  assert.match(html,/매출<\/b><strong>1 \/ 2행/);
  assert.match(html,/일부 행 미집계/);
  assert.match(metricCoverage([]),/원본 없음/);
  assert.doesNotMatch(creativeExplorer([],[]),/creative-detail/);
});

test('사용자 소재명과 추천 문구는 실행 가능한 HTML로 삽입되지 않는다', () => {
  const row={platform:'meta',adName:'<img src=x onerror=alert(1)>'};
  assert.doesNotMatch(creativeExplorer([row],[]),/<img src=x/);
  assert.match(creativeExplorer([row],[]),/&lt;img/);
});


test('선택 요약은 소재의 고유 범위별로 연결되고 실제 이름과 반응 지표를 사용한다',()=>{
 const base={platform:'meta-ads',currency:'KRW',accountId:'a',campaignId:'c',adGroupId:'g',attributionWindow:'7d',impressions:5000,clicks:100,cost:10000,revenue:30000,conversions:5,videoStarts:1000};
 const rows=[{...base,adId:'x',adName:'새 이름 <A>',video3sViews:100},{...base,adId:'y',adName:'다른 이름 B',video3sViews:700}];
 const h=creativeExplorer(rows,buildPlainRecommendations({displayRows:rows}),'creative',{selectedSummary:true,policy:{targetRoas:200}});
 assert.match(h,/data-creative-summary="creative-0"/);assert.match(h,/data-creative-summary="creative-1" hidden/);
 const summaries=[...h.matchAll(/<header class="report-takeaway creative-selection-summary"[\s\S]*?<\/header>/g)].map(m=>m[0]);
 assert.equal(summaries.length,2);assert.match(summaries[0],/새 이름 &lt;A&gt;/);assert.match(summaries[0],/본 사람이 10명/);assert.doesNotMatch(summaries[1],/본 사람이 10명/);assert.match(summaries[1],/다른 이름 B/);
 assert.doesNotMatch(h,/<A>/);
 const changed=creativeExplorer(rows.map(r=>r.adId==='x'?{...r,adName:'이름 수정',video3sViews:800}:r),[],'creative',{selectedSummary:true});
 assert.match(changed,/이름 수정/);assert.doesNotMatch(changed,/본 사람이 10명/);
});


test('같은 반응 분류라도 목표 충족과 미달을 실제 수치로 나눠 설명한다',()=>{
 const base={platform:'meta-ads',currency:'KRW',accountId:'a',campaignId:'c',adGroupId:'g',attributionWindow:'7d',impressions:5000,clicks:100,cost:10000,conversions:5,videoStarts:1000,video3sViews:800};
 const rows=[{...base,adId:'winner',adName:'목표 달성',revenue:30000},{...base,adId:'review',adName:'구매 점검',revenue:10000},{...base,adId:'peer',adName:'비교 소재',revenue:5000}];
 const html=creativeExplorer(rows,[],'creative',{selectedSummary:true,policy:{targetRoas:200}});
 const summaries=[...html.matchAll(/<header class="report-takeaway creative-selection-summary"[\s\S]*?<\/header>/g)].map(m=>m[0]);
 assert.match(summaries[0],/ROAS 300%/);assert.match(summaries[0],/목표 200%를 충족/);
 assert.match(summaries[1],/ROAS 100%/);assert.match(summaries[1],/목표 200%에는 못 미쳐/);
});
