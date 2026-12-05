import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeWeeklyPublication,createWeeklyPublicationRepository} from '../src/weekly-report-publication.mjs';
const input={title:'주간 보고서',summary:'요약',html:'<!doctype html><h1>보고서</h1>',status:'draft',revision:0};
test('주차·크기·버전·상태를 검증한다',()=>{
  assert.equal(normalizeWeeklyPublication(input,'2026-11-30').week,'2026-11-30');
  for(const week of ['2026-12-01','2026-02-30','invalid'])assert.throws(()=>normalizeWeeklyPublication(input,week));
  for(const patch of [{status:'sent'},{revision:-1},{html:'가'.repeat(200001)}])assert.throws(()=>normalizeWeeklyPublication({...input,...patch},'2026-11-30'));
});
test('HTML·프로필 스냅샷과 게시 메타데이터·감사를 분리하고 충돌을 거부한다',async()=>{
  const values=new Map([['workspaces/a',{ownerUid:'customer'}],['workspaces/a/reportProfiles/current',{payload:'{"brandName":"브랜드"}'}]]);
  let seq=0;const ref=path=>({path,collection:name=>({doc:id=>ref(path+'/'+name+'/'+(id||++seq))})});
  const database={doc:ref,runTransaction:fn=>fn({get:async r=>({exists:values.has(r.path),data:()=>values.get(r.path)}),set:(r,data)=>values.set(r.path,data)})};
  const repository=createWeeklyPublicationRepository({database,serverTimestamp:()=>123});
  const result=await repository.save({workspaceId:'a',actorUid:'admin',requestId:'r',input:{...input,week:'2026-11-30'}});
  assert.equal(result.revision,1);assert.equal(values.get('workspaces/a/weeklyReports/2026-11-30').html,undefined);
  assert.equal(values.get('workspaces/a/weeklyReportContents/2026-11-30').profileSnapshot,'{"brandName":"브랜드"}');
  assert.equal(values.get('workspaces/a/weeklyReports/2026-11-30').deliveryStatus,'not_sent');
  await assert.rejects(()=>repository.save({workspaceId:'a',input:{...input,week:'2026-11-30'}}),error=>error.status===409);
});
