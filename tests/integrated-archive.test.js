import test from 'node:test';
import assert from 'node:assert/strict';
import {integratedArchiveRows,archiveDate} from '../public/member-archive-model.js';
const report=(id,tool,time,extra={})=>({id,tool,createdAt:time,projectId:'brand-a',status:'ready',...extra});
test('Korean calendar dates combine categories but never projects or other days',()=>{
 const groups=integratedArchiveRows([
  report('a','brand-search','2026-12-07T00:00:00Z'),
  report('b','naver-visibility','2026-12-07T03:00:00Z'),
  report('c','brand-search','2026-12-07T15:00:00Z'),
  report('d','weekly-ad','2026-12-07T02:00:00Z',{projectId:'brand-b'}),
  report('e','brand-search','2026-12-07T04:00:00Z',{status:'pending'})
 ]);
 assert.equal(groups.length,3);
 const same=groups.find(g=>g.projectId==='brand-a'&&g.date==='2026-12-07');
 assert.deepEqual(same.sections,['trends','seo']);
 assert.deepEqual(same.sources.map(r=>r.id),['b','a']);
 assert.equal(archiveDate({createdAt:{seconds:Date.parse('2026-12-07T15:00:00Z')/1000}}),'2026-12-08');
});
test('repeated runs use latest source; independent providers and creative sources survive',()=>{
 const groups=integratedArchiveRows([
  report('old','weekly-ad','2026-12-07T00:00:00Z',{provider:'meta-ads'}),
  report('new','weekly-ad','2026-12-07T01:00:00Z',{provider:'meta-ads'}),
  report('google','weekly-ad','2026-12-07T02:00:00Z',{provider:'google-ads'}),
  report('naver','weekly-ad','2026-12-07T03:00:00Z',{provider:'naver-searchad'}),
  report('video1','content-pack','2026-12-07T04:00:00Z',{creativeVideoAnalysis:{sourceKey:'video1'}}),
  report('video2','content-pack','2026-12-07T05:00:00Z',{creativeVideoAnalysis:{sourceKey:'video2'}})
 ]);
 assert.equal(groups.length,1);
 assert.deepEqual(groups[0].sources.map(r=>r.id),['video2','video1','naver','google','new']);
 assert.deepEqual(groups[0].sections,['display','creative','search']);
});
test('published reports join linked project and old first-report sample stays excluded',()=>{
 const groups=integratedArchiveRows([report('a','brand-search','2026-12-07T01:00:00Z')],[
  {id:'weekly',title:'주간 보고서',createdAt:'2026-12-07T02:00:00Z',sourceReportIds:['a']},
  {id:'legacy',title:'사브와 첫 통합 분석 보고서',createdAt:'2026-12-05T01:00:00Z'}
 ]);
 assert.equal(groups.length,1);
 assert.equal(groups[0].published[0].id,'weekly');
 assert.equal(groups[0].projectId,'brand-a');
});
