import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateBand,selectCandidateBands} from '../src/candidate-bands.mjs';
import {reportCandidateSelection,influencerReport} from '../src/influencer-report.mjs';
const creator=(id,followers,platform='YouTube')=>({platform,channelId:platform==='YouTube'?'UC'+id:undefined,channelUrl:platform==='YouTube'?'https://www.youtube.com/channel/UC'+id:'https://www.instagram.com/'+id+'/',channelTitle:id,subscriberCount:followers,capturedAt:'2026-12-27T01:00:00Z',recentPosts:[{title:'헤어 스타일링',date:'2026-12-25',views:3000,likes:50,comments:5}]});
test('경계의 10만 명은 상위 그룹에만 포함하며 미확인과 1만 미만을 제외한다',()=>{
 assert.equal(candidateBand(creator('a',9999)),null);assert.equal(candidateBand(creator('a',10000)).id,'mid');assert.equal(candidateBand(creator('a',99999)).id,'mid');assert.equal(candidateBand(creator('a',100000)).id,'large');assert.equal(candidateBand(creator('a',1000000)).id,'large');assert.equal(candidateBand(creator('a',1000001)),null);assert.equal(candidateBand(creator('a',null)),null);
});
test('상위 전체 순위가 한 그룹에 몰려도 플랫폼별 5명씩 선발하고 원래 순위를 유지한다',()=>{
 const data=['YouTube','Instagram'].flatMap(platform=>[...Array.from({length:8},(_,i)=>creator('big'+i,200000,platform)),...Array.from({length:8},(_,i)=>creator('mid'+i,20000,platform))]);const {rows,groups}=selectCandidateBands(data);
 assert.equal(rows.length,20);assert.ok(groups.every(g=>g.count===5&&g.shortfall===0));for(const platform of ['YouTube','Instagram'])for(const band of ['large','mid'])assert.deepEqual(rows.filter(r=>r.platform===platform&&r.followerBand===band).map(r=>r.channelTitle),Array.from({length:5},(_,i)=>(band==='large'?'big':'mid')+i));
});
test('후보가 부족한 그룹은 다른 그룹으로 대체하거나 중복해서 채우지 않는다',()=>{
 const data=[creator('big',100000),creator('big',100000),...Array.from({length:8},(_,i)=>creator('mid'+i,20000))],{rows,groups}=selectCandidateBands(data);
 assert.equal(rows.length,6);assert.equal(groups.find(g=>g.id==='large').shortfall,4);assert.equal(groups.find(g=>g.id==='mid').count,5);
 const model={brand:'브랜드',keywords:['헤어'],candidates:data};assert.equal(reportCandidateSelection(model).rows.length,6);const h=influencerReport(model);assert.match(h,/10만 이상/);assert.match(h,/1만 이상~10만 미만/);assert.match(h,/적합한 후보 4명 부족/);assert.equal((h.match(/class="if-band-heading"/g)||[]).length,2);
});
