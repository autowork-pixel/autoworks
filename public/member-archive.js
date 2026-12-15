import {archiveCategories,archiveRows,archiveTimestamp,mergeArchiveReports,filterArchiveRows,readArchivePage,archiveSummary} from './member-archive-model.js?v=20261215-archive2';
import {customerReportDocument} from './report-document.js?v=20261208-depth2';
const labels=new Map(archiveCategories),pageSize=30;
export function createMemberArchive({root,context,current,getSdk,getDb,apiBase,onReportsLoaded}){
 let generation=0,requestGeneration=0,controller,reports=[],weekly=[],sources={},captured,category='all',busy=false,viewerHtml='',viewerTitle='';
 const node=(tag,text='',className='')=>{const el=document.createElement(tag);el.textContent=text;el.className=className;return el;};
 const filters=node('div','','archive-filters'),search=node('input'),summary=node('p','','archive-summary'),list=node('div','','archive-table'),status=node('p','','archive-status'),more=node('button','이전 이력 더 보기','button');
 search.type='search';search.placeholder='불러온 이력에서 제목·내용 검색';search.setAttribute('aria-label','분석 이력 검색');
 const tabs=node('div','','archive-category-tabs');tabs.setAttribute('aria-label','분석 종류');
 for(const [id,title]of archiveCategories){const button=node('button',title);button.type='button';button.dataset.category=id;button.setAttribute('aria-pressed',String(id==='all'));button.onclick=()=>{category=id;render();};tabs.append(button);}
 filters.append(search,tabs);search.oninput=()=>render();more.type='button';status.setAttribute('role','status');
 const viewer=node('section','','archive-viewer');viewer.hidden=true;
 const viewerHead=node('div','','archive-viewer-head'),heading=node('h2'),actions=node('div','','archive-viewer-actions'),download=node('button','HTML 저장'),print=node('button','PDF 저장 / 인쇄'),close=node('button','목록으로');
 for(const button of [download,print,close])button.type='button';
 actions.append(download,print,close);viewerHead.append(heading,actions);
 const viewerStatus=node('p');viewerStatus.setAttribute('role','status');
 const frame=node('iframe');frame.title='저장된 분석 결과';frame.sandbox='allow-scripts allow-modals';frame.referrerPolicy='no-referrer';
 viewer.append(viewerHead,viewerStatus,frame);root.replaceChildren(filters,summary,viewer,list,status,more);
 close.onclick=()=>{requestGeneration++;controller?.abort();viewer.hidden=true;frame.removeAttribute('srcdoc');viewerHtml='';list.scrollIntoView({behavior:'smooth',block:'start'});};
 print.onclick=()=>frame.contentWindow?.postMessage({type:'AUTOWORKS_PRINT'},'*');
 download.onclick=()=>{if(!viewerHtml||!valid())return;const url=URL.createObjectURL(new Blob([viewerHtml],{type:'text/html;charset=utf-8'})),link=node('a');link.href=url;link.download=viewerTitle.replace(/[\\/:*?"<>|]/g,'-')+'.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const valid=()=>captured&&current(captured);
 function reset(){generation++;requestGeneration++;controller?.abort();reports=[];weekly=[];sources={};captured=null;busy=false;category='all';search.value='';viewer.hidden=true;frame.removeAttribute('srcdoc');viewerHtml='';status.textContent='';render();}
 function render(){
  const rows=archiveRows(reports,weekly),visible=filterArchiveRows(rows,{category,search:search.value});
  const done=Object.values(sources).length===2&&Object.values(sources).every(source=>source.done);
  summary.textContent=(done?'전체 ':'불러온 ')+rows.length+'건'+(visible.length!==rows.length?' · 표시 '+visible.length+'건':'');
  for(const button of tabs.children){button.setAttribute('aria-pressed',String(button.dataset.category===category));}
  list.replaceChildren();
  if(!visible.length)list.append(node('div',rows.length?'조건에 맞는 결과가 없습니다. 필터를 변경하거나 이전 이력을 더 불러오세요.':'아직 저장된 분석 결과가 없습니다. 분석하기에서 시작해보세요.','archive-empty'));
  else{
   const table=node('table'),thead=node('thead'),header=node('tr'),tbody=node('tbody');
   for(const title of ['분석 결과','분석 종류','분석일','상태',''])header.append(node('th',title));thead.append(header);
   for(const row of visible){
    const tr=node('tr'),title=node('td'),open=node('button',row.title||'분석 결과','archive-title');open.type='button';
    open.disabled=row.kind!=='weekly'&&row.status!=='ready';open.onclick=()=>openReport(row);title.append(open);
    const copy=archiveSummary(row);if(copy)title.append(node('p',copy.slice(0,180),'archive-row-summary'));
    const date=new Date(archiveTimestamp(row));
    const dateText=archiveTimestamp(row)?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'}).format(date):'날짜 확인 필요';
    const state=row.kind==='weekly'?'게시됨':row.status==='ready'?'결과 준비':'처리 중';
    const action=node('td'),button=node('button','결과 열기','archive-open');button.type='button';button.disabled=row.kind!=='weekly'&&row.status!=='ready';button.onclick=()=>openReport(row);action.append(button);
    tr.append(title,node('td',labels.get(row.category),'archive-category'),node('td',dateText,'archive-date'),node('td',state,'archive-result-state'),action);tbody.append(tr);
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
  if(!valid())return;const actor=captured,request=++requestGeneration,sdk=getSdk();controller?.abort();controller=new AbortController();
  const stillCurrent=()=>request===requestGeneration&&current(actor);
  viewer.hidden=false;heading.textContent=row.title||'분석 결과';viewerStatus.textContent='저장된 결과를 여는 중입니다.';frame.hidden=true;frame.removeAttribute('srcdoc');download.disabled=print.disabled=true;viewer.scrollIntoView({behavior:'smooth',block:'start'});
  try{
   let html;
   if(row.kind==='weekly'){
    const content=await sdk.getDoc(sdk.doc(getDb(),'workspaces',actor.workspaceId,'weeklyReportContents',row.id));
    if(!content.exists())throw Error('보고서 본문을 찾을 수 없습니다.');html=content.data().html;
   }else{
    if(!row.projectId)throw Error('이전 결과의 프로젝트 연결을 확인해야 합니다. 문의로 결과 제목을 알려주세요.');
    const token=await actor.user.getIdToken();if(!stillCurrent())return;
    const response=await fetch(apiBase+'/v1/workspaces/'+encodeURIComponent(actor.workspaceId)+'/detailed-report',{method:'POST',signal:controller.signal,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({projectId:row.projectId,reportIds:[row.id],sections:[row.category]})});
    if(!response.ok)throw Error('저장 결과를 열지 못했습니다. 원본과 접근 권한을 확인해주세요.');html=await response.text();
   }
   if(!stillCurrent())return;viewerTitle=row.title||'분석 결과';viewerHtml=customerReportDocument(html,{web:true});frame.srcdoc=viewerHtml;frame.hidden=false;viewerStatus.textContent='저장된 결과입니다. 새 수집이나 분석 횟수 차감 없이 열었습니다.';download.disabled=print.disabled=false;
  }catch(error){if(stillCurrent()&&error.name!=='AbortError')viewerStatus.textContent=error.message;}
 }
 function update(rows){reports=mergeArchiveReports(reports,rows);render();}
 return {load,reset,update};
}
