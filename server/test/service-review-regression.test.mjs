import test from 'node:test';
import assert from 'node:assert/strict';
import {reportTakeaway} from '../src/report-takeaways.mjs';
import {buildPlainRecommendations} from '../src/report-recommendations.mjs';
import {mentionRelevance,scopedBrandMentions} from '../src/brand-mention-relevance.mjs';
import {createDetailedReportService} from '../src/detailed-report-service.mjs';
import {reportContext,reportContextKey} from '../src/report-context-store.mjs';
import {prepareExternalWork} from '../src/external-work-budget.mjs';

test('01 자사 비교 자료가 없으면 경쟁사 감소율을 대표 결론으로 사용하지 않는다',()=>{
 const html=reportTakeaway('trends','검색량',{brand:'사브와',selected:['trends']},[{section:'trends',target:'다슈',problem:'11.7% 감소',action:'광고를 늘리세요'}]);
 assert.doesNotMatch(html,/11.7|다슈|광고를 늘리세요/);assert.match(html,/충분하지/);
});
test('01 완전한 자사 연속 주차를 선택하고 마지막 미집계를 0이나 경쟁사로 대체하지 않는다',()=>{
 const searchDaily=Array.from({length:21},(_,i)=>({brand:'사브와',date:new Date(Date.UTC(2026,10,2+i)).toISOString().slice(0,10),value:i<7?10:i<14?20:null,basis:'추정',unit:'건',source:'동일 원본'}));
 const advice=buildPlainRecommendations({brand:'사브와',searchDaily});
 const html=reportTakeaway('trends','검색량',{brand:'사브와',selected:['trends']},advice);
 assert.match(html,/100% 늘었/);assert.doesNotMatch(html,/줄었/);
});
test('사브 와·사브와 손을 잡은 항공기 글은 헤어 브랜드 확정 언급에 포함하지 않는다',()=>{
 const profile={brandName:'사브와',industry:'헤어 스타일링',website:'https://savwaprofessional.com',subKeywords:['사브와텍스처라이저']};
 const wrong={platform:'Blog',title:'스웨덴 사브와 손을 잡은 KAI 항공통제기 사업',url:'https://blog.naver.com/a/1'};
 const right={platform:'Blog',title:'사브와 헤어 텍스처라이저 후기',url:'https://blog.naver.com/a/2'};
 assert.equal(mentionRelevance(wrong,profile),'uncertain');
 assert.equal(mentionRelevance({...wrong,title:'사브 와 KAI 항공기'},profile),'uncertain');
 const result=scopedBrandMentions({sources:{Blog:'수집됨',Instagram:'수집 실패'},rows:[wrong,right]},profile);
 assert.equal(result.counts.Blog,1);assert.equal(result.counts.Instagram,null);assert.deepEqual(result.rows.map(row=>row.url),[right.url]);assert.equal(result.uncertainRows.length,1);
 assert.equal(mentionRelevance({title:'사브와이비 헤어 후기'},profile),'uncertain');
 assert.equal(mentionRelevance({title:'사브와와 무관한 항공기 youtube.com',platform:'Blog'},{...profile,snsYoutube:'https://www.youtube.com/@savwapro'}),'uncertain');
 assert.equal(mentionRelevance({title:'@savwapro 헤어 사용 후기'},{...profile,snsInstagram:'https://www.instagram.com/savwapro/'}),'confirmed');
});
test('기존 저장 보고서도 관련성 필터를 적용하고 잘못된 확정 언급을 정정한다',async()=>{
 const service=createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:'사브와'},profile:{brandName:'사브와',industry:'헤어'},reports:[{tool:'brand-mentions',query:'사브와',sources:{Blog:'수집됨'},counts:{Blog:1},rows:[{platform:'Blog',title:'스웨덴 사브와 항공기',url:'https://blog.naver.com/a/1'}]}]})}});
 const html=await service.render({workspaceId:'w',uid:'u',input:{projectId:'p',reportIds:['r'],sections:['trends']}});
 assert.match(html,/관련성 미확인 1건/);assert.match(html,/게시물 0건/);
});
test('보고서 설정은 원본 묶음에 고정하고 인증정보와 자료실 파일 목록을 저장하지 않는다',()=>{
 const input={projectId:'p',reportIds:['b','a'],targetRoas:220};
 const saved=reportContext({input,profile:{brandName:'브랜드',subKeywords:['제품'],assets:[{path:'private'}],apiKey:'secret'}});
 assert.equal(reportContextKey(input),reportContextKey({...input,reportIds:['a','b']}));
 assert.equal(saved.policy.targetRoas,220);assert.doesNotMatch(JSON.stringify(saved),/private|secret|assets/);
});
test('과거 원본은 현재 프로필 대신 보관된 프로필과 목표를 사용한다',async()=>{
 let model;const captures=[];const service=createDetailedReportService({renderReport:value=>{model=value;return 'saved';},repository:{loadDetailedReportSources:async()=>({project:{brandName:'브랜드'},profile:{brandName:'브랜드',industry:'현재 업종',keywordPolicy:'explicit',subKeywords:['새 제품']},reports:[]})},contextStore:{get:async()=>({profile:{brandName:'브랜드',keywordPolicy:'explicit',subKeywords:['당시 제품']},policy:{targetRoas:220}}),capture:async v=>captures.push(v)}});
 const html=await service.render({workspaceId:'w',uid:'u',input:{projectId:'p',reportIds:['r'],sections:['trends']}});
 assert.equal(html,'saved');assert.deepEqual(model.keywords,['당시 제품']);assert.equal(model.displayPolicy.targetRoas,220);assert.equal(captures.length,0);
});
const ref=path=>({path,collection:name=>ref(path+'/'+name),doc:id=>ref(path+'/'+id)});
function budgetFixture(values={}){const writes=[];return {writes,transaction:{get:async r=>({exists:Object.hasOwn(values,r.path),data:()=>values[r.path]}),set:(r,value)=>writes.push([r.path,value])},workspace:ref('w')};}
test('같은 조건의 성공 결과는 24시간 재사용하고 외부 한도를 추가 차감하지 않는다',async()=>{
 const fixture=budgetFixture({'w/externalRequests/hash':{runId:'r',at:1000},'w/runs/r':{status:'succeeded'}});
 const result=await prepareExternalWork({...fixture,period:'2026-12',digest:'hash',units:12,plan:{runLimit:100},now:new Date(2000)});
 assert.equal(result.reused,true);assert.equal(result.runId,'r');assert.equal(fixture.writes.length,0);
});
test('외부 하위 작업 예산은 예약 트랜잭션에서 차단하고 실패한 수집도 비용 시도를 보존한다',async()=>{
 const fixture=budgetFixture({'w/externalBudgets/2026-12':{units:195}});
 await assert.rejects(prepareExternalWork({...fixture,period:'2026-12',digest:'hash',units:12,plan:{runLimit:100}}),e=>e.code==='EXTERNAL_WORK_LIMIT');
 assert.equal(fixture.writes.length,0);
 const retry=budgetFixture({'w/externalBudgets/2026-12':{units:12},'w/externalRequests/hash':{runId:'r',at:1000},'w/runs/r':{status:'failed'}});
 const result=await prepareExternalWork({...retry,period:'2026-12',digest:'hash',units:12,plan:{runLimit:100},now:new Date(2000)});result.commit('retry');
 assert.equal(retry.writes[0][1].units,24);
});
