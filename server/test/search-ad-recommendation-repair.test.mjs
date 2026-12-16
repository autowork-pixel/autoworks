import test from 'node:test';import assert from 'node:assert/strict';
import {queryDecision,campaignDecision} from '../src/search-ad-decisions.mjs';
import {fetchAdReport} from '../src/ad-report-client.mjs';
import {searchAdAnalysis} from '../src/search-ad-analysis.mjs';
test('different measured outcomes lead to different specific actions, including small converting samples',()=>{
 const winner=queryDecision({keyword:'뿌리볼륨스프레이',metrics:{cost:18898,clicks:15,conversions:5,cpa:3779.6,roas:1152.5}},{roas:405.3,cpa:9000});
 const loser=queryDecision({keyword:'앞머리픽서',metrics:{cost:11116,clicks:7,conversions:0,roas:0}},{roas:405.3,cpa:9000});
 const missing=queryDecision({keyword:'헤어픽서',metrics:{cost:18221,clicks:14,conversions:null,revenue:null,cpc:1301.5}},{cpc:882.8});
 assert.equal(winner.decision,'소규모 확대 검토');assert.match(winner.action,/5건/);assert.match(loser.action,/10%/);assert.match(missing.action,/등록 키워드/);assert.equal(new Set([winner.action,loser.action,missing.action]).size,3);
 assert.notEqual(campaignDecision({cost:10000,roas:300,conversions:5},{cost:5000,roas:500,conversions:5}).decision,campaignDecision({cost:10000,roas:600,conversions:5},{cost:5000,roas:500,conversions:3}).decision);
});
test('campaign API requests conversion revenue and both weeks without doubling current totals',async()=>{
 let statsQuery;const input={since:'2026-12-09',until:'2026-12-15'};
 const rows=await fetchAdReport({provider:'naver-searchad',input,credentials:{customerId:'2553433',apiKey:'test',secretKey:'test'},sleep:async()=>{},fetchImpl:async(url)=>{const u=new URL(url);if(u.pathname==='/ncc/campaigns')return Response.json([{nccCampaignId:'campaign1',name:'캠페인',campaignTp:'WEB_SITE'}]);if(u.pathname==='/ncc/adgroups')return Response.json([]);if(u.pathname==='/stats'){statsQuery=u;return Response.json({data:Array.from({length:14},(_,i)=>({dateStart:'2026-12-'+String(i+2).padStart(2,'0'),impCnt:100,clkCnt:10,salesAmt:i<7?1000:2000,ccnt:i<7?1:2,convAmt:i<7?2000:6000}))});}return Response.json({status:'NONE'});}});
 assert.ok(JSON.parse(statsQuery.searchParams.get('fields')).includes('convAmt'));assert.equal(JSON.parse(statsQuery.searchParams.get('timeRange')).since,'2026-12-02');assert.equal(rows.length,7);assert.equal(rows.previousRows.length,7);
 const scope=searchAdAnalysis({searchRows:rows.map(r=>({...r,conversionEventType:'all'})),previousSearchRows:rows.previousRows.map(r=>({...r,conversionEventType:'all'}))})[0];
 assert.equal(scope.metrics.cost,14000);assert.equal(scope.metrics.roas,300);assert.equal(scope.previousMetrics.roas,200);assert.equal(scope.canCompare,true);assert.match(scope.campaigns[0].action,/100%p/);
});
