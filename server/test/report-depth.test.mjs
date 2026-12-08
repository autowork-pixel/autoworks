import { creativeScopeHash } from "../src/ad-report-scope.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAdDepth, analyzeSearchDepth, analyzeSearchDemand, analyzeVisibilityDepth, analyzeCreativeFollowUps } from '../src/report-depth.mjs';
import { reportDepthHtml } from '../src/report-depth-html.mjs';
import { normalizeDetailedReportRequest, createDetailedReportService } from '../src/detailed-report-service.mjs';
import { enrichMetaAdMetadata } from '../src/meta-ad-metadata.mjs';
import { mapMetaAdsInsights } from '../src/meta-ads-report.mjs';
import { previousAdSources } from '../../public/report-comparison.js';

const row=extra=>({platform:'meta-ads',accountId:'a',currency:'KRW',attributionWindow:'7d_click',conversionEventType:'purchase',campaignId:'c',campaignName:'campaign',adGroupId:'g',adId:'ad',date:'2026-11-23',impressions:1000,clicks:40,cost:100,conversions:2,revenue:250,...extra});
const week=(first,extra={})=>Array.from({length:7},(_,i)=>row({date:'2026-11-'+String(first+i),...extra}));

test('period comparison requires complete, equal and adjacent dates in the same account/currency/attribution',()=>{
  const current=week(23),previous=week(16);
  assert.equal(analyzeAdDepth(current,previous)[0].comparison.status,'comparable');
  for(const old of [previous.slice(1),previous.map(r=>({...r,accountId:'other'})),previous.map(r=>({...r,currency:'USD'})),previous.map(r=>({...r,attributionWindow:'1d_view'})),week(9)])assert.equal(analyzeAdDepth(current,old)[0].comparison.status,'unavailable');
  assert.equal(analyzeAdDepth(current.map(r=>({...r,date:null})),previous)[0].comparison.status,'unavailable');
});
test('revenue driver contributions reconcile exactly without asserting causation',()=>{
  const scope=analyzeAdDepth(week(23,{clicks:60,conversions:5,revenue:800}),week(16))[0];
  assert.equal(scope.drivers.status,'calculated');
  assert.ok(Math.abs(scope.drivers.items.reduce((sum,r)=>sum+r.value,0)-scope.drivers.total)<1e-8);
});
test('unobserved revenue retains spend exposure and withholds ratio and decomposition',()=>{
  const rows=week(23);rows[0].revenue=null;
  const s=analyzeAdDepth(rows,week(16),{targetRoas:200})[0];
  assert.equal(s.audit.missingTrackingCost,100);assert.equal(s.metrics.revenue,1500);assert.equal(s.metrics.roas,null);
  assert.equal(s.decision.label,'측정 보완');assert.equal(s.drivers.status,'unavailable');assert.equal(s.comparison.metrics.find(row=>row.key==='revenue').delta,null);
});
test('duplicate daily identifiers and zero-cost revenue cannot be favorable performance',()=>{
  const s=analyzeAdDepth([...week(23),row()],week(16),{targetRoas:200})[0];
  assert.equal(s.audit.duplicateRows,1);assert.equal(s.decision.label,'중복 확인');assert.equal(s.comparison.status,'unavailable');
  const zero=analyzeAdDepth(week(23,{cost:0}),[],{targetRoas:200})[0];assert.equal(zero.audit.zeroCostRevenue,7);assert.equal(zero.decision.label,'비용 집계 확인');
});
test('CPA and ROAS conflicts are surfaced and KRW CPA is not applied to USD',()=>{
  const s=analyzeAdDepth(week(23),[],{targetRoas:300,targetCpa:100})[0];assert.equal(s.decision.label,'목표 상충');
  assert.equal(analyzeAdDepth(week(23,{currency:'USD'}),[],{targetCpa:1,targetCpaCurrency:'KRW'})[0].decision.label,'목표 확인');
  const q=analyzeSearchDepth([{...row(),campaign:'c',keyword:'k'}],{targetCpa:100,targetRoas:300});assert.equal(q.analysis.expansion.length,0);assert.equal(q.analysis.keywords[0].decision,'목표 상충');
});
test('known zero purchases are distinct from unobserved conversions',()=>{
  const q=analyzeSearchDepth([{...row(),keyword:'zero',conversions:0},{...row(),keyword:'unknown',conversions:null}]);
  assert.deepEqual(q.noConversion.map(r=>r.keyword),['zero']);assert.deepEqual(q.missingTracking.map(r=>r.keyword),['unknown']);
});
test('search demand baseline needs four complete prior weeks and does not mix sources',()=>{
  const rows=Array.from({length:35},(_,i)=>{const date=new Date('2026-10-26T00:00:00Z');date.setUTCDate(date.getUTCDate()+i);return {brand:'brand',date:date.toISOString().slice(0,10),value:10,basis:'b',source:'s',unit:'count'};});
  const a=analyzeSearchDemand(rows,[],'brand');assert.equal(a.own.baseline,70);assert.equal(a.own.current.value,70);
  assert.equal(analyzeSearchDemand(rows.filter((_,i)=>i!==3),[],'brand').own.baseline,null);
  const foreign=rows.map(r=>({...r,brand:'other',source:'different',value:1000}));assert.equal(analyzeSearchDemand([...rows,...foreign],[],'brand').trackedShare,null);
});
test('SEO keyword mean differs from pooled slot share, and absent slots do not become zero',()=>{
  const rows=[{keyword:'a',monthlyVolume:100,fitness:90,fitnessReason:'match',slots:[{id:'1',surface:'blog',owned:true,ad:false}]},{keyword:'b',slots:Array.from({length:9},(_,i)=>({id:String(i),surface:'blog',owned:false,brand:'peer'}))},{keyword:'unknown',slots:[]}];
  const d=analyzeVisibilityDepth(rows);assert.equal(d.keywordMean,50);assert.equal(d.analysis.share,10);assert.equal(d.competitors[0].slots,9);
});
test('previous snapshots stay separate and owner repository receives all selected IDs',async()=>{
  let request;
  const service=createDetailedReportService({repository:{loadDetailedReportSources:async args=>{request=args;return {project:{brandName:'brand'},reports:[{tool:'weekly-ad',provider:'meta-ads',adPerformance:{rows:week(23)}},{tool:'weekly-ad',provider:'meta-ads',adPerformance:{rows:week(16)}}]};}}});
  const html=await service.render({workspaceId:'w',uid:'u',input:normalizeDetailedReportRequest({projectId:'p',reportIds:['now'],comparisonReportIds:['old'],sections:['display']})});
  assert.deepEqual(request.reportIds,['now','old']);assert.match(html,/2026-11-16 ~ 2026-11-22/);assert.match(html,/700원/);
  assert.throws(()=>normalizeDetailedReportRequest({projectId:'p',reportIds:['now'],comparisonReportIds:['now'],sections:['display']}));
});
test('automatic comparison uses matching existing periods and no additional data collection',()=>{
  const reports=[{id:'now',projectId:'p',tool:'weekly-ad',provider:'meta-ads',status:'ready',since:'2026-11-23',until:'2026-11-29'},{id:'wrong',projectId:'other',tool:'weekly-ad',provider:'meta-ads',status:'ready',since:'2026-11-16',until:'2026-11-22'},{id:'old',projectId:'p',tool:'weekly-ad',provider:'meta-ads',status:'ready',since:'2026-11-16',until:'2026-11-22'}];
  assert.deepEqual(previousAdSources(reports,['now'],'p'),['old']);assert.deepEqual(previousAdSources(reports.slice(0,2),['now'],'p'),[]);
});
test('Meta metadata is read-only, bounded and does not discard Insights on permission failure',async()=>{
  let request;
  const rows=[row({adId:'123'})];
  const enriched=await enrichMetaAdMetadata(rows,{accessToken:'private-token',fetchImpl:async(url,options)=>{request={url:String(url),options};return {ok:true,json:async()=>({'123':{id:'123',effective_status:'PAUSED',adset:{start_time:'2026-11-01'},creative:{thumbnail_url:'https://x.fbcdn.net/image.jpg',effective_object_story_id:'11_22',object_story_spec:{link_data:{link:'https://example.com/product'}}}}})};}});
  assert.ok(!request.url.includes('private-token'));assert.equal(request.options.headers.authorization,'Bearer private-token');assert.equal(enriched[0].previewUrl,'https://www.facebook.com/11/posts/22');assert.equal(enriched[0].cost,100);
  const denied=await enrichMetaAdMetadata(rows,{accessToken:'secret',fetchImpl:async()=>({ok:false,status:403})});assert.equal(denied[0].cost,100);assert.equal(denied[0].metadataStatus,'unavailable');
});
test('Meta purchase count and revenue never silently combine different conversion events',()=>{
  const [r]=mapMetaAdsInsights({data:[{actions:[{action_type:'omni_purchase',value:'5'}],action_values:[{action_type:'purchase',value:'500'}]}]});
  assert.equal(r.conversions,5);assert.equal(r.revenue,null);assert.equal(r.conversionEventType,'omni_purchase');
});
test('all depth outputs escape untrusted names and preserve missing measurement labels',()=>{
  const html=reportDepthHtml('display',{displayRows:week(23,{campaignName:'<img src=x onerror=evil>',revenue:null})});
  assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('&lt;img'));assert.match(html,/미집계|추적 공백/);
});

test('follow-up matches the source ID, campaign scope hash and original observation date',()=>{
  const baseline=week(16,{adId:'parent',videoStarts:100,video3sViews:20});
  const hash=creativeScopeHash(baseline[0]),current=week(23,{adId:'new',adName:'test [B-'+hash+'-parent-2026-11-22]',videoStarts:100,video3sViews:40});
  const good=analyzeCreativeFollowUps(current,baseline)[0];assert.equal(good.status,'전후 비교');assert.equal(good.hook.delta,20);
  assert.equal(analyzeCreativeFollowUps(current.map(r=>({...r,accountId:'another'})),baseline)[0].status,'보류');
  assert.equal(analyzeCreativeFollowUps(current.map(r=>({...r,adName:r.adName.replace('11-22','11-15')})),baseline)[0].status,'보류');
});
test('purchase event definitions are not pooled across creatives or periods',()=>{
  const results=analyzeAdDepth([...week(23),...week(23,{conversionEventType:'other',cost:200})],week(16));assert.equal(results.length,2);assert.equal(results[1].comparison.status,'unavailable');
});


test('Meta attribution windows retain supplied values without changing base conversion totals',()=>{
  const [r]=mapMetaAdsInsights({data:[{actions:[{action_type:'purchase',value:'5','7d_click':'4','1d_view':'2'}],action_values:[{action_type:'purchase',value:'500','7d_click':'400','1d_view':'200'}]}]});
  assert.equal(r.conversions,5);assert.equal(r.revenue,500);
  assert.equal(r.clickAttributedPurchases,4);assert.equal(r.viewAttributedPurchases,2);
  assert.equal(r.clickAttributedRevenue,400);assert.equal(r.viewAttributedRevenue,200);
  const [missing]=mapMetaAdsInsights({data:[{actions:[{action_type:'purchase',value:'5'}]}]});
  assert.equal(missing.clickAttributedPurchases,undefined);assert.equal(missing.revenue,null);
});


test('renamed campaigns keep one identity and previous-only campaigns remain visible for review',()=>{
  const current=week(23).map((r,i)=>({...r,campaignName:i<3?'old name':'new name'}));
  const prior=[...week(16),...week(16,{campaignId:'ended',campaignName:'previous-only',adId:'old-ad'})];
  const [d]=analyzeAdDepth(current,prior);
  assert.equal(d.campaigns.length,1);assert.equal(d.previousOnlyCampaigns.length,1);
  assert.match(reportDepthHtml('display',{displayRows:current,previousDisplayRows:prior}),/previous-only/);
});
