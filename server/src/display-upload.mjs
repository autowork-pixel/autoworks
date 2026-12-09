import { ApiError } from './domain.mjs';
import { aggregateMetrics } from './report-intelligence.mjs';
const platforms={'meta-ads':'Meta 광고','google-ads':'Google Ads','naver-gfa':'네이버 GFA','kakao-moment':'카카오모먼트','x-ads':'X 광고','danggeun-ads':'당근마켓','other-ads':'기타 매체'};
const fail=message=>{throw new ApiError('INVALID_INPUT',message);};
const text=(v,max=100)=>{if(v==null||v==='')return '';if(typeof v!=='string'||v.length>max||/[\u0000-\u001f\u007f]/.test(v))fail('광고 원본의 이름 형식을 확인해주세요.');return v.trim();};
const metric=v=>{if(v==null||v==='')return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e15)fail('광고 원본 수치는 0 이상의 숫자여야 합니다.');return v;};
const total=rows=>{const m=aggregateMetrics(rows.map(importedDisplayRow));return {impr:m.impressions,click:m.clicks,cost:m.cost,conv:m.coverage.conversions.complete?m.conversions:null,revenue:m.coverage.revenue.complete?m.revenue:null,ctr:m.ctr,cpc:m.cpc,cvr:m.cvr,roas:m.roas};};
export function normalizeDisplayUpload(body) {
  if(!platforms[body.adPlatform])fail('지원하는 광고 매체를 선택해주세요.');
  const platformName=body.adPlatform==='other-ads'?text(body.platformName,60):platforms[body.adPlatform];
  if(!platformName)fail('기타 광고 매체명을 입력해주세요.');
  const raw=body.analysis?.rawRows;
  if(!Array.isArray(raw)||!raw.length||raw.length>10000||raw.length!==body.analysis.rowCount)fail('광고 원본 행 수를 확인해주세요.');
  const rows=raw.map((r,index)=>{
    if(!r||typeof r!=='object'||Array.isArray(r))fail('광고 원본 행 형식을 확인해주세요.');
    const date=text(r.date,10);if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))fail('날짜는 YYYY-MM-DD로 입력해주세요.');
    const currency=text(r.currency,3)||'KRW';if(!/^[A-Z]{3}$/.test(currency))fail('통화는 KRW 같은 세 글자 코드로 입력해주세요.');
    const row={platform:body.adPlatform,platformName,date,currency,accountId:text(r.accountId,128),accountName:text(r.accountName)||platformName+' 업로드',campaign:text(r.campaign)||'미분류',group:text(r.group),name:text(r.keyword||r.name)||'소재 '+(index+1),adId:text(r.adId,128),attributionWindow:text(r.attributionWindow)||'고객 업로드 · 기여 기준 미기록',conversionEventType:text(r.conversionEventType)||'업로드 전환 · 정의 미기록'};
    for(const key of ['impr','click','cost','conv','revenue','videoStarts','video3sViews'])row[key]=metric(r[key]);
    if(row.impr==null||row.click==null||row.cost==null)fail('노출·클릭·비용은 필수입니다.');
    if(row.videoStarts!=null&&row.video3sViews!=null&&row.video3sViews>row.videoStarts)fail('3초 시청 수는 영상 시작 수보다 클 수 없습니다.');
    return row;
  });
  const groups=new Map();for(const row of rows){if(!groups.has(row.campaign))groups.set(row.campaign,[]);groups.get(row.campaign).push(row);}
  return {adPlatform:body.adPlatform,platformName,analysis:{rowCount:rows.length,rawRows:rows,total:total(rows),campaigns:[...groups].map(([name,items])=>({name,...total(items)})).slice(0,20),waste:[],winners:[]}};
}
export function importedDisplayRow(row) {
  return {platform:row.platform==='other-ads'?'other-ads:'+row.platformName:row.platform,platformName:row.platformName,accountId:row.accountId||undefined,accountName:row.accountName,currency:row.currency,date:row.date||undefined,campaignId:row.campaign,campaignName:row.campaign,adGroupId:row.group||undefined,adGroupName:row.group||undefined,adId:row.adId||undefined,adName:row.name,impressions:row.impr,clicks:row.click,cost:row.cost,conversions:row.conv,revenue:row.revenue,videoStarts:row.videoStarts,video3sViews:row.video3sViews,attributionWindow:row.attributionWindow,conversionEventType:row.conversionEventType};
}
