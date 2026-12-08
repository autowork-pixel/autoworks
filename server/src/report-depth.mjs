import { aggregateMetrics, analyzeSearch, analyzeVisibility, divide, rankCandidates, weeklySearchSeries } from './report-intelligence.mjs';
import { adCreativeKey, adCampaignScope, creativeScopeHash } from './ad-report-scope.mjs';

const valid = value => Number.isFinite(value) && value >= 0;
const moneyKeys = ['cost','revenue','conversions','impressions','clicks','roas','cpa','ctr','cpc','cpm','cvr'];
const day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const scope = row => JSON.stringify([row.platform || '',row.accountId || '',row.currency || '',row.attributionWindow || '',row.conversionEventType || '']);
const identity = row => JSON.stringify([scope(row),row.campaignId || row.campaign || '',row.adGroupId || row.group || '',row.adId || row.keyword || '',row.date || '']);
function group(rows,key) { const map=new Map();for(const row of rows){const id=key(row);if(!map.has(id))map.set(id,[]);map.get(id).push(row);}return [...map].map(([key,rows])=>({key,rows})); }
function period(rows) {
  const dates=[...new Set(rows.map(row=>row.date).filter(day))].sort();
  return {since:dates[0]||null,until:dates.at(-1)||null,days:dates.length,span:dates.length?(Date.parse(dates.at(-1))-Date.parse(dates[0]))/86400000+1:0,datedRows:rows.filter(row=>day(row.date)).length};
}
function quality(rows) {
  const total=aggregateMetrics(rows),duplicateRows=rows.length-new Set(rows.map(identity)).size;
  return {rows:rows.length,duplicateRows,missingDates:rows.filter(row=>!day(row.date)).length,
    missingAccount:rows.filter(row=>!row.accountId).length,missingCurrency:rows.filter(row=>!row.currency).length,missingAttribution:rows.filter(row=>!row.attributionWindow).length,
    unclassifiedCampaign:rows.filter(row=>!row.campaignId).length,missingCreative:rows.filter(row=>!row.adId).length,
    zeroCostRevenue:rows.filter(row=>row.cost===0&&row.revenue>0).length,
    missingTrackingCost:total.unmeasuredCost,missingTrackingShare:total.coverage.cost.complete?divide(total.unmeasuredCost,total.cost,100):null,
    measuredZeroConversionCost:rows.filter(row=>row.conversions===0&&valid(row.cost)).reduce((sum,row)=>sum+row.cost,0),
    videoObservedRows:rows.filter(row=>valid(row.videoStarts)&&valid(row.video3sViews)&&row.video3sViews<=row.videoStarts).length,
    invalidVideoRows:rows.filter(row=>valid(row.videoStarts)&&valid(row.video3sViews)&&row.video3sViews>row.videoStarts).length,
    metadata:['status','scheduledStart','scheduledEnd','thumbnailUrl','previewUrl','landingUrl','conversionEventType'].map(field=>({field,observed:rows.filter(row=>row[field]!=null).length,total:rows.length})),coverage:total.coverage};
}
function delta(current,previous) { return current==null||previous==null?{current,previous,delta:null,percent:null}:{current,previous,delta:current-previous,percent:previous>0?(current-previous)/previous*100:null}; }
function pairedComparison(current,previous) {
  const a=period(current),b=period(previous),qa=quality(current),qb=quality(previous);
  let reason=null;
  if(!previous.length)reason='비교할 이전 기간 원본이 연결되지 않았습니다.';
  else if(!current.length||a.datedRows!==current.length||b.datedRows!==previous.length)reason='날짜가 없는 원본이 있어 기간 비교를 보류합니다.';
  else if(qa.duplicateRows||qb.duplicateRows)reason='같은 일자·소재 식별자가 반복되어 중복 여부 확인이 필요합니다.';
  else if(!current[0].accountId||!current[0].currency||!current[0].attributionWindow||!current[0].conversionEventType)reason='계정·통화·기여 기준·구매 이벤트 정의를 모두 확인해야 기간을 비교할 수 있습니다.';
  else if(a.days!==a.span||b.days!==b.span||a.span!==b.span||a.span<7)reason='각각 7일 이상인 같은 길이의 완전한 기간이 필요합니다.';
  else if(Date.parse(a.since)-Date.parse(b.until)!==86400000)reason='서로 인접한 같은 길이의 기간이 아닙니다.';
  const now=aggregateMetrics(current),before=aggregateMetrics(previous);
  if(reason)return {status:'unavailable',reason,current:a,previous:b,metrics:[]};
  return {status:'comparable',reason:null,current:a,previous:b,metrics:moneyKeys.map(key=>({key,...delta(now.coverage[key]&&!now.coverage[key].complete?null:now[key],before.coverage[key]&&!before.coverage[key].complete?null:before[key])})),now,before};
}
function changeDrivers(comparison) {
  if(comparison.status!=='comparable')return {status:'unavailable',reason:comparison.reason,items:[]};
  const {now:a,before:b}=comparison;
  if(!['clicks','conversions','revenue'].every(key=>a.coverage[key].complete&&b.coverage[key].complete)||![a.clicks,b.clicks,a.conversions,b.conversions].every(value=>value>0))return {status:'unavailable',reason:'클릭·구매·매출의 완전한 원본과 양쪽 기간의 양수 분모가 필요합니다.',items:[]};
  const c0=b.clicks,c1=a.clicks,v0=b.conversions/b.clicks,v1=a.conversions/a.clicks,o0=b.revenue/b.conversions,o1=a.revenue/a.conversions;
  return {status:'calculated',reason:'클릭 수 → 클릭당 구매 → 구매당 매출 순서의 수학적 분해입니다. 실제 원인을 증명하지 않습니다.',items:[
    {label:'클릭 수 변화',value:(c1-c0)*v0*o0},
    {label:'클릭당 구매 변화',value:c1*(v1-v0)*o0},
    {label:'구매당 매출 변화',value:c1*v1*(o1-o0)}],total:a.revenue-b.revenue};
}
function decision(metrics,policy,duplicate=false) {
  const targetRoas=valid(policy.targetRoas)&&policy.targetRoas>0?policy.targetRoas:null,targetCpa=valid(policy.targetCpa)&&policy.targetCpa>0?policy.targetCpa:null;
  if(duplicate)return {label:'중복 확인',reason:'원본 중복 여부를 확인하기 전 성과 판정을 보류합니다.'};
  if(metrics.cost===0&&metrics.revenue>0)return {label:'비용 집계 확인',reason:'비용 0원에 매출이 기록되어 ROAS로 평가할 수 없습니다.'};
  if(!metrics.coverage.cost.complete||!metrics.coverage.revenue.complete||!metrics.coverage.conversions.complete)return {label:'측정 보완',reason:'비용·매출·구매 중 누락된 지표가 있습니다.'};
  if(metrics.cost===0)return {label:'집행 확인',reason:'비용이 없는 항목은 확대 대상으로 판단하지 않습니다.'};
  if(metrics.impressions==null||metrics.impressions<(policy.minimumImpressions??1000))return {label:'표본 확보',reason:'노출 표본이 진단 참고 기준에 못 미칩니다.'};
  if(targetRoas==null&&targetCpa==null)return {label:'목표 확인',reason:'목표 ROAS 또는 구매당 비용을 설정해야 성과를 평가할 수 있습니다.'};
  const tests=[...(targetRoas!=null?[metrics.roas!=null&&metrics.roas>=targetRoas]:[]),...(targetCpa!=null?[metrics.cpa!=null&&metrics.cpa<=targetCpa]:[])];
  if(tests.some(Boolean)&&tests.some(value=>!value))return {label:'목표 상충',reason:'ROAS와 구매당 비용 목표의 결과가 다릅니다. 마진·객단가·목표 설정을 함께 확인하세요.'};
  if(tests.every(Boolean))return metrics.conversions>=(policy.minimumConversions??3)?{label:'유지·시험 검토',reason:'설정한 목표와 최소 구매 표본을 충족했습니다. 전환 지연·마진·재고를 확인하고 작은 시험으로 검증하세요.'}:{label:'표본 확보',reason:'목표 수치는 충족했지만 구매 표본이 부족합니다.'};
  return {label:'우선 점검',reason:metrics.conversions===0?'비용은 집행됐지만 구매가 기록되지 않았습니다. 추적·전환 지연·검색 의도를 먼저 확인하세요.':'설정한 목표에 미달합니다. 동일 범위의 소재와 구매 과정을 점검하세요.'};
}

export function analyzeAdDepth(rows=[],previousRows=[],policy={}) {
  return group(rows,scope).map(({key,rows:items})=>{
    const first=items[0],scopedPolicy={...policy,targetCpa:policy.targetCpaCurrency&&policy.targetCpaCurrency!==items[0].currency?null:policy.targetCpa},metrics=aggregateMetrics(items),audit=quality(items),previous=previousRows.filter(row=>scope(row)===key),comparison=pairedComparison(items,previous);
    const campaigns=group(items,row=>row.campaignId||row.campaignName||'미분류').map(({rows:part})=>{
      const current=aggregateMetrics(part),prior=previous.filter(row=>row.campaignId===part[0].campaignId),old=aggregateMetrics(prior);
      return {id:part[0].campaignId,name:part[0].campaignName||part[0].campaignId||'미분류',metrics:current,
        costShare:metrics.coverage.cost.complete&&current.coverage.cost.complete?divide(current.cost,metrics.cost,100):null,revenueShare:metrics.coverage.revenue.complete?divide(current.revenue,metrics.revenue,100):null,
        revenueGap:valid(policy.targetRoas)&&policy.targetRoas>0&&current.roas!=null?Math.max(0,current.cost*policy.targetRoas/100-current.revenue):null,
        change:comparison.status==='comparable'?{cost:delta(current.coverage.cost.complete?current.cost:null,old.coverage.cost.complete?old.cost:null),revenue:delta(current.coverage.revenue.complete?current.revenue:null,old.coverage.revenue.complete?old.revenue:null),entry:!prior.length}:null,
        decision:decision(current,scopedPolicy,audit.duplicateRows>0)};
    }).sort((a,b)=>(b.metrics.cost||0)-(a.metrics.cost||0));
    const creatives=group(items,row=>JSON.stringify([row.campaignId,row.adGroupId,row.adId])).map(({rows:part})=>({id:part[0].adId,name:part[0].adName||part[0].adId||'소재 미제공',campaign:part[0].campaignName||part[0].campaignId,metrics:aggregateMetrics(part)})).sort((a,b)=>(b.metrics.cost||0)-(a.metrics.cost||0));
    const daily=group(items,row=>row.date||'날짜 미제공').sort((a,b)=>a.key.localeCompare(b.key)).map(({key,rows:part})=>({date:key,metrics:aggregateMetrics(part)}));
    return {key,platform:first.platform,accountId:first.accountId,accountName:first.accountName||first.accountId||'계정 미확인',currency:first.currency||'통화 미확인',attributionWindow:first.attributionWindow,conversionEventType:first.conversionEventType,
      period:period(items),metrics,audit,comparison,drivers:changeDrivers(comparison),campaigns,creatives,daily,
      previousOnlyCampaigns:group(previous.filter(row=>!items.some(current=>(current.campaignId||current.campaignName)===(row.campaignId||row.campaignName))),row=>row.campaignId||row.campaignName||'미분류').map(({rows:part})=>({name:part[0].campaignName||part[0].campaignId||'미분류',metrics:aggregateMetrics(part)})),
      concentration:{top3Cost:creatives.slice(0,3).reduce((sum,row)=>sum+(row.metrics.cost||0),0),top3Share:metrics.coverage.cost.complete?divide(creatives.slice(0,3).reduce((sum,row)=>sum+(row.metrics.cost||0),0),metrics.cost,100):null},decision:decision(metrics,scopedPolicy,audit.duplicateRows>0)};
  });
}

export function analyzeSearchDepth(rows=[],policy={}) {
  const analysis=analyzeSearch(rows,policy),total=analysis.total;
  const buckets=['우선 점검','개선 검토','확대 검토','목표 상충','표본 부족','집계 확인','관찰'].map(label=>{
    const matching=analysis.keywords.filter(row=>row.decision===label);
    return {label,count:matching.length,cost:matching.reduce((sum,row)=>sum+(row.cost||0),0),share:total.coverage.cost.complete?divide(matching.reduce((sum,row)=>sum+(row.cost||0),0),total.cost,100):null};
  });
  return {analysis,buckets,zeroCostRevenue:analysis.keywords.filter(row=>row.cost===0&&row.revenue>0),
    noConversion:analysis.keywords.filter(row=>row.coverage.conversions.complete&&row.conversions===0&&row.cost>0).sort((a,b)=>b.cost-a.cost),
    missingTracking:analysis.keywords.filter(row=>!row.coverage.conversions.complete||!row.coverage.revenue.complete),
    intents:group(rows,row=>row.intent||'의도 분류 미제공').map(({key,rows:part})=>({label:key,metrics:aggregateMetrics(part)})),
    top10CostShare:divide([...analysis.keywords].sort((a,b)=>(b.cost||0)-(a.cost||0)).slice(0,10).reduce((sum,row)=>sum+(row.cost||0),0),total.cost,100)};
}

export function analyzeSearchDemand(rows=[],monthly=[],brand) {
  const series=weeklySearchSeries(rows);
  const results=series.map(item=>{
    const lastDate=rows.filter(row=>row.brand===item.brand&&row.basis===item.basis&&row.source===item.source&&row.unit===item.unit).map(row=>row.date).filter(day).sort().at(-1);
    const complete=item.weeks.filter(week=>week.value!=null&&Date.parse(week.week)+6*86400000<=Date.parse(lastDate));
    const current=complete.at(-1),previous=complete.at(-2);
    const contiguous=previous&&current&&Date.parse(current.week)-Date.parse(previous.week)===7*86400000;
    const baseline=complete.filter(week=>current&&Date.parse(week.week)<Date.parse(current.week)&&Date.parse(week.week)>=Date.parse(current.week)-28*86400000);
    const baselineValue=baseline.length===4?baseline.reduce((sum,week)=>sum+week.value,0)/4:null;
    return {...item,current,previous:contiguous?previous:null,change:contiguous?delta(current.value,previous.value):null,baseline:baselineValue,vsBaseline:current&&baselineValue!=null?delta(current.value,baselineValue):null,
      peak:complete.length?[...complete].sort((a,b)=>b.value-a.value)[0]:null,low:complete.length?[...complete].sort((a,b)=>a.value-b.value)[0]:null,
      incomplete:item.weeks.filter(week=>week.value==null).length,completeWeeks:complete.length};
  });
  const own=results.find(row=>row.brand===brand);
  const comparable=own?.current?results.filter(row=>row.basis===own.basis&&row.source===own.source&&row.unit===own.unit&&row.current?.week===own.current.week):[];
  const trackedTotal=comparable.reduce((sum,row)=>sum+row.current.value,0);
  return {series:results,own,monthly:monthly.map(row=>({...row,mobileShare:valid(row.pc)&&valid(row.mobile)?divide(row.mobile,row.pc+row.mobile,100):null})),
    trackedShare:own&&comparable.length>1?divide(own.current.value,trackedTotal,100):null,
    gaps:comparable.filter(row=>row!==own).map(row=>({brand:row.brand,currentGap:row.current.value-own.current.value,
      previousGap:row.previous&&own.previous&&row.previous.week===own.previous.week?row.previous.value-own.previous.value:null}))};
}

export function analyzeVisibilityDepth(measurements=[]) {
  const analysis=analyzeVisibility(measurements),rows=analysis.rows;
  const surfaces=group(rows.flatMap(row=>row.slots.map(slot=>({...slot,keyword:row.keyword}))),row=>row.surface).map(({key,rows:slots})=>({surface:key,total:slots.length,owned:slots.filter(row=>row.owned===true).length,share:divide(slots.filter(row=>row.owned===true).length,slots.length,100)}));
  const competitors=group(rows.flatMap(row=>row.slots.filter(slot=>slot.owned!==true&&typeof slot.brand==='string'&&slot.brand.trim()).map(slot=>({...slot,keyword:row.keyword}))),row=>row.brand).map(({key,rows:slots})=>({brand:key,slots:slots.length,keywords:new Set(slots.map(row=>row.keyword)).size})).sort((a,b)=>b.slots-a.slots);
  return {analysis,surfaces,competitors,keywordMean:rows.some(row=>row.share!=null)?rows.filter(row=>row.share!=null).reduce((sum,row)=>sum+row.share,0)/rows.filter(row=>row.share!=null).length:null,
    opportunities:rows.filter(row=>row.fitness>=70&&typeof row.fitnessReason==='string'&&row.fitnessReason.trim()&&row.monthlyVolume>0&&row.totalSlots>0).map(row=>({...row,opportunity:row.monthlyVolume*(1-row.ownedSlots/row.totalSlots)})).sort((a,b)=>b.opportunity-a.opportunity),
    emptySurfaces:rows.flatMap(row=>row.surfaces.filter(surface=>surface.ownedSlots===0&&surface.totalSlots>0).map(surface=>({keyword:row.keyword,...surface})))};
}

export function analyzeContentDepth(rows=[]) {
  return {rows:rows.map(row=>({...row,averageViewsPerDay:valid(row.views)&&valid(row.days)&&row.days>=1?row.views/row.days:null,
    engagement:valid(row.views)&&row.views>0&&valid(row.likes)&&valid(row.comments)?(row.likes+row.comments)/row.views*100:null,
    commentCoverage:row.commentSignals?Object.entries(row.commentSignals).filter(([,value])=>valid(value)):[]})),
    formats:group(rows,row=>row.platform||'플랫폼 미제공').map(({key,rows:items})=>({platform:key,count:items.length,dated:items.filter(row=>valid(row.days)).length}))};
}

export function analyzeCandidateDepth(rows=[],brand,keywords=[]) {
  return rankCandidates(rows,{brand,keywords}).map(row=>({...row,
    matching:row.matchedKeywords||[],observedPosts:Array.isArray(row.recentPosts)?row.recentPosts.length:null,
    missing:[...(row.avgViews==null?['평균 조회']:[]),...(row.engagementPercent==null?['반응도']:[]),...(!row.recentPosts?.length?['최근 게시물 원본']:[]),...(!(row.email||row.contactEmail)?['공개 이메일']:[]),...(!row.quotedCost?['실제 견적']:[])],
    stage:row.matchedKeywords?.length?'원본 검토':'주제 적합성 확인'}));
}

export function analyzeCreativeFollowUps(rows=[],previousRows=[],policy={}) {
  return group(rows.filter(row=>/\[B-[0-9a-f]+-.+-\d{4}-\d{2}-\d{2}\]/.test(row.adName||'')),adCreativeKey).map(({rows:current})=>{
    const row=current[0],match=/\[(B-([0-9a-f]+)-(.+)-(\d{4}-\d{2}-\d{2}))\]/.exec(row.adName);
    const baseline=previousRows.filter(prior=>prior.adId===match[3]&&adCampaignScope(prior)===adCampaignScope(row));
    const comparison=pairedComparison(current,baseline);
    if(match[2]!==creativeScopeHash(row))return {id:match[1],name:row.adName,currency:row.currency||'통화 미확인',status:'보류',reason:'기획 표식의 계정·캠페인·전환 정의가 현재 원본과 맞지 않습니다.',comparison:null};
    if(baseline.length&&period(baseline).until!==match[4])return {id:match[1],name:row.adName,status:'보류',reason:'기획안의 원본 관찰 종료일과 선택한 이전 원본의 기간이 다릅니다.',comparison:null};
    const video=items=>items.reduce((sum,row)=>sum+(valid(row.videoStarts)?row.videoStarts:0),0)>=(policy.minimumVideoStarts??100)&&items.length&&items.every(r=>valid(r.videoStarts)&&valid(r.video3sViews)&&r.video3sViews<=r.videoStarts)?divide(items.reduce((s,r)=>s+r.video3sViews,0),items.reduce((s,r)=>s+r.videoStarts,0),100):null;
    return {id:match[1],name:row.adName,currency:row.currency||'통화 미확인',parentId:match[3],parentName:baseline[0]?.adName||match[3],platform:row.platform,campaign:row.campaignName||row.campaignId,status:comparison.status==='comparable'?'전후 비교':'보류',reason:comparison.reason,
      comparison,hook:comparison.status==='comparable'?delta(video(current),video(baseline)):null};
  });
}
