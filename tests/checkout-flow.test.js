import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {applicationErrors,checkoutReturnPath,reviewCheckoutPayload,reviewSessionValid} from '../public/checkout-model.js';

const source=readFileSync('public/checkout.js','utf8').replace(/^import[^\n]+\n/,'');
const login={scope:'payment-review',reviewToken:'a'.repeat(43),expiresAt:new Date(Date.now()+3600000).toISOString()};
const success={status:'review_only',charged:false,subscriptionActivated:false,message:'실제 청구 없는 심사 흐름 확인'};
function fixture({review=true,fetcher=async path=>path.endsWith('/login')?login:success}={}){
 const nodes=new Map(),events={},requests=[];
 function node(id){if(!nodes.has(id))nodes.set(id,{id,hidden:false,disabled:false,value:'',checked:false,textContent:'',listeners:{},dataset:{},error:'',open:false,addEventListener(type,fn){this.listeners[type]=fn;},setAttribute(){},removeAttribute(){},scrollIntoView(){},focus(){},setCustomValidity(value){this.error=value;},querySelector(){return node(id+'Button');},reset(){for(const field of id==='applicationForm'?['applicantName','applicantEmail','applicantBrand','recurringConsent','policyConsent']:['reviewUsername','reviewPassword']){node(field).value='';node(field).checked=false;}},reportValidity(){if(id!=='applicationForm')return true;return ['applicantName','applicantEmail','applicantBrand'].every(key=>!node(key).error)&&node('recurringConsent').checked&&node('policyConsent').checked;}});return nodes.get(id);}
 const back=[node('back1'),node('back2')];back.forEach((n,i)=>n.dataset.back=String(i+1));
 const context={document:{getElementById:node,querySelectorAll:selector=>selector==='[data-back]'?back:[node('step1'),node('step2'),node('step3')]},window:{AUTOWORKS_API_BASE:'https://test.invalid',addEventListener:(type,fn)=>events[type]=fn},location:{search:review?'?review=1':''},matchMedia:()=>({matches:true}),URLSearchParams,AbortController,setTimeout,clearTimeout,TypeError,Date,applicationErrors,reviewCheckoutPayload,reviewSessionValid,fetch:async(url,options)=>{requests.push({url,options});const result=await fetcher(url,options);return {ok:result.httpStatus?false:true,status:result.httpStatus||200,json:async()=>result};}};
 vm.runInNewContext(source,context);
 async function fire(id,type='click'){return node(id).listeners[type]?.({preventDefault(){},currentTarget:node(id)});}
 async function signIn(){node('reviewUsername').value='testid';node('reviewPassword').value='dummy-password';await fire('reviewLoginForm','submit');}
 async function fill(){node('applicantName').value='가상 신청자';node('applicantEmail').value='review@example.com';node('applicantBrand').value='가상 브랜드';node('recurringConsent').checked=true;node('policyConsent').checked=true;await fire('applicationForm','submit');}
 return {node,events,requests,fire,signIn,fill};
}
test('only a fixed local checkout return target is allowed; inputs and scoped expiry are validated',()=>{
 assert.equal(checkoutReturnPath('?next=checkout'),'./checkout.html');
 for(const value of ['https://evil.example','//evil.example','checkout%23evil','../checkout'])assert.equal(checkoutReturnPath('?next='+value),null);
 assert.ok(applicationErrors({name:'   ',email:'a@b.com'}).applicantName);
 assert.ok(applicationErrors({name:'가상',email:'a@ b.com'}).applicantEmail);
 assert.equal(reviewSessionValid({...login,expiresAt:'invalid'}),false);
 assert.equal(reviewSessionValid({...login,scope:'admin'}),false);
});
test('public visitors and logged-out reviewers cannot open or submit the simulated application',async()=>{
 for(const review of [false,true]){const f=fixture({review});assert.equal(f.node('choosePlan').disabled,true);await f.fire('choosePlan');await f.fire('payButton');assert.equal(f.node('informationStep').hidden,true);assert.equal(f.requests.length,0);assert.equal(f.node('reviewLogin').hidden,!review);}
});
test('failed login can retry; whitespace names are blocked; data edits invalidate previous confirmations',async()=>{
 let attempts=0;const f=fixture({fetcher:async()=>++attempts===1?{httpStatus:401,error:{message:'인증 실패'}}:login});
 await f.signIn();assert.equal(f.node('reviewLoginFormButton').disabled,false);assert.equal(f.node('reviewPassword').value,'');assert.match(f.node('checkoutStatus').textContent,/인증 실패/);
 await f.signIn();assert.equal(f.node('choosePlan').disabled,false);await f.fire('choosePlan');
 await f.fill();assert.equal(f.node('confirmationStep').hidden,false);
 f.node('applicantName').value='  ';await f.fire('applicantName','input');assert.equal(f.node('recurringConsent').checked,false);await f.fire('applicationForm','submit');assert.ok(f.node('applicantName').error);
});
test('review submission transmits no applicant PII and ignores duplicate clicks',async()=>{
 const f=fixture();await f.signIn();await f.fire('choosePlan');await f.fill();await f.fire('payButton');await f.fire('payButton');
 assert.equal(f.requests.length,2);assert.equal(f.node('payButton').disabled,true);assert.match(f.node('checkoutResult').textContent,/실제 청구/);
 const body=JSON.parse(f.requests[1].options.body);assert.deepEqual(body,reviewCheckoutPayload());assert.ok(!f.requests[1].options.body.includes('example.com'));
});
test('server-expired sessions reset badges, application data and confirmation views',async()=>{
 const f=fixture({fetcher:async path=>path.endsWith('/login')?login:{httpStatus:401,error:{message:'만료'}}});await f.signIn();await f.fill();await f.fire('payButton');
 assert.equal(f.node('reviewSessionBadge').hidden,true);assert.equal(f.node('choosePlan').disabled,true);assert.equal(f.node('applicantName').value,'');assert.equal(f.node('confirmationStep').hidden,true);assert.match(f.node('checkoutStatus').textContent,/만료/);
});
test('late responses after sign-out cannot restore previous results or session data',async()=>{
 let resolve;const f=fixture({fetcher:async path=>path.endsWith('/login')?login:new Promise(r=>resolve=r)});await f.signIn();await f.fill();const pending=f.fire('payButton');await f.fire('reviewSignOut');resolve(success);await pending;
 assert.equal(f.node('reviewSessionBadge').hidden,true);assert.equal(f.node('checkoutResult').hidden,true);assert.equal(f.node('confirmName').textContent,'');assert.equal(f.node('choosePlan').disabled,true);
});
test('page restoration clears review credentials and never resumes a payment automatically',async()=>{
 const f=fixture();await f.signIn();await f.fill();f.events.pagehide();f.events.pageshow({persisted:true});assert.equal(f.node('choosePlan').disabled,true);assert.equal(f.node('applicantEmail').value,'');assert.equal(f.requests.length,1);
});
