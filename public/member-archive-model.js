import {memberReportSection,currentMemberReports} from './member-report-tools.js?v=20261215-archive';
export const archiveCategories=[['all','전체'],['trends','브랜드 검색량'],['display','디스플레이 광고'],['seo','검색 노출'],['creative','광고 소재'],['influencers','인플루언서'],['search','검색광고'],['weekly','주간 보고서']];
export function archiveSummary(report){
 const value=report.summary;if(typeof value==='string')return value;
 if(value&&typeof value==='object'){
  const parts=[];
  if(Number.isSafeInteger(value.succeededKeywords)&&value.succeededKeywords>=0)parts.push('키워드 '+value.succeededKeywords+'개 수집');
  if(Number.isSafeInteger(value.failedKeywords)&&value.failedKeywords>0)parts.push('미수집 '+value.failedKeywords+'개');
  return parts.join(' · ');
 }
 return '';
}
export function isVisibleWeeklyReport(report){return !String(report.title||'').replace(/\s+/g,'').includes('첫통합분석보고서');}
export function archiveTimestamp(report){const value=report.createdAt||report.updatedAt||report.capturedAt;return value?.toMillis?.()??(value?.seconds?value.seconds*1000:Date.parse(value||'')||0);}
export function archiveRows(reports,weekly=[]){return [...currentMemberReports(reports).map(row=>({...row,key:'report:'+row.id,kind:'report',category:memberReportSection(row)})),...weekly.filter(isVisibleWeeklyReport).map(row=>({...row,key:'weekly:'+row.id,kind:'weekly',category:'weekly'}))].sort((a,b)=>archiveTimestamp(b)-archiveTimestamp(a)||a.key.localeCompare(b.key));}
export function mergeArchiveReports(previous,incoming){return [...new Map([...previous,...incoming].map(row=>[row.id,row])).values()];}
export function archiveDate(report){const time=archiveTimestamp(report);return time?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time)):'날짜 확인 필요';}
// Match the detailed-report service's source identity: retain the latest snapshot
// of each source rather than adding repeated runs to the same totals.
export function archiveSourceKey(row){return row.tool+'|'+(row.provider||'')+(row.tool==='influencer-candidate'?'|'+(row.searchPlan?.platform||row.rows?.[0]?.platform||'YouTube'):'')+(row.creativeVideoAnalysis?'|'+row.creativeVideoAnalysis.sourceKey:'')+(row.adImport?'|'+(row.platformName||''):'')+(['ad-library','content-reference'].includes(row.tool)?'|'+row.query+'|'+row.country:'');}
export function integratedArchiveRows(reports,weekly=[]){
 const rows=archiveRows(reports,weekly),groups=new Map(),projects=[...new Set(rows.filter(r=>r.projectId).map(r=>r.projectId))];
 for(const row of rows){
  if(row.kind!=='weekly'&&row.status!=='ready')continue;
  const linked=rows.find(r=>row.sourceReportIds?.includes(r.id)&&r.projectId);
  const projectId=row.projectId||linked?.projectId||(projects.length===1?projects[0]:null);
  const date=archiveDate(row),key=date+'|'+(projectId||'unlinked:'+row.id);
  if(!groups.has(key))groups.set(key,{key,date,projectId,title:date+' 통합보고서',sources:[],published:[],createdAt:archiveTimestamp(row)});
  const group=groups.get(key);(row.kind==='weekly'?group.published:group.sources).push(row);
 }
 return [...groups.values()].map(group=>{
  const seen=new Set();group.sources=group.sources.filter(row=>{const key=archiveSourceKey(row);if(seen.has(key))return false;seen.add(key);return true;});
  group.sections=archiveCategories.map(([id])=>id).filter(id=>group.sources.some(row=>row.category===id));
  return group;
 }).sort((a,b)=>b.createdAt-a.createdAt||a.key.localeCompare(b.key));
}
export function filterArchiveRows(rows,{category='all',search=''}={}){const term=search.trim().toLocaleLowerCase();return rows.filter(row=>(category==='all'||row.category===category)&&(!term||[row.title,archiveSummary(row),row.provider,row.id].some(value=>String(value||'').toLocaleLowerCase().includes(term))));}
export async function readArchivePage({sdk,db,workspaceId,name,cursor,initial,pageSize=30}){
 const constraints=name==='reports'?[sdk.orderBy('createdAt','desc')]:[sdk.where('status','==','published')];
 if(cursor)constraints.push(sdk.startAfter(cursor));constraints.push(sdk.limit(pageSize));
 const snapshot=initial||await sdk.getDocs(sdk.query(sdk.collection(db,'workspaces',workspaceId,name),...constraints));
 return {rows:snapshot.docs.map(doc=>({id:doc.id,...doc.data()})),cursor:snapshot.docs.at(-1)||cursor,done:snapshot.docs.length<(initial?50:pageSize)};
}
