import { adCreativeKey, adCampaignScope, creativeScopeHash } from "./ad-report-scope.mjs";
import { aggregateMetrics, divide } from "./report-intelligence.mjs";
const finite = value => Number.isFinite(value) && value >= 0;
const median = values => { const a=values.filter(finite).sort((a,b)=>a-b),n=a.length; return n ? (a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2 : null; };
export function analyzeCreativeLearning(rows, policy = {}) {
  const cfg={minimumImpressions:1000,minimumVideoStarts:100,minimumPeerCreatives:3,ctrLow:1.5,hookLow:25,cpmMultiplier:1.3,...policy};
  const groups=new Map();
  for(const row of rows||[]) {
    if(!row.adId) continue;
    const key=adCreativeKey(row);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  const creatives=[...groups].map(([sourceKey,items])=>{
    const first=items[0],metrics=aggregateMetrics(items);
    const videoComplete=items.every(r=>finite(r.videoStarts)&&finite(r.video3sViews)&&r.video3sViews<=r.videoStarts);
    const starts=videoComplete?items.reduce((n,r)=>n+r.videoStarts,0):null;
    const views=videoComplete?items.reduce((n,r)=>n+r.video3sViews,0):null;
    return {sourceKey,adId:first.adId,name:first.adName||first.adId,
      // Campaign is the available comparable scope. Never pool brands/accounts/currencies/attribution.
      scope:adCampaignScope(first),
      basis:[first.platform,first.currency,first.attributionWindow,first.campaignName||first.campaignId],metrics,
      hook:starts>=cfg.minimumVideoStarts?divide(views,starts,100):null,
      dates:[...new Set(items.map(r=>r.date).filter(Boolean))].sort(),
      learning:items.some(r=>r.learningStatus==="LEARNING"),starts};
  });
  const byScope=new Map();
  for(const creative of creatives){if(!byScope.has(creative.scope))byScope.set(creative.scope,[]);byScope.get(creative.scope).push(creative);}
  const scopeStats=new Map([...byScope].map(([scope,items])=>{const peers=items.filter(p=>p.metrics.impressions>=cfg.minimumImpressions&&p.metrics.cpm!=null);return [scope,{count:peers.length,median:peers.length>=cfg.minimumPeerCreatives?median(peers.map(p=>p.metrics.cpm)):null}];}));
  for(const c of creatives){
    c.peerCount=scopeStats.get(c.scope).count;
    c.cpmMedian=scopeStats.get(c.scope).median;
    c.flags={ctr:c.metrics.impressions>=cfg.minimumImpressions&&c.metrics.ctr!=null?c.metrics.ctr<cfg.ctrLow:null,
      hook:c.hook==null?null:c.hook<cfg.hookLow,
      cpm:c.cpmMedian!=null&&c.metrics.cpm!=null?c.metrics.cpm>c.cpmMedian*cfg.cpmMultiplier:null};
    c.code=c.flags.ctr===true&&c.flags.hook===true?"A":c.flags.ctr===true?"B":c.flags.ctr===false&&c.flags.cpm===true?"C":c.flags.hook===true?"D":c.flags.ctr===false&&c.flags.cpm===false?"E":"U";
    const guidance={
      A:["첫 장면과 클릭할 이유를 함께 점검해요","제품을 쓰는 순간이나 해결하려는 상황을 첫 3초에 보여주는 새 소재를 준비하세요."],
      B:["클릭할 이유를 더 분명하게 보여주세요","누구에게 필요한 제품인지 한 줄로 알리고, 제품 이름과 구매 방법을 쉽게 보여주세요."],
      C:["노출 비용이 높은 편이에요","같은 조건의 다른 타깃·지면 비용을 확인하세요. 소재 문제로 단정하지 마세요."],
      D:["첫 3초를 지나기 전에 많이 떠나요","새로운 상황으로 시작하는 영상을 준비하고, 구매 성과도 함께 비교하세요."],
      E:["소재 밖의 구매 과정도 확인해요","목표에 못 미친다면 상품 페이지·가격·재고·구매 추적부터 확인하세요."],
      U:["판단에 필요한 숫자를 더 모아주세요","노출·영상 시작·같은 조건의 비교 소재가 부족해요. 원본을 연결한 뒤 다시 확인하세요."]
    };
    [c.problem,c.action]=guidance[c.code];
    const target=finite(policy.targetRoas)&&policy.targetRoas>0?policy.targetRoas:null;
    c.decision=c.learning?"학습 중 · 판단 보류":c.metrics.roas==null?"매출 미집계":c.metrics.impressions<cfg.minimumImpressions?"표본 부족":target==null?"목표 확인 필요":c.metrics.roas>=target?"목표 충족":"개선 검토";
    c.confidence="현재 기간의 관찰 · 원인 확정 아님";
  }
  const briefs=[];
  for(const [scope,scopeCreatives] of byScope){
    const eligible=scopeCreatives.filter(c=>c.metrics.cost>0&&c.metrics.roas!=null&&c.metrics.impressions>=cfg.minimumImpressions&&!c.learning);
    const ranked=[...eligible].sort((a,b)=>b.metrics.roas-a.metrics.roas||b.metrics.cost-a.metrics.cost);
    const comparators=ranked.slice(0,Math.min(3,Math.floor(ranked.length/2)));
    const targets=[...ranked].reverse().filter(c=>["A","B","D"].includes(c.code)&&!comparators.includes(c)).slice(0,2);
    for(const c of targets){
      const id="B-"+creativeScopeHash(c.scope)+"-"+c.adId+"-"+(c.dates.at(-1)||"undated");
      briefs.push({id,source:c,comparators,
        hypothesis:c.code==="B"?"새 상황에서 제품의 필요성과 구매 방법을 명확히 보여주면 클릭과 구매 효율이 개선되는지 확인해요.":"고객이 겪는 구체적인 상황으로 시작하는 새 이야기가 시청 유지와 구매 효율을 함께 높이는지 확인해요.",
        beats:[["0–3초","고객이 겪는 새로운 상황과 제품을 한 화면에 보여줘요."],["3–10초","제품을 실제로 쓰는 순서를 짧게 보여줘요."],["10–17초","확인된 제품 정보로 선택할 이유 한 가지를 설명해요."],["17–20초","제품명과 구매 방법을 알려줘요."]],
        nextCheck:"다음 동일 기간·같은 기여 기준의 ROAS, 클릭률, 3초 시청률을 비교해요.",
        guard:"새 이야기 기획 초안입니다. 비교 소재의 컷·대사를 복제하지 않아요. 영상 관측·제품 정보·표현 검수를 거쳐 제작하세요."});
    }
  }
  return {schemaVersion:1,policy:cfg,creatives,briefs,
    warning:"계정·캠페인·통화·기여 기준을 맞춘 비교입니다. 상대 상위는 수익 보장이나 승자 확정이 아닙니다. 자동 중단·증액·영상 생성·광고 등록은 실행하지 않습니다."};
}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const n=v=>v==null?"미집계":Number(v).toLocaleString("ko-KR",{maximumFractionDigits:1});
export function creativeLearningReport(rows,policy={},part="all"){
  const a=analyzeCreativeLearning(rows,policy);
  if(!a.creatives.length)return "";
  const ratio=value=>n(value)+(value==null?"":"%");
  const cards=a.creatives.map(c=>'<article class="diagnosis-card"><div class="diagnosis-top"><span>'+esc(c.basis[0]||'광고')+'</span><b>'+esc(c.decision)+'</b></div><h4>'+esc(c.name)+'</h4><p class="diagnosis-scope">'+esc(c.basis.slice(1).join(' · '))+'</p><dl><div><dt>광고비 대비 매출</dt><dd>'+ratio(c.metrics.roas)+'</dd></div><div><dt>클릭률</dt><dd>'+ratio(c.metrics.ctr)+'</dd></div><div><dt>3초 시청률</dt><dd>'+ratio(c.hook)+'</dd></div><div><dt>1,000회 노출 비용</dt><dd>'+n(c.metrics.cpm)+' '+esc(c.basis[1]||'통화 미확인')+'</dd></div></dl><div class="diagnosis-action"><b>'+esc(c.problem)+'</b><p>'+esc(c.action)+'</p></div><details><summary>판단에 사용한 수치와 비교 기준</summary><p>노출 '+n(c.metrics.impressions)+'회 · 영상 시작 '+n(c.starts)+'회 · 같은 조건의 비교 소재 '+n(c.peerCount)+'개 · 노출 비용 중앙값 '+n(c.cpmMedian)+'</p><p>'+esc(c.confidence)+'</p></details></article>');
  const diagnosis='<h3>소재별로 무엇을 바꿔야 할까요?</h3><p>구매 성과와 관심 지표를 나눠 읽고, 수치로 확인한 약점을 다음 행동으로 연결해요.</p><div class="diagnosis-grid">'+cards.slice(0,4).join('')+'</div>'+(cards.length>4?'<details class="diagnosis-more"><summary>나머지 '+n(cards.length-4)+'개 소재 진단 보기</summary><div class="diagnosis-grid">'+cards.slice(4).join('')+'</div></details>':'')+'<details class="diagnosis-basis"><summary>진단 참고 기준 확인</summary><p>노출 '+n(a.policy.minimumImpressions)+'회 · 영상 시작 '+n(a.policy.minimumVideoStarts)+'회 · 클릭률 '+n(a.policy.ctrLow)+'% · 3초 시청률 '+n(a.policy.hookLow)+'% · 노출 단가 비교 소재 '+n(a.policy.minimumPeerCreatives)+'개 이상. 브랜드별 재검토가 필요한 참고값입니다.</p></details>';
  const production='<h3>다음 콘텐츠 기획·제작 인계</h3>'+(a.briefs.length?a.briefs.map(b=>'<details class="block"><summary>'+esc(b.id)+' · 새 소재 기획안 펼치기</summary><p><b>학습 근거</b> '+esc(b.source.name)+' · ROAS '+n(b.source.metrics.roas)+'% · 클릭률 '+n(b.source.metrics.ctr)+'% · 3초 시청률 '+n(b.source.hook)+'%</p><p><b>비교할 상대 상위 소재</b> '+esc(b.comparators.map(c=>c.name+" (ROAS "+n(c.metrics.roas)+"%)").join(" / ")||"비교 표본 부족")+'</p><p><b>이번 가설</b> '+esc(b.hypothesis)+'</p><ol>'+b.beats.map(([time,scene])=>'<li><b>'+esc(time)+'</b> '+esc(scene)+'</li>').join("")+'</ol><p><b>제작 전 확인</b> 대상 고객 · 제품 정보 · 사용 장면 · 허용 표현 · 음성·자막 · 예상 제작비</p><p>'+esc(b.guard)+'</p><p><b>결과 연결</b> 새 광고 이름에 ['+esc(b.id)+']를 넣어 다음 보고서에서 성과를 찾으세요.</p><p>'+esc(b.nextCheck)+'</p></details>').join(""):'<p>충분한 비교 표본과 소재 개선 근거가 확보되면 조건별 최대 2편의 기획안을 표시합니다. 자료가 부족하거나 타깃·구매 과정 점검이 먼저인 경우에는 제작을 권하지 않습니다.</p>');
  return '<article class="block creative-learning">'+(part==='production'?'':diagnosis)+(part==='diagnosis'?'':production)+'<p class="meta">'+esc(a.warning)+'</p></article>';
}
