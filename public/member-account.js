// Reuse the authenticated account view; never infer a paid plan from UI defaults.
const source = document.getElementById('accountData');
if (source) {
  const text = id => document.getElementById(id)?.textContent.trim() || '';
  const set = (id, value) => { const el=document.getElementById(id); if(el)el.textContent=value; };
  const sync = () => {
    const state=text('subscriptionState');
    const subscription=state.includes('무료')?'검색량 무료':state.includes('만료')?'구독 만료':state.includes('기간 확인')?'이용 기간 확인 필요':state.includes('이용 중지')?'이용 중지':state.includes('결제 확인')?'결제 확인 필요':state.includes('자동결제 해지')?'다음 결제 해지됨':state.includes('이용 중')?'멤버십 이용 중':state.includes('해지됨')?'해지됨':state.slice(0,55)||'확인 중';
    set('memberSubscriptionStatus',subscription);
    const runs=text('usageRunsRemaining'),keywords=text('usageLookupsRemaining');
    set('memberRunsRemaining',/^\d[\d,]*$/.test(runs)?runs+'회':runs||'확인 중');
    set('memberKeywordsRemaining',/^\d[\d,]*$/.test(keywords)?keywords+'개':keywords||'확인 중');
  };
  new MutationObserver(sync).observe(source,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
  sync();
}
document.addEventListener('click',event=>{
  const action=event.target.closest('[data-account-target],a[href="#subscriptionCard"],a[href="#accountData"],a[href="#paymentCard"],a[href="./index.html#subscriptionCard"]');
  if(!action||document.getElementById('memberView')?.hidden)return;
  const id=action.dataset.accountTarget||new URL(action.href,location.href).hash.slice(1);
  const target=document.getElementById(id);
  if(!target){if(action.dataset.accountTarget)location.href='./index.html#'+id;return;}
  event.preventDefault();const fold=target.closest('details');if(fold)fold.open=true;
  target.style.scrollMarginTop='105px';target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  history.replaceState(null,'','#'+id);
});
