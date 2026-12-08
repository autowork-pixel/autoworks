import { adCreativeKey, adPeerScope } from "./ad-report-scope.mjs";
import { aggregateMetrics, analyzeSearch, analyzeVisibility, divide, rankCandidates, weeklySearchSeries } from "./report-intelligence.mjs";

const number = value => Number(value).toLocaleString("ko-KR", { maximumFractionDigits: 1 });

export function buildPlainRecommendations(model) {
  const recommendations = [];
  const displayGroups = new Map();
  for (const row of model.displayRows || []) {
    const key = adCreativeKey(row);
    if (!displayGroups.has(key)) displayGroups.set(key, []);
    displayGroups.get(key).push(row);
  }
  const peerTotals=new Map();
  for(const items of displayGroups.values()){const key=adPeerScope(items[0]);if(!peerTotals.has(key))peerTotals.set(key,[]);peerTotals.get(key).push(...items);}
  for(const [key,items] of peerTotals)peerTotals.set(key,aggregateMetrics(items));
  for (const rows of displayGroups.values()) {
    const first = rows[0];
    const starts = rows.reduce((sum, row) => sum + (Number.isFinite(row.videoStarts) ? row.videoStarts : 0), 0);
    const observed = rows.every(row => Number.isFinite(row.videoStarts) && Number.isFinite(row.video3sViews));
    const threeSecond = rows.reduce((sum, row) => sum + (row.video3sViews || 0), 0);
    const retention = observed ? divide(threeSecond, starts, 100) : null;
    if (observed && !rows.some(row=>row.learningStatus==="LEARNING") && starts >= (model.displayPolicy?.minimumVideoStarts??100) && threeSecond <= starts && retention != null && retention < (model.displayPolicy?.hookLow??25)) {
      recommendations.push({section:"display",area:"디스플레이 광고",target:first.adName || first.adId || "소재",sourceKey:adCreativeKey(first),problem:"영상 시작 100회 중 3초까지 본 사람이 "+number(retention)+"명 정도예요.",action:"이 소재의 첫 3초에 제품이나 핵심 장면을 먼저 보여주는 새 버전을 만들어 비교해보세요.",evidence:"영상 시작 "+number(starts)+"회 · 3초 시청 "+number(threeSecond)+"회",check:"새 버전의 3초 시청률"});
      continue;
    }
    const metrics = aggregateMetrics(rows);
    const parent=peerTotals.get(adPeerScope(first)),remaining=parent.coverage.impressions.total-rows.length;
    const completeImpressions=remaining>0&&parent.coverage.impressions.observed-metrics.coverage.impressions.observed===remaining;
    const completeClicks=remaining>0&&parent.coverage.clicks.observed-metrics.coverage.clicks.observed===remaining;
    const peerImpressions=completeImpressions?parent.impressions-(metrics.impressions||0):null;
    const peerClicks=completeClicks?parent.clicks-(metrics.clicks||0):null;
    const peerMetrics={impressions:peerImpressions,ctr:divide(peerClicks,peerImpressions,100)};
    if (metrics.impressions >= 1000 && metrics.ctr != null && peerMetrics.impressions >= 1000 && peerMetrics.ctr != null && metrics.ctr < peerMetrics.ctr * .7) {
      recommendations.push({section:"display",area:"디스플레이 광고",target:first.adName || first.adId || "소재",sourceKey:adCreativeKey(first),problem:"같은 광고세트의 다른 소재보다 클릭 비율이 낮아요.",action:"첫 화면의 사진과 한 줄 문구를 바꾼 소재를 하나 더 만들어 비교해보세요.",evidence:"이 소재 클릭률 "+number(metrics.ctr)+"% · 다른 소재 "+number(peerMetrics.ctr)+"%",check:"새 소재의 클릭률"});
    }
  }

  const search = analyzeSearch(model.searchRows || [], model.searchPolicy || {});
  const byGroup = new Map();
  for (const row of search.keywords) {
    const key = [row.campaign, row.group].filter(Boolean).join(" / ") || "검색광고";
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(row);
  }
  for (const [target, rows] of byGroup) {
    const costly = rows.filter(row => row.cost > 0 && row.clicks >= search.policy.minimumClicks && row.coverage.conversions.complete && (row.decision==="우선 점검" || row.decision==="개선 검토"));
    if (!costly.length) continue;
    const row = costly.sort((a,b)=>b.cost-a.cost)[0];
    recommendations.push({section:"search",area:"검색광고",target,problem:"‘"+row.keyword+"’에 "+number(row.cost)+"원을 썼는데 구매 성과가 목표보다 낮아요.",action:"이 검색어의 입찰가를 먼저 10% 낮춰 시험하고, 다음 주 구매 수와 비용을 다시 비교해보세요.",evidence:"클릭 "+number(row.clicks)+"회 · 구매 "+number(row.conversions)+"건 · 구매당 비용 "+(row.cpa==null?"산출 불가":number(row.cpa)+"원"),check:"다음 주 구매 수와 구매당 비용"});
  }

  const visibility = analyzeVisibility(model.visibility || []);
  for (const row of visibility.rows) {
    if (row.recommendation!=="핵심 공략") continue;
    const gap = row.surfaces.filter(surface => surface.totalSlots >= 3 && surface.ownedSlots===0 && /인플루언서|블로그/i.test(surface.surface)).sort((a,b)=>Number(/인플루언서/i.test(b.surface))-Number(/인플루언서/i.test(a.surface)))[0];
    if (!gap) continue;
    const influencer = /인플루언서/i.test(gap.surface);
    recommendations.push({section:"seo",area:"네이버 검색",target:row.keyword,problem:"‘"+row.keyword+"’ 검색 화면의 "+gap.surface+" "+number(gap.totalSlots)+"칸에 우리 브랜드가 보이지 않아요.",action:influencer?"이 검색어를 다루는 인플루언서 블로그 글을 기획하고, 게시 후 같은 화면에서 노출을 다시 확인해보세요.":"이 검색어를 다루는 블로그 글을 추가하고, 게시 후 같은 화면에서 노출을 다시 확인해보세요.",evidence:gap.surface+" 자사 "+number(gap.ownedSlots)+" / 전체 "+number(gap.totalSlots)+"칸 · 월간 검색량 "+number(row.monthlyVolume),check:"같은 검색어·기기·영역의 자사 노출 칸"});
  }
  const candidates=rankCandidates(model.candidates||[],{brand:model.brand,keywords:model.keywords||[]});
  if(candidates.length) {
    const candidate=candidates[0],name=candidate.channelTitle||candidate.name||"첫 번째 후보";
    recommendations.push({section:"influencers",area:"인플루언서 후보",target:name,problem:candidate.matchedKeywords.length?"소개나 최근 글에서 우리 검색어 ‘"+candidate.matchedKeywords.join(", ")+"’가 확인돼요. 하지만 실제 협업 성과는 아직 몰라요.":"팔로워 수는 보이지만 우리 제품과 맞는 글의 근거는 부족해요.",action:candidate.matchedKeywords.length?"최근 게시물 3개를 열어 제품이 자연스럽게 등장할 자리를 확인하고, 연락 가능 여부와 예상 비용을 적어보세요.":"먼저 최근 게시물 3개에서 제품과 맞는 주제가 있는지 확인한 뒤 후보를 남겨보세요.",evidence:"플랫폼 "+candidate.platform+" · 팔로워 "+((candidate.subscriberCount??candidate.followers)==null?"미확인":number(candidate.subscriberCount??candidate.followers)),check:"최근 게시물 적합도·협업 가능 여부"});
  }
  for(const row of model.authenticity||[]) {
    const assessment=row.assessment||{},signals=(assessment.signals||[]).filter(signal=>signal.score>0).sort((a,b)=>b.score-a.score),strongest=signals[0];
    if(!assessment.verdict) continue;
    const concern=Number.isFinite(assessment.score)&&assessment.score>=2 || assessment.verdict!=="진성 소통" || assessment.needsCheck===true;
    recommendations.push({section:"authenticity",area:"계정 진정도",target:row.name||"계정",problem:concern?"이 계정은 반응을 더 확인하고 협업을 결정하는 편이 좋아요.":"현재 수집된 반응에서는 큰 이상 신호가 적어요. 그래도 우리 고객과 맞는지는 따로 봐야 해요.",action:concern?"최근 게시물 3개의 댓글을 직접 읽고, 좋아요·댓글이 실제 제품 질문인지 확인한 뒤 협업을 결정하세요.":"최근 게시물 3개가 우리 제품을 자연스럽게 소개할 수 있는지 보고, 작은 규모로 먼저 시험해보세요.",evidence:"판정 "+assessment.verdict+" · 의심 점수 "+(assessment.score??"미확인")+(strongest?" · 주요 신호: "+strongest.text:""),check:concern?"실제 질문 댓글과 작성자 답글":"콘텐츠 적합도와 시험 협업 반응"});
  }
  for(const series of weeklySearchSeries(model.searchDaily||[])) {
    const lastDate=(model.searchDaily||[]).filter(row=>row.brand===series.brand).map(row=>row.date).sort().at(-1);
    const weeks=series.weeks.filter(week=>{const end=new Date(week.week+"T00:00:00Z");end.setUTCDate(end.getUTCDate()+6);return end.toISOString().slice(0,10)<=lastDate;});
    if(weeks.length<2) continue;
    const previous=weeks.at(-2),current=weeks.at(-1);if(previous.value==null||current.value==null||Date.parse(current.week)-Date.parse(previous.week)!==7*86400000)continue;const change=divide(current.value-previous.value,previous.value,100);
    if(change==null) continue;
    const falling=change<=-10;
    recommendations.push({section:"trends",area:"브랜드 검색량",target:series.brand,problem:falling?"지난 완전 주보다 검색량이 "+number(Math.abs(change))+"% 줄었어요.":"지난 완전 주와 비교해 검색량이 "+(change>=0?number(change)+"% 늘었어요.":number(Math.abs(change))+"% 줄었어요."),action:falling?"지난주에 올린 글과 광고가 줄었는지 날짜별로 확인하고, 반응이 좋았던 주제의 콘텐츠를 다시 시험해보세요.":"이번 주에 올린 콘텐츠와 광고 날짜를 검색량 그래프에 표시해보세요. 어떤 활동 뒤에 관심이 움직였는지 다음 주에도 확인하세요.",evidence:previous.week+" "+number(previous.value)+" → "+current.week+" "+number(current.value)+" ("+series.unit+")",check:"다음 완전 주의 같은 기준 검색량"});
  }
  const reference=(model.referencesContent||[]).filter(row=>Number.isFinite(row.views)).sort((a,b)=>b.views-a.views)[0];
  if(reference) recommendations.push({section:"references",area:"화제 콘텐츠",target:reference.title||"콘텐츠",problem:"참고 콘텐츠 중 이 게시물의 조회수가 높아요. 조회수만으로 우리 제품에도 통할지는 알 수 없어요.",action:"이 콘텐츠의 첫 장면과 설명 방식을 살펴보고, 우리 제품에 맞는 한 가지 장면만 골라 짧은 초안을 만들어보세요.",evidence:"플랫폼 "+(reference.platform||"미확인")+" · 조회 "+number(reference.views)+"회 · 게시 후 "+(reference.days??"미확인")+"일",check:"새 초안의 조회수와 댓글 내용"});
  const productionKeyword=visibility.rows.find(row=>row.recommendation==="핵심 공략" && row.surfaces.some(surface=>/블로그/i.test(surface.surface)&&surface.ownedSlots===0));
  if(productionKeyword && model.isSample) recommendations.push({section:"production",area:"제작 초안",target:productionKeyword.keyword,problem:"이 검색어는 제품과 잘 맞지만 블로그 검색 영역에 우리 글이 없어요.",action:"AI 블로그 스튜디오에서 ‘"+productionKeyword.keyword+"’에 답하는 글 초안을 만들고, 제품 정보와 표현을 검수한 뒤 발행해보세요.",evidence:"월간 검색량 "+number(productionKeyword.monthlyVolume)+" · 블로그 자사 노출 0칸",check:"발행 후 같은 검색어의 블로그 노출 칸"});
  return recommendations;
}
