import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchNaverSearchTerms,mapTermReport,parseTsv} from '../src/naver-search-terms.mjs';
import {searchAdAnalysis} from '../src/search-ad-analysis.mjs';
import {fetchAdReport} from '../src/ad-report-client.mjs';
const campaign={nccCampaignId:'cmp-1',name:'일반 상품',campaignTp:'SHOPPING'},credentials={customerId:'2553433',apiKey:'test-key',secretKey:Buffer.from('secret').toString('base64')};
const perf=['20261215','2553433','cmp-1','grp-1','헤어 스프레이','ad-1','biz','12','01','media','MOBILE','100','10','1000','50','0'].join('\t');
const conv=['20261215','2553433','cmp-1','grp-1','헤어 스프레이','ad-1','biz','12','01','media','MOBILE','1','purchase','2','50000'].join('\t');
test('TSV schema rejects foreign account, wrong day and invalid metrics',()=>{
 const context={type:'SHOPPINGKEYWORD_DETAIL',date:'2026-12-15',customerId:'2553433',campaigns:[campaign]};
 assert.equal(mapTermReport(perf,context)[0].cost,1000);
 for(const text of [perf.replace('2553433','1736180'),perf.replace('20261215','20261214'),perf.replace('1000','NaN')])assert.throws(()=>mapTermReport(text,context));
 assert.deepEqual(parseTsv('\uFEFFa\t"b\tc"\n'),[['a','b\tc']]);
});
test('exports shopping query performance and conversions and rejects off-site downloads',async()=>{
 for(const hostile of [false,true]){
 let jobs=0,downloads=0;const types=new Map();
 const fetchImpl=async(url,options)=>{const u=new URL(url);if(u.pathname==='/stat-reports'){assert.equal(options.method,'POST');assert.ok(options.headers['x-signature']);const body=JSON.parse(options.body),id=++jobs;types.set(String(id),body.reportTp);return Response.json({reportJobId:id,status:'BUILT',downloadUrl:hostile?'https://evil.example/report-download':'https://api.searchad.naver.com/report-download?id='+id});}assert.equal(u.hostname,'api.searchad.naver.com');downloads++;return new Response(types.get(u.searchParams.get('id')).includes('CONVERSION')?conv:perf);};
 const result=await fetchNaverSearchTerms({input:{since:'2026-12-15',until:'2026-12-15'},credentials,campaigns:[campaign],fetchImpl,sleep:async()=>{}});
 if(hostile){assert.equal(downloads,0);assert.equal(result.rows.length,0);assert.ok(result.coverage.every(c=>c.status==='failed'));}else{assert.equal(result.rows.length,1);assert.equal(result.rows[0].conversions,2);assert.equal(result.rows[0].revenue,50000);assert.equal(result.coverage.length,2);}
 }
});
test('campaign total and query details are not double counted',()=>{
 const row={platform:'naver-searchad',accountId:'2553433',currency:'KRW',campaign:'일반 상품',campaignId:'cmp-1',adType:'SHOPPING',attributionWindow:'same',conversionEventType:'same',cost:10000,clicks:100,impressions:1000,conversions:5,revenue:null};
 const scopes=searchAdAnalysis({brand:'우리 브랜드',searchRows:[row],searchTermRows:[{...row,keyword:'헤어 스프레이',granularity:'search-term',cost:1000,conversions:2,revenue:50000}]});
 assert.equal(scopes[0].metrics.cost,10000);assert.equal(scopes[0].keywords[0].metrics.cost,1000);assert.equal(scopes[0].keywordDataMissing,false);
 const withViews=searchAdAnalysis({brand:'우리 브랜드',searchRows:[row],searchTermRows:[{...row,keyword:'헤어 스프레이',granularity:'search-term',cost:1000,clicks:10,impressions:100},{...row,keyword:'헤어 스프레이',granularity:'search-term',cost:0,clicks:0,impressions:900},{...row,keyword:'노출만 있는 검색어',granularity:'search-term',cost:0,clicks:0,conversions:0,impressions:1000}]});
 assert.equal(withViews[0].keywords.length,1);assert.equal(withViews[0].keywords[0].metrics.ctr,1);assert.equal(withViews[0].keywords[0].baseline.ctr,.5);
});
test('full Naver client preserves campaign totals and attaches query exports',async()=>{
 const result=await fetchAdReport({provider:'naver-searchad',input:{since:'2026-12-15',until:'2026-12-15'},credentials,sleep:async()=>{},fetchImpl:async(url,options)=>{const u=new URL(url);if(u.pathname==='/ncc/campaigns')return Response.json([campaign]);if(u.pathname==='/stats')return Response.json({data:[{dateStart:'2026-12-15',impCnt:100,clkCnt:10,salesAmt:1000,ccnt:2}]});if(u.pathname==='/stat-reports')return Response.json({reportJobId:1,status:'BUILT',downloadUrl:'https://api.searchad.naver.com/report-download'});return new Response(perf);}});
 assert.equal(result.length,1);assert.equal(result[0].cost,1000);assert.equal(result.searchTerms.rows.length,1);
});