import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeWeeklyAdReport,weeklyAdReportDigest} from '../src/weekly-ad-report.mjs';
import {importedDisplayRow} from '../src/display-upload.mjs';
import {createDetailedReportService} from '../src/detailed-report-service.mjs';
const body=platform=>({projectId:'project',idempotencyKey:'display-upload-key-1234',sourceName:'ads.xlsx',sheet:'성과',adPlatform:platform,analysis:{rowCount:1,rawRows:[{campaign:'캠페인 A',keyword:'소재 A',adId:'ad-a',date:'2026-11-24',impr:1000,click:50,cost:10000,conv:2,revenue:30000,videoStarts:500,video3sViews:100}]}});
test('지원 매체의 업로드 합계는 원본으로 다시 계산하고 누락과 영을 구분한다',()=>{
  for(const platform of ['meta-ads','google-ads','naver-gfa','kakao-moment','x-ads','danggeun-ads']){
    const input=normalizeWeeklyAdReport(body(platform));assert.equal(input.analysis.total.roas,300);assert.equal(input.adPlatform,platform);
  }
  const b=body('x-ads');b.analysis.rawRows[0].conv=null;b.analysis.rawRows[0].revenue=null;
  const input=normalizeWeeklyAdReport(b);assert.equal(input.analysis.total.conv,null);assert.equal(input.analysis.total.roas,null);
  b.analysis.rawRows[0].revenue=0;assert.equal(normalizeWeeklyAdReport(b).analysis.total.roas,0);
});
test('업로드 매체·수치·날짜·영상 분모를 검증한다',()=>{
  assert.throws(()=>normalizeWeeklyAdReport(body('unsupported')));
  const b=body('x-ads');b.analysis.rawRows[0].date='2026-02-31';assert.throws(()=>normalizeWeeklyAdReport(b));
  b.analysis.rawRows[0].date='2026-11-24';b.analysis.rawRows[0].cost=-1;assert.throws(()=>normalizeWeeklyAdReport(b));
  b.analysis.rawRows[0].cost=10000;b.analysis.rawRows[0].video3sViews=600;assert.throws(()=>normalizeWeeklyAdReport(b));
});
test('기타 매체는 이름이 필수이고 서로 다른 매체를 합치지 않는다',()=>{
  const a=body('other-ads');assert.throws(()=>normalizeWeeklyAdReport(a));a.platformName='매체 A';
  const b={...a,platformName:'매체 B'},aa=normalizeWeeklyAdReport(a),bb=normalizeWeeklyAdReport(b);
  assert.notEqual(weeklyAdReportDigest(aa),weeklyAdReportDigest(bb));
  assert.notEqual(importedDisplayRow(aa.analysis.rawRows[0]).platform,importedDisplayRow(bb.analysis.rawRows[0]).platform);
});
test('업로드 결과는 해당 매체의 디스플레이에만 들어가고 없는 매체를 만들지 않는다',async()=>{
  const input=normalizeWeeklyAdReport(body('x-ads'));
  const service=createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:'우리 브랜드'},reports:[{tool:'weekly-ad',adImport:true,provider:'x-ads',analysis:input.analysis}]})}});
  const html=await service.render({workspaceId:'w',uid:'u',input:{sections:['display','search'],reportIds:['r']}});
  assert.match(html,/X 광고/);assert.doesNotMatch(html,/Google Ads|네이버 GFA|당근마켓/);
  const search=html.slice(html.indexOf('id="panel-search"'));assert.match(search,/상세 원본이 없습니다/);
});