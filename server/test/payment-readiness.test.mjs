import test from 'node:test';
import assert from 'node:assert/strict';
import {currentPaidAccess,checkoutConsent} from '../src/billing-policy.mjs';
import {subscriptionPurchaseState} from '../../public/billing-state.js';
import {creativeTextInsight} from '../src/creative-text-insights.mjs';
import {createBillingService} from '../src/billing-service.mjs';
test('frontend and server agree on expired, current and unverifiable paid periods',()=>{
 const now=new Date('2026-12-17T00:00:00Z');
 for(const status of ['active','trialing','canceled','past_due'])for(const end of ['2020-01-01','2099-01-01','invalid']){const plan={planId:'starter',status,periodEnd:end,graceEnd:end};assert.equal(subscriptionPurchaseState(plan,now).canStart,!currentPaidAccess(plan,now));}
 assert.equal(currentPaidAccess({planId:'free-search',status:'active'},now),false);
});
test('checkout requires versioned affirmative consent and rejects legacy new purchases',async()=>{
 const service=createBillingService({repository:{createSession:()=>assert.fail('must not create')},provider:{},keyManager:{},clientKey:'test',webOrigin:'https://example.com'});
 for(const consent of [undefined,{accepted:false,version:'2026-12-17'},{accepted:true,version:'old'}])await assert.rejects(service.createSession({planId:'starter',consent}),e=>e.code==='BILLING_CONSENT_REQUIRED');
 for(const planId of ['standard','premium'])await assert.rejects(service.createSession({planId}),e=>e.code==='INVALID_INPUT');
 assert.equal(checkoutConsent({accepted:true,version:'2026-12-17',amountKrw:1}).amountKrw,39000);
});
test('text recommendations cite supplied text and vary by content without sales claims',()=>{
 const how=creativeTextInsight({title:'헤어 제품 사용법'}),sale=creativeTextInsight({body:'오늘만 20% 할인'});
 assert.equal(how.evidence,'헤어 제품 사용법');assert.notEqual(how.action,sale.action);assert.equal(creativeTextInsight({}),null);
 assert.ok(!/매출이|조회수가 높|첫 3초/.test(how.pattern+sale.pattern));
});

import {normalizeDetailedReportRequest} from '../src/detailed-report-service.mjs';
test('daily report accepts over twelve sources but preserves limits and duplicate checks',()=>{const body={projectId:'project-a',reportIds:Array.from({length:13},(_,i)=>'report-'+i),sections:['trends']};assert.equal(normalizeDetailedReportRequest(body).reportIds.length,13);assert.throws(()=>normalizeDetailedReportRequest({...body,reportIds:Array.from({length:121},(_,i)=>'r-'+i)}));assert.throws(()=>normalizeDetailedReportRequest({...body,comparisonReportIds:['report-0']}));});
