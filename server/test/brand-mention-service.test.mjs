import test from "node:test";
import assert from "node:assert/strict";
import {createBrandMentionService} from "../src/brand-mention-service.mjs";
import {createBrandMentionRepository} from "../src/brand-mention-repository.mjs";
import {encryptCredentialPayload} from "../src/credential-crypto.mjs";
import {privateIdempotencyId,ApiError} from "../src/domain.mjs";
import {createDetailedReportService,normalizeDetailedReportRequest} from "../src/detailed-report-service.mjs";
import {createHandler} from "../src/handler.mjs";
import {createServer} from "node:http";
import {once} from "node:events";

const input={projectId:"project-a",brand:"사브와",idempotencyKey:"brand-mention-request-1"};
const now=()=>new Date("2026-12-07T12:00:00Z");
function fixture(overrides={}){
  let sequence=0;
  const values=new Map(Object.entries({
    "workspaces/w":{ownerUid:"u"},
    "workspaces/w/projects/project-a":{brandName:"사브와"},
    "workspaces/w/subscriptions/current":{planId:"starter",status:"active",periodEnd:new Date("2027-01-01")},
    "workspaces/w/providerCredentials/youtube":{status:"active",ciphertext:"ciphertext"},...overrides
  }));
  const ref=path=>({path,id:path.split("/").at(-1),collection:name=>({doc:(id=`run-${++sequence}`)=>ref(`${path}/${name}/${id}`)})});
  const database={doc:ref,runTransaction:async callback=>{
    const writes=[];
    const result=await callback({get:async r=>({exists:values.has(r.path),data:()=>values.get(r.path)}),set:(r,data,options)=>writes.push([r.path,data,options])});
    for(const [path,data,options]of writes)values.set(path,options?.merge?{...values.get(path),...data}:data);
    return result;
  }};
  return{values,repository:createBrandMentionRepository({database,serverTimestamp:()=>"server-time",now})};
}

test("다른 고객·만료 구독·브랜드 불일치·사용량 초과는 수집 예약 전에 거절한다",async()=>{
  for(const [changes,uid,body,code]of [
    [{},"other",input,"AUTH_REQUIRED"],
    [{"workspaces/w/subscriptions/current":{planId:"starter",status:"active",periodEnd:new Date("2026-12-01")}},"u",input,"SUBSCRIPTION_REQUIRED"],
    [{},"u",{...input,brand:"다른 브랜드"},"INVALID_INPUT"],
    [{"workspaces/w/usage/2026-12":{runs:100}},"u",input,"USAGE_LIMIT_EXCEEDED"]
  ]){
    const {repository,values}=fixture(changes);
    await assert.rejects(repository.reserve({workspaceId:"w",uid,input:body}),{code});
    assert.ok(![...values.keys()].some(path=>path.includes("/runs/")));
  }
});

test("실패한 호출도 사용량에 기록하고 동일 요청·완료 처리를 중복 정산하지 않는다",async()=>{
  const {repository,values}=fixture();
  const reserved=await repository.reserve({workspaceId:"w",uid:"u",input});
  assert.equal((await repository.reserve({workspaceId:"w",uid:"u",input})).reused,true);
  const finish={workspaceId:"w",runId:reserved.runId,errorCode:"PROVIDER_UNAVAILABLE",providerCalls:{youtube:1,apify:3,"naver-search":1}};
  await repository.finish(finish);await repository.finish(finish);
  const usage=values.get("workspaces/w/usage/2026-12");
  assert.deepEqual([usage.runsReserved,usage.runs,usage.failed,usage.youtubeCalls,usage.youtubeQuotaUnits,usage.apifyCalls,usage.naverSearchCalls],[0,1,1,1,100,3,1]);
  assert.equal(values.get(`workspaces/w/runRequests/${privateIdempotencyId("u",input.idempotencyKey)}`).status,"failed");
});

test("전체 수집 실패도 시도 횟수를 정산하며 키는 결과에 남기지 않는다",async()=>{
  const key=Buffer.alloc(32,3),decrypted=Buffer.from(key);
  const envelope=encryptCredentialPayload({provider:"youtube",credentials:{apiKey:"private-key"},plaintextDataKey:key,encryptedDataKey:"wrapped",keyVersion:"v1"});
  let finished;
  const service=createBrandMentionService({repository:{reserve:async()=>({runId:"r",envelopes:{youtube:envelope}}),finish:async value=>{finished=value;return{status:"failed"};}},keyManager:{decryptDataKey:async()=>decrypted},collect:async({credentials,onProviderCall})=>{
    assert.equal(credentials.youtube.apiKey,"private-key");onProviderCall("youtube");throw new ApiError("PROVIDER_UNAVAILABLE","수집 실패",503);
  }});
  await assert.rejects(service.run({workspaceId:"w",uid:"u",input}),{code:"PROVIDER_UNAVAILABLE"});
  assert.deepEqual(finished.providerCalls,{youtube:1,apify:0,"naver-search":0});
  assert.equal(JSON.stringify(finished).includes("private-key"),false);
  assert.ok(decrypted.every(value=>value===0));
});

test("재사용된 요청은 복호화나 공급자 호출을 다시 하지 않는다",async()=>{
  const expected={runId:"r",status:"succeeded",reused:true};
  const service=createBrandMentionService({repository:{reserve:async()=>expected},keyManager:{decryptDataKey:async()=>assert.fail("키 재사용 금지")},collect:async()=>assert.fail("중복 호출 금지")});
  assert.deepEqual(await service.run({workspaceId:"w",uid:"u",input}),expected);
});

test("브랜드 언급 결과는 별도 탭 없이 검색량 상세에서 원본을 유지한다",async()=>{
  const report={tool:"brand-mentions",query:"사브와",since:"2026-11-30T12:00:00Z",until:"2026-12-07T12:00:00Z",counts:{YouTube:1,Instagram:null},sources:{YouTube:"수집됨",Instagram:"수집 실패"},rows:[{platform:"YouTube",title:"사브와 후기",url:"https://www.youtube.com/watch?v=12345678901",publishedAt:"2026-12-06T12:00:00Z"}]};
  const service=createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:"사브와",keywords:[]},reports:[report]})}});
  const html=await service.render({workspaceId:"w",uid:"u",input:normalizeDetailedReportRequest({projectId:"project-a",reportIds:["r"],sections:["mentions"]})});
  assert.match(html,/data-focus-section="trends"/);
  assert.doesNotMatch(html,/id="panel-mentions"/);
  assert.match(html,/사브와 후기/);
  assert.match(html,/미집계/);
  assert.doesNotMatch(html,/id="tab-summary"|id="panel-summary"/);
  assert.match(html,/watch\?v=12345678901/);
  assert.doesNotMatch(html,/선택 키워드 후보|확인한 0칸|디스플레이 광고비/);
});

test("브랜드 언급 API는 로그인과 입력 검증 뒤에만 실행된다",async()=>{
  let received;
  const server=createServer(createHandler({verifyIdToken:async token=>{if(token!=="token")throw new Error("invalid");return{uid:"u"};},repository:{},brandMentionService:{run:async value=>{received=value;return{runId:"r",status:"succeeded",reused:false};}}}));
  server.listen(0,"127.0.0.1");await once(server,"listening");
  try{
    const url=`http://127.0.0.1:${server.address().port}/v1/workspaces/w/brand-mention-runs`;
    const headers={"content-type":"application/json",authorization:"Bearer token"};
    assert.equal((await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input)})).status,401);
    assert.equal((await fetch(url,{method:"POST",headers,body:JSON.stringify({...input,brand:""})})).status,400);
    assert.equal(received,undefined);
    assert.equal((await fetch(url,{method:"POST",headers,body:JSON.stringify(input)})).status,201);
    assert.equal(received.uid,"u");assert.equal(received.workspaceId,"w");
  }finally{server.close();await once(server,"close");}
});
