import test from 'node:test';import assert from 'node:assert/strict';
import {fetchAdReport} from '../src/ad-report-client.mjs';
import {createDetailedReportService} from '../src/detailed-report-service.mjs';
import {parseTsv,fetchNaverSearchTerms} from '../src/naver-search-terms.mjs';
const credentials={customerId:'2553433',apiKey:'test',secretKey:Buffer.from('test').toString('base64')},input={since:'2026-12-09',until:'2026-12-15'},campaign={nccCampaignId:'cmp-1',campaignTp:'WEB_SITE',name:'파워링크'},group={nccAdgroupId:'grp-1',nccCampaignId:'cmp-1',name:'일반'},keyword={nccKeywordId:'kw-1',nccAdgroupId:'grp-1',keyword:'헤어픽서'};
function provider({foreign=false,omit=false}={}){return async url=>{const u=new URL(url);if(u.pathname==='/ncc/campaigns')return Response.json([campaign]);if(u.pathname==='/ncc/adgroups')return Response.json([group]);if(u.pathname==='/ncc/keywords')return Response.json([keyword]);if(u.pathname==='/stat-reports')return Response.json({status:'NONE'});assert.equal(u.pathname,'/stats');const range=JSON.parse(u.searchParams.get('timeRange'));if(u.searchParams.has('id'))return Response.json({data:Array.from({length:14},(_,i)=>({dateStart:new Date(Date.parse('2026-12-02')+i*86400000).toISOString().slice(0,10),impCnt:100,clkCnt:2,salesAmt:1000,ccnt:1,convAmt:10000}))});assert.equal(u.searchParams.get('ids'),'kw-1');assert.equal(u.searchParams.get('timeIncrement'),'allDays');assert.deepEqual(JSON.parse(u.searchParams.get('fields')),['impCnt','clkCnt','salesAmt','ccnt','convAmt','purchaseCcnt','purchaseConvAmt']);return Response.json({data:[{id:foreign?'other-account-keyword':'kw-1',impCnt:1000,clkCnt:14,salesAmt:range.since===input.since?18220:14000,ccnt:range.since===input.since?3:2,convAmt:omit?undefined:98000,purchaseCcnt:1,purchaseConvAmt:25400}]});};}
test('new analysis fetches real keyword IDs and total/purchase conversions for both weeks, without CSV',async()=>{
 const rows=await fetchAdReport({provider:'naver-searchad',input,credentials,fetchImpl:provider(),sleep:async()=>{}}),source=rows.keywordStats;
 assert.equal(source.rows[0].conversions,3);assert.equal(source.rows[0].purchaseConversions,1);assert.equal(source.rows[0].revenue,98000);assert.equal(source.previousRows[0].conversions,2);assert.equal(source.previousRows[0].since,'2026-12-02');
 const report={tool:'weekly-ad',provider:'naver-searchad',since:input.since,until:input.until,adPerformance:{rows,keywordStats:source,searchTerms:rows.searchTerms,previousRows:rows.previousRows}};
 const html=await createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:'우리 브랜드'},reports:[report,{tool:'weekly-ad',provider:'naver-console-search-term',naverConsole:{kind:'search-term'},analysis:{rawRows:[{keyword:'stale-csv-only',cost:999}]}}]})}}).render({workspaceId:'w',uid:'u',input:{projectId:'p',reportIds:['api','old-csv'],sections:['search']}});
 assert.match(html,/네이버 API 자동 수집/);assert.match(html,/헤어픽서/);assert.match(html,/537\.9%/);assert.match(html,/25,400원/);assert.match(html,/전환 2 → 3건/);assert.doesNotMatch(html,/stale-csv-only/);
});
test('foreign keyword IDs or missing conversion metrics fail rather than inventing zero',async()=>{
 for(const options of [{foreign:true},{omit:true}])await assert.rejects(()=>fetchAdReport({provider:'naver-searchad',input,credentials,fetchImpl:provider(options),sleep:async()=>{}}),/キーワード|키워드/);
});
test('TSV literal leading quote is retained and conversion-only shopping query is preserved',async()=>{
 assert.deepEqual(parseTsv('a\t"사브\t3\n'),[['a','"사브','3']]);
 const conv=['20261215','2553433','cmp-2','grp-2','전환만 있는 검색어','ad-1','biz','12','01','media','MOBILE','1','purchase','2','50000'].join('\t');let last;
 const result=await fetchNaverSearchTerms({input:{since:'2026-12-15',until:'2026-12-15'},credentials,campaigns:[{nccCampaignId:'cmp-2',campaignTp:'SHOPPING',name:'쇼핑'}],sleep:async()=>{},fetchImpl:async(url,options)=>{if(new URL(url).pathname==='/stat-reports'){last=JSON.parse(options.body).reportTp;return Response.json({status:'BUILT',downloadUrl:'https://api.searchad.naver.com/report-download?type='+last});}return new Response(new URL(url).searchParams.get('type').includes('CONVERSION')?conv:'');}});
 assert.equal(result.rows[0].conversions,2);assert.equal(result.rows[0].cost,0);
});
