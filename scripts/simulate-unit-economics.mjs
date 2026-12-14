import {writeFileSync} from 'node:fs';
import {STARTER_PLAN} from '../server/src/plan-catalog.mjs';
import {creativeTrendPlan} from '../server/src/creative-trend-plan.mjs';
// Budget assumptions, not measured bills. No paid provider calls are made.
const config={date:'2026-12-14',fxKrwPerUsd:1450,priceKrw:STARTER_PLAN.priceKrw,vat:0.1,pgRateAssumed:0.03,providerContingency:1.2,variableInfraKrw:1000,fixedInfraKrwMonthly:50000,supportMinutes:15,supportHourlyKrw:20000,apifyMinimumUsd:19};
const rates={instagram:2.3,threads:0.85,mentionX:1.5,ads:5,igSearch:2.3,igProfile:2.3,igReels:2.3,candidateX:0.4}; // USD / 1000 records, Apify Starter list prices
const models={codeDefault:{id:'gpt-6-astra',input:10,output:50},economyCandidate:{id:'gpt-4.1-mini',input:0.4,output:1.6}}; // USD / 1M tokens; economy quality needs evaluation
const plan=creativeTrendPlan({project:{brandName:'샘플 브랜드'},profile:{brandName:'샘플 브랜드',industry:'샘플 업종',competitors:[{name:'경쟁사 A'},{name:'경쟁사 B'}]},input:{projectId:'cost-simulation',idempotencyKey:'cost-simulation-20261214'}});
const callsPerBundle=2+2+1+plan.jobs.length+3+1; // search+mentions, Meta+Google, SEO, trend jobs, YT/IG/X candidates, search ads
const scrape={mentions:(50*rates.instagram+50*rates.threads+50*rates.mentionX)/1000,ads:plan.terms.length*8*rates.ads/1000,instagramCandidates:(10*rates.igSearch+10*rates.igProfile+100*rates.igReels)/1000+10*0.001,xCandidates:110*rates.candidateX/1000};
const scrapeUsdPerBundle=Object.values(scrape).reduce((a,b)=>a+b,0);
const krw=usd=>usd*config.fxKrwPerUsd*config.providerContingency;
const ai=(m,input,output)=>(input*m.input+output*m.output)/1e6;
const netRevenue=config.priceKrw/(1+config.vat),pg=config.priceKrw*config.pgRateAssumed;
const scenarios=[{name:'가벼운 사용',bundles:1,videos:2},{name:'주간 사용',bundles:4,videos:16},{name:'공통 100회 집중 사용',bundles:4,videos:32},{name:'매일 전체 재수집 (현 한도 초과)',bundles:30,videos:120}];
const result=scenarios.map(s=>{
 const runCount=s.bundles*callsPerBundle+s.videos;
 const scraping=krw(scrapeUsdPerBundle*s.bundles);
 const calc=(model,summary)=>{const llm=krw(ai(model,20000,3000)*s.videos+(summary?ai(model,20000,4000)*s.bundles:0));const cost=scraping+llm+config.variableInfraKrw+pg;return{scrapingKrw:scraping,aiKrw:llm,costKrw:cost,contributionKrw:netRevenue-cost};};
 return{...s,runCount,withinCurrentSharedRunLimit:runCount<=STARTER_PLAN.runLimit,currentCodeDefault:calc(models.codeDefault,false),plannedRichDefault:calc(models.codeDefault,true),plannedRichEconomy:calc(models.economyCandidate,true)};
});
const weekly=result[1];
const fleet=[1,10,100,1000].map(customers=>{const apiFloorTopup=Math.max(0,config.apifyMinimumUsd-scrapeUsdPerBundle*4*config.providerContingency*customers)*config.fxKrwPerUsd;const labor=customers*config.supportMinutes/60*config.supportHourlyKrw;return{customers,additionalApifyMinimumKrw:apiFloorTopup,plannedEconomyContributionKrw:weekly.plannedRichEconomy.contributionKrw*customers,afterAssumedFixedAndSupportKrw:weekly.plannedRichEconomy.contributionKrw*customers-config.fixedInfraKrwMonthly-apiFloorTopup-labor};});
const tokenSensitivity=[{input:20000,output:3000},{input:40000,output:8000}].map(t=>({...t,defaultKrw:krw(ai(models.codeDefault,t.input,t.output)),economyKrw:krw(ai(models.economyCandidate,t.input,t.output))}));
const weeklyEconomyUnderlying=weekly.plannedRichEconomy.costKrw-pg+config.supportMinutes/60*config.supportHourlyKrw+config.fixedInfraKrwMonthly/100;
const priceFloorsAt100={breakEvenGross:weeklyEconomyUnderlying/(1/1.1-config.pgRateAssumed),fiftyPercentMarginOnNetSalesGross:weeklyEconomyUnderlying/(0.5/1.1-config.pgRateAssumed)};
const output={priceFloorsAt100,config,rates,models,netRevenueKrw:netRevenue,pgAssumedKrw:pg,callsPerBundle,trendTerms:plan.terms.length,scrapeUsdPerBundle,scrape,scenarios:result,fleet,tokenSensitivity,limitations:['No real API consumption or invoice data measured.','All third-party costs assumed borne by operator; current credentials are workspace-owned.','20k video input tokens includes assumed frame+reference image tokens; actual image tokens and billed reasoning/output vary.','Planned rich case adds one 20k-input/4k-output narrative per bundle; current deterministic renderers do not make that LLM call.','No automatic transcript, video download, extra comments, actor minimum events, SEO SERP paid scraper, actual video/image generation, or human report writing included.','PG/FX/cloud/support are planning assumptions, not contracted rates.','Apify minimum is a shared credit floor, not an extra subscription per user.','Shared 100-run cap depends on route; public six-tab UI does not mean six backend requests.']};
writeFileSync('docs/unit-economics-'+(config.priceKrw===19900?'':config.priceKrw+'-')+'2026-12-14.json',JSON.stringify(output,null,2)+'\n');
console.table(result.map(r=>({scenario:r.name,runs:r.runCount,actualDefaultCost:Math.round(r.currentCodeDefault.costKrw),richDefaultCost:Math.round(r.plannedRichDefault.costKrw),richEconomyCost:Math.round(r.plannedRichEconomy.costKrw),richDefaultContribution:Math.round(r.plannedRichDefault.contributionKrw),richEconomyContribution:Math.round(r.plannedRichEconomy.contributionKrw)})));
console.log(JSON.stringify({netRevenue,fleet,tokenSensitivity}));

console.log(JSON.stringify({priceFloorsAt100}));
