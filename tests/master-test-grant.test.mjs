import test from 'node:test';
import assert from 'node:assert/strict';
import {grantMasterTest} from '../scripts/master-test-grant.mjs';
const uid='naver:'+'a'.repeat(43),plan={planId:'premium',runLimit:1000,keywordLookupLimit:20000,projectLimit:10};
function setup({provider='naver',ownerUid=uid,autoRenew=false,lockUntil=null,count=1,existing={}}={}){
 const values=new Map([['users/'+uid,{provider}],['workspaces/w',{ownerUid}],['workspaces/w/subscriptions/current',{status:'expired',autoRenew,...existing}],['workspaces/w/billingRenewals/current',{lockUntil}]]);
 const writes=[];const ref=path=>({path,id:path.split('/').at(-1),collection:k=>({doc:(id='audit')=>ref(path+'/'+k+'/'+id)})});
 const snapshot=r=>({ref:r,exists:values.has(r.path),data:()=>values.get(r.path)});
 const db={doc:ref,collection:()=>({where:()=>({limit:()=>({get:async()=>({docs:Array.from({length:count},()=>snapshot(ref('workspaces/w')))})})})}),runTransaction:async f=>f({get:async r=>snapshot(r),set:(r,v,options)=>{writes.push([r.path,v]);values.set(r.path,options?.merge?{...values.get(r.path),...v}:v);}})};
 return{db,writes,values,run:()=>grantMasterTest({database:db,uid,plan,now:new Date('2026-12-15'),serverTimestamp:()=>new Date('2026-12-15')})};
}
test('manual grant keeps server catalog limits and never enables payment or writes another owner',async()=>{const s=setup();const r=await s.run();assert.equal(r.runLimit,1000);const v=s.values.get('workspaces/w/subscriptions/current');assert.equal(v.planLabel,'마스터 테스트');assert.equal(v.autoRenew,false);assert.equal(v.periodEnd.getUTCFullYear(),2099);assert.ok(s.writes.every(([p])=>p.startsWith('workspaces/w/')||p==='masterTestAccounts/'+uid));assert.ok(!s.writes.some(([p])=>/billingCredentials|paymentEvents|usage|systemAdmins/.test(p)));});
for(const [name,options] of [['non-Naver identity',{provider:'google'}],['different owner',{ownerUid:'another'}],['ambiguous workspace',{count:2}],['active renewal',{autoRenew:true}],['in-flight billing',{lockUntil:new Date('2099-01-01')}]])test('refuses '+name+' before any writes',async()=>{const s=setup(options);await assert.rejects(s.run);assert.equal(s.writes.length,0);});
test('repeated grants preserve period start and create no duplicate writes',async()=>{const s=setup();await s.run();s.writes.length=0;const r=await s.run();assert.equal(r.reused,true);assert.equal(s.writes.length,0);});
test('malformed UID is rejected without looking up data',async()=>{await assert.rejects(()=>grantMasterTest({database:{},uid:'another',plan}));});
