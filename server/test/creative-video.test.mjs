import {latestAnalysisSources} from '../../public/analysis-plan.js';
import {createDetailedReportService,normalizeDetailedReportRequest} from '../src/detailed-report-service.mjs';
import {encryptCredentialPayload} from '../src/credential-crypto.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {normalizeCreativeVideoInput,creativeVideoContext,analyzeCreativeVideo} from '../src/creative-video.mjs';
import {createCreativeVideoService} from '../src/creative-video-service.mjs';
import {adCreativeKey} from '../src/ad-report-scope.mjs';
import {createHandler} from '../src/handler.mjs';
import {frameTimes} from '../../public/creative-video.js';
import {creativeVideoReport} from '../src/creative-video-report.mjs';
const rows=Array.from({length:7},(_,i)=>({platform:'meta-ads',accountId:'a',currency:'KRW',attributionWindow:'7d',campaignId:'c',adGroupId:'g',adId:'ad',adName:'원본 소재',date:'2026-12-0'+(i+1),cost:100,impressions:1000,clicks:20,conversions:1,revenue:200}));
const body=()=>({projectId:'p',sourceReportId:'source',sourceKey:adCreativeKey(rows[0]),idempotencyKey:'request-id-123456789',referenceReportIds:['library'],confirmSource:true,facts:'확인된 제품 정보',audience:'고객',callToAction:'상품 페이지 방문',video:{name:'test.mp4',duration:10,sha256:'a'.repeat(64),frames:frameTimes(10).map(time=>({time,image:'data:image/jpeg;base64,/9j/2Q=='}))}});
const loaded=()=>({project:{brandName:'브랜드'},reports:[{tool:'weekly-ad',adPerformance:{rows}},{sourceReportId:'library',tool:'ad-library',rows:[{adId:'ref',title:'사용 과정',body:'제품 사용법을 보여주는 공개 광고',advertiser:'비교 브랜드'}]}]});
const result=()=>({trendFindings:[{referenceIds:['r0'],expression:'사용 과정을 보여주는 문구',brandApplication:'확인된 제품 사용 상황으로 연결'}],brandFit:'브랜드의 확인된 강점을 사용 상황으로 전달',trendInsight:'비교 표본의 사용 과정 표현을 적용',opening:'0초 제품이 보여요.',sequence:'대표 프레임으로 확인한 제품 소개 흐름',edits:[{observation:'제품만 보임',change:'사용 상황 먼저 제시',reason:'검증할 가설',performanceEvidence:'ROAS 200%, 구매 7건',frameIds:['f0'],referenceIds:['r0']}],ideas:[{title:'새 이야기',hook:'불편 상황',story:'사용 후 확인된 제품 정보와 CTA',brandReason:'확인된 강점 전달',trendReason:'사용 과정 표현 참고',frameIds:['f0'],referenceIds:['r0']}],experiment:{variable:'첫 장면',hold:'동일 타깃·예산·기간',measure:'3초 시청률과 구매당 비용'},limitations:'대표 프레임 사이 장면과 음성은 확인하지 못함'});
test('대표 프레임 계획은 첫 3초와 전체 길이 끝을 포함하며 제한 수를 넘지 않는다',()=>{for(const duration of [1,2,3,10,180]){const t=frameTimes(duration);assert.equal(t[0],0);assert.ok(t.at(-1)>=duration-.1);assert.ok(t.length<=18);assert.ok(t.filter(v=>v<Math.min(3,duration)).length>=3);}});
test('원격 프레임 URL·누락된 후반·중복 시간·초과 길이·미확인 연결을 거부한다',()=>{
 assert.ok(normalizeCreativeVideoInput(body()).creativeVideo.video.frames.length>3);
 for(const mutate of [b=>b.confirmSource=false,b=>b.video.duration=181,b=>b.video.frames[0].image='https://private.example/image',b=>b.video.frames=b.video.frames.slice(0,3),b=>b.video.frames[1].time=0]){const b=body();mutate(b);assert.throws(()=>normalizeCreativeVideoInput(b));}
});
test('클라이언트 성과를 사용하지 않고 소유권 검사된 원본에서 선택한 소재만 연결한다',()=>{
 const input=normalizeCreativeVideoInput(body()),context=creativeVideoContext(input,loaded());assert.equal(context.adName,'원본 소재');assert.equal(context.performance.metrics.cost,700);
 assert.throws(()=>creativeVideoContext({...input,creativeVideo:{...input.creativeVideo,sourceKey:'other'}},loaded()));
});
test('영상 API는 근거 프레임을 전송하고 이미지 원본은 저장 결과에서 제거한다',async()=>{
 const input=normalizeCreativeVideoInput(body()),context=creativeVideoContext(input,loaded());let request;
 const output=await analyzeCreativeVideo({input,context,apiKey:'private-key',fetchImpl:async(url,options)=>{request={url,options};return{ok:true,json:async()=>({output_text:JSON.stringify(result()),usage:{input_tokens:10,output_tokens:20}})};}});
 const payload=JSON.parse(request.options.body);assert.equal(payload.store,false);assert.ok(payload.input[0].content.some(r=>r.type==='input_image'));assert.ok(!request.url.includes('private-key'));
 assert.equal(output.creativeVideoAnalysis.video.audioAnalyzed,false);assert.ok(!JSON.stringify(output.creativeVideoAnalysis).includes('data:image'));assert.equal(output.creativeVideoAnalysis.sourceRows.length,7);
 const unsafe={...output.creativeVideoAnalysis,adName:'<script>bad</script>'};assert.ok(!creativeVideoReport(unsafe).includes('<script>bad'));
});
test('AI가 없는 프레임이나 비교 원본을 근거로 인용하면 분석을 거부한다',async()=>{
 const input=normalizeCreativeVideoInput(body()),context=creativeVideoContext(input,loaded()),r=result();r.edits[0].referenceIds=['invented'];
 await assert.rejects(analyzeCreativeVideo({input,context,apiKey:'k',fetchImpl:async()=>({ok:true,json:async()=>({output_text:JSON.stringify(r)})})}),e=>e.code==='PROVIDER_INVALID_RESPONSE');
});
test('소유권·구독 거부 시 복호화나 모델 호출을 하지 않는다',async()=>{
 let called=false;const service=createCreativeVideoService({repository:{loadDetailedReportSources:async()=>{throw Error('denied');}},keyManager:{decryptDataKey:async()=>{called=true;}},analyze:async()=>{called=true;}});
 await assert.rejects(service.run({workspaceId:'w',uid:'u',input:normalizeCreativeVideoInput(body())}));assert.equal(called,false);
 const gated=createCreativeVideoService({repository:{loadDetailedReportSources:async()=>loaded(),reserveContentPackRun:async()=>{throw Error('subscription');}},keyManager:{decryptDataKey:async()=>{called=true;}}});await assert.rejects(gated.run({workspaceId:'w',uid:'u',input:normalizeCreativeVideoInput(body())}));assert.equal(called,false);
});
test('새 영상 경로는 인증을 검사하고 정상 요청을 기존 실행 서비스 경계로 전달한다',async()=>{
 let received;const server=createServer(createHandler({verifyIdToken:async token=>{if(token!=='valid')throw Error('auth');return{uid:'u'};},creativeVideoService:{run:async args=>{received=args;return{runId:'r',status:'succeeded'};}},logger:{error(){}}}));server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const url='http://127.0.0.1:'+server.address().port+'/v1/workspaces/w/creative-video-runs';const send=token=>fetch(url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body())});assert.equal((await send('invalid')).status,401);assert.equal(received,undefined);assert.equal((await send('valid')).status,201);assert.equal(received.uid,'u');assert.equal(received.input.creativeVideo.sourceReportId,'source');}finally{server.close();await once(server,'close');}
});


test('영상 분석 실행은 기존 예약·복호화·정산 경로를 사용하고 평문 키를 지운다',async()=>{
 const key=Buffer.alloc(32,7),plain=Buffer.from(key),envelope=encryptCredentialPayload({provider:'openai',credentials:{apiKey:'test-key'},plaintextDataKey:key,encryptedDataKey:'wrapped',keyVersion:'v1'});let finished;
 const service=createCreativeVideoService({repository:{loadDetailedReportSources:async()=>loaded(),reserveContentPackRun:async()=>({runId:'run',envelope}),finishContentPackRun:async value=>{finished=value;return{status:'succeeded'};}},keyManager:{decryptDataKey:async()=>plain},analyze:async args=>{assert.equal(args.apiKey,'test-key');assert.equal(args.context.adName,'원본 소재');return{markdown:'검토용 분석',creativeVideoAnalysis:{adName:'원본 소재'}};}});
 const output=await service.run({workspaceId:'w',uid:'u',input:normalizeCreativeVideoInput(body())});assert.equal(output.status,'succeeded');assert.equal(finished.providerCalled,true);assert.equal(finished.result.creativeVideoAnalysis.adName,'원본 소재');assert.ok(plain.every(v=>v===0));
});


test('통합 결과 선택은 소재별 최신 영상 분석과 광고·비교 표본을 함께 보관한다',()=>{
 const reports=[{id:'v',projectId:'p',tool:'content-pack',status:'ready',createdAt:'2026-12-09',creativeVideoAnalysis:{sourceKey:'a'}},{id:'old',projectId:'p',tool:'content-pack',status:'ready',createdAt:'2026-12-08',creativeVideoAnalysis:{sourceKey:'a'}},{id:'ads',projectId:'p',tool:'weekly-ad',provider:'meta-ads',status:'ready',createdAt:'2026-12-07'},{id:'library',projectId:'p',tool:'ad-library',status:'ready',createdAt:'2026-12-07',query:'brand'}];
 assert.deepEqual(latestAnalysisSources(reports,'p',['display','adtrends']),['v','ads','library']);
});

test('저장된 영상 분석만 열어도 원본 성과 스냅샷과 개선안을 통합 탭에 연결한다',async()=>{
 const b=body(),analysis={...result(),adName:'원본 소재',sourceKey:adCreativeKey(rows[0]),sourceReportId:'source',sourceRows:rows,period:{since:rows[0].date,until:rows.at(-1).date},references:[],video:{...b.video,frames:b.video.frames.map((f,i)=>({id:'f'+i,time:f.time})),audioAnalyzed:false,coverage:'대표 프레임 표본',mapping:'사용자 연결'},generatedAt:'2026-12-09'};
 const service=createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:'브랜드'},reports:[{tool:'content-pack',creativeVideoAnalysis:analysis}]})}});
 const html=await service.render({workspaceId:'w',uid:'u',input:normalizeDetailedReportRequest({projectId:'p',reportIds:['video'],sections:['display']})});
 assert.match(html,/디스플레이 광고/);assert.match(html,/사용 상황 먼저 제시/);assert.match(html,/원본 소재/);assert.doesNotMatch(html,/id="tab-adtrends"/);assert.doesNotMatch(html,/creative-selection-summary/);
});

const noAdBody=()=>{const b=body();b.mode='new';delete b.sourceReportId;delete b.sourceKey;delete b.video;return b;};
const noAdLoaded=()=>({project:{brandName:'브랜드'},profile:{brandName:'브랜드',website:'https://brand.example',industry:'뷰티',subKeywords:['SKU1'],competitors:[{name:'경쟁 브랜드'}]},reports:[loaded().reports[1]]});

const libraryAsset=(kind='video')=>({path:'report-assets/u/asset/source.'+(kind==='video'?'mp4':'png'),name:'선택 원본',product:'제품 A',kind,note:'제품 사용 과정을 강조',brandName:'브랜드'});
const libraryBody=(kind='video')=>{
 const b=noAdBody(),asset=libraryAsset(kind);b.mode='asset';b.assetPath=asset.path;
 if(kind==='video')b.video=body().video;
 else b.image={name:'product.png',sha256:'b'.repeat(64),image:'data:image/jpeg;base64,/9j/2Q=='};
 return b;
};
const libraryLoaded=(kind='video')=>{const value=noAdLoaded();value.profile.assets=[libraryAsset(kind)];return value;};
test('자료실 영상은 광고 성과 없이도 원본·제품·가이드와 트렌드로 수정안과 신규안을 만든다',async()=>{
 const input=normalizeCreativeVideoInput(libraryBody()),context=creativeVideoContext(input,libraryLoaded());
 assert.equal(context.mode,'asset');assert.equal(context.performance,null);assert.deepEqual(context.sourceRows,[]);assert.equal(context.asset.note,'제품 사용 과정을 강조');
 const r=result();r.edits[0].performanceEvidence='광고 성과 미연결 · f0에서 제품만 확인';let payload;
 const output=await analyzeCreativeVideo({input,context,apiKey:'k',fetchImpl:async(_url,options)=>{payload=JSON.parse(options.body);return{ok:true,json:async()=>({output_text:JSON.stringify(r)})};}});
 assert.match(payload.instructions,/성과가 연결되지 않은 브랜드 자료실/);assert.doesNotMatch(payload.instructions,/performanceEvidence에 실제 성과 수치를 인용/);
 assert.ok(payload.input[0].content.some(r=>r.type==='input_text'&&r.text.includes('제품 사용 과정을 강조')));
 assert.equal(output.creativeVideoAnalysis.edits.length,1);assert.equal(output.creativeVideoAnalysis.ideas.length,1);
 assert.equal(output.creativeVideoAnalysis.asset.path,libraryAsset().path);assert.doesNotMatch(JSON.stringify(output),/data:image/);
 const service=createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:'브랜드'},reports:[{tool:'content-pack',creativeVideoAnalysis:output.creativeVideoAnalysis}]})}});
 const html=await service.render({workspaceId:'w',uid:'u',input:normalizeDetailedReportRequest({projectId:'p',reportIds:['saved'],sections:['creative']})});
 assert.match(html,/id="panel-creative"/);assert.match(html,/사용 상황 먼저 제시/);assert.match(html,/신규 제작 추천/);
});
test('자료실 이미지는 정적 이미지 근거로 분석하며 저장 결과에 이미지 바이트를 남기지 않는다',async()=>{
 const input=normalizeCreativeVideoInput(libraryBody('product')),context=creativeVideoContext(input,libraryLoaded('product'));let payload;
 const r=result();r.edits[0].performanceEvidence='광고 성과 미연결 · 제품 가시성 관찰';
 const output=await analyzeCreativeVideo({input,context,apiKey:'k',fetchImpl:async(_url,options)=>{payload=JSON.parse(options.body);return{ok:true,json:async()=>({output_text:JSON.stringify(r)})};}});
 assert.match(payload.instructions,/정적 이미지 분석/);assert.doesNotMatch(payload.instructions,/frameIds는 \[\]로 둔다/);
 assert.equal(payload.input[0].content.filter(r=>r.type==='input_image').length,1);
 assert.equal(output.creativeVideoAnalysis.video,null);assert.equal(output.creativeVideoAnalysis.image.id,'f0');assert.doesNotMatch(JSON.stringify(output),/data:image/);
 const html=creativeVideoReport(output.creativeVideoAnalysis);assert.match(html,/자료실 이미지/);assert.doesNotMatch(html,/undefined초/);
});
test('자료실 외 파일·다른 브랜드·파일 종류 불일치·다른 계정은 과금이나 모델 호출 전에 거부한다',async()=>{
 const input=normalizeCreativeVideoInput(libraryBody());
 assert.throws(()=>creativeVideoContext(input,noAdLoaded()));
 const other=libraryLoaded();other.profile.assets[0].brandName='다른 브랜드';assert.throws(()=>creativeVideoContext(input,other));
 assert.throws(()=>creativeVideoContext(input,libraryLoaded('product')));
 let called=false;const service=createCreativeVideoService({repository:{loadDetailedReportSources:async()=>{called=true;},reserveContentPackRun:async()=>{called=true;}},keyManager:{}});
 await assert.rejects(service.run({workspaceId:'w',uid:'other-user',input}),e=>e.code==='AUTH_REQUIRED');assert.equal(called,false);
 for(const change of [b=>b.assetPath='https://example.com/video',b=>b.video=null,b=>b.image={name:'x',sha256:'a'.repeat(64),image:'https://private/image'}]){const b=libraryBody();change(b);assert.throws(()=>normalizeCreativeVideoInput(b));}
});
test('기존 광고가 없으면 브랜드·트렌드만으로 신규 제작안을 만들고 성과·수정안을 만들지 않는다',async()=>{
 const input=normalizeCreativeVideoInput(noAdBody()),context=creativeVideoContext(input,noAdLoaded());assert.equal(context.mode,'new');assert.equal(context.sourceRows.length,0);assert.equal(context.performance,null);assert.equal(context.brandContext.website,'https://brand.example');
 const r=result();r.opening='기존 영상 미연결';r.sequence='신규 기획';r.edits=[];r.ideas[0].frameIds=[];let payload;
 const output=await analyzeCreativeVideo({input,context,apiKey:'k',fetchImpl:async(_url,options)=>{payload=JSON.parse(options.body);return{ok:true,json:async()=>({output_text:JSON.stringify(r)})};}});
 assert.equal(payload.input[0].content.filter(r=>r.type==='input_image').length,0);assert.match(payload.instructions,/신규 소재만/);assert.equal(output.creativeVideoAnalysis.edits.length,0);assert.equal(output.creativeVideoAnalysis.video,null);
 const html=creativeVideoReport(output.creativeVideoAnalysis);assert.match(html,/우리 브랜드에 맞는 이유/);assert.doesNotMatch(html,/기존 소재 수정/);
 const bad={...r,edits:result().edits};await assert.rejects(analyzeCreativeVideo({input,context,apiKey:'k',fetchImpl:async()=>({ok:true,json:async()=>({output_text:JSON.stringify(bad)})})}),e=>e.code==='PROVIDER_INVALID_RESPONSE');
 const service=createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:'브랜드'},reports:[{tool:'content-pack',creativeVideoAnalysis:output.creativeVideoAnalysis}]})}});
 assert.throws(()=>normalizeDetailedReportRequest({projectId:'p',reportIds:['new'],sections:['production']}));
});
test('광고가 있어도 영상 없이 성과·브랜드·트렌드로 수정안과 신규안을 생성한다',async()=>{
 const b=body();delete b.video;const input=normalizeCreativeVideoInput(b),context=creativeVideoContext(input,loaded()),r=result();r.edits[0].frameIds=[];r.ideas[0].frameIds=[];
 const output=await analyzeCreativeVideo({input,context,apiKey:'k',fetchImpl:async(_url,options)=>{const p=JSON.parse(options.body),facts=JSON.parse(p.input[0].content[0].text);assert.equal(facts.performance.cost,700);assert.match(p.instructions,/영상은 제공되지 않았다/);return{ok:true,json:async()=>({output_text:JSON.stringify(r)})};}});assert.equal(output.creativeVideoAnalysis.edits.length,1);assert.equal(output.creativeVideoAnalysis.ideas.length,1);
});
test('트렌드 원본이 없거나 비어 있으면 추천을 실행하지 않고, 없는 영상·비교 근거를 거부한다',async()=>{
 const b=noAdBody();b.referenceReportIds=[];assert.throws(()=>normalizeCreativeVideoInput(b));
 const input=normalizeCreativeVideoInput(noAdBody());assert.throws(()=>creativeVideoContext(input,{...noAdLoaded(),reports:[{tool:'ad-library',rows:[]}]}));
 const context=creativeVideoContext(input,noAdLoaded()),r=result();r.edits=[];r.ideas[0].frameIds=['f0'];await assert.rejects(analyzeCreativeVideo({input,context,apiKey:'k',fetchImpl:async()=>({ok:true,json:async()=>({output_text:JSON.stringify(r)})})}),e=>e.code==='PROVIDER_INVALID_RESPONSE');
});
