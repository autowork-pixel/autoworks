import {ApiError} from './domain.mjs';
const fail=message=>new ApiError('PROVIDER_INVALID_RESPONSE','네이버 키워드 성과: '+message,502);
const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
const metric=value=>{if(value==null||value==='')return null;const n=Number(value);if(!Number.isFinite(n)||n<0)throw fail('수치를 확인할 수 없습니다.');return n;};
export async function fetchNaverKeywordStats({input,campaigns,read,sleep}){
 const supported=campaigns.filter(c=>c.campaignTp==='WEB_SITE'),catalog=new Map();
 for(const campaign of supported){
  const groupUrl=new URL('https://api.searchad.naver.com/ncc/adgroups');groupUrl.searchParams.set('nccCampaignId',campaign.nccCampaignId);
  await sleep(300);const groups=await read(groupUrl,'/ncc/adgroups');
  if(!Array.isArray(groups)||groups.length>300)throw fail('광고그룹 목록이 올바르지 않습니다.');
  for(const group of groups){
   if(!id(group.nccAdgroupId)||group.nccCampaignId!==campaign.nccCampaignId)throw fail('광고그룹 범위가 일치하지 않습니다.');
   const url=new URL('https://api.searchad.naver.com/ncc/keywords');url.searchParams.set('nccAdgroupId',group.nccAdgroupId);
   await sleep(300);const keywords=await read(url,'/ncc/keywords');
   if(!Array.isArray(keywords))throw fail('키워드 목록이 올바르지 않습니다.');
   for(const keyword of keywords){if(!id(keyword.nccKeywordId)||typeof keyword.keyword!=='string'||!keyword.keyword||keyword.nccAdgroupId!==group.nccAdgroupId)throw fail('키워드 ID와 광고그룹이 일치하지 않습니다.');catalog.set(keyword.nccKeywordId,{keyword:keyword.keyword,campaign:campaign.name,campaignId:campaign.nccCampaignId,group:group.name,adGroupId:group.nccAdgroupId});}
   if(catalog.size>10000)throw fail('키워드가 10,000개를 넘습니다.');
  }
 }
 const days=(Date.parse(input.until)-Date.parse(input.since))/86400000+1,previousUntil=new Date(Date.parse(input.since)-86400000).toISOString().slice(0,10),previousSince=new Date(Date.parse(input.since)-days*86400000).toISOString().slice(0,10);
 const fields=['impCnt','clkCnt','salesAmt','ccnt','convAmt','purchaseCcnt','purchaseConvAmt'],rows=[],previousRows=[],ids=[...catalog.keys()],coverage=[];
 for(const [since,until,target]of [[input.since,input.until,rows],[previousSince,previousUntil,previousRows]]){
  let returned=0;
  for(let start=0;start<ids.length;start+=50){
   const batch=ids.slice(start,start+50),url=new URL('https://api.searchad.naver.com/stats');url.searchParams.set('ids',batch.join(','));url.searchParams.set('fields',JSON.stringify(fields));url.searchParams.set('timeRange',JSON.stringify({since,until}));url.searchParams.set('timeIncrement','allDays');
   await sleep(300);const payload=await read(url,'/stats'),seen=new Set();if(!Array.isArray(payload?.data))throw fail('기간 성과 응답이 올바르지 않습니다.');
   for(const stat of payload.data){if(!batch.includes(stat.id)||seen.has(stat.id))throw fail('요청하지 않은 키워드 성과가 섞였습니다.');seen.add(stat.id);returned++;
    const row={...catalog.get(stat.id),keywordId:stat.id,platform:'naver-searchad',accountId:String(input.accountId),currency:'KRW',since,until,adType:'WEB_SITE',granularity:'registered-keyword',attributionWindow:'네이버 전체 전환 · 구매 전용 아님',conversionEventType:'전체 전환 · 구매 전용 아님',impressions:metric(stat.impCnt),clicks:metric(stat.clkCnt),cost:metric(stat.salesAmt),conversions:metric(stat.ccnt),revenue:metric(stat.convAmt),purchaseConversions:metric(stat.purchaseCcnt),purchaseRevenue:metric(stat.purchaseConvAmt)};
    if(['impressions','clicks','cost','conversions','revenue'].some(k=>row[k]==null))throw fail('필수 전환·매출 지표가 누락됐습니다.');target.push(row);
   }
  }
  coverage.push({since,until,requested:ids.length,returned,status:returned===ids.length?'complete':'partial'});
 }
 return{rows,previousRows,coverage,since:input.since,until:input.until,kind:'registered-keyword',source:'api',accountId:String(input.accountId)};
}
