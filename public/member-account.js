// Move existing authenticated forms without cloning IDs or their event handlers.
export function memberAccountTab(target) {
  if(['subscription','subscriptionCard','paymentCard','accountData'].includes(target))return 'subscription';
  if(['support','inquiries','accountDeletion'].includes(target))return 'subscription';
  if(['runList','runState','reportList'].includes(target))return 'archive';
  return null;
}
const member=document.getElementById('memberView');
const content=member?.querySelector('.workspace-content');
if(content){
  const panel=(id,title,copy)=>{
    const section=document.createElement('section');section.id=id;section.className='panel account-panel';section.hidden=true;
    const heading=document.createElement('div');heading.className='section-heading';
    const h2=document.createElement('h2'),p=document.createElement('p');h2.textContent=title;p.textContent=copy;heading.append(h2,p);section.append(heading);content.append(section);return section;
  };
  const subscription=panel('subscription','구독·사용량','현재 구독과 이번 달 사용량, 최근 결제를 확인하세요.');
  const support=document.createElement('details');support.id='support';support.className='account-support';
  const summary=document.createElement('summary');summary.textContent='문의·탈퇴';support.append(summary);
  const account=document.getElementById('accountData');
  if(account){
    const runs=document.getElementById('runList')?.closest('.data-card');
    if(runs){runs.classList.add('member-run-history');const fold=document.createElement('details'),summary=document.createElement('summary');fold.className='archive-run-fold';summary.textContent='최근 실행 상태 확인';fold.append(summary,runs);document.getElementById('archive').append(fold);}
    const legacyReports=document.getElementById('reportList')?.closest('.data-card');
    if(legacyReports)document.getElementById('accountLegacy').append(legacyReports);
    const usage=document.getElementById('usageGrid')?.closest('.data-card');
    account.replaceChildren(document.getElementById('subscriptionCard'),usage,document.getElementById('paymentCard'));
    subscription.append(account);
    support.append(document.getElementById('inquiries'),document.getElementById('accountDeletion'));
  }else{
    for(const section of [subscription,support]){const link=document.createElement('a');link.className='button';link.href='./index.html#'+section.id;link.textContent=section.id==='subscription'?'내 구독·사용량 열기':'문의·탈퇴 관리 열기';section.append(link);}
  }
  subscription.append(support);
}
// Reuse server-authenticated values; never infer a paid plan from UI defaults.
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
  if(!target){if(action.dataset.accountTarget)location.href='./index.html#'+(memberAccountTab(id)||id);return;}
  event.preventDefault();const tab=memberAccountTab(id);
  if(tab)window.dispatchEvent(new CustomEvent('autoworks-member-tab',{detail:tab}));
  const fold=target.closest('details');if(fold)fold.open=true;
  target.style.scrollMarginTop='105px';target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  history.replaceState(null,'','#'+(tab||id));
});
