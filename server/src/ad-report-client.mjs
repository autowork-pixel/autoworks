import { enrichMetaAdMetadata } from "./meta-ad-metadata.mjs";
import { ApiError } from "./domain.mjs";
import { buildGoogleAdsQuery, mapGoogleAdsSearchStream } from "./google-ads-report.mjs";
import { buildKakaoMomentReportUrl, mapKakaoMomentReport } from "./kakao-moment-report.mjs";
import { buildMetaAdsInsightsUrl, mapMetaAdsInsights } from "./meta-ads-report.mjs";

import { naverAdHeaders, mapNaverCampaignStats } from "./naver-ad-report.mjs";
import { fetchNaverSearchTerms } from "./naver-search-terms.mjs";
import { fetchNaverKeywordStats } from "./naver-keyword-stats.mjs";

async function providerJson(url, options, fetchImpl) {
  let response;
  try { response = await fetchImpl(url, { ...options, redirect: "error", signal: AbortSignal.timeout(20_000) }); }
  catch { throw new ApiError("PROVIDER_UNAVAILABLE", "광고 매체 API에 연결하지 못했습니다.", 503); }
  if (!response.ok) {
    const code = [400, 401, 403].includes(response.status) ? "PROVIDER_AUTH_FAILED" : response.status === 429 ? "PROVIDER_RATE_LIMIT" : "PROVIDER_UNAVAILABLE";
    let providerCode="";
    try{const body=await response.json();const value=body?.code??body?.error?.code;if(/^[A-Za-z0-9_-]{1,30}$/.test(String(value??"")))providerCode=String(value);}catch{}
    const path=new URL(url).pathname,naver=new URL(url).hostname==="api.searchad.naver.com";
    const stage=path==="/ncc/campaigns"?"캠페인 목록":path==="/stats"?"기간별 성과":"광고 보고서";
    const hint=response.status===401||response.status===403?"광고계정 접근 권한과 저장한 고객 ID를 확인해주세요.":response.status===429?"호출 한도에 도달했습니다. 잠시 후 다시 실행해주세요.":response.status===400?"조회 기간과 광고 유형에 맞는 요청 항목을 확인해야 합니다.":"제공자 응답을 확인한 뒤 다시 실행해주세요.";
    throw new ApiError(code, (naver?"네이버 검색광고 "+stage:"광고 매체 보고서")+" 수집 실패 · HTTP "+response.status+(providerCode?" · 코드 "+providerCode:"")+". "+hint, response.status === 429 ? 429 : 502);
  }
  try { return await response.json(); }
  catch { throw new ApiError("PROVIDER_INVALID_RESPONSE", "광고 매체 응답을 읽지 못했습니다.", 502); }
}

async function meta({ input, credentials, fetchImpl }) {
  const url = buildMetaAdsInsightsUrl({ adAccountId: credentials.adAccountId, since: input.since, until: input.until, detail: true });
  const rows = [];
  const cursors = new Set();
  for (let page = 0; page < 100; page++) {
    const payload = await providerJson(url, { headers: { accept: "application/json", authorization: `Bearer ${credentials.accessToken}` } }, fetchImpl);
    rows.push(...mapMetaAdsInsights(payload, { accountId: credentials.adAccountId }));
    if (rows.length > 10000) throw new ApiError("PROVIDER_INVALID_RESPONSE", "광고 상세 행이 10000개를 초과했습니다. 기간을 줄여주세요.", 502);
    if (!payload.paging?.next) return enrichMetaAdMetadata(rows,{accessToken:credentials.accessToken,fetchImpl});
    const after = payload.paging?.cursors?.after;
    if (!after || cursors.has(after)) throw new ApiError("PROVIDER_INVALID_RESPONSE", "광고 페이지를 완전하게 읽지 못했습니다.", 502);
    cursors.add(after);
    url.searchParams.set("after", after);
  }
  throw new ApiError("PROVIDER_INVALID_RESPONSE", "광고 페이지 한도를 초과했습니다.", 502);
}

async function google({ input, credentials, fetchImpl }) {
  const tokenBody = new URLSearchParams({ client_id: credentials.clientId, client_secret: credentials.clientSecret,
    refresh_token: credentials.refreshToken, grant_type: "refresh_token" });
  const token = await providerJson("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: tokenBody }, fetchImpl);
  if (typeof token.access_token !== "string" || !token.access_token) throw new ApiError("PROVIDER_AUTH_FAILED", "Google Ads 인증을 갱신하지 못했습니다.", 502);
  const customerId = credentials.customerId.replaceAll("-", "");
  const headers = { accept: "application/json", "content-type": "application/json", authorization: `Bearer ${token.access_token}` };
  if (credentials.loginCustomerId) headers["login-customer-id"] = credentials.loginCustomerId.replaceAll("-", "");
  const payload = await providerJson(`https://googleads.googleapis.com/v26/customers/${customerId}/googleAds:searchStream`, {
    method: "POST", headers, body: JSON.stringify({ query: buildGoogleAdsQuery({ ...input, detail: true }) })
  }, fetchImpl);
  return mapGoogleAdsSearchStream(payload);
}

async function kakao({ input, credentials, fetchImpl }) {
  const url = buildKakaoMomentReportUrl(input);
  const payload = await providerJson(url, { headers: { accept: "application/json", authorization: `Bearer ${credentials.businessAccessToken}`,
    adAccountId: credentials.adAccountId } }, fetchImpl);
  return mapKakaoMomentReport(payload, { accountId: credentials.adAccountId });
}

async function naver({ input, credentials, fetchImpl, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  // Report the non-secret account identifier actually read from the encrypted connection.
  const customerId=/^\d{1,20}$/.test(String(credentials.customerId||""))?String(credentials.customerId):"형식 확인 필요";
  const read=async(url,path)=>{
    try{return await providerJson(url,{headers:naverAdHeaders(credentials,path)},fetchImpl);}
    catch(error){if(error instanceof ApiError)throw new ApiError(error.code,error.message+" 연결 고객 ID: "+customerId,error.status);throw error;}
  };
  const campaigns = await read("https://api.searchad.naver.com/ncc/campaigns","/ncc/campaigns");
  if (!Array.isArray(campaigns) || campaigns.length > 100) throw new ApiError("PROVIDER_INVALID_RESPONSE","네이버 캠페인 목록이 올바르지 않거나 100개를 초과했습니다.",502);
  const rows = [],previousRows=[];
  const days=(Date.parse(input.until)-Date.parse(input.since))/86400000+1;
  const comparisonSince=new Date(Date.parse(input.since)-days*86400000).toISOString().slice(0,10);
  for (const [index, campaign] of campaigns.entries()) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(campaign.nccCampaignId || "")) throw new ApiError("PROVIDER_INVALID_RESPONSE","네이버 캠페인 ID를 확인할 수 없습니다.",502);
    if (index) await sleep(500);
    const url = new URL("https://api.searchad.naver.com/stats");
    url.searchParams.set("id",campaign.nccCampaignId);url.searchParams.set("fields",JSON.stringify(["impCnt","clkCnt","salesAmt","ccnt","convAmt"]));
    url.searchParams.set("timeRange",JSON.stringify({since:comparisonSince,until:input.until}));url.searchParams.set("timeIncrement","1");
    const payload = await read(url,"/stats");
    for(const row of mapNaverCampaignStats(payload,{accountId:credentials.customerId,campaignId:campaign.nccCampaignId,campaignName:campaign.name,campaignType:campaign.campaignTp,since:comparisonSince,until:input.until})){(row.date<input.since?previousRows:rows).push(row);}
  }
  rows.previousRows=previousRows;
  rows.keywordStats = await fetchNaverKeywordStats({input:{...input,accountId:credentials.customerId},campaigns,read,sleep});
  rows.searchTerms = await fetchNaverSearchTerms({input,credentials,campaigns,fetchImpl,sleep});
  return rows;
}

const clients = Object.freeze({ "naver-searchad": naver, "meta-ads": meta, "google-ads": google, "kakao-moment": kakao });

export async function fetchAdReport({ provider, input, credentials, fetchImpl = fetch, sleep }) {
  const client = clients[provider];
  if (!client) throw new ApiError("INVALID_INPUT", "지원하지 않는 광고 매체입니다.");
  const rows = await client({ input, credentials, fetchImpl, sleep });
  if (!rows.length) throw new ApiError("PROVIDER_NO_DATA", "선택한 기간에 광고 성과 데이터가 없습니다.", 404);
  return rows;
}
