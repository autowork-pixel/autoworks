import {ApiError} from './domain.mjs';
export const RECOMMENDATION_WINDOW_DAYS=30;
export const RECOMMENDATION_HISTORY_LIMIT=500;
const platformName=value=>({youtube:'YouTube',instagram:'Instagram',x:'X',twitter:'X'})[String(value||'').toLowerCase()]||null;
export function candidateIdentity(row){
 const platform=platformName(row.platform);if(!platform)return null;
 let urlKey=null,channelUrl=null;
 try{const u=new URL(row.channelUrl||row.url);const allowed={YouTube:['youtube.com','www.youtube.com'],Instagram:['instagram.com','www.instagram.com'],X:['x.com','www.x.com','twitter.com','www.twitter.com']};if(u.protocol!=='https:'||u.username||u.password||u.port||!allowed[platform].includes(u.hostname))return null;
 const path=decodeURIComponent(u.pathname).replace(/\/$/,'');
 if(platform==='YouTube'){const id=path.match(/^\/channel\/([\w-]{1,128})$/)?.[1],handle=path.match(/^\/@([\p{L}\p{N}._-]{1,100})$/u)?.[1];if(id)urlKey='YouTube:id:'+id;else if(handle)urlKey='YouTube:handle:'+handle.toLowerCase();}
 else{const handle=path.match(platform==='Instagram'?/^\/([\w.]{1,30})$/:/^\/(\w{1,15})$/)?.[1];if(handle&&!['p','reel','reels','stories','explore','home','search','intent'].includes(handle.toLowerCase()))urlKey=platform+':handle:'+handle.toLowerCase();}
 if(!urlKey)return null;u.search='';u.hash='';channelUrl=u.href;
 }catch{return null;}
 const id=String(row.platformAccountId||row.channelId||'');
 const valid=platform==='YouTube'?/^[\w-]{1,128}$/.test(id):/^\d{1,40}$/.test(id);
 return {platform,key:valid?platform+':id:'+id:urlKey,urlKey,channelUrl};
}
const stamp=value=>{if(value?.toMillis)return value.toMillis();if(value?.seconds!=null)return Number(value.seconds)*1000;return Date.parse(value||'');};
export function recommendationHistory(reports,{projectId,platform,now=new Date()}){
 const since=now.getTime()-RECOMMENDATION_WINDOW_DAYS*86400000,keys=new Set();let sourceReportCount=0,legacyReportCount=0,platformRunCount=0;
 for(const report of reports){const time=stamp(report.createdAt);if(report.projectId!==projectId||report.tool!=='influencer-candidate'||report.status!=='ready'||!Number.isFinite(time)||time<since||time>now.getTime())continue;
  if((report.searchPlan?.platform||report.rows?.[0]?.platform||'YouTube')===(platform||'YouTube'))platformRunCount++;
  if(report.recommendationHistoryVersion!==1||!Array.isArray(report.recommendedAccounts)){legacyReportCount++;continue;}
  sourceReportCount++;
  for(const item of report.recommendedAccounts.slice(0,10)){const identity=candidateIdentity({platform:item.platform,channelUrl:item.channelUrl,platformAccountId:item.key?.match(/^[^:]+:id:(.+)$/)?.[1]});if(!identity)continue;if(item.key!==identity.key||item.urlKey!==identity.urlKey)continue;keys.add(identity.key);keys.add(identity.urlKey);}
 }
 return {windowDays:RECOMMENDATION_WINDOW_DAYS,since:new Date(since).toISOString(),sourceReportCount,legacyReportCount,platformRunCount,accountKeys:[...keys]};
}
export function excludeRecommended(rows,accountKeys=[]){const seen=new Set(accountKeys),unique=new Set(),kept=[];let excludedCount=0;for(const row of rows){const id=candidateIdentity(row);if(id&&(seen.has(id.key)||seen.has(id.urlKey)||unique.has(id.key)||unique.has(id.urlKey))){excludedCount++;continue;}if(id){unique.add(id.key);unique.add(id.urlKey);}kept.push(row);}return{rows:kept,excludedCount};}
export function recommendedAccounts(rows){return rows.filter(r=>r.recommended!==false&&r.collaborationDecision!=='제외 검토').slice(0,10).map(candidateIdentity).filter(Boolean);}
export function recommendationHistoryQuery(workspace,projectId,now=new Date()){
 return workspace.collection('reports').where('tool','==','influencer-candidate').where('projectId','==',projectId).where('createdAt','>=',new Date(now.getTime()-RECOMMENDATION_WINDOW_DAYS*86400000)).orderBy('createdAt','desc').limit(RECOMMENDATION_HISTORY_LIMIT+1).select('projectId','tool','status','createdAt','searchPlan.platform','recommendationHistoryVersion','recommendedAccounts','recommendedAccountIds');
}
export function historySnapshot(snapshot,options){if(snapshot.docs.length>RECOMMENDATION_HISTORY_LIMIT)throw new ApiError('HISTORY_LIMIT','추천 이력이 많아 중복 여부를 안전하게 확인하지 못했습니다. 잠시 후 다시 시도해주세요.',503);return recommendationHistory(snapshot.docs.map(d=>d.data()),options);}
export async function loadRecommendationHistory({database,workspaceId,uid,projectId,platform,now=new Date()}){
 const workspace=database.doc('workspaces/'+workspaceId),owner=await workspace.get();if(!owner.exists||owner.data().ownerUid!==uid)throw new ApiError('AUTH_REQUIRED','워크스페이스 권한을 확인할 수 없습니다.',403);
 const project=await workspace.collection('projects').doc(projectId).get();if(!project.exists)throw new ApiError('INVALID_INPUT','프로젝트를 찾을 수 없습니다.',404);
 return historySnapshot(await recommendationHistoryQuery(workspace,projectId,now).get(),{projectId,platform,now});
}
