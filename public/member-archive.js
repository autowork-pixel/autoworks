import {analysisWindow} from './analysis-period.js?v=20261227-periods';
import {archiveCategories,integratedArchiveRows,mergeArchiveReports,readArchivePage} from './member-archive-model.js?v=20261216-integrated';
import {customerReportDocument} from './report-document.js?v=20261227-profile-images';
const labels=new Map(archiveCategories),pageSize=30;
export function createMemberArchive({root,context,current,getSdk,getDb,apiBase,onReportsLoaded}){
 let generation=0,requestGeneration=0,controller,reports=[],weekly=[],sources={},captured,busy=false,viewerHtml='',viewerTitle='';
 const node=(tag,text='',className='')=>{const el=document.createElement(tag);el.textContent=text;el.className=className;return el;};
 const filters=node('div','','archive-filters'),search=node('input'),summary=node('p','','archive-summary'),list=node('div','','archive-table'),status=node('p','','archive-status'),more=node('button','이전 이력 더 보기','button');
 search.type='search';search.placeholder='날짜로 통합보고서 검색';search.setAttribute('aria-label','통합보고서 날짜 검색');
 const period=node("select");period.setAttribute("aria-label","전체 분석 기간");for(const days of [3,7,30])period.append(new Option("최근 "+days+"일",String(days)));period.value="7";let activeRow=null;period.onchange=()=>{if(activeRow)openReport(activeRow);};filters.append(search,period);search.oninput=()=>render();more.type='button';status.setAttribute('role','status');
 const viewer=node('section','','archive-viewer');viewer.hidden=true;
 const viewerHead=node('div','','archive-viewer-head'),heading=node('h2'),actions=node('div','','archive-viewer-actions'),download=node('button','HTML 저장'),close=node('button','목록으로');
 for(const button of [download,close])button.type='button';
 actions.append(download,close);viewerHead.append(heading,actions);
 const viewerStatus=node('p');viewerStatus.setAttribute('role','status');
 const frame=node('iframe');frame.title='저장된 분석 결과';frame.sandbox='allow-scripts';frame.referrerPolicy='no-referrer';
 viewer.append(viewerHead,viewerStatus,frame);root.replaceChildren(filters,summary,viewer,list,status,more);
 close.onclick=()=>{requestGeneration++;controller?.abort();viewer.hidden=true;frame.removeAttribute('srcdoc');viewerHtml='';activeRow=null;list.scrollIntoView({behavior:'smooth',block:'start'});};
 download.onclick=()=>{if(!viewerHtml||!valid())return;const url=URL.createObjectURL(new Blob([viewerHtml],{type:'text/html;charset=utf-8'})),link=node('a');link.href=url;link.download=viewerTitle.replace(/[\\/:*?"<>|]/g,'-')+'.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const valid=()=>captured&&current(captured);
 function reset(){generation++;requestGeneration++;controller?.abort();reports=[];weekly=[];sources={};captured=null;busy=false;activeRow=null;period.value="7";period.disabled=false;search.value='';viewer.hidden=true;frame.removeAttribute('srcdoc');viewerHtml='';status.textContent='';render();}
 function render(){
  const rows=integratedArchiveRows(reports,weekly),visible=rows.filter(row=>row.title.includes(search.value.trim()));
  const done=Object.values(sources).length===2&&Object.values(sources).every(source=>source.done);
  summary.textContent=(done?'전체 ':'불러온 ')+'통합보고서 '+rows.length+'건'+(visible.length!==rows.length?' · 표시 '+visible.length+'건':'');
  list.replaceChildren();
  if(!visible.length)list.append(node('div',rows.length?'해당 날짜의 보고서가 없습니다. 날짜를 바꾸거나 이전 이력을 더 불러오세요.':'아직 저장된 분석 결과가 없습니다. 분석하기에서 시작해보세요.','archive-empty'));
  else{
   const table=node('table'),thead=node('thead'),header=node('tr'),tbody=node('tbody');
   for(const title of ['통합보고서','포함된 분석','보고서 날짜',''])header.append(node('th',title));thead.append(header);
   for(const row of visible){
    const tr=node('tr'),title=node('td'),open=node('button',row.title||'분석 결과','archive-title');open.type='button';
    open.onclick=()=>openReport(row);title.append(open);
    title.append(node('p','같은 날짜·브랜드의 저장 결과를 한 보고서로 확인하세요.','archive-row-summary'));
    const action=node('td'),button=node('button','통합보고서 보기','archive-open');button.type='button';button.onclick=()=>openReport(row);action.append(button);
    tr.append(title,node('td',row.sections.map(id=>labels.get(id)).join(' · ')||'통합 분석','archive-included'),node('td',row.date,'archive-date'),action);tbody.append(tr);
   }
   table.append(thead,tbody);list.append(table);
  }
  more.hidden=!captured||done;more.disabled=busy;more.textContent=busy?'이전 이력을 불러오는 중…':'이전 이력 더 보기';
 }
 async function page(name,initial){
  const actor=captured,active=generation,sdk=getSdk(),source=sources[name];if(source.done)return;
  const result=await readArchivePage({sdk,db:getDb(),workspaceId:actor.workspaceId,name,cursor:source.cursor,initial,pageSize});
  if(active!==generation||!current(actor))return;
  source.cursor=result.cursor;source.done=result.done;const rows=result.rows;
  if(name==='reports'){reports=mergeArchiveReports(reports,rows);onReportsLoaded?.(reports,actor);}else weekly=mergeArchiveReports(weekly,rows);render();
 }
 async function load(actor,initial){
  reset();captured=actor;if(!actor?.user||!actor.workspaceId)return;
  sources={reports:{done:false,cursor:null},weeklyReports:{done:false,cursor:null}};busy=true;status.textContent='분석 이력을 불러오는 중입니다.';render();const active=generation;
  const result=await Promise.allSettled([page('reports',initial),page('weeklyReports')]);
  if(active!==generation||!valid())return;busy=false;status.textContent=result.some(row=>row.status==='rejected')?'일부 이력을 불러오지 못했습니다. 이전 이력 더 보기로 다시 시도해주세요.':'';render();
 }
 more.onclick=async()=>{
  if(busy||!valid())return;busy=true;status.textContent='';render();const active=generation;
  const result=await Promise.allSettled(Object.keys(sources).map(name=>page(name)));
  if(active!==generation||!valid())return;busy=false;status.textContent=result.some(row=>row.status==='rejected')?'일부 이력을 불러오지 못했습니다. 다시 시도해주세요.':'';render();
 };
 async function openReport(row){
  if(!valid())return;period.disabled=false;activeRow=row;const actor=captured,request=++requestGeneration,sdk=getSdk();controller?.abort();controller=new AbortController();
  const stillCurrent=()=>request===requestGeneration&&current(actor);
  viewer.hidden=false;heading.textContent=row.title||'분석 결과';viewerStatus.textContent='저장된 결과를 여는 중입니다.';frame.hidden=true;frame.removeAttribute('srcdoc');download.disabled=true;viewer.scrollIntoView({behavior:'smooth',block:'start'});
  try{
   // Finish pagination before composing so an older page cannot hide another
   // category from the selected date. These are reads, never analysis runs.
   for(const name of Object.keys(sources))while(!sources[name].done){await page(name);if(!stillCurrent())return;}
   row=integratedArchiveRows(reports,weekly).find(group=>group.key===row.key)||row;
   let html;
   if(!row.sources.length&&row.published.length){
    period.disabled=true;
    const content=await sdk.getDoc(sdk.doc(getDb(),'workspaces',actor.workspaceId,'weeklyReportContents',row.published[0].id));
    if(!content.exists())throw Error('보고서 본문을 찾을 수 없습니다.');html=content.data().html;
   }else{
    if(!row.projectId)throw Error('이전 결과의 프로젝트 연결을 확인해야 합니다. 문의로 결과 날짜를 알려주세요.');
    if(row.sources.length>120)throw Error('이 날짜에 120개가 넘는 서로 다른 원본이 있습니다. 고객센터로 날짜를 알려주세요.');
    const token=await actor.user.getIdToken();if(!stillCurrent())return;
    const response=await fetch(apiBase+'/v1/workspaces/'+encodeURIComponent(actor.workspaceId)+'/detailed-report',{method:'POST',signal:controller.signal,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({projectId:row.projectId,reportIds:row.sources.map(source=>source.id),periodDays:Number(period.value),until:analysisWindow(Number(period.value),new Date(row.date+"T03:00:00Z")).until,sections:['trends','display','seo','creative','influencers','search']})});
    if(!response.ok)throw Error('저장 결과를 열지 못했습니다. 원본과 접근 권한을 확인해주세요.');html=await response.text();
   }
   if(!stillCurrent())return;viewerTitle=row.title||'분석 결과';viewerHtml=customerReportDocument(html,{web:true,printable:false});frame.srcdoc=viewerHtml;frame.hidden=false;viewerStatus.textContent=period.disabled?'과거에 발행한 고정 보관본입니다. 기간을 변경하려면 원본 분석 결과가 필요합니다.':'최근 '+period.value+'일 · 보고서 날짜 전날까지의 저장 원본만 표시합니다. 새 수집이나 실행량 차감은 없습니다.';download.disabled=false;
  }catch(error){if(stillCurrent()&&error.name!=='AbortError')viewerStatus.textContent=error.message;}
 }
 function update(rows){reports=mergeArchiveReports(reports,rows);render();}
 return {load,reset,update};
}

