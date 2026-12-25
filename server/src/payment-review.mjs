import {scryptSync,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {ApiError,newRequestId} from './domain.mjs';
import {STARTER_PLAN} from './plan-catalog.mjs';
export const REVIEW_CONSENT_VERSION='kakaopay-recurring-review-v1';
export function reviewPasswordHash(password,salt){return scryptSync(password,salt,64).toString('hex');}
export function createPaymentReviewService({repository,now=()=>Date.now()}){
 return {
  async login({username,password}){
   if(typeof username!=='string'||username.length>80||typeof password!=='string'||password.length<12||password.length>128)throw new ApiError('AUTH_REQUIRED','심사용 아이디와 비밀번호를 확인해주세요.',401);
   const account=await repository.account();const time=now();
   if(!account?.enabled||!Number.isFinite(Date.parse(account.expiresAt))||Date.parse(account.expiresAt)<=time)throw new ApiError('REVIEW_UNAVAILABLE','심사 계정이 준비되지 않았거나 만료되었습니다.',503);
   if(account.lockedUntil&&Date.parse(account.lockedUntil)>time)throw new ApiError('RATE_LIMITED','잠시 후 다시 시도해주세요.',429);
   const candidate=Buffer.from(reviewPasswordHash(password,account.salt),'hex'),expected=Buffer.from(account.passwordHash,'hex');
   if(username!==account.username||expected.length!==candidate.length||!timingSafeEqual(expected,candidate)){await repository.failure(time);throw new ApiError('AUTH_REQUIRED','심사용 아이디와 비밀번호를 확인해주세요.',401);}
   const token=randomBytes(32).toString('base64url'),key=createHash('sha256').update(token).digest('hex');
   const expiresAt=new Date(Math.min(time+60*60*1000,Date.parse(account.expiresAt))).toISOString();
   await repository.session(key,{accountId:'kakaopay',expiresAt,createdAt:new Date(time).toISOString(),scope:'payment-review'});
   return {reviewToken:token,expiresAt,displayName:'카카오페이 심사 전용',scope:'payment-review'};
  },
  async checkout({token,planId,billingType,consent}){
   if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new ApiError('AUTH_REQUIRED','심사 로그인이 필요합니다.',401);
   const key=createHash('sha256').update(token).digest('hex'),[session,account]=await Promise.all([repository.findSession(key),repository.account()]);
   if(!account?.enabled||!Number.isFinite(Date.parse(account.expiresAt))||Date.parse(account.expiresAt)<=now()||!session||session.scope!=='payment-review'||!Number.isFinite(Date.parse(session.expiresAt))||Date.parse(session.expiresAt)<=now())throw new ApiError('AUTH_REQUIRED','심사 로그인이 만료되었습니다.',401);
   if(planId!==STARTER_PLAN.planId||billingType!=='recurring'||consent?.accepted!==true||consent?.version!==REVIEW_CONSENT_VERSION)throw new ApiError('INVALID_INPUT','월 정기결제 상품과 동의 내용을 확인해주세요.');
   // No payment provider, subscription, entitlement, customer workspace or paid collector is called here.
   return {status:'review_only',charged:false,subscriptionActivated:false,planId:STARTER_PLAN.planId,amount:STARTER_PLAN.priceKrw,billingType:'recurring',message:'심사용 결제 흐름 확인이 완료되었습니다. 가맹 심사·연동 전으로 결제수단 등록과 실제 청구는 진행되지 않았습니다.'};
  }
 };
}
export function createPaymentReviewRepository(database){
 const ref=database.collection('paymentReviewAccounts').doc('kakaopay');
 return {
  async account(){const s=await ref.get();return s.exists?s.data():null;},
  async failure(time){await database.runTransaction(async t=>{const s=await t.get(ref);if(!s.exists)return;const a=s.data(),fresh=!a.failureWindow||time-Date.parse(a.failureWindow)>900000,failed=fresh?1:(a.failed||0)+1;t.update(ref,{failed,failureWindow:fresh?new Date(time).toISOString():a.failureWindow,lockedUntil:failed>=10?new Date(time+900000).toISOString():null});});},
  async session(key,value){await database.collection('paymentReviewSessions').doc(key).set(value);},
  async findSession(key){const s=await database.collection('paymentReviewSessions').doc(key).get();return s.exists?s.data():null;}
 };
}
export function createPaymentReviewHandler({service,logger=console}){
 const throttle=new Map();
 return async(request,response)=>{
  const requestId=newRequestId();const send=(status,body)=>{response.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-request-id':requestId});response.end(JSON.stringify(body));};
  try{
   if(request.method!=='POST'||!['/v1/payment-review/login','/v1/payment-review/checkout'].includes(request.url))throw new ApiError('NOT_FOUND','요청 경로를 찾을 수 없습니다.',404);
   const ip=String(request.headers['x-forwarded-for']||request.socket?.remoteAddress||'unknown').split(',')[0].trim(),time=Date.now();
   const key=createHash('sha256').update(ip).digest('hex');if(throttle.size>2000)for(const[k,v]of throttle)if(time-v.start>900000)throttle.delete(k);
   if(throttle.size>=2000&&!throttle.has(key))throw new ApiError('RATE_LIMITED','잠시 후 다시 시도해주세요.',429);
   const limit=throttle.get(key);if(limit&&time-limit.start<900000){if(limit.count>=30)throw new ApiError('RATE_LIMITED','잠시 후 다시 시도해주세요.',429);limit.count++;}else throttle.set(key,{start:time,count:1});
   if(!String(request.headers['content-type']||'').toLowerCase().startsWith('application/json'))throw new ApiError('INVALID_INPUT','JSON 형식으로 요청해주세요.',415);
   let size=0,chunks=[];for await(const chunk of request){size+=chunk.length;if(size>4096)throw new ApiError('INVALID_INPUT','요청이 너무 큽니다.',413);chunks.push(chunk);}let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ApiError('INVALID_INPUT','요청 형식을 확인해주세요.');}if(!body||typeof body!=='object'||Array.isArray(body))throw new ApiError('INVALID_INPUT','요청 형식을 확인해주세요.');
   const result=request.url.endsWith('/login')?await service.login(body):await service.checkout({...body,token:String(request.headers.authorization||'').replace(/^Bearer /,'')});
   send(200,result);
  }catch(error){if(!(error instanceof ApiError)){
     logger.error("payment_review_failed", { requestId, code: "INTERNAL_ERROR" });
    }
    send(error instanceof ApiError?error.status:500,{error:{code:error instanceof ApiError?error.code:'INTERNAL_ERROR',message:error instanceof ApiError?error.message:'심사 화면 연결을 확인해주세요.'},requestId});}
 };
}
