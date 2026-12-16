const n=v=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
const change=(a,b)=>b>0?((a/b-1)*100):null;
export function queryDecision(item,baseline={},policy={}){
 const m=item.metrics,b=baseline||{},name='‘'+item.keyword+'’',money=v=>n(v)+'원',evidence=name+'에 '+money(m.cost||0)+'을 써서 '+n(m.clicks||0)+'회 클릭했어요.';
 if(item.intent!=='브랜드 검색어'&&m.conversions>=3&&m.clicks>=5&&m.roas!=null&&b.roas>0&&m.roas>=b.roas*1.5&&(policy.targetRoas==null||m.roas>=policy.targetRoas)&&(policy.targetCpa==null||m.cpa<=policy.targetCpa))return {decision:'소규모 확대 검토',reason:evidence+' 전환 '+n(m.conversions)+'건, ROAS '+n(m.roas)+'%로 같은 유형 평균 '+n(b.roas)+'%보다 높아요.',action:name+'는 전환 '+n(m.conversions)+'건을 만들었어요. 마진을 확인한 뒤 입찰가를 최대 10%만 올려 시험하고, 전환당 비용 '+money(m.cpa)+'이 유지되는지 확인하세요.'};
 if(m.conversions===0&&m.cost>=3000&&m.clicks>=5)return {decision:'추가 지출 점검',reason:evidence+' 기록된 전환은 0건이에요. 아직 클릭이 적어 비효율로 확정하지는 않아요.',action:name+'는 '+money(m.cost)+'을 썼지만 전환이 없어요. 입찰 증액을 멈추고 검색 결과에 나온 상품·가격·첫 화면이 검색 의도와 맞는지 확인하세요. '+(b.cpa>0&&m.cost>=b.cpa?'같은 유형의 평균 전환 비용 '+money(b.cpa)+'도 넘었으므로 입찰가를 10% 낮춰 시험해보세요.':'확인 전에는 예산을 더 늘리지 마세요.')};
 if(m.conversions==null)return {decision:'유입 품질 확인',reason:evidence+' 이 검색어 보고서는 개별 검색어의 전환·매출을 제공하지 않아요.',action:name+'의 클릭당 비용은 '+money(m.cpc||0)+'이에요. '+(b.cpc>0&&m.cpc>b.cpc*1.3?'같은 유형 평균 '+money(b.cpc)+'보다 높으니 연결된 등록 키워드의 전환당 비용을 확인하고, 성과가 낮으면 그 키워드 입찰을 10% 줄여보세요.':'광고 제목과 연결 페이지가 이 검색어에 답하는지 확인하세요. 상위 광고그룹의 전환 성과를 확인한 뒤 입찰을 조정하세요.')};
 if(m.conversions>0&&m.cost>=3000&&m.roas!=null&&b.roas>0&&m.roas<b.roas*.5)return{decision:'입찰 하향 시험',reason:evidence+' 전환은 있지만 ROAS '+n(m.roas)+'%가 평균 '+n(b.roas)+'%의 절반보다 낮아요.',action:name+'의 입찰가를 10% 낮춰 시험하세요. 전환 '+n(m.conversions)+'건이 유지되는지와 전환당 '+money(m.cpa)+'이 줄어드는지 함께 확인하세요.'};
 if(m.conversions>0)return {decision:'전환 경로 유지',reason:evidence+' 전환 '+n(m.conversions)+'건, 전환당 비용 '+money(m.cpa)+'이에요.',action:name+'에서 전환 '+n(m.conversions)+'건이 나왔어요. '+(b.cpa>0&&m.cpa>b.cpa*1.3?'전환당 비용이 평균 '+money(b.cpa)+'보다 높으니 할인·배송·결제 단계부터 점검하고 증액은 보류하세요.':'현재 입찰을 유지하고 이 검색어가 들어간 제목·상품 정보를 보강하세요. 다음 기간에도 전환당 '+money(m.cpa)+' 안팎을 유지하는지 확인하세요.')};
 return {decision:'소액 유입 점검',reason:evidence+' 전환 판단을 하기에는 클릭이 적어요.',action:name+'로 들어온 '+n(m.clicks||0)+'회 클릭이 상품과 맞는지 먼저 살펴보세요. 관련 없는 뜻이면 제외 검색어로 검토하고, 관련 있으면 현재 입찰을 유지한 채 상품 설명에 이 검색어의 질문을 보강하세요.'};
}
export function campaignDecision(m,p,baseline={}){
 const roasChange=p?.roas!=null&&m.roas!=null?m.roas-p.roas:null,spend=p?change(m.cost,p.cost):null,conversions=p?change(m.conversions,p.conversions):null;
 if(m.conversions===0&&m.cost>0)return{decision:'전환 없는 지출 점검',action:n(m.cost)+'원을 썼지만 전환이 없어요. 비용이 큰 검색어의 상품 적합성을 확인하고 입찰 증액을 멈추세요.'};
 if(roasChange!=null&&roasChange<0&&spend>10)return{decision:'증액 되돌리기 검토',action:'광고비는 '+n(spend)+'% 늘었는데 ROAS는 '+n(Math.abs(roasChange))+'%p 낮아졌어요. 새로 늘린 예산을 줄이고 비용이 큰 검색어부터 점검하세요.'};
 if(roasChange!=null&&roasChange>0&&m.conversions>=3)return{decision:'효율 개선 · 소규모 시험',action:'ROAS가 전주보다 '+n(roasChange)+'%p 좋아졌고 전환 '+n(m.conversions)+'건이 나왔어요. 마진이 맞으면 예산을 최대 10% 늘려 시험하세요.'};
 if(p?.cpa>0&&m.cpa>p.cpa*1.2)return{decision:'전환 비용 낮추기',action:'전환당 비용이 '+n(p.cpa)+'원에서 '+n(m.cpa)+'원으로 늘었어요. 비용이 큰 검색어의 입찰을 낮추고 상세 페이지의 가격·배송 조건을 확인하세요.'};
 if(conversions!=null&&conversions<0)return{decision:'전환 감소 원인 확인',action:'전환이 '+n(p.conversions)+'건에서 '+n(m.conversions)+'건으로 줄었어요. 검색어별 클릭 감소와 상품 재고·판매 조건 변화를 확인하세요.'};
 if(m.roas!=null&&baseline.roas>0&&m.roas<baseline.roas*.5)return{decision:'낮은 매출 효율 점검',action:'ROAS '+n(m.roas)+'%가 같은 광고유형 평균 '+n(baseline.roas)+'%의 절반보다 낮아요. 지출이 큰 검색어부터 입찰을 낮춰 시험하세요.'};
 return{decision:p?'전주 변화 확인':'현재 성과 점검',action:p?'전환 '+n(p.conversions??0)+'→'+n(m.conversions??0)+'건, 비용 '+n(p.cost??0)+'→'+n(m.cost??0)+'원이에요. 성과가 난 검색어를 남기고 전환 없는 지출부터 따로 확인하세요.':'전환 '+n(m.conversions??0)+'건·전환당 '+n(m.cpa??0)+'원이에요. 비용 상위 검색어의 전환 여부를 확인하고 예산 배분을 정하세요.'};
}
