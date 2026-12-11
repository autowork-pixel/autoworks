import { analyzeAdDepth, analyzeSearchDepth } from "./report-depth.mjs";
import { analyzeCreativeLearning } from './creative-learning.mjs';

export const REPORT_SECTION_ORDER = ['trends','display','seo','creative','influencers','search','authenticity','mentions','references','production'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = value => Number(value).toLocaleString('ko-KR',{maximumFractionDigits:1});

function takeaway(id, model, recommendations) {
  const missing = {problem:'아직 이 분석의 결론을 낼 자료가 부족해요.',action:'분석 원본과 집계 기간을 연결한 뒤 다시 확인하세요.'};
  if(model.availability?.[id] === false) return missing;
  const advice = recommendations.filter(row => row.section === id);
  if(id==='influencers') {
    const rows=model.candidates||[],ready=rows.filter(r=>r.collaborationDecision==='우선 검토');
    if(!rows.length&&model.candidateRecommendationHistory)return {problem:'이번 탐색에서 새로 추천할 계정을 확보하지 못했어요.',action:'최근 90일 추천된 '+(model.candidateRecommendationHistory.excludedCount||0)+'명을 제외했어요. 이전 계정으로 채우지 않고 다음 파생 검색어로 탐색해보세요.'};
    return {problem:ready.length?'브랜드와 관련된 콘텐츠를 만들고 반응도 확인된 '+ready.length+'명부터 살펴보세요.':'최근 콘텐츠와 실제 댓글을 보고 협업할 계정을 골라보세요.',action:'추천 이유와 진정성 근거를 함께 확인하세요. 제품을 쓰는 장면이 자연스러운 계정부터 공개된 연락처로 비용과 일정을 확인해보세요.'};
  }
  if(id==='display') {
    const scopes=analyzeAdDepth(model.displayRows||[],model.previousDisplayRows||[],model.displayPolicy||{}).sort((a,b)=>(b.metrics.cost||0)-(a.metrics.cost||0));
    const duplicate=scopes.find(row=>row.audit.duplicateRows>0);
    if(duplicate)return {target:duplicate.accountName,problem:'같은 날짜·소재 식별자가 반복된 원본 '+duplicate.audit.duplicateRows+'행이 있어요.',action:'원본의 중복·분할 집계 여부를 먼저 확인하세요. 확인 전에는 합계와 효율로 예산 결정을 내리지 마세요.'};
    const zero=scopes.find(row=>row.audit.zeroCostRevenue>0);
    if(zero)return {target:zero.accountName,problem:'비용 0원인데 매출이 기록된 원본 '+zero.audit.zeroCostRevenue+'행이 있어요.',action:'비용이 다른 계정·과금 체계에 기록됐는지 확인하세요. 이 수치를 무한 ROAS나 확대 근거로 쓰지 마세요.'};
    const gap=scopes.find(row=>row.audit.missingTrackingCost>0);
    if(gap)return {target:gap.accountName,problem:'집행 비용 중 '+number(gap.audit.missingTrackingCost)+' '+(gap.currency||'통화 미확인')+'의 구매 또는 매출 원본이 빠져 있어요.',action:'추적 공백을 0원 매출이나 광고 실패로 읽지 마세요. 구매 이벤트·기여 기준·랜딩 추적을 보완하고, 확인된 소재 성과는 아래에서 따로 읽으세요.'};
    const conflict=scopes.find(row=>row.decision.label==='목표 상충');
    if(conflict)return {target:conflict.accountName,problem:'ROAS와 구매당 비용 목표가 서로 다른 결론을 내고 있어요.',action:conflict.decision.reason};
  }
  if(id==='search') {
    const search=analyzeSearchDepth(model.searchRows||[],model.searchPolicy||{});
    if(search.zeroCostRevenue.length)return {problem:'비용 0원에 매출이 기록된 검색어 '+search.zeroCostRevenue.length+'개가 있어요.',action:'브랜드검색 과금 방식과 비용 누락을 먼저 확인하세요. 해당 검색어는 ROAS로 확대하지 말고 나머지 검색어를 별도로 검토하세요.'};
    const conflicts=search.analysis.keywords.filter(row=>row.decision==='목표 상충');
    if(conflicts.length)return {problem:'ROAS와 구매당 비용 목표의 판정이 다른 검색어 '+conflicts.length+'개가 있어요.',action:'제품 마진과 객단가를 기준으로 목표를 정리하세요. 한 지표만 통과했다고 입찰가나 예산을 늘리지 마세요.'};
    if(!advice.length&&search.analysis.expansion.length)return {problem:'설정 목표와 최소 구매 표본을 충족한 검색어 '+search.analysis.expansion.length+'개를 확인했어요.',action:'전환 지연·검색 의도·상품 재고를 확인한 뒤 작은 범위에서 확대 시험을 하고 같은 기간의 구매당 비용을 다시 비교하세요.'};
  }
  if(['display','production'].includes(id)) {
    const learning = analyzeCreativeLearning(model.displayRows || [],model.displayPolicy || {});
    if(id === 'production') {
      const brief = learning.briefs[0];
      return brief ? {target:brief.source.name,problem:'개선 근거가 있는 새 콘텐츠 기획안 '+learning.briefs.length+'개를 준비했어요.',action:brief.hypothesis+' 아래 기획안의 장면 구성과 제품 표현을 검수하고 시험 제작하세요.'} : {problem:'지금은 새 소재 제작을 권할 비교 근거가 부족해요.',action:'같은 계정·캠페인의 소재 성과와 제품 정보를 먼저 확보하세요. 아래 진단에서 소재 수정이 먼저인지 확인하세요.'};
    }
    const creative = learning.creatives.find(row => row.decision === '개선 검토') || learning.creatives.find(row => row.learning) || learning.creatives[0];
    if(!creative) return missing;

    if(creative.decision === '개선 검토') return {target:creative.name,problem:'광고비 대비 매출이 '+number(creative.metrics.roas)+'%로 설정한 목표 '+number(model.displayPolicy.targetRoas)+'%에 못 미쳐요.',action:'이 소재의 구매당 비용과 제품 마진을 먼저 비교하세요. 아래 소재별 반응에서 첫 장면과 클릭률을 확인하고 수정안을 시험하세요.'};
    return {target:creative.name,problem:creative.decision === '목표 충족'?'설정한 ROAS 목표를 충족한 소재가 있어요.':creative.decision+' 상태라 성과를 더 확인해야 해요.',action:creative.decision === '목표 충족'?'같은 조건의 다른 소재와 구매당 비용을 비교하세요. 바로 예산을 늘리기 전에 다음 기간에도 성과가 유지되는지 확인하세요.':'목표 ROAS, 전환 추적과 집계 기간을 확인한 뒤 구매 성과를 다시 비교하세요.'};
  }
  if(id === 'mentions') {
    const result = model.mentions, known = Object.keys(result?.sources || {}).filter(key => result.sources[key] === '수집됨' && Number.isFinite(result.counts?.[key]));
    if(!known.length) return missing;
    const total = known.reduce((sum,key) => sum + result.counts[key],0);
    return {problem:known.length+'개 채널의 공개 검색 결과에서 브랜드 언급 '+number(total)+'건을 확인했어요.',action:'원본 글에서 제품 질문·구매 관심·고객 불편을 나눠보세요. 반복되는 질문부터 다음 콘텐츠에 반영하세요.'};
  }
  if(id === 'creative' || id === 'adtrends') {
    const rows = model.adLibraryRows || [], videos = rows.length&&rows.every(row=>row.referenceOnly===true)?[]:(model.referencesContent || []).filter(row => ["YouTube","Instagram"].includes(row.platform));
    if(!rows.length&&!videos.length)return {problem:'다음 소재에 참고할 광고 사례를 모아보세요.',action:'우리 제품과 비슷한 카테고리의 광고 원본을 연결하면 표현 방식과 새 소재 아이디어를 정리해드려요.'};
    const subjects=[rows.length?(rows.every(row=>row.referenceOnly===true)?'뷰티 광고 ':'광고 ')+rows.length+'개':'',videos.length?'참고 콘텐츠 '+videos.length+'개':''].filter(Boolean);
    const text=rows.map(row=>[row.format,row.title,row.hook,row.observation].filter(Boolean).join(' ')).join(' ');
    const angles=[/고민|불편/.test(text)?'고객의 고민':null,/사은품|증정/.test(text)?'사은품':null,/가격 비교|비용 비교/.test(text)?'가격 비교':null].filter(Boolean);
    return {problem:subjects.join('와 ')+'에서 다음 소재에 참고할 표현을 찾아봤어요.',action:angles.length?(angles.length>1?angles.slice(0,-1).join(', ')+' 및 '+angles.at(-1):angles[0])+'를 강조한 사례가 있어요. 우리 제품의 구매 이유가 가장 잘 드러나는 방식 하나를 골라 새 광고를 만들어보세요.':'아래 광고의 문구와 구성을 살펴보세요. 우리 제품의 구매 이유가 가장 잘 드러나는 표현 하나를 골라 새 광고를 만들어보세요.'};
  }
  if(advice.length) {
    const selected = id === 'trends' ? advice.find(row => row.target === model.brand) || advice[0]
      : id === 'authenticity' ? advice.find(row => row.problem.includes('반응을 더 확인')) || advice[0] : advice[0];
    return selected;
  }
  const defaults = {
    search:['현재 진단 조건에서 우선 점검할 검색어가 추려지지 않았어요.','목표 구매당 비용과 전환 추적을 확인하고, 비용이 큰 검색어부터 상세 수치를 살펴보세요.'],
    seo:['현재 원본에서 우선 공략할 빈 영역을 확정하지 못했어요.','주력 검색어의 기기·영역별 노출을 확인하고, 브랜드와 잘 맞는 영역부터 콘텐츠를 보강하세요.'],
    trends:['비교할 연속 주차의 검색량이 충분하지 않아요.','같은 검색어·출처·기준의 일별 데이터를 더 모은 뒤 완전한 주끼리 비교하세요.']
  };
  const fallback = defaults[id];
  return fallback ? {problem:fallback[0],action:fallback[1]} : missing;
}

export function reportTakeaway(id, title, model, recommendations) {
  const rows = id === 'summary' ? [...new Set(recommendations.filter(row => model.selected.includes(row.section) && model.availability?.[row.section] !== false).map(row => row.section))].slice(0,3).map(section => takeaway(section,model,recommendations)) : [takeaway(id,model,recommendations)];
  if(!rows.length) rows.push({problem:'선택한 분석의 결론을 내리려면 원본 확인이 먼저예요.',action:'각 탭에서 미집계 항목을 확인하고 필요한 데이터를 연결하세요.'});
  return '<header class="report-takeaway" data-focus-section="'+esc(id)+'"><p class="takeaway-eyebrow">'+esc(title)+'</p>'+rows.map(row=>'<div class="takeaway-item">'+(row.target?'<p class="takeaway-target">'+esc(row.target)+'</p>':'')+'<h2>'+esc(row.problem)+'</h2><div class="takeaway-action"><span>먼저 이렇게 해보세요</span><p>'+esc(row.action)+'</p></div></div>').join('')+'</header>';
}

export function creativeTakeaway(concern,policy={}) {
  const metrics=concern.metrics;
  if(concern.learning)return {target:concern.name,problem:'아직 학습 중이라 소재 성과 판단을 보류해야 해요.',action:'학습이 끝난 뒤 같은 기간의 수치로 다시 비교하세요.'};
  if(concern.decision==='표본 부족')return {target:concern.name,problem:'노출 '+number(metrics.impressions)+'회로 진단 참고 표본 '+number(policy.minimumImpressions)+'회에 못 미쳐요.',action:'같은 집계 기준의 노출·클릭·구매 표본을 더 확보한 뒤 소재를 평가하세요.'};
  if(concern.code==='E') {
    const observed='클릭률 '+number(metrics.ctr)+'% · ROAS '+number(metrics.roas)+'%';
    if(concern.decision==='목표 충족')return {target:concern.name,problem:observed+'로 설정한 목표 '+number(policy.targetRoas)+'%를 충족했어요.',action:'현재 소재를 유지하면서 다음 기간의 구매당 비용과 구매 수를 비교하세요. 새 버전은 한 가지 변수만 바꿔 시험하세요.'};
    if(concern.decision==='개선 검토')return {target:concern.name,problem:observed+'로 목표 '+number(policy.targetRoas)+'%에는 못 미쳐요. 클릭 이후의 구매 과정도 확인하세요.',action:'클릭률·노출 비용의 경고 신호는 없어 상품 페이지·가격·재고·구매 추적을 먼저 점검하세요. 같은 조건에서 구매당 비용이 개선되는지 확인하세요.'};
    return {target:concern.name,problem:'클릭률은 '+number(metrics.ctr)+'%예요. '+(concern.decision==='매출 미집계'?'매출 원본이 없어 구매 효율은 판단할 수 없어요.':'ROAS 목표를 설정해야 구매 효율을 평가할 수 있어요.'),action:concern.decision==='매출 미집계'?'구매 이벤트·매출 추적과 기여 기준을 연결한 뒤 성과를 다시 확인하세요.':'제품 마진을 기준으로 목표 ROAS를 정하고 같은 기간의 구매 성과와 비교하세요.'};
  }
  const findings={
    A:'3초 시청률 '+number(concern.hook)+'%와 클릭률 '+number(metrics.ctr)+'%가 진단 참고 기준보다 낮아요.',
    B:'클릭률이 '+number(metrics.ctr)+'%로 진단 참고 기준 '+number(policy.ctrLow)+'%보다 낮아요.',
    C:'1,000회 노출 비용이 '+number(metrics.cpm)+' '+(concern.basis[1]||'통화 미확인')+'로 같은 조건의 소재 중앙값 '+number(concern.cpmMedian)+'보다 높아요.',
    D:'영상 시작 100회 중 3초까지 본 사람이 '+number(concern.hook)+'명 정도예요.',
    U:'소재 반응을 판단할 노출·영상·비교 수치가 부족해요.'
  };
  return {target:concern.name,problem:findings[concern.code],action:concern.action};
}

