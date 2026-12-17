import {ApiError} from './domain.mjs';
export const BILLING_CONSENT_VERSION='2026-12-17';
export function currentPaidAccess(plan,now=new Date()){
 if(!plan||plan.planId==='free-search'||!['active','trialing','canceled','past_due'].includes(plan.status))return false;
 const raw=plan.status==='past_due'?plan.graceEnd:plan.periodEnd,end=raw?.toDate?.()??(raw instanceof Date?raw:new Date(raw??NaN));
 return !Number.isFinite(end.getTime())||end>now;
}
export function checkoutConsent(value){
 if(value?.accepted!==true||value.version!==BILLING_CONSENT_VERSION)throw new ApiError('BILLING_CONSENT_REQUIRED','최신 요금·자동결제 안내에 동의해주세요.',400);
 return {accepted:true,version:BILLING_CONSENT_VERSION,termsVersion:BILLING_CONSENT_VERSION,privacyVersion:BILLING_CONSENT_VERSION,amountKrw:39000,currency:'KRW',interval:'month'};
}
