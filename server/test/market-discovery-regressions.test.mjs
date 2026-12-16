import test from 'node:test';import assert from 'node:assert/strict';
import {candidateSearchPlan,assessCandidate} from '../src/candidate-discovery.mjs';
import {marketTerms,contentPerformance} from '../src/market-discovery.mjs';
import {enrichMetaAdMetadata} from '../src/meta-ad-metadata.mjs';
import {naverVisibilityReport} from '../src/naver-visibility-report.mjs';
test('brand terms never drive market discovery or creator priority',()=>{
 const input={brand:'사브와',keywords:['사브와','사브와텍스처','헤어스타일링'],contextKeywords:['사브와 후기']};
 assert.deepEqual(marketTerms(input),['헤어스타일링']);
 const plan=candidateSearchPlan(input);assert.ok(plan.queries.every(q=>!q.includes('사브와')));
 const row=assessCandidate({platform:'YouTube',channelUrl:'https://www.youtube.com/@test',description:'사브와',capturedAt:'2026-12-16',recentPosts:[]},input);
 assert.notEqual(row.collaborationDecision,'우선 검토');
});
test('recent category performance outranks brand mentions and excludes old or tiny view counts',()=>{
 assert.equal(contentPerformance({views:4,publishedAt:'2026-12-15'},Date.parse('2026-12-16')),null);
 assert.equal(contentPerformance({views:100000,publishedAt:'2025-12-15'},Date.parse('2026-12-16')),null);
 const row=assessCandidate({platform:'YouTube',channelUrl:'https://www.youtube.com/@test',capturedAt:'2026-12-16',description:'헤어스타일링',recentPosts:Array.from({length:3},(_,i)=>({title:'헤어스타일링 사용법',date:'2026-12-1'+(i+1),views:10000,likes:500,comments:50}))},{brand:'사브와',keywords:['헤어스타일링']});
 assert.equal(row.collaborationDecision,'우선 검토');assert.ok(row.performanceScore>0);assert.equal(row.performanceSample,3);
});
test('thumbnail fallback isolates optional metadata failure and preserves measured spend',async()=>{
 const calls=[];const rows=await enrichMetaAdMetadata([{adId:'123',cost:300}],{accessToken:'secret',fetchImpl:async(url,options)=>{calls.push(String(url));assert.equal(options.headers.authorization,'Bearer secret');return calls.length===1?{ok:false,status:400}:{ok:true,json:async()=>({'123':{id:'123',creative:{thumbnail_url:'https://x.fbcdn.net/video.jpg'}}})};}});
 assert.equal(rows[0].thumbnailUrl,'https://x.fbcdn.net/video.jpg');assert.equal(rows[0].cost,300);assert.equal(calls.length,2);assert.ok(calls.every(url=>!url.includes('secret')));
});
test('API ranks explicitly name their source and never imply Powerlink rank',()=>{
 const h=naverVisibilityReport([{keyword:'test',web:{rank:13,title:'official',url:'https://example.com'}}]);
 assert.match(h,/웹문서 API 13위/);assert.match(h,/미수집: 통합검색 영역별 위치 · 파워링크/);
});

test('unrelated viral posts cannot inflate the category performance shown to customers',()=>{
 const row=assessCandidate({platform:'YouTube',channelUrl:'https://www.youtube.com/@test',capturedAt:'2026-12-16',recentPosts:[{title:'헤어스프레이 사용법',date:'2026-12-15',views:2000,likes:20,comments:2},{title:'축구 경기',date:'2026-12-15',views:1000000,likes:20000,comments:1000}]},{brand:'사브와',keywords:['헤어스프레이']});
 assert.equal(row.avgViews,2000);assert.equal(row.coverage.metricPosts,1);assert.notEqual(row.collaborationDecision,'우선 검토');
});
