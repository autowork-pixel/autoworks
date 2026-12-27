import {analysisWindow} from './analysis-period.js?v=20261227-periods';
import { brandSearchScope, matchesProfileBrand } from "./report-keywords.js?v=20261206";

export const analysisChoices = [
  { id: "trends", title: "브랜드·SKU 검색량", providers: ["naver-keywords", "naver-api-hub"], tool: "brand-search" },
  { id: "mentions", section:"trends", title: "선택 기간 브랜드 언급 콘텐츠", providers: [], tool: "brand-mentions" },
  { id: "meta", title: "Meta 광고 성과", providers: ["meta-ads"], tool: "weekly-ad", section: "display" },
  { id: "google", title: "Google 광고 성과", providers: ["google-ads"], tool: "weekly-ad", section: "display" },
  { id: "naver", title: "네이버 검색광고", providers: ["naver-searchad"], tool: "weekly-ad", section: "search" },
  { id: "adtrends", section:"creative", title: "소재 개선을 위한 공개 광고 표본", providers: ["apify"], tool: "ad-library" },
  { id: "seo", title: "네이버 검색 노출 · 블로그·웹", providers: ["naver-search"], tool: "naver-visibility" },
  { id: "influencers", title: "YouTube 협업 계정 · 그룹별 5명", providers: ["youtube"], tool: "influencer-candidate" },
  { id: "instagram-creators", title: "Instagram 협업 계정 · 그룹별 5명", providers: ["apify"], tool: "influencer-candidate", section:"influencers" },
  { id: "x-creators", title: "X 협업 계정 · 그룹별 5명", providers: ["apify"], tool: "influencer-candidate", section:"influencers" },
  { id: "references", section:"creative", title: "광고 소재 트렌드 참고 영상", providers: ["youtube"], tool: "content-reference" }
];

export function analysisProject(projects, profile) { return projects.find(item => matchesProfileBrand(item.brandName || item.brand, profile)); }
export function latestAnalysisSources(reports, projectId, sections) {
  const selected = new Set(sections), seen = new Set();
  if(selected.has("display")||selected.has("adtrends"))selected.add("creative");
  return reports.filter(row => row.projectId === projectId && row.status === "ready").slice().sort((a,b) => {
    const stamp = row => row.createdAt?.toMillis?.() ?? (row.createdAt?.seconds ? row.createdAt.seconds * 1000 : Date.parse(row.capturedAt || row.createdAt || "") || 0);
    return stamp(b) - stamp(a);
  }).filter(row => {
    const choice = row.creativeVideoAnalysis ? {id:"creative"} : row.adImport ? {section:"display",id:"display"} : analysisChoices.find(item => item.tool === row.tool && (row.tool !== "weekly-ad" || ({"meta-ads":"meta","google-ads":"google","naver-searchad":"naver"}[row.provider] || "naver") === item.id));
    if (!choice || (!selected.has(choice.section || choice.id)&&!(["adtrends","references"].includes(choice.id)&&selected.has("creative")))) return false;
    const key = (row.creativeVideoAnalysis ? row.creativeVideoAnalysis.sourceKey+"|" : "")+row.tool + "|" + (row.provider || "") + (row.tool === "influencer-candidate"?"|"+(row.searchPlan?.platform||"YouTube"):"") + (row.adImport ? "|" + (row.platformName || "") : "") + (row.tool==="ad-library" ? "|" + row.query + "|" + row.country : "");
    if (seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0,12).map(row => row.id);
}

export function buildAnalysisJob(id, { profile, projectId, keyword, since, until, periodDays=7, idempotencyKey }) {
  if (!brandSearchScope(profile).includes(keyword)) throw new Error("브랜드 설정에 저장한 키워드를 선택해주세요.");
  const range=analysisWindow(periodDays,new Date(),until);
  const base = { projectId, idempotencyKey, periodDays }, brand = profile.brandName;
  if (["meta","google","naver"].includes(id)) return { path: "ad-report-runs", body: { ...base, provider: {meta:"meta-ads",google:"google-ads",naver:"naver-searchad"}[id], since:range.since, until:range.until } };
  if (id === "trends") return { path: "brand-search-runs", queued: true, body: { ...base, brand, competitors: (profile.competitors || []).map(row => row.name), keywords: profile.subKeywords || [], displayPeriodDays: periodDays, roundingUnit: 1 } };
  if (id === "mentions") return { path: "brand-mention-runs", body: { ...base, brand } };
  if (id === "adtrends") return { path: "ad-library-runs", body: { ...base, keyword, country: "KR", source: "apify", mediaType: "all", limit: 20 } };
  if (id === "seo") return { path: "naver-visibility-runs", body: { ...base, brand, aliases: [], keywords: [keyword], officialDomains: [profile.website], resultCount: 20 } };
  if (["influencers","instagram-creators","x-creators"].includes(id)) return { path: "influencer-candidate-runs", body: { ...base, brand, platform:({influencers:"YouTube","instagram-creators":"Instagram","x-creators":"X"})[id], keywords: [profile.industry].filter(Boolean), contextKeywords: (profile.subKeywords||[]).filter(value=>!value.replace(/\s/g,"").includes(brand.replace(/\s/g,""))).slice(0,5), subscriberMin: 10000, subscriberMax: 1000000, candidateCount: 10 } };
  if (id === "references") return { path: "content-reference-runs", body: { ...base, brand, category: profile.industry, keywords: [profile.industry], target: "같은 카테고리 제품에 관심 있는 고객", strengths: [], periodDays, collectCount: 10 } };
  throw new Error("지원하지 않는 분석입니다.");
}

export const analysisGroups = [{"id":"trends","number":"01","title":"브랜드 검색량 추이","copy":"브랜드·SKU의 검색 수요와 최근 언급"},{"id":"display","number":"02","title":"디스플레이 광고","copy":"Meta·Google 광고 성과와 기존 소재 진단"},{"id":"search","number":"03","title":"검색광고","copy":"네이버 검색광고의 비용·클릭·구매 성과"},{"id":"seo","number":"04","title":"네이버 검색 노출","copy":"선택한 검색어에서 브랜드가 보이는 영역"},{"id":"creative","number":"05","title":"광고 소재 트렌드","copy":"공개 광고와 참고 영상에서 다음 소재 찾기"},{"id":"influencers","number":"06","title":"인플루언서 후보","copy":"플랫폼별 후보 10명과 공개 반응 비교"}];
