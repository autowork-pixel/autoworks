import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPublicPreview} from '../server/fixtures/public-preview.mjs';
import {reportCandidateSelection} from '../server/src/influencer-report.mjs';
import {aggregateMetrics} from '../server/src/report-intelligence.mjs';
import {periodSearchSummary} from '../server/src/report-period.mjs';
test('all preview periods use the same bounded window for current and previous data',()=>{
 for(const days of [3,7,30]){
  const m=createPublicPreview(days),w=m.analysisWindow;
  for(const key of ['displayRows','searchRows']){
   assert.equal(new Set(m[key].map(r=>r.date)).size,days);
   assert.ok(m[key].every(r=>r.date>=w.since&&r.date<=w.until));
   const previous=m['previous'+key[0].toUpperCase()+key.slice(1)];
   assert.equal(new Set(previous.map(r=>r.date)).size,days);
   assert.ok(previous.every(r=>r.date>=w.previousSince&&r.date<=w.previousUntil));
  }
  const summary=periodSearchSummary(m);assert.ok(summary.current>0&&summary.previous>0);
  assert.ok(m.mentions.rows.every(row=>row.platform&&row.publishedAt&&row.title));
  assert.equal(Object.values(m.mentions.counts).reduce((a,b)=>a+b,0),m.mentions.rows.length);
  if(days===7)assert.equal(m.mentions.rows.length,39);
  assert.ok(m.referencesContent.every(r=>r.views>=50000&&r.publishedAt>=w.since&&r.publishedAt<=w.until));
  const {rows,groups}=reportCandidateSelection(m);assert.equal(rows.length,30);assert.equal(groups.length,6);
  assert.ok(groups.every(g=>g.count===5));assert.equal(new Set(rows.map(r=>r.platform+':'+r.handle)).size,30);
  assert.ok(rows.every(r=>r.subscriberCount>=10000&&r.subscriberCount<=1000000));
  const html=readFileSync('public/reports-sample'+(days===7?'':'-'+days)+'.html','utf8');
  assert.ok(html.includes('data-period-days="'+days+'"'));assert.ok(html.includes(w.since+' ~ '+w.until));
  assert.equal((html.match(/class="if-profile-image"/g)||[]).length,30);
  for(const label of ['CPC','CPM','CTR','이 숫자를 함께 읽으면','통합검색 원본 미수집','후보 30명','최근 '+days+'일'])assert.ok(html.includes(label),label);
  assert.ok(!html.includes('최근 90일'));assert.ok(!html.includes('00.00 – 00.00'));
  assert.ok(!html.includes('<fieldset class="selection">'));assert.ok(!html.includes('<button id="printReport">'));
 }
});
test('landing metrics and six examples agree with the seven-day report model',()=>{
 const m=createPublicPreview(7),metrics=aggregateMetrics(m.displayRows);
 for(const path of ['public/index.html','public/reports-next.html']){
  const html=readFileSync(path,'utf8');
  assert.ok(html.includes(Math.round(metrics.cost).toLocaleString('ko-KR')+'원'));
  for(const id of ['search','ads','searchads','seo','creative','influencer'])assert.ok(html.includes('id="preview-'+id+'"'));
  assert.ok(html.includes('3초 시청 '));assert.ok(html.includes('영상 재생 시작 '));
  assert.equal((html.match(/data-sync-creative="/g)||[]).length,4);
  assert.ok(!html.includes('undefined'));
  assert.ok(html.includes('플랫폼마다 10만~100만 5명'));assert.ok(html.includes('1만~10만 미만 5명'));
  for(const days of [3,7,30])assert.ok(html.includes('data-preview-period="'+days+'"'));
 }
});
