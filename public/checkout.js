import {reviewCheckoutPayload,reviewSessionValid,applicationErrors} from './checkout-model.js?v=20261225-checkout-flow';

const get=id=>document.getElementById(id);
const steps=['planStep','informationStep','confirmationStep'];
const reviewMode=new URLSearchParams(location.search).get('review')==='1';
const base=String(window.AUTOWORKS_API_BASE||'').replace(/\/$/,'');
let session=null,generation=0,paying=false,completed=false;
const controllers=new Set();

function message(text){get('checkoutStatus').textContent=text;}
function showStep(number,navigate=true){
 for(const[index,id]of steps.entries())get(id).hidden=index!==number-1;
 document.querySelectorAll('.checkout-steps li').forEach((node,index)=>{
  if(index===number-1)node.setAttribute('aria-current','step');else node.removeAttribute('aria-current');
 });
 if(navigate)get(steps[number-1]).scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 if(number>1)get(steps[number-1]).focus({preventScroll:true});
}
function clearResult(){completed=false;get('checkoutResult').hidden=true;get('payButton').disabled=false;}
function resetSession(text){
 const returnToPlan=Boolean(session)&&get('planStep').hidden;
 generation++;for(const controller of controllers)controller.abort();controllers.clear();
 session=null;paying=false;clearResult();
 get('applicationForm').reset();get('reviewLoginForm').reset();get('reviewLoginForm').querySelector('button').disabled=false;
 for(const id of ['applicantName','applicantEmail','applicantBrand'])get(id).setCustomValidity('');
 for(const id of ['confirmName','confirmEmail','confirmBrand'])get(id).textContent='';
 get('reviewSessionBadge').hidden=true;get('reviewSignOut').hidden=true;
 get('choosePlan').disabled=true;
 document.querySelectorAll('[data-back]').forEach(button=>button.disabled=false);
 get('choosePlan').textContent=reviewMode?'심사 로그인 후 계속':'정기결제 준비 중';
 get('reviewLogin').hidden=!reviewMode;get('reviewLogin').open=reviewMode;
 showStep(1,returnToPlan);message(text||'');
}
function requireSession(){
 if(reviewMode&&reviewSessionValid(session))return true;
 resetSession(reviewMode?'심사 로그인이 필요하거나 만료되었습니다. 다시 로그인해주세요.':'현재 일반 고객의 결제 신청은 준비 중입니다. 실제 청구는 발생하지 않습니다.');
 return false;
}
async function request(path,body,token){
 if(!base)throw Error('심사 서버 연결을 확인해주세요.');
 const controller=new AbortController();controllers.add(controller);
 const timeout=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch(base+'/v1/payment-review/'+path,{method:'POST',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  let result;try{result=await response.json();}catch{throw Error('서버 응답을 확인하지 못했습니다. 잠시 후 다시 시도해주세요.');}
  if(!response.ok){const error=Error(result.error?.message||'요청을 처리하지 못했습니다.');error.status=response.status;throw error;}
  return result;
 }catch(error){
  if(error.name==='AbortError')throw Error('응답을 기다리는 시간이 초과되었습니다. 연결을 확인하고 다시 시도해주세요.');
  if(error instanceof TypeError)throw Error('서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해주세요.');
  throw error;
 }finally{clearTimeout(timeout);controllers.delete(controller);}
}

get('choosePlan').addEventListener('click',()=>{if(requireSession()){clearResult();message('');showStep(2);}});
document.querySelectorAll('[data-back]').forEach(button=>button.addEventListener('click',()=>{
 if(paying||!requireSession())return;
 clearResult();showStep(Number(button.dataset.back));
}));
for(const id of ['applicantName','applicantEmail','applicantBrand'])get(id).addEventListener('input',()=>{
 get(id).setCustomValidity('');get('recurringConsent').checked=false;get('policyConsent').checked=false;clearResult();
});
function validateApplication(){
 const values={name:get('applicantName').value.trim(),email:get('applicantEmail').value.trim(),brand:get('applicantBrand').value.trim()};
 const errors=applicationErrors(values);
 for(const id of ['applicantName','applicantEmail','applicantBrand'])get(id).setCustomValidity(errors[id]||'');
 return get('applicationForm').reportValidity();
}
get('applicationForm').addEventListener('submit',event=>{
 event.preventDefault();if(paying||!requireSession()||!validateApplication())return;
 for(const[target,source]of [['confirmName','applicantName'],['confirmEmail','applicantEmail'],['confirmBrand','applicantBrand']])get(target).textContent=get(source).value.trim()||'미입력';
 clearResult();message('');showStep(3);
});
get('reviewLoginForm').addEventListener('submit',async event=>{
 event.preventDefault();if(!reviewMode||!event.currentTarget.reportValidity())return;
 const button=event.currentTarget.querySelector('button');if(button.disabled)return;
 const attempt=++generation;button.disabled=true;message('심사 계정을 확인하는 중입니다.');
 try{
  const result=await request('login',{username:get('reviewUsername').value.trim(),password:get('reviewPassword').value});
  if(attempt!==generation)return;
  if(!reviewSessionValid(result))throw Error('심사 로그인 응답을 확인해주세요.');
  session=result;get('reviewSessionBadge').hidden=false;get('reviewSignOut').hidden=false;
  get('choosePlan').disabled=false;get('choosePlan').textContent='이 상품으로 심사 흐름 확인';
 get('reviewLogin').open=false;showStep(1);message('심사 전용 로그인 상태입니다. 가상 정보를 사용하며 실제 청구·유료 구독은 발생하지 않습니다.');get('choosePlan').focus({preventScroll:true});
 }catch(error){if(attempt===generation)resetSession(error.message);}
 finally{if(attempt===generation){get('reviewPassword').value='';button.disabled=false;}}
});
get('reviewSignOut').addEventListener('click',()=>resetSession('심사 로그아웃했습니다. 입력한 가상 신청 정보도 삭제했습니다.'));
get('payButton').addEventListener('click',async()=>{
 if(paying||completed||!requireSession())return;
 if(!validateApplication()){showStep(2);message('신청 정보를 확인해주세요.');return;}
 if(!get('recurringConsent').checked||!get('policyConsent').checked){showStep(2);message('심사용 자동결제 조건과 약관 확인 항목을 체크해주세요.');return;}
 const attempt=generation,result=get('checkoutResult');paying=true;get('payButton').disabled=true;
 document.querySelectorAll('[data-back]').forEach(button=>button.disabled=true);
 result.hidden=false;result.textContent='심사 흐름을 확인하는 중입니다. 실제 청구는 진행하지 않습니다.';
 try{
  const response=await request('checkout',reviewCheckoutPayload(),session.reviewToken);
  if(attempt!==generation)return;
  if(response.status!=='review_only'||response.charged!==false||response.subscriptionActivated!==false)throw Error('결제 상태를 확인해주세요. 실제 결제 여부를 임의로 판단하지 않습니다.');
  completed=true;result.textContent=response.message;
 }catch(error){
  if(attempt!==generation)return;
  if(error.status===401){resetSession('심사 로그인이 만료되었습니다. 다시 로그인해주세요. 실제 결제는 진행되지 않았습니다.');return;}
  result.textContent=error.message;
 }finally{
  if(attempt===generation){paying=false;get('payButton').disabled=completed;document.querySelectorAll('[data-back]').forEach(button=>button.disabled=false);}
 }
});
window.addEventListener('pagehide',()=>resetSession());
window.addEventListener('pageshow',event=>{if(event.persisted)resetSession('페이지가 복원되었습니다. 심사 계정은 다시 로그인해주세요.');});
window.addEventListener('focus',()=>{if(session&&!reviewSessionValid(session))resetSession('심사 로그인이 만료되었습니다. 다시 로그인해주세요.');});
get('reviewLogin').hidden=!reviewMode;get('customerCheckoutHelp').hidden=reviewMode;
get('checkoutNoticeTitle').textContent=reviewMode?'결제 심사 전용 화면입니다.':'월 정기결제 연동 준비 중입니다.';
resetSession(reviewMode?'심사 계정으로 로그인하면 가상 신청 흐름을 확인할 수 있습니다.':'결제 연결이 준비되면 신청할 수 있습니다. 현재 결제수단 등록·청구·구독 활성화는 발생하지 않습니다.');
