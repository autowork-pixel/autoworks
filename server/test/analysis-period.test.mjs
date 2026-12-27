import test from 'node:test';
import assert from 'node:assert/strict';
import {analysisWindow,analysisPeriod,inWindow} from '../src/analysis-period.mjs';
import {analysisWindow as browserWindow} from '../../public/analysis-period.js';
import {scopeReportPeriod,periodSearchSummary} from '../src/report-period.mjs';
import {renderDetailedReport} from '../src/report-html.mjs';
import {buildPlainRecommendations} from '../src/report-recommendations.mjs';
import {buildAnalysisJob,analysisChoices} from '../../public/analysis-plan.js';
import {normalizeBrandSearchInput} from '../src/domain.mjs';
import {normalizeAdReportInput} from '../src/ad-report.mjs';
import {normalizeInfluencerCandidateInput} from '../src/influencer-candidate.mjs';
import {normalizeContentReferenceInput} from '../src/content-reference.mjs';
import {normalizeBrandMentionInput,brandMentionDigest} from '../src/brand-mentions.mjs';
import {reportContextKey} from '../src/report-context-store.mjs';

test('all windows end yesterday in Korea and have equally sized adjacent comparison periods',()=>{
 const now=new Date('2026-12-26T15:01:00Z');
 for(const days of [3,7,30]){const w=analysisWindow(days,now);assert.equal(w.until,'2026-12-26');assert.equal((Date.parse(w.until)-Date.parse(w.since))/86400000+1,days);assert.equal((Date.parse(w.previousUntil)-Date.parse(w.previousSince))/86400000+1,days);assert.deepEqual(browserWindow(days,now),{periodDays:days,since:w.since,until:w.until});assert.equal(inWindow(w.startAt,w),true);assert.equal(inWindow(w.endAt,w),true);assert.equal(inWindow(new Date(Date.parse(w.endAt)+1).toISOString(),w),false);}
 for(const value of [1,14,28,90,180,'7',null])assert.throws(()=>analysisPeriod(value));
});
test('every collection choice receives the same selected window and rejected periods never leak to providers',()=>{
 const profile={brandName:'사브와',industry:'헤어',website:'https://example.com',subKeywords:['사브와엘릭서'],competitors:[]};
 for(const days of [3,7,30]){for(const choice of analysisChoices){const job=buildAnalysisJob(choice.id,{profile,projectId:'p',keyword:'사브와엘릭서',until:'2026-12-26',periodDays:days,idempotencyKey:'request-1234567890'});assert.equal(job.body.periodDays,days);if(choice.id==='trends')assert.equal(normalizeBrandSearchInput(job.body).displayPeriodDays,days);if(['meta','google','naver'].includes(choice.id))assert.equal(normalizeAdReportInput(job.body).until,'2026-12-26');if(choice.tool==='influencer-candidate')assert.equal(normalizeInfluencerCandidateInput(job.body).periodDays,days);if(choice.id==='references')assert.equal(normalizeContentReferenceInput(job.body).periodDays,days);}}
 const base={projectId:'p',brand:'사브와',idempotencyKey:'request-1234567890'};assert.notEqual(brandMentionDigest(normalizeBrandMentionInput({...base,periodDays:3})),brandMentionDigest(normalizeBrandMentionInput({...base,periodDays:30})));
});
test('old complete October weeks cannot stand in for a missing December period',()=>{
 const rows=[];for(let d=0;d<14;d++)rows.push({brand:'사브와',date:new Date(Date.UTC(2026,9,5+d)).toISOString().slice(0,10),value:20,basis:'추정',unit:'추정 검색 건',source:'test'});
 const model=scopeReportPeriod({brand:'사브와',generatedAt:'2026-12-27T01:00:00Z',selected:['trends'],searchDaily:rows,searchMonthly:[],availability:{trends:true}},7,'2026-12-26');assert.equal(periodSearchSummary(model).current,null);assert.equal(periodSearchSummary(model).previous,null);assert.equal(buildPlainRecommendations(model).some(row=>row.section==='trends'),false);
 const h=renderDetailedReport(model);assert.match(h,/미집계 날짜/);assert.doesNotMatch(h,/10\.6%|2026-10-05|주간 합계로 보는 긴 흐름|연속 주차|완전한 주끼리/);assert.match(h,/최근 7일/);
});
test('incomplete period totals remain unknown while complete observed zeroes are valid',()=>{
 const rows=Array.from({length:6},(_,d)=>({brand:'브랜드',date:new Date(Date.UTC(2026,11,21+d)).toISOString().slice(0,10),value:0}));
 const m=scopeReportPeriod({generatedAt:'2026-12-27',brand:'브랜드',searchDaily:rows},3,'2026-12-26');assert.equal(periodSearchSummary(m).current,0);assert.equal(periodSearchSummary(m).previous,0);m.searchDaily[0].value=null;assert.equal(periodSearchSummary(m).previous,null);
});
test('all categories exclude out-of-window measurements and never prorate mismatched ad aggregates',()=>{
 const m=scopeReportPeriod({generatedAt:'2026-12-27',brand:'브랜드',displayRows:[{since:'2026-12-20',until:'2026-12-26',cost:700},{date:'2026-12-25',cost:10}],searchRows:[{since:'2026-12-24',until:'2026-12-26',cost:30}],referencesContent:[{publishedAt:'2026-12-10'},{publishedAt:'2026-12-25'}],visibilitySearchRows:[{capturedAt:'2026-12-10'},{capturedAt:'2026-12-27'}],candidates:[{capturedAt:'2026-12-27',recentPosts:[{date:'2026-12-10'},{date:'2026-12-25'},{views:50}]}]},3,'2026-12-26');
 assert.equal(m.displayRows.length,1);assert.equal(m.searchRows.length,1);assert.equal(m.referencesContent.length,1);assert.equal(m.visibilitySearchRows.length,1);assert.equal(m.candidates[0].recentPosts.length,1);
 assert.notEqual(reportContextKey({projectId:'p',reportIds:['r'],periodDays:3}),reportContextKey({projectId:'p',reportIds:['r'],periodDays:30}));
});
