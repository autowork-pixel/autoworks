export const BILLING_CONSENT_VERSION='2026-12-17';
export function subscriptionPurchaseState(plan,now=new Date()){
 if(!plan||plan.planId==='free-search')return {canStart:true,reason:'free'};
 if(!['active','trialing','canceled','past_due'].includes(plan.status))return {canStart:true,reason:'ended'};
 const raw=plan.status==='past_due'?plan.graceEnd:plan.periodEnd,end=raw?.toDate?.()??(raw instanceof Date?raw:new Date(raw??NaN));
 return Number.isFinite(end.getTime())&&end<=now?{canStart:true,reason:'ended'}:{canStart:false,reason:Number.isFinite(end.getTime())?'current':'verify-period'};
}
