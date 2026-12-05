export function createReportWorkbench({db,sdk,context,current,apiBase}) {
  const root=document.getElementById('reportWorkbench');
  const node=(tag,text='')=>{const element=document.createElement(tag);element.textContent=text;return element;};
  const monday=()=>{const date=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Seoul'}));date.setDate(date.getDate()-(date.getDay()+6)%7);return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');};
  const download=(name,value,type)=>{const url=URL.createObjectURL(new Blob([value],{type})),link=node('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  let generation=0;
  function reset(){generation++;root.replaceChildren();}
  async function load(workspaces,captured){
    reset();const active=generation;
    root.append(node('p','고객을 선택해 브랜드 정보와 결제를 확인하고, 주차별 HTML 보고서를 작성·게시하세요. 메일 발송 상태는 게시 여부와 별개입니다.'));
    for(const workspace of workspaces){
      if(!current(captured)||active!==generation)return;
      const card=node('details'),title=node('summary',workspace.data().name||workspace.id);card.className='report-customer';card.append(title);root.append(card);
      let loaded=false;
      card.addEventListener('toggle',async()=>{
        if(!card.open||loaded)return;loaded=true;
        const loading=node('p','고객 정보를 읽고 있습니다.');card.append(loading);
        const base=['workspaces',workspace.id];
        try{
          const [profile,subscription,payment,weekly,reports]=await Promise.all([
            sdk.getDoc(sdk.doc(db,...base,'reportProfiles','current')),
            sdk.getDoc(sdk.doc(db,...base,'subscriptions','current')),
            sdk.getDoc(sdk.doc(db,...base,'paymentSummaries','current')),
            sdk.getDocs(sdk.query(sdk.collection(db,...base,'weeklyReports'),sdk.limit(50))),
            sdk.getDocs(sdk.query(sdk.collection(db,...base,'reports'),sdk.orderBy('createdAt','desc'),sdk.limit(20)))
          ]);
          if(!current(captured)||active!==generation)return;
          loading.remove();
          const data=profile.exists()?JSON.parse(profile.data().payload):{},sub=subscription.exists()?subscription.data():{},paid=payment.exists()?payment.data():{};
          title.textContent=(data.brandName||workspace.data().name||workspace.id)+' · '+(sub.status||'구독 없음')+' · '+(paid.status==='DONE'?'최근 결제 완료':paid.status==='FAILED'?'결제 확인 필요':'결제 없음');
          const dl=node('dl');
          for(const [label,value] of [['계정 식별자',workspace.data().ownerUid],['수신 이메일',data.recipient],['웹사이트',data.website],['검색어',(data.keywords||[]).join(', ')],['경쟁사',(data.competitors||[]).map(x=>[x.name,x.website,(x.keywords||[]).join(', ')].filter(Boolean).join(' · ')).join('\n')],['인스타그램',data.snsInstagram],['유튜브',data.snsYoutube],['X',data.snsX],['스레드',data.snsThreads],['보고 목표',data.reportGoal],['구독',(sub.planLabel||'요금제')+' · '+(sub.status||'없음')],['최근 결제',paid.status?paid.status+' · '+Number(paid.amount||0).toLocaleString()+'원':'없음']])dl.append(node('dt',label),node('dd',value||'미등록'));
          card.append(dl);
          const exportProfile=node('button','분석용 고객 정보 내려받기');exportProfile.onclick=()=>download('brand-profile.json',JSON.stringify(data,null,2),'application/json');card.append(exportProfile);
          card.append(node('h3','저장된 분석 원본'));
          const sources=node('fieldset');sources.append(node('legend','이번 주 보고서에 연결할 분석 결과 · 최대 12개'));
          for(const report of reports.docs){const label=node('label'),check=node('input');check.type='checkbox';check.value=report.id;check.dataset.reportSource='';label.append(check,node('span',report.data().title||report.id));const button=node('button','원본 내려받기');button.onclick=()=>download('analysis-'+report.id+'.json',JSON.stringify(report.data(),null,2),'application/json');label.append(button);sources.append(label);}card.append(sources);
          if(!reports.size)card.append(node('p','저장된 분석 원본이 없습니다. 고객 정보와 데이터 연결부터 확인하세요.'));
          const form=node('form');form.className='weekly-editor';
          const field=(labelText,element)=>{const label=node('label',labelText);label.append(element);form.append(label);return element;};
          const week=field('보고서 주차 · 월요일',node('input'));week.type='date';week.value=monday();week.required=true;
          const heading=field('보고서 제목',node('input'));heading.maxLength=120;heading.required=true;heading.value=(data.brandName||'브랜드')+' 주간 보고서';
          const summary=field('고객에게 보여줄 핵심 요약',node('textarea'));summary.maxLength=1500;
          const file=field('작성한 HTML 보고서 · 최대 600KB',node('input'));file.type='file';file.accept='.html,text/html';
          const html=field('HTML 문서',node('textarea'));html.rows=10;html.required=true;
          file.onchange=async()=>{const selected=file.files[0];if(!selected)return;if(selected.size>600000){status.textContent='HTML은 600KB 이하로 선택하세요.';return;}const value=await selected.text();if(current(captured)&&active===generation)html.value=value;};
          const saved=node('select');saved.append(new Option('기존 주차 불러오기',''));
          for(const item of weekly.docs.slice().sort((a,b)=>b.id.localeCompare(a.id)))saved.append(new Option(item.id+' · '+item.data().status,item.id));
          form.prepend(saved);let revision=0,loadedWeek=week.value;
          const status=node('p','미발송 · 게시하면 고객 아카이브에서 볼 수 있습니다.');status.setAttribute('role','status');
          saved.onchange=async()=>{if(!saved.value)return;try{const meta=weekly.docs.find(x=>x.id===saved.value),content=await sdk.getDoc(sdk.doc(db,...base,'weeklyReportContents',saved.value));if(!current(captured)||active!==generation)return;week.value=meta.id;loadedWeek=meta.id;revision=meta.data().revision;for(const check of sources.querySelectorAll("input"))check.checked=(meta.data().sourceReportIds||[]).includes(check.value);heading.value=meta.data().title;summary.value=meta.data().summary||'';html.value=content.data()?.html||'';status.textContent=meta.data().status+' · 메일 '+(meta.data().deliveryStatus||'not_sent');}catch{status.textContent='기존 주차를 읽지 못했습니다.';}};
          week.onchange=()=>{revision=0;loadedWeek=week.value;saved.value='';status.textContent='새 주차입니다. 기존 주차가 있으면 위 목록에서 먼저 불러오세요.';};
          const preview=node('button','미리보기');preview.type='button';preview.onclick=()=>{const frame=node('iframe');frame.title='주간 보고서 미리보기';frame.sandbox='allow-scripts';frame.referrerPolicy='no-referrer';frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;unsafe-inline&#39;; style-src &#39;unsafe-inline&#39;; img-src data:;">'+html.value;frame.style.cssText='width:100%;height:650px;border:1px solid #ddd';card.querySelector('iframe')?.remove();card.append(frame);};
          const downloadHtml=node('button','HTML 내려받기');downloadHtml.type='button';downloadHtml.onclick=()=>download('weekly-report-'+week.value+'.html',html.value,'text/html');
          const mail=node('a','고객에게 메일 작성');if(data.recipient){mail.href='mailto:'+encodeURIComponent(data.recipient)+'?subject='+encodeURIComponent((data.brandName||'브랜드')+' 주간 보고서')+'&body='+encodeURIComponent('주간 보고서를 안내드립니다.\n로그인 후 보고서 아카이브에서 확인해주세요.\nhttps://www.autoworks.kr/#archive\n\nHTML 파일을 첨부하려면 보고서를 내려받아 첨부해주세요.');}else mail.textContent='수신 이메일 미등록';
          form.append(downloadHtml,mail);
          const draft=node('button','작성 중으로 저장'),publish=node('button','고객 아카이브에 게시');draft.type='submit';draft.value='draft';publish.type='submit';publish.value='published';publish.disabled=!apiBase;draft.disabled=!apiBase;
          form.append(preview,draft,publish,status);card.append(form);
          form.onsubmit=async event=>{event.preventDefault();const actor=context();if(!current(captured)||!actor.user)return;draft.disabled=publish.disabled=true;try{const sourceReportIds=[...sources.querySelectorAll('input:checked')].map(input=>input.value);const response=await fetch(apiBase+'/v1/admin/workspaces/'+encodeURIComponent(workspace.id)+'/weekly-reports/'+week.value,{method:'PUT',headers:{authorization:'Bearer '+await actor.user.getIdToken(),'content-type':'application/json'},body:JSON.stringify({title:heading.value,summary:summary.value,html:html.value,status:event.submitter.value,sourceReportIds,revision:week.value===loadedWeek?revision:0})});const result=await response.json();if(!response.ok)throw new Error(result.error?.message||'저장 실패');if(!current(captured)||active!==generation)return;revision=result.revision;loadedWeek=week.value;status.textContent=result.status==='published'?'게시 완료 · 고객 아카이브에서 확인 가능 · 메일 미발송':'작성 중으로 저장 완료';}catch(error){if(current(captured)&&active===generation)status.textContent=error.message;}finally{if(current(captured)&&active===generation)draft.disabled=publish.disabled=!apiBase;}};
        }catch{if(current(captured)&&active===generation){loading.textContent='고객 정보를 읽지 못했습니다. 관리자 권한과 규칙 배포를 확인하세요.';loaded=false;}}
      });
    }
  }
  return {load,reset};
}
