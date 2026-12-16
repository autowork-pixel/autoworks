import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchAdsPreviewData,renderSearchAdsDemo,renderSearchAdsPreview} from '../scripts/search-ads-preview.mjs';
test('메인 검색광고 예시는 보고서와 같은 성과 합계·우선 판단·전주 캠페인을 사용한다',()=>{
 const {scope,rows,takeaway}=searchAdsPreviewData(),demo=renderSearchAdsDemo(),detail=renderSearchAdsPreview();
 assert.equal(scope.metrics.cost,2299000);assert.equal(scope.metrics.conversions,235);
 assert.equal(rows[0].keyword,'생활용품 관리');assert.equal(rows[0].metrics.cost,169000);assert.equal(rows[0].metrics.conversions,0);
 assert.ok(demo.includes(takeaway.action));assert.ok(detail.includes(rows[0].action));
 for(const row of rows){assert.ok(detail.includes(row.keyword));assert.ok(detail.includes(row.decision));assert.ok(detail.includes(row.action));}
 for(const campaign of scope.campaigns){assert.ok(detail.includes(campaign.decision));assert.ok(detail.includes(campaign.action));}assert.ok(detail.includes('소규모 확대 검토'));
 assert.ok(detail.includes('href="./reports-sample.html#tab-search"'));
});
test('두 공개 진입점의 06은 현재 생성 결과와 일치한다',()=>{
 for(const file of ['public/index.html','public/reports-next.html']){
  const html=readFileSync(file,'utf8');assert.ok(html.includes(renderSearchAdsDemo()),file+' 요약이 오래됨');assert.ok(html.includes(renderSearchAdsPreview()),file+' 상세가 오래됨');
 }
});
