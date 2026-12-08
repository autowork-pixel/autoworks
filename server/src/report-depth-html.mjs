import { analyzeAdDepth, analyzeSearchDepth, analyzeSearchDemand, analyzeVisibilityDepth, analyzeContentDepth, analyzeCandidateDepth, analyzeCreativeFollowUps } from './report-depth.mjs';
import { analyzeCreativeLearning } from './creative-learning.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>v==null?'미집계':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
const pct=v=>v==null?'산출 불가':n(v)+'%';
const money=(v,currency='KRW')=>v==null?'미집계':n(v)+(currency==='KRW'?'원':' '+esc(currency||'통화 미확인'));
const platform=v=>({'meta-ads':'Meta','google-ads':'Google Ads','naver-gfa':'네이버 GFA','kakao-moment':'카카오모먼트'})[v]||v||'매체 미확인';
const labels={cost:'광고비',revenue:'광고 기여 매출',conversions:'구매·전환',impressions:'노출',clicks:'클릭',roas:'ROAS',cpa:'구매당 비용',ctr:'클릭률',cpc:'클릭당 비용',cpm:'1,000회 노출 비용',cvr:'클릭당 구매'};
const metricDelta=(key,v,currency)=>['roas','ctr','cvr'].includes(key)?n(v)+'%p':metric(key,v,currency);
const metric=(key,v,currency)=>['roas','ctr','cvr'].includes(key)?pct(v):['cost','revenue','cpa','cpc','cpm'].includes(key)?money(v,currency):n(v);
function table(headers,rows,{fold=false,title='전체 상세 내역'}={}) {
  const html='<div class="table-wrap depth-table"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(cells=>'<tr>'+cells.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  return fold?'<details class="report-data-table"><summary>'+esc(title)+' · '+rows.length+'개</summary>'+html+'</details>':html;
}
const block=(title,body)=>'<article class="block depth-block"><h3>'+esc(title)+'</h3>'+body+'</article>';
const text=value=>'<p class="depth-explanation">'+esc(value)+'</p>';
const kpis=rows=>'<div class="depth-kpis">'+rows.map(([label,value,detail])=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>').join('')+'</div>';
function link(url,title) {
  try { const parsed=new URL(url);if(parsed.protocol!=='https:'||parsed.username||parsed.password||[...parsed.searchParams.keys()].some(key=>/token|secret|api.?key|authorization/i.test(key)))return esc(title);return '<a href="'+esc(parsed.href)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+' ↗</a>'; }catch{return esc(title);}
}
function signed(value,format=n){return value==null?'비교 불가':(value>0?'+':'')+format(value);}
function spendBars(rows,currency) {
  const max=Math.max(1,...rows.map(row=>row.metrics.cost||0));
  return '<div class="depth-spend-bars">'+rows.slice(0,8).map(row=>'<div><span>'+esc(row.name)+'</span><i><b style="width:'+Math.max(0,(row.metrics.cost||0)/max*100)+'%"></b></i><strong>'+money(row.metrics.cost,currency)+'</strong></div>').join('')+'</div>';
}

function adDepth(model) {
  const scopes=analyzeAdDepth(model.displayRows||[],model.previousDisplayRows||[],model.displayPolicy||{});
  if(!scopes.length)return block('광고 원본 확보 과제',text('계정·캠페인·광고세트·소재·일별 비용과 구매·매출 원본이 필요합니다. 요약 합계만으로는 소재와 기간별 진단을 복원하지 않습니다.'));
  return scopes.map(s=>{
    const a=s.audit,m=s.metrics,c=s.comparison;
    const qualityIssues=[...(a.missingDates?[["날짜 미제공",a.missingDates+'행','기간 비교를 보류합니다.']]:[]),...(a.missingAccount?[["계정 미제공",a.missingAccount+'행','다른 계정과 합쳐 비교하지 않습니다.']]:[]),...(a.missingAttribution?[["기여 기준 미제공",a.missingAttribution+'행','이전 기간과 같은 기준인지 확인해야 합니다.']]:[]),...(a.missingCreative?[["소재 ID 미제공",a.missingCreative+'행','소재별 원인과 제작안을 연결할 수 없습니다.']]:[]),...(a.duplicateRows?[['중복 의심',a.duplicateRows+'행','같은 계정·캠페인·광고세트·소재·날짜가 반복됩니다.']]:[]),...(a.zeroCostRevenue?[['비용 0원·매출 발생',a.zeroCostRevenue+'행','비용 누락 또는 다른 집계 체계인지 확인하세요.']]:[]),...(a.missingTrackingCost?[['전환·매출 추적 공백',money(a.missingTrackingCost,s.currency),'전체 비용의 '+pct(a.missingTrackingShare)+'. 성과가 나쁘다고 단정하지 않습니다.']]:[]),...(a.invalidVideoRows?[['영상 원본 불일치',a.invalidVideoRows+'행','3초 시청 수가 영상 시작 수보다 큽니다. 분모를 확인하세요.']]:[])];
    const audits=block('이 숫자를 어느 범위까지 믿을 수 있나요?',kpis([
      ['원본',n(a.rows)+'행',s.period.since&&s.period.until?s.period.since+' ~ '+s.period.until:'날짜 미제공'],
      ['추적 공백 비용',money(a.missingTrackingCost,s.currency),pct(a.missingTrackingShare)+' · 무전환 비용과 구분'],
      ['구매 0건이 기록된 비용',money(a.measuredZeroConversionCost,s.currency),'전환 지연·추적을 확인한 뒤 판단'],
      ['상위 3개 소재 비용 비중',pct(s.concentration.top3Share),'성과 우수 여부와 별개인 집중도']
    ])+(qualityIssues.length?table(['점검 항목','확인된 범위','왜 확인하나요?'],qualityIssues):text('중복 식별자와 비용 0원 매출 등 기본 원본 이상 신호는 확인되지 않았습니다.'))+
      '<details class="depth-method"><summary>원본 지표·소재·설정 확보 내역</summary>'+table(['필드','확인 행 / 전체'],Object.entries(a.coverage).map(([key,value])=>[labels[key],value.observed+' / '+value.total]).concat(a.metadata.map(row=>[({'status':'게재 상태','scheduledStart':'설정 시작일','scheduledEnd':'설정 종료일','thumbnailUrl':'소재 이미지','previewUrl':'원본 미리보기','landingUrl':'랜딩 URL','conversionEventType':'구매 전환 정의'})[row.field],row.observed+' / '+row.total])))+text('상태·설정 일정은 조회 시점의 메타데이터입니다. 실제 집행일과 다르며 누락 값은 추정하지 않습니다.')+table(['지표','계산식','이렇게 읽으세요'],[
 ['ROAS','매체 광고 기여 매출 ÷ 광고비 × 100','이익률이나 회계상 실매출이 아닙니다. 전환 이벤트와 기여 기간을 확인하세요.'],
 ['구매당 비용','광고비 ÷ 구매·전환','같은 구매 정의끼리 비교하고 제품 마진·환불·전환 지연을 확인하세요.'],
 ['클릭률','보고된 클릭 ÷ 노출 × 100','모든 클릭과 링크 클릭은 다른 지표입니다. 이 보고서는 원본 clicks를 사용합니다.'],
 ['클릭당 비용','광고비 ÷ 클릭','클릭 수가 없으면 산출하지 않습니다.'],
 ['1,000회 노출 비용','광고비 ÷ 노출 × 1,000','동일 계정·캠페인의 비교 표본이 없으면 비싸다고 단정하지 않습니다.'],
 ['클릭당 구매','구매·전환 ÷ 클릭 × 100','기여 정의와 복수 구매 때문에 고객 1명의 전환 확률과 다를 수 있습니다.'],
 ['3초 시청률','3초 시청 ÷ 영상 시작 × 100','노출이 아닌 영상 시작을 분모로 사용하며, 양쪽 원본이 모두 있어야 계산합니다.']
 ])+'</details>');
    const comparison=block('직전 기간과 비교하면 무엇이 달라졌나요?',c.status==='comparable'?text(c.previous.since+' ~ '+c.previous.until+'와 '+c.current.since+' ~ '+c.current.until+' · 각각 '+c.current.days+'일 · 같은 계정·통화·기여 기준')+kpis(c.metrics.filter(row=>['cost','revenue','roas','cpa'].includes(row.key)).map(row=>[labels[row.key]+' 변화',signed(row.delta,v=>metricDelta(row.key,v,s.currency)),row.previous==null||row.current==null?'원본 지표 미집계':metric(row.key,row.previous,s.currency)+' → '+metric(row.key,row.current,s.currency)]))+table(['지표','이전 기간','이번 기간','차이','변화율'],c.metrics.map(row=>[labels[row.key],metric(row.key,row.previous,s.currency),metric(row.key,row.current,s.currency),signed(row.delta,v=>metricDelta(row.key,v,s.currency)),pct(row.percent)]),{fold:true,title:'전체 지표의 이전·현재 기간 비교'})+(s.drivers.status==='calculated'?'<h4>매출 변화의 수학적 기여</h4>'+table(['변화 요소','매출 차이 기여'],s.drivers.items.map(row=>[row.label,signed(row.value,v=>money(v,s.currency))]))+text(s.drivers.reason):text('매출 변화 분해: '+s.drivers.reason)):text(c.reason+' 현재 기간의 합계만 보고 전주 개선·악화를 만들지 않습니다.'));
    const campaigns=block('어디에 비용이 집중되고, 무엇부터 점검할까요?',spendBars(s.campaigns,s.currency)+table(['캠페인','비용 / 비중','매출 / 비중','ROAS','구매당 비용','목표까지 필요한 추가 매출','판정·근거'],s.campaigns.map(row=>[row.name,money(row.metrics.cost,s.currency)+' / '+pct(row.costShare),money(row.metrics.revenue,s.currency)+(row.metrics.coverage.revenue.complete?'':' (확인된 부분합)')+' / '+pct(row.revenueShare),pct(row.metrics.roas),money(row.metrics.cpa,s.currency),money(row.revenueGap,s.currency),row.decision.label+' · '+row.decision.reason]))+text('목표까지 필요한 추가 매출은 현재 비용×목표 ROAS−확인된 매출입니다. 회수할 수 있는 돈이나 예상 성과가 아닙니다.'));
    const movement=c.status==='comparable'?block('어느 캠페인이 전체 변화에 영향을 줬나요?',table(['캠페인','광고비 차이','매출 차이','범위'],s.campaigns.map(row=>[row.name,signed(row.change.cost.delta,v=>money(v,s.currency)),signed(row.change.revenue.delta,v=>money(v,s.currency)),row.change.entry?'이번 기간에만 존재':'동일 캠페인']))+(s.previousOnlyCampaigns.length?table(['이전 기간에만 확인된 캠페인','이전 광고비','이전 매출','다음 확인'],s.previousOnlyCampaigns.map(row=>[row.name,money(row.metrics.cost,s.currency),money(row.metrics.revenue,s.currency)+(row.metrics.coverage.revenue.complete?'':' (확인된 부분합)'),'종료·중단 또는 현재 수집 누락인지 확인. 현재를 0으로 추정하지 않음'])):'')+text('한 기간에만 존재하는 캠페인의 빈 값을 0으로 채워 성과 증감률을 만들지 않습니다.')):'';
    return '<section class="depth-scope"><div class="depth-scope-heading"><h3>'+esc(platform(s.platform)+' · '+s.accountName)+'</h3><span>'+esc(s.currency||'통화 미확인')+' · '+esc(s.attributionWindow||'기여 기준 미확인')+'</span></div>'+audits+comparison+campaigns+movement+'</section>';
  }).join('');
}

function creativeDepth(model) {
  const data=analyzeCreativeLearning(model.displayRows||[],model.displayPolicy||{}),groups=[
    ['목표 충족·관심 지표 점검',c=>c.decision==='목표 충족'&&['A','B','D'].includes(c.code),'구매 성과를 보호하면서 한 가지 변수만 바꿔 시험하세요.'],
    ['목표 미달·소재 보강',c=>c.decision==='개선 검토'&&['A','B','D'].includes(c.code),'첫 장면과 클릭 메시지를 원본에서 확인하고 수정 실험을 준비하세요.'],
    ['소재 밖의 구매 과정 점검',c=>c.decision==='개선 검토'&&['C','E'].includes(c.code),'타깃·지면 또는 상품 페이지·가격·재고·추적부터 확인하세요.'],
    ['판단 보류',c=>['목표 확인 필요','매출 미집계','표본 부족','학습 중 · 판단 보류'].includes(c.decision)||c.code==='U','목표와 원본 분모를 확보하기 전에 중단·확대를 권하지 않습니다.']
  ];
  return block('구매 성과와 관심 지표를 함께 읽는 방법',table(['검토 유형','해당 소재','우선 행동'],groups.map(([label,test,action])=>[label,data.creatives.filter(test).length+'개',action]))+text('이 분류는 확정 원인이 아닙니다. 같은 계정·캠페인·통화·기여 기준의 수집된 숫자를 근거로 실험 순서를 정합니다.'))+
    block('소재별로 확인할 원본과 분모',table(['소재 / 원본 ID','비교 범위','관찰 기간','영상 시작','3초 유지율','노출 / 클릭','구매 / ROAS','실험에서 확인할 것'],data.creatives.map(c=>[c.name+' / '+c.adId,c.basis.join(' · '),c.dates.length?c.dates[0]+' ~ '+c.dates.at(-1):'날짜 미제공',n(c.starts),pct(c.hook),n(c.metrics.impressions)+' / '+n(c.metrics.clicks),n(c.metrics.conversions)+' / '+pct(c.metrics.roas),c.action]),{fold:true,title:'전체 소재의 진단 근거'}));
}

function searchDepth(model) {
  const d=analyzeSearchDepth(model.searchRows||[],model.searchPolicy||{}),a=d.analysis;
  return block('검색어 전체를 어떤 기준으로 나눴나요?',kpis([
    ['전체 검색어',a.keywords.length+'개','캠페인·광고그룹·검색어 기준'],['구매 0건 기록 검색어',d.noConversion.length+'개','곧바로 낭비로 확정하지 않음'],['집계 확인',d.missingTracking.length+'개','전환·매출 원본 누락'],['상위 10개 검색어 비용 집중',pct(d.top10CostShare),'우수 성과의 비중을 뜻하지 않음']
  ])+table(['분류','검색어 수','비용','전체 비용 비중'],d.buckets.map(row=>[row.label,row.count+'개',money(row.cost),pct(row.share)])))+
    block('성과로 읽기 전에 확인할 예외',table(['점검 항목','확인 수','처리'],[['비용 0원에 매출 발생',d.zeroCostRevenue.length+'개','ROAS와 확대 판정을 보류하고 과금·집계 범위를 확인'],['구매·매출 일부 누락',d.missingTracking.length+'개','미집계를 0으로 바꾸지 않음'],['ROAS·CPA 목표 상충',a.keywords.filter(row=>row.decision==='목표 상충').length+'개','하나의 목표 통과만으로 확대하지 않음']])+text('노출·클릭·전환의 정의와 기여 기간을 확인하세요. 1회 클릭으로 전환된 소표본은 높은 ROAS만으로 확대하지 않습니다.'))+
    block('집행은 됐지만 구매가 기록되지 않은 검색어',table(['캠페인 / 광고그룹','검색어','비용','클릭','판정','다음 확인'],d.noConversion.map(row=>[[row.campaign,row.group].filter(Boolean).join(' / '),row.keyword,money(row.cost),n(row.clicks),row.decision,row.reason]),{fold:d.noConversion.length>10,title:'무전환 기록 검색어 전체'})+text('이 목록은 구매 0건이 실제 기록된 항목입니다. 전환 지연과 추적 누락을 확인한 뒤 제외·입찰 실험 여부를 결정하세요.'));
}

function demandDepth(model) {
  const d=analyzeSearchDemand(model.searchDaily||[],model.searchMonthly||[],model.brand);
  return block('전주와 평소 수준을 함께 비교해요',table(['검색어','최근 완전 주','주간 검색량','전주 대비','직전 4주 평균','평소 대비','관찰 완전 / 불완전 주'],d.series.map(row=>[row.brand,row.current?.week||'비교 불가',n(row.current?.value),row.change?signed(row.change.percent,v=>pct(v)):'비교 불가',n(row.baseline),row.vsBaseline?signed(row.vsBaseline.percent,v=>pct(v)):'비교 불가',row.completeWeeks+' / '+row.incomplete]))+text('완전한 7일의 같은 출처·단위·추정 기준만 비교합니다. 최근 4주가 모두 없으면 평소 대비 변화는 계산하지 않습니다.'))+
    block('경쟁사와의 검색 격차가 좁혀졌나요?',kpis([['추적 검색어 내 자사 비중',pct(d.trackedShare),'전체 시장 점유율이 아닙니다.']])+table(['비교 검색어','이번 주 검색량 차이','전주 차이','격차 변화'],d.gaps.map(row=>[row.brand,signed(row.currentGap),signed(row.previousGap),row.previousGap==null?'비교 불가':signed(row.currentGap-row.previousGap)]))+text('비교 검색어−자사 검색량입니다. 같은 주차와 추정 기준이 맞는 검색어만 포함합니다. 비중은 등록한 비교 대상이 바뀌면 달라집니다.'))+
    (d.monthly.length?block('브랜드·SKU별 검색 수요가 어디서 오나요?',table(['등록 검색어','최근 30일 PC','최근 30일 모바일','합계','모바일 비중'],d.monthly.map(row=>[row.keyword,n(row.pc),n(row.mobile),n(row.total),pct(row.mobileShare)]))+text('최근 30일 월간 조회와 주간 추정치를 같은 기간의 실제 검색 건수로 합산하지 않습니다.')):'');
}

function opportunityChart(rows) {
  if(!rows.length)return '';
  const max=Math.max(1000,...rows.map(r=>r.monthlyVolume||0)),min=Math.min(...rows.map(r=>r.monthlyVolume).filter(v=>v>0)),useLog=max>10000&&max/min>20,x=v=>70+(useLog?Math.log1p(v)/Math.log1p(max):v/max)*650,y=v=>260-v*2.2;
  const points=rows.map((row,index)=>'<g><title>'+esc(row.keyword+' · 검색량 '+n(row.monthlyVolume)+' · 적합성 '+n(row.fitness)+' · '+row.fitnessReason)+'</title><circle cx="'+x(row.monthlyVolume)+'" cy="'+y(row.fitness)+'" r="10" fill="'+(row.ownedSlots===0?'#a17fba':'#679f82')+'" opacity=".85"/>'+'<text x="'+x(row.monthlyVolume)+'" y="'+(y(row.fitness)+4)+'" text-anchor="middle" fill="white" font-size="10">'+(index+1)+'</text>'+'</g>').join('');
  return '<div class="depth-opportunity"><svg viewBox="0 0 800 320" role="img" aria-label="검색량과 브랜드 적합성으로 비교한 등록 키워드. 정확한 수치와 근거는 아래 표에서 확인하세요."><rect x="70" y="40" width="650" height="220" fill="#f4f8f3"/><path d="M70 260H720M70 40V260" stroke="#c5d9cc" fill="none"/><path d="M70 '+y(70)+'H720M'+x(1000)+' 40V260" stroke="#9ab9a4" stroke-dasharray="5 5"/><g fill="#738775" font-size="12"><text x="15" y="45">적합성</text><text x="32" y="'+(y(70)+4)+'">70</text><text x="70" y="285">0</text><text x="'+x(1000)+'" y="285" text-anchor="middle">1,000</text><text x="720" y="285" text-anchor="end">'+n(max)+'</text><text x="400" y="312" text-anchor="middle">월간 검색량 · '+(useLog?'로그':'선형')+' 눈금</text></g><g font-size="12" fill="#4b705b">'+points+'</g></svg></div><ol class="depth-chart-key">'+rows.map(row=>'<li>'+esc(row.keyword)+' · 검색량 '+n(row.monthlyVolume)+' · 적합성 '+n(row.fitness)+'</li>').join('')+'</ol>';
}
function visibilityDepth(model) {
  const d=analyzeVisibilityDepth(model.visibility||[]);
  if(!d.analysis.rows.length)return block('검색 API 결과에서 확인할 것',text('현재 연결된 원본은 웹·블로그 API 결과입니다. 통합검색 첫 화면의 쇼핑·클립·인플루언서 슬롯이 없어 첫 화면 점유나 빈 영역을 산출할 수 없습니다. 등록한 SKU의 공식 페이지와 결과 URL을 먼저 확인하세요.'));
  return block('키워드와 영역의 빈자리를 나눠보세요',kpis([['키워드별 평균 점유',pct(d.keywordMean),'측정한 키워드에 같은 가중치'],['전체 측정 칸의 점유',pct(d.analysis.share),'칸이 많은 검색어의 비중이 커짐'],['노출 0개인 영역',d.emptySurfaces.length+'곳','측정된 영역에 한함']])+table(['검색 영역','자사 칸','전체 확인 칸','점유'],d.surfaces.map(row=>[row.surface,row.owned,row.total,pct(row.share)])))+
    block('어떤 검색어·영역부터 보강할까요?',opportunityChart(d.opportunities)+table(['검색어','월간 검색량','적합성 / 근거','현재 점유','미확보 수요 참고값','우선 확인 영역'],d.opportunities.map(row=>[row.keyword,n(row.monthlyVolume),n(row.fitness)+' / '+(row.fitnessReason||'미제공'),pct(row.share),n(row.opportunity),row.surfaces.filter(s=>s.ownedSlots===0).map(s=>s.surface).join(' · ')||'현재 노출 유지 점검']))+text('미확보 수요 참고값은 월간 검색량×미확보 칸 비율입니다. 작업 우선순위를 위한 값이며 예상 유입·매출이 아닙니다. 적합성은 제공된 사유가 있는 등록 검색어만 사용합니다.'))+
    block('경쟁 브랜드가 차지한 자리는 어디인가요?',d.competitors.length?table(['식별된 브랜드','확인 칸','등장 검색어 수'],d.competitors.map(row=>[row.brand,row.slots,row.keywords])):text('현재 슬롯 원본에 경쟁 브랜드 식별이 없습니다. 브랜드를 추측해서 경쟁 순위를 만들지 않습니다.'));
}

function candidateDepth(model) {
  const rows=analyzeCandidateDepth(model.candidates||[],model.brand,model.keywords||[]);
  return block('추천 이유와 아직 모르는 점을 함께 비교해요','<div class="depth-candidate-cards">'+rows.slice(0,3).map(row=>'<article><span>'+esc(row.platform)+' · '+esc(row.stage)+'</span><h4>'+esc(row.channelTitle||row.name)+'</h4><p>'+esc(row.matching.length?'등록 키워드 '+row.matching.join(' · '):'등록 키워드의 직접 근거가 부족해요.')+'</p><strong>최근 평균 조회 '+n(row.avgViews)+'</strong><p>'+esc(row.missing.length?'추가 확인: '+row.missing.join(' · '):'실제 견적과 일정을 확인하세요.')+'</p>'+link(row.channelUrl,'계정 원본 확인')+'</article>').join('')+'</div>'+table(['후보','플랫폼','일치한 등록 키워드','최근 게시물 표본','검토 단계','추가 확보'],rows.map(row=>[row.channelTitle||row.name,row.platform,row.matching.join(' · ')||'직접 근거 없음',n(row.observedPosts),row.stage,row.missing.join(' · ')||'견적·일정 재확인']))+text('이 표의 검토 순서는 협업 성과 보장이 아닙니다. 최근 게시물 원본, 반응도 계산 표본, 공개 연락, 실제 견적을 확인한 뒤 시험 협업을 결정하세요.'));
}

function referenceDepth(model) {
  const d=analyzeContentDepth(model.referencesContent||[]);
  return block('게시된 시간을 고려해서 반응을 읽어요',table(['콘텐츠','플랫폼','게시 후 경과','조회','게시 후 하루 평균 조회','공개 참여율','확인된 댓글 분류'],d.rows.map(row=>[row.title,row.platform,row.days==null?'미집계':row.days+'일',n(row.views),n(row.averageViewsPerDay),pct(row.engagement),row.commentCoverage.map(([key,value])=>key+' '+value).join(' · ')||'표본·분류 미제공']))+text('조회÷게시 경과일은 게시 후 평균입니다. 최근 하루 증가 속도·이번 주 발행량·광고 효과를 뜻하지 않습니다. 좋아요·댓글 중 하나라도 없으면 참여율을 계산하지 않습니다.'));
}

function libraryDepth(model) {
  const rows=model.adLibraryRows||[],formats=['영상','이미지','형식 미확인'].map(format=>({format,rows:rows.filter(row=>(row.media?.some(m=>m.type==='video')?'영상':row.media?.some(m=>m.type==='image')?'이미지':'형식 미확인')===format)}));
  return block('관찰한 광고의 형식과 확인 범위',kpis(formats.map(row=>[row.format,row.rows.length+'개','수집된 공개 광고 표본']))+table(['광고주','소재 제목','공개 시작','게재 상태','원본 ID','랜딩 확보'],rows.map(row=>[row.advertiser,row.title||'제목 미제공',row.startDate||'미제공',row.active===true?'집행 중으로 표시':row.active===false?'종료로 표시':'미제공',row.adId,row.landingUrl?'확보':'미제공']))+text('오래 집행되었다는 사실로 성과가 좋다고 단정하지 않습니다. 공개 소재를 직접 확인한 뒤 첫 장면·문구·사용 상황의 적용 가설을 적고, 실제 성과는 자사 광고 계정에서 별도로 검증하세요.'));
}

function productionDepth(model) {
  const a=analyzeCreativeLearning(model.displayRows||[],model.displayPolicy||{});
  const followups=analyzeCreativeFollowUps(model.displayRows||[],model.previousDisplayRows||[],model.displayPolicy||{});
  const followup=block('지난번 기획을 실행한 뒤 무엇이 달라졌나요?',followups.length?table(['수정 소재 / 범위','비교 원본 소재','상태','ROAS 변화','구매당 비용 변화','3초 시청률 변화','판단 범위'],followups.map(row=>{const metrics=row.comparison?.metrics||[],get=key=>metrics.find(m=>m.key===key)?.delta;return [row.name.replace(/\s*\[B-[^\]]+\]/g,'')+' / '+platform(row.platform)+' · '+(row.campaign||''),row.parentName||row.parentId||'확인 보류',row.status,signed(get('roas'),v=>n(v)+'%p'),signed(get('cpa'),v=>money(v,row.currency)),signed(row.hook?.delta,v=>n(v)+'%p'),row.reason||'동일 조건의 관찰 전후 비교. 수정의 인과 효과는 확정하지 않음'];}))+table(['기획 표식','원본 소재 ID'],followups.map(row=>[row.id,row.parentId||'확인 보류']),{fold:true,title:'후속 비교의 원본 식별자'})+text('기획 표식·원본 소재 ID·관찰 종료일·계정·캠페인·기여 기준·구매 이벤트가 일치할 때만 비교합니다. 배분 예산과 노출 대상이 다를 수 있으므로 무작위 A/B 실험의 결과로 해석하지 않습니다.'):text('기획안 ID가 붙은 수정 광고 결과가 아직 없습니다. 새 광고 이름에 아래 [기획안 ID]를 남기고, 다음 분석에서 원본 기간과 수정 집행 기간의 저장 결과를 연결하세요.'));
  return followup+block('기획안을 실제 검증 가능한 실험으로 만들어요',table(['기획안','원본 소재 / ID','바꿀 변수','대조 소재','다음 확인','제작 전 필수'],a.briefs.map(row=>[row.id,row.source.name+' / '+row.source.adId,row.source.code==='B'?'구매 이유를 전하는 첫 문구':'첫 3초의 상황 제시',row.comparators.map(c=>c.name+' / '+c.adId).join(' · '),row.nextCheck,'제품 사실·허용 표현·타깃·같은 집계 기간·예산·종료 조건']))+text('기획안 ID를 새 소재 이름에 남겨 같은 기간·같은 기여 기준의 성과를 대조하세요. 이 보고서가 광고 중단·증액·발행을 실행하지는 않습니다.'));
}

function authenticityDepth(model) {
  return block('진정도 판정에서 무엇을 확인했나요?',table(['계정','플랫폼','판정','게시물 표본','댓글 표본','주요 의심 신호','직접 확인'],(model.authenticity||[]).map(row=>[row.name,row.platform,row.assessment?.verdict||'판정 불가',n(row.assessment?.sample?.posts),n(row.assessment?.sample?.comments),(row.assessment?.signals||[]).filter(s=>s.score>0).map(s=>s.text).join(' · ')||'수집 범위 내 별도 의심 신호 없음','원본 게시물·실제 질문·작성자 답글·제품 적합성']))+text('좋아요 숨김·댓글 미수집·표본 부족을 진성으로 해석하지 않습니다. 판정은 관찰 신호이며 가짜 팔로워 확정이나 매출 보장이 아닙니다.'));
}

export function reportDepthHtml(id,model) {
  if(model.availability?.[id]===false)return '';
  const renderers={display:adDepth,creative:creativeDepth,search:searchDepth,trends:demandDepth,seo:visibilityDepth,influencers:candidateDepth,references:referenceDepth,adtrends:libraryDepth,production:productionDepth,authenticity:authenticityDepth};
  return renderers[id]?'<div class="report-depth" data-depth-section="'+esc(id)+'">'+renderers[id](model)+'</div>':'';
}

export function depthExecutiveSummary(model) {
  const scopes=analyzeAdDepth(model.selected.some(id=>["display","creative","production"].includes(id))?model.displayRows||[]:[],model.previousDisplayRows||[],model.displayPolicy||{});
  if(!scopes.length)return block('이번 분석의 읽는 순서',text('각 탭은 확인된 결론과 행동부터 보여줍니다. 상세 내역에서 검색어·게시물·계정 원본, 관찰 기간과 누락된 항목을 함께 확인하세요.'));
  return block('이번 분석에서 먼저 확인할 돈·수요·측정 공백',table(['범위','판단','추적 공백 비용','전주 비교','우선 점검'],scopes.map(s=>[platform(s.platform)+' · '+s.accountName,s.decision.label,money(s.audit.missingTrackingCost,s.currency),s.comparison.status==='comparable'?'같은 길이의 인접 기간 확보':s.comparison.reason,s.decision.reason]))+text('매체별 전환 기여가 중복될 수 있어 매체 매출을 실제 전체 매출처럼 합산하지 않습니다. 각 상세 탭에서 원본과 집계 기준을 확인하세요.'));
}
