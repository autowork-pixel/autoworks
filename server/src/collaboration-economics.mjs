// Reference coefficients supplied by the customer. Historical sales stay in the customer's server-side workspace.
export const ECONOMICS_POLICY = Object.freeze({ targetCpv: 10, expensiveCpv: 60, replyHigh: .04, viralViewsPerFollower: 2, shallowCommentsHigh: .1 });
export function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length/2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
}
export function quantile(values, q) {
  const sorted = values.filter(Number.isFinite).sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const position=(sorted.length-1)*q, low=Math.floor(position), high=Math.ceil(position);
  return sorted[low]+(sorted[high]-sorted[low])*(position-low);
}
export function audienceFit(classification) {
  if (!classification || !["스토리","브이로그","정보","밈","기타"].includes(classification.format) || typeof classification.persona !== "boolean") return {level:"확인 불가",reason:"콘텐츠 분류 근거가 없습니다."};
  if (classification.format === "밈" || !classification.persona) return {level:"하",reason:"고정 인물의 관계와 이야기 근거가 약합니다.",classification};
  if (["스토리","브이로그"].includes(classification.format) && ["부부·커플","가족","친구·동료"].includes(classification.relation)) return {level:"상",reason:"고정 인물과 관계 중심 이야기 형식입니다.",classification};
  return {level:"중",reason:"정보·리뷰 또는 1인 이야기 형식입니다.",classification};
}
export function estimateCollaboration({platform,followers,medianViews,verdict,fandom={},references=null,audienceClassification=null,policy={}}) {
  const config={...ECONOMICS_POLICY,...policy};
  const factors={"진성 소통":1,"판단 보류":.7,"조회수 작업 의심":.3};
  const factor=factors[verdict];
  const views=Number.isFinite(medianViews)&&medianViews>0&&factor!=null?medianViews*factor:null;
  const vpf=followers>0 && medianViews!=null ? medianViews/followers:null;
  let fandomLevel="중";
  if ((vpf!=null&&vpf>=config.viralViewsPerFollower)||(fandom.lowRatio!=null&&fandom.lowRatio>=config.shallowCommentsHigh)) fandomLevel="하";
  else if (fandom.ownerReplyRatio!=null&&fandom.ownerReplyRatio>=config.replyHigh) fandomLevel="상";
  const verified=platform==="youtube";
  const ppl={status:views==null?"추산 불가":"참고 추정",expectedViews:views,targetCpv:config.targetCpv,referenceCost:views==null?null:views*config.targetCpv,expensiveCost:views==null?null:views*config.expensiveCpv};
  ppl.status=views==null?"추산 불가":"참고 추정";
  const samePlatform=(references?.cases||[]).filter(item=>item.platform===platform&&Number.isFinite(item.sales)&&item.sales>=0&&Number.isFinite(item.median)&&item.median>0);
  const allCases=(references?.cases||[]).filter(item=>Number.isFinite(item.sales)&&item.sales>=0&&Number.isFinite(item.median)&&item.median>0);
  const pool=samePlatform.length>=3?samePlatform:allCases;
  const mixedPlatforms=samePlatform.length<3;
  const rates=pool.map(item=>item.sales/item.median);
  const referenceReady=rates.length>0 && typeof references?.updatedAt==="string";
  const groupBuy=referenceReady&&views!=null ? {
    status:"참고 추정",low:views*quantile(rates,.25),base:views*quantile(rates,verified?({"상":.75,"중":.5,"하":.25}[fandomLevel]):.5),
    high:views*quantile(rates,.75),referenceCount:rates.length,mixedPlatforms,referenceUpdatedAt:references.updatedAt
  }:{status:views==null?"조회수 근거 부족":"유효 기준 사례 등록 필요",low:null,base:null,high:null,referenceCount:rates.length};
  return {schemaVersion:1,medianViews,factor:factor??null,fandom:{...fandom,level:fandomLevel,verified,viewsPerFollower:vpf},ppl,groupBuy,audience:audienceFit(audienceClassification),
    notes:["고객이 제공한 초기 추정 계수이며 확정 매출·견적을 뜻하지 않습니다.","시청자 적합도는 참고 신호이며 공구 매출 계산에 반영하지 않습니다.","같은 플랫폼 사례가 3건 미만이면 전체 기준 사례를 사용하며 혼합 여부를 표시합니다."]};
}
