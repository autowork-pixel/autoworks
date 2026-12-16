import {marketTerms} from './market-discovery.mjs';
// Deterministic analysis shared by generated reports and server execution.
const baseMetrics = ["impressions", "clicks", "cost", "conversions", "revenue"];
export function divide(numerator, denominator, scale = 1) {
  return numerator == null || denominator == null || denominator <= 0 ? null : numerator / denominator * scale;
}
export function aggregateMetrics(rows) {
  const result = {};
  const coverage = {};
  for (const key of baseMetrics) {
    const observed = rows.filter(row => Number.isFinite(row[key]) && row[key] >= 0);
    result[key] = observed.length ? observed.reduce((sum, row) => sum + row[key], 0) : null;
    coverage[key] = { observed: observed.length, total: rows.length, complete: observed.length === rows.length && rows.length > 0 };
  }
  result.ctr = coverage.clicks.complete && coverage.impressions.complete ? divide(result.clicks, result.impressions, 100) : null;
  result.cpc = coverage.cost.complete && coverage.clicks.complete ? divide(result.cost, result.clicks) : null;
  result.cpm = coverage.cost.complete && coverage.impressions.complete ? divide(result.cost, result.impressions, 1000) : null;
  result.cvr = coverage.conversions.complete && coverage.clicks.complete ? divide(result.conversions, result.clicks, 100) : null;
  result.cpa = coverage.cost.complete && coverage.conversions.complete ? divide(result.cost, result.conversions) : null;
  result.roas = coverage.cost.complete && coverage.revenue.complete ? divide(result.revenue, result.cost, 100) : null;
  result.unmeasuredCost = rows.filter(row => row.revenue == null || row.conversions == null).reduce((sum, row) => sum + (row.cost || 0), 0);
  result.coverage = coverage;
  return result;
}
function groupBy(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const label = key(row);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(row);
  }
  return [...groups].map(([key, items]) => ({ key, rows: items, metrics: aggregateMetrics(items) }));
}
export function analyzeDisplay(rows) {
  const partitions = groupBy(rows, row => JSON.stringify([row.platform || "미지정", row.currency || "통화 미확인", row.attributionWindow || "기여기간 미확인",row.accountId || "계정 미확인",row.conversionEventType || "전환 정의 미확인"]));
  function hierarchy(items, level = 0) {
    const fields = ["accountId", "campaignId", "adGroupId", "adId", "date"];
    if (level === fields.length) return [];
    const field = fields[level];
    return groupBy(items, row => row[field] || "미분류").map(group => ({
      level: field, id: group.key, label: group.rows[0][field.replace("Id", "Name")] || group.key,
      metrics: group.metrics, children: hierarchy(group.rows, level + 1)
    }));
  }
  return { schemaVersion: 1, scope: "provider-currency-attribution", partitions: partitions.map(partition => ({
    basis: JSON.parse(partition.key), metrics: partition.metrics, hierarchy: hierarchy(partition.rows),
    daily: groupBy(partition.rows, row => row.date || "날짜 미확인").sort((a, b) => a.key.localeCompare(b.key)).map(({ key, metrics }) => ({ date: key, ...metrics })),
    warnings: [
      ...(partition.rows.some(row => !row.adId) ? ["소재 식별자가 없는 행이 있어 소재별 분석 범위가 제한됩니다."] : []),
      ...(partition.metrics.unmeasuredCost > 0 ? ["매출·구매 미측정 비용이 포함됩니다. 누락 지표를 0으로 계산하지 않습니다."] : []),
      ...(partition.rows.some(row => !row.currency || !row.attributionWindow) ? ["통화 또는 기여기간을 확인해야 다른 결과와 비교할 수 있습니다."] : [])
    ]
  })) };
}
export function analyzeSearch(rows, policy = {}) {
  const limits = { minimumClicks: 20, minimumConversions: 3, targetCpa: null, targetRoas: null, ...policy };
  const normalized = rows.map(row => ({ ...row, impressions: row.impressions ?? row.impr ?? null, clicks: row.clicks ?? row.click ?? null, cost: row.cost ?? null, conversions: row.conversions ?? row.conv ?? null, revenue: row.revenue ?? null }));
  const keywords = groupBy(normalized, row => JSON.stringify([row.campaign || "미분류", row.group || "", row.keyword || row.name || "검색어 미제공"])).map(item => {
    const [campaign, group, keyword] = JSON.parse(item.key), metrics = item.metrics;
    let decision = "관찰", reason = "목표 기준 또는 표본이 충분하지 않습니다.";
    if (metrics.cost === 0 || metrics.cost == null) { decision = "집계 확인"; reason = "비용이 없거나 미집계여서 ROAS로 확대 여부를 판단할 수 없습니다."; }
    else if (!metrics.coverage.cost.complete) { decision = "집계 확인"; reason = "일부 비용 원본이 누락돼 전체 효율을 판정할 수 없습니다."; }
    else if (!metrics.coverage.conversions.complete) { decision = "집계 확인"; reason = "구매 전환 데이터가 누락돼 있습니다."; }
    else if (!metrics.coverage.clicks.complete) { decision = "집계 확인"; reason = "클릭 원본이 누락돼 표본과 효율을 판단할 수 없습니다."; }
    else if (metrics.clicks < limits.minimumClicks) { decision = "표본 부족"; reason = "클릭 " + limits.minimumClicks + "회 미만으로 성급한 중단·확대를 피합니다."; }
    else if (limits.targetCpa != null && limits.targetRoas != null && metrics.cpa != null && metrics.roas != null && (metrics.cpa <= limits.targetCpa) !== (metrics.roas >= limits.targetRoas)) { decision = "목표 상충"; reason = "구매당 비용과 ROAS 목표의 결과가 다릅니다. 한 지표만으로 확대하지 않습니다."; }
    else if (metrics.conversions === 0 && limits.targetCpa != null && metrics.cost >= limits.targetCpa) { decision = "우선 점검"; reason = "목표 구매당 비용 이상 지출했지만 구매가 없습니다. 검색 의도와 추적을 확인하세요."; }
    else if (metrics.conversions >= limits.minimumConversions && (limits.targetRoas != null || limits.targetCpa != null) && (limits.targetRoas == null || metrics.roas != null && metrics.roas >= limits.targetRoas) && (limits.targetCpa == null || metrics.cpa != null && metrics.cpa <= limits.targetCpa)) { decision = "확대 검토"; reason = "최소 구매 표본과 설정 목표를 충족했습니다. 예산·전환 지연을 확인한 후 테스트하세요."; }
    else if (limits.targetCpa != null && metrics.cpa != null && metrics.cpa > limits.targetCpa) { decision = "개선 검토"; reason = "구매당 비용이 설정 목표를 초과했습니다."; }
    return { campaign, group, keyword, ...metrics, decision, reason };
  });
  return { schemaVersion: 1, policy: limits, total: aggregateMetrics(normalized),
    campaigns: groupBy(normalized, row => row.campaign || "미분류").map(({ key, metrics }) => ({ campaign: key, ...metrics })),
    keywords, priorities: keywords.filter(row => ["우선 점검", "개선 검토"].includes(row.decision)).sort((a,b) => b.cost-a.cost),
    expansion: keywords.filter(row => row.decision === "확대 검토").sort((a,b) => (b.revenue || 0)-(a.revenue || 0)),
    warnings: limits.targetCpa == null && limits.targetRoas == null ? ["목표 CPA·ROAS 미설정으로 낭비·확대 대상을 단정하지 않습니다."] : [] };
}
export function analyzeVisibility(measurements) {
  const rows = measurements.map(measurement => {
    const slots = (measurement.slots || []).filter(slot => slot.id && slot.surface);
    const unique = [...new Map(slots.map(slot => [slot.surface + "|" + slot.id, slot])).values()];
    const owned = unique.filter(slot => slot.owned === true).length;
    const organic = unique.filter(slot => slot.owned === true && slot.ad === false).length;
    const organicSlots = unique.filter(slot => slot.ad === false).length;
    const fitness = Number.isFinite(measurement.fitness) ? measurement.fitness : null;
    const volume = Number.isFinite(measurement.monthlyVolume) ? measurement.monthlyVolume : null;
    const validFitness = fitness != null && typeof measurement.fitnessReason === "string" && measurement.fitnessReason.trim();
    const recommendation = !validFitness || volume == null ? "근거 보완" : fitness < 40 ? "재검토" : fitness >= 70 && volume >= 1000 ? "핵심 공략" : fitness >= 70 ? "저검색 핵심" : "탐색";
    const surfaces = groupBy(unique, slot => slot.surface).map(group => ({
      surface: group.key, totalSlots: group.rows.length,
      ownedSlots: group.rows.filter(slot => slot.owned === true).length,
      share: divide(group.rows.filter(slot => slot.owned === true).length, group.rows.length, 100)
    }));
    return { ...measurement, surfaces, totalSlots: unique.length, ownedSlots: owned, organicOwnedSlots: organic,
      share: divide(owned, unique.length, 100), organicShare: divide(organic, unique.length, 100),
      organicOnlyShare: divide(organic, organicSlots, 100), slots: unique, recommendation,
      quadrant: !validFitness || volume == null ? null : (volume >= 1000 ? "고검색" : "저검색") + "·" + (fitness >= 70 ? "고적합" : "저적합") };
  });
  const totalSlots = rows.reduce((sum,row)=>sum+row.totalSlots,0), ownedSlots = rows.reduce((sum,row)=>sum+row.ownedSlots,0);
  return { schemaVersion:1, scope:"observed-search-surface", rows, totalSlots, ownedSlots, share:divide(ownedSlots,totalSlots,100),
    organicShare:divide(rows.reduce((sum,row)=>sum+row.organicOwnedSlots,0),totalSlots,100),
    thresholds:{volume:1000,fitness:70,description:"초기 분석 기준 · 운영 설정으로 변경 가능"},
    warning:"측정된 영역의 슬롯 점유입니다. 전체 네이버 트래픽 점유율과 구분합니다." };
}
export function rankCandidates(rows, { brand, keywords = [], contextKeywords = [], subscriberMin = 0, subscriberMax = Infinity }) {
  const unique = new Map();
  for (const row of rows) {
    const url = row.channelUrl || row.url;
    if (!url || !["YouTube","Instagram","X","Threads"].includes(row.platform)) continue;
    let parsed; try { parsed = new URL(url); } catch { continue; }
    const hosts = { YouTube:["youtube.com","www.youtube.com"], Instagram:["instagram.com","www.instagram.com"], X:["x.com","www.x.com","twitter.com","www.twitter.com"], Threads:["threads.net","www.threads.net","threads.com","www.threads.com"] };
    if (parsed.protocol !== "https:" || !hosts[row.platform].includes(parsed.hostname)) continue;
    parsed.search=""; parsed.hash="";
    const key = row.platform + "|" + (row.platform==="YouTube"&&parsed.pathname.startsWith("/channel/")?parsed.pathname:parsed.href.replace(/\/$/,"").toLowerCase());
    const followers = row.subscriberCount ?? row.followers ?? null;
    if (followers != null && (followers < subscriberMin || followers > subscriberMax)) continue;
    const evidence = [row.description || "", ...(row.recentPosts || []).map(post=>post.caption || post.title || "")].join(" ").toLowerCase();
    const terms=marketTerms({brand,keywords,contextKeywords});
    const matched = terms.filter(keyword=>evidence.includes(keyword.toLowerCase()));
    const relevance = terms.length ? matched.length / terms.length : 0;
    const candidate = { ...row, channelUrl:parsed.href, brand, selectedKeywords:keywords, matchedKeywords:matched, relevance,
      selectionReason:row.collaborationDecision&&row.selectionReason?row.selectionReason:matched.length ? "공개 소개·최근 게시물에서 " + matched.join(", ") + " 확인" : "선택 키워드와의 직접 연결 근거 추가 확인",
      contactStatus:row.contactStatus || "공개 연락 방법 확인 필요", costStatus:"협업 비용 미확인",
      collectionStatus:row.capturedAt ? "수집됨" : "수집 시각 미확인" };
    if (!unique.has(key) || candidate.relevance > unique.get(key).relevance) unique.set(key,candidate);
  }
  const stage={"우선 검토":0,"추가 확인":1,"관련성 확인":2,"반응 확인":3,"제외 검토":4};
  return [...unique.values()].sort((a,b)=>(stage[a.collaborationDecision]??1)-(stage[b.collaborationDecision]??1)||(b.performanceScore||0)-(a.performanceScore||0)||b.relevance-a.relevance || (b.subscriberCount || b.followers || 0)-(a.subscriberCount || a.followers || 0));
}
export function weeklySearchSeries(rows) {
  const byGroup = groupBy(rows, row => JSON.stringify([row.brand,row.basis,row.unit,row.source]));
  return byGroup.map(group=>{
    const unique=new Map();
    for(const row of group.rows) {
      if(!/^\d{4}-\d{2}-\d{2}$/.test(row.date || "")) throw new Error("Invalid daily date");
      const key=row.date;
      if(unique.has(key)) throw new Error("Duplicate brand daily observation");
      unique.set(key,row);
    }
    const weeks=new Map();
    for(const row of unique.values()) {
      const day=new Date(row.date+"T00:00:00Z");
      if(day.toISOString().slice(0,10)!==row.date) throw new Error("Invalid daily date");
      day.setUTCDate(day.getUTCDate()-((day.getUTCDay()+6)%7));
      const monday=day.toISOString().slice(0,10);
      if(!weeks.has(monday))weeks.set(monday,[]);
      weeks.get(monday).push(row);
    }
    const [brand,basis,unit,source]=JSON.parse(group.key);
    return {brand,basis,unit,source,weeks:[...weeks].sort(([a],[b])=>a.localeCompare(b)).map(([week,items])=>({
      week, observedDays:items.filter(row=>Number.isFinite(row.value)).length,
      value:items.length===7 && items.every(row=>Number.isFinite(row.value)) ? items.reduce((n,row)=>n+row.value,0) : null
    }))};
  });
}
