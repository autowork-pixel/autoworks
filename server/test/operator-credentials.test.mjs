import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {providerCredentialRef,credentialScope,OPERATOR_SCOPE} from '../src/operator-credentials.mjs';
import {createCredentialService} from '../src/credential-service.mjs';
import {createCredentialRepository} from '../src/credential-repository.mjs';
import {createOperatorCredentialService} from '../src/operator-credential-service.mjs';
import {createAdminHandler} from '../src/admin-handler.mjs';
import {encryptCredentialPayload,decryptCredentialPayload} from '../src/credential-crypto.mjs';
import {createContentReferenceService} from '../src/content-reference-service.mjs';

function fixture(seed={}){
 const values=new Map(Object.entries(seed)),writes=[];
 let sequence=0;
 const ref=path=>({path,id:path.split('/').at(-1),get:async()=>snapshot(path),collection:name=>({doc:(id=`a${++sequence}`)=>ref(`${path}/${name}/${id}`)})});
 const snapshot=path=>({exists:values.has(path),data:()=>values.get(path),id:path.split('/').at(-1),ref:ref(path)});
 const database={doc:ref,collection:name=>({doc:(id=`a${++sequence}`)=>ref(`${name}/${id}`)}),runTransaction:async fn=>{
  const pending=[];
  const result=await fn({get:async r=>snapshot(r.path),set:(r,data)=>pending.push([r.path,data]),delete:r=>pending.push([r.path,null])});
  for(const [path,value]of pending){writes.push(path);value?values.set(path,value):values.delete(path);}return result;
 }};
 return{database,values,writes};
}

test('공개 키워드 조회와 고객 네이버 광고 성과는 서로 다른 자격정보를 선택한다',()=>{
 const {database}=fixture(),workspace=database.doc('workspaces/customer');
 assert.equal(providerCredentialRef(database,workspace,'naver-searchad').path,'workspaces/customer/providerCredentials/naver-searchad');
 assert.equal(providerCredentialRef(database,workspace,'naver-searchad',true).path,'operatorCredentials/naver-searchad');
 for(const provider of ['youtube','apify','openai','naver-search','naver-api-hub','meta-adlibrary'])assert.equal(providerCredentialRef(database,workspace,provider).path,`operatorCredentials/${provider}`);
 assert.equal(credentialScope({credentialScope:OPERATOR_SCOPE},'customer'),OPERATOR_SCOPE);
 assert.equal(credentialScope({},'customer'),'customer');
});

test('공통 연결 상태는 고객 소유권을 검증하고 키 힌트를 노출하지 않으며 개인 키로 대체하지 않는다',async()=>{
 const f=fixture({'workspaces/c':{ownerUid:'owner'},'workspaces/c/providerCredentials/youtube':{status:'active',apiKeyHint:'PRIVATE'},'operatorCredentials/apify':{status:'active',apiKeyHint:'SECRET'}});
 const service=createCredentialService({repository:createCredentialRepository({database:f.database,serverTimestamp:()=>0}),keyManager:{}});
 assert.equal((await service.status({workspaceId:'c',uid:'owner',provider:'youtube'})).status,'disconnected');
 const status=await service.status({workspaceId:'c',uid:'owner',provider:'apify'});
 assert.deepEqual(status,{provider:'apify',status:'active',managedBy:'autoworks'});
 await assert.rejects(service.status({workspaceId:'c',uid:'other',provider:'apify'}),{code:'AUTH_REQUIRED'});
 await assert.rejects(service.save({workspaceId:'c',uid:'owner',provider:'apify',credentials:{token:'customer'}}),{code:'INVALID_INPUT'});
 assert.equal(f.writes.length,0);
});

test('운영자 키는 공통 KMS 문맥으로 암호화되며 분석 결과와 사용량은 고객에게 귀속된다',async()=>{
 const f=fixture(),dataKey=Buffer.alloc(32,7),contexts=[];
 const keyManager={generateDataKey:async ids=>{contexts.push(ids);return{plaintextDataKey:Buffer.from(dataKey),encryptedDataKey:'wrapped',keyVersion:'v1'};},decryptDataKey:async ids=>{contexts.push(ids);return Buffer.from(dataKey);}};
 const operator=createOperatorCredentialService({database:f.database,serverTimestamp:()=>0,keyManager});
 await operator.save({uid:'admin',provider:'youtube',credentials:{apiKey:'operator-secret'}});
 const envelope=f.values.get('operatorCredentials/youtube');
 assert.equal(envelope.credentialScope,OPERATOR_SCOPE);
 assert.ok(!JSON.stringify(envelope).includes('operator-secret'));
 assert.equal(contexts[0].workspaceId,OPERATOR_SCOPE);
 let finished;
 const service=createContentReferenceService({keyManager,repository:{reserveContentReferenceRun:async ids=>{assert.equal(ids.workspaceId,'customer');return{runId:'r',envelope};},finishContentReferenceRun:async ids=>{finished=ids;return{status:'succeeded'};}},search:async({apiKey})=>{assert.equal(apiKey,'operator-secret');return{rows:[{url:'https://example.com'}]};}});
 const result=await service.run({workspaceId:'customer',uid:'owner',input:{}});
 assert.equal(result.status,'succeeded');assert.equal(finished.workspaceId,'customer');assert.equal(finished.providerCalled,true);
 assert.equal(contexts[1].workspaceId,OPERATOR_SCOPE);
 assert.ok(!JSON.stringify(result).includes('operator-secret'));
 assert.deepEqual(decryptCredentialPayload({provider:'youtube',envelope,plaintextDataKey:dataKey}),{apiKey:'operator-secret'});
});

test('공통 API 저장·조회·이전은 관리자 권한 확인 전에 실행되지 않는다',async()=>{
 for(const admin of [false,true]){
  let calls=0;
  const server=createServer(createAdminHandler({verifyIdToken:async()=>({uid:'u',admin}),repository:{},operatorCredentialService:{status:async()=>{calls++;return{status:'active'};},save:async()=>{calls++;return{status:'active'};},importOwn:async()=>{calls++;return{imported:[]};}}}));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  try{const base=`http://127.0.0.1:${server.address().port}`;
   for(const [path,method]of [['/v1/admin/provider-credentials/youtube','GET'],['/v1/admin/provider-credentials/youtube','PUT'],['/v1/admin/provider-credentials:import-own','POST']]){
    const response=await fetch(base+path,{method,headers:{authorization:'Bearer test','content-type':'application/json'},...(method==='PUT'?{body:'{"apiKey":"test"}'}:{})});
    assert.equal(response.status,admin?200:403);
   }
   assert.equal(calls,admin?3:0);
  }finally{server.close();await once(server,'close');}
 }
});

test('명시적 키 이전은 관리자 본인 소유 키만 재암호화하고 이미 등록된 공통 키는 덮어쓰지 않는다',async()=>{
 const key=Buffer.alloc(32,8),envelope=encryptCredentialPayload({provider:'youtube',credentials:{apiKey:'own-key'},plaintextDataKey:key,encryptedDataKey:'old',keyVersion:'v1'});
 const f=fixture({'workspaces/admin/providerCredentials/youtube':{...envelope,status:'active'},'operatorCredentials/apify':{status:'active',ciphertext:'preserve'}});
 const collection=f.database.collection;
 f.database.collection=name=>name==='workspaces'?{where:(field,op,uid)=>{assert.deepEqual([field,op,uid],['ownerUid','==','admin-uid']);return{limit:()=>({get:async()=>({size:1,docs:[{id:'admin',ref:f.database.doc('workspaces/admin')}]})})};}}:collection(name);
 const scopes=[];
 const service=createOperatorCredentialService({database:f.database,serverTimestamp:()=>0,keyManager:{decryptDataKey:async ids=>{scopes.push(ids.workspaceId);return Buffer.from(key);},generateDataKey:async ids=>{scopes.push(ids.workspaceId);return{plaintextDataKey:Buffer.from(key),encryptedDataKey:'new',keyVersion:'v1'};}}});
 const result=await service.importOwn({uid:'admin-uid'});
 assert.deepEqual(result.imported,['youtube']);
 assert.deepEqual(scopes,['admin',OPERATOR_SCOPE]);
 assert.equal(f.values.get('operatorCredentials/apify').ciphertext,'preserve');
 assert.equal(f.values.get('operatorCredentials/youtube').encryptedDataKey,'new');
 assert.ok(!JSON.stringify(result).includes('own-key'));
});
