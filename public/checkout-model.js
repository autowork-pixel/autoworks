export const REVIEW_CONSENT_VERSION='kakaopay-recurring-review-v1';
export function reviewCheckoutPayload(){return {planId:'starter',billingType:'recurring',consent:{accepted:true,version:REVIEW_CONSENT_VERSION}};}
