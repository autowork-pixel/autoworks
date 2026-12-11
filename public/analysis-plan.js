import { brandSearchScope, matchesProfileBrand } from "./report-keywords.js?v=20261206";

export const analysisChoices = [
  { id: "trends", title: "브랜드·SKU 검색량", providers: ["naver-searchad", "naver-api-hub"], tool: "brand-search" },
  { id: "mentions", title: "최근 7일 브랜드 언급 콘텐츠", providers: [], tool: "brand-mentions" },
  { id: "meta", title: "Meta 광고 성과", providers: ["meta-ads"], tool: "weekly-ad", section: "display" },
  { id: "google", title: "Google 광고 성과", providers: ["google-ads"], tool: "weekly-ad", section: "display" },
  { id: "naver", title: "네이버 검색광고", providers: ["naver-searchad"], tool: "weekly-ad", section: "search" },
  { id: "adtrends", title: "소재 개선을 위한 공개 광고 표본", providers: ["apify"], tool: "ad-library" },
  { id: "seo", title: "네이버 검색 노출", providers: ["naver-search"], tool: "naver-visibility" },
  { id: "influencers", title: "YouTube 협업 계정 · 최대 10건", providers: ["youtube"], tool: "influencer-candidate" },
  { id: "instagram-creators", title: "Instagram 협업 계정 · 최대 10건", providers: ["apify"], tool: "influencer-candidate", section:"influencers" },
  { id: "x-creators", title: "X 협업 계정 · 최대 10건", providers: ["apify"], tool: "influencer-candidate", section:"influencers" },
  { id: "authenticity", title: "공식 SNS 계정 점검", providers: [], tool: "account-authenticity" },
  { id: "references", title: "화제 콘텐츠", providers: ["youtube"], tool: "content-reference" }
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
    const key = (row.creativeVideoAnalysis ? row.creativeVideoAnalysis.sourceKey+"|" : "")+row.tool + "|" + (row.provider || "") + (row.tool === "influencer-candidate"?"|"+(row.searchPlan?.platform||"YouTube"):"") + (row.adImport ? "|" + (row.platformName || "") : "") + (["ad-library","content-reference"].includes(row.tool) ? "|" + row.query + "|" + row.country : "");
    if (seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0,12).map(row => row.id);
}

export function buildAnalysisJob(id, { profile, projectId, keyword, since, until, idempotencyKey }) {
  if (!brandSearchScope(profile).includes(keyword)) throw new Error("브랜드 설정에 저장한 키워드를 선택해주세요.");
  const base = { projectId, idempotencyKey }, brand = profile.brandName;
  if (["meta","google","naver"].includes(id)) return { path: "ad-report-runs", body: { ...base, provider: {meta:"meta-ads",google:"google-ads",naver:"naver-searchad"}[id], since, until } };
  if (id === "trends") return { path: "brand-search-runs", queued: true, body: { ...base, brand, competitors: (profile.competitors || []).map(row => row.name), keywords: profile.subKeywords || [], displayPeriodDays: 180, roundingUnit: 1 } };
  if (id === "mentions") return { path: "brand-mention-runs", body: { ...base, brand } };
  if (id === "adtrends") return { path: "ad-library-runs", body: { ...base, keyword, country: "KR", source: "apify", mediaType: "all", limit: 20 } };
  if (id === "seo") return { path: "naver-visibility-runs", body: { ...base, brand, aliases: [], keywords: [keyword], officialDomains: [profile.website], resultCount: 20 } };
  if (["influencers","instagram-creators","x-creators"].includes(id)) return { path: "influencer-candidate-runs", body: { ...base, brand, platform:({influencers:"YouTube","instagram-creators":"Instagram","x-creators":"X"})[id], keywords: [...new Set([keyword,...(profile.subKeywords||[]),profile.industry].filter(Boolean))].slice(0,5), subscriberMin: 1000, subscriberMax: 1000000, candidateCount: 10 } };
  if (id === "authenticity") return { path: "account-authenticity-runs", body: { ...base, url: profile.snsInstagram || profile.snsYoutube, enableSearchLift: false, enableAiBrand: false } };
  if (id === "references") return { path: "content-reference-runs", body: { ...base, brand, category: profile.industry, keywords: [keyword], target: "브랜드 제품에 관심 있는 고객", strengths: [], periodDays: 180, collectCount: 10 } };
  throw new Error("지원하지 않는 분석입니다.");
}
