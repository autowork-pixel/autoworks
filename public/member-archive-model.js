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
export function filterArchiveRows(rows,{category='all',search=''}={}){const term=search.trim().toLocaleLowerCase();return rows.filter(row=>(category==='all'||row.category===category)&&(!term||[row.title,archiveSummary(row),row.provider,row.id].some(value=>String(value||'').toLocaleLowerCase().includes(term))));}
export async function readArchivePage({sdk,db,workspaceId,name,cursor,initial,pageSize=30}){
 const constraints=name==='reports'?[sdk.orderBy('createdAt','desc')]:[sdk.where('status','==','published')];
 if(cursor)constraints.push(sdk.startAfter(cursor));constraints.push(sdk.limit(pageSize));
 const snapshot=initial||await sdk.getDocs(sdk.query(sdk.collection(db,'workspaces',workspaceId,name),...constraints));
 return {rows:snapshot.docs.map(doc=>({id:doc.id,...doc.data()})),cursor:snapshot.docs.at(-1)||cursor,done:snapshot.docs.length<(initial?50:pageSize)};
}
