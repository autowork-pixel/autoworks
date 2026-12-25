export const REVIEW_CONSENT_VERSION='kakaopay-recurring-review-v1';
export function reviewCheckoutPayload(){return {planId:'starter',billingType:'recurring',consent:{accepted:true,version:REVIEW_CONSENT_VERSION}};}

export function checkoutReturnPath(search){
 return new URLSearchParams(search).get('next')==='checkout'?'./checkout.html':null;
}
export function reviewSessionValid(session,now=Date.now()){
 return session?.scope==='payment-review'&&typeof session.reviewToken==='string'&&/^[A-Za-z0-9_-]{43}$/.test(session.reviewToken)&&Number.isFinite(Date.parse(session.expiresAt))&&Date.parse(session.expiresAt)>now;
}
export function applicationErrors({name,email,brand=''}){
 const errors={};
 if(typeof name!=='string'||!name.trim()||name.trim().length>80)errors.applicantName='신청자 이름을 입력해주세요.';
 if(typeof email!=='string'||email.trim().length>200||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))errors.applicantEmail='이메일 주소를 확인해주세요.';
 if(typeof brand!=='string'||brand.trim().length>100)errors.applicantBrand='회사·브랜드명은 100자 이내로 입력해주세요.';
 return errors;
}
