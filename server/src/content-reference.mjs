import {analysisWindow} from './analysis-period.mjs';
import { marketTerms, marketTopicTerms, topicMatches, contentPerformance, marketDiscoveryQueries, TREND_MINIMUM_VIEWS } from './market-discovery.mjs';
import { createHash } from "node:crypto";
import { ApiError } from "./domain.mjs";

const periods = new Set([3, 7, 30]);

function cleanText(value, label, maximum) {
  if (typeof value !== "string" || !value.trim() || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new ApiError("INVALID_INPUT", `${label} 값이 올바르지 않습니다.`);
  }
  return value.trim();
}

function cleanList(value, label, maximum = 5) {
  if (!Array.isArray(value) || value.length < 1 || value.length > maximum) throw new ApiError("INVALID_INPUT", `${label}은 1~${maximum}개여야 합니다.`);
  const result = [...new Set(value.map(item => cleanText(item, label, 80)))];
  if (!result.length) throw new ApiError("INVALID_INPUT", `${label} 값이 필요합니다.`);
  return result;
}

export function normalizeContentReferenceInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(body.projectId || "") ||
      !/^[A-Za-z0-9_-]{16,128}$/.test(body.idempotencyKey || "")) {
    throw new ApiError("INVALID_INPUT", "콘텐츠 레퍼런스 요청 정보가 올바르지 않습니다.");
  }
  const strengths = body.strengths == null || body.strengths.length === 0 ? [] : cleanList(body.strengths, "강점");
  if (!periods.has(body.periodDays) || !Number.isInteger(body.collectCount) || body.collectCount < 5 || body.collectCount > 25) {
    throw new ApiError("INVALID_INPUT", "기간 또는 수집 개수가 올바르지 않습니다.");
  }
  return {
    projectId: body.projectId,
    brand: cleanText(body.brand, "브랜드", 80),
    category: cleanText(body.category, "카테고리", 80),
    keywords: cleanList(body.keywords, "키워드"),
    target: cleanText(body.target, "타깃 고객", 120),
    strengths,
    periodDays: body.periodDays,
    collectCount: body.collectCount,
    idempotencyKey: body.idempotencyKey
  };
}

export function contentReferenceDigest(input) {
  const { idempotencyKey, ...stable } = input;
  return createHash("sha256").update(JSON.stringify(stable)).digest("hex");
}

function count(value) {
  if (value == null) return null;
  if (!/^\d+$/.test(String(value))) throw new ApiError("PROVIDER_INVALID_RESPONSE", "YouTube 지표 형식이 올바르지 않습니다.", 502);
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new ApiError("PROVIDER_INVALID_RESPONSE", "YouTube 지표 범위를 초과했습니다.", 502);
  return number;
}

async function youtubeJson(endpoint, fetchImpl) {
  let response;
  try { response = await fetchImpl(endpoint, { redirect: "error", signal: AbortSignal.timeout(15_000), headers: { accept: "application/json" } }); }
  catch { throw new ApiError("PROVIDER_UNAVAILABLE", "YouTube API에 연결하지 못했습니다.", 503); }
  if (!response.ok) {
    const code = [400, 401, 403].includes(response.status) ? "PROVIDER_AUTH_FAILED" : response.status === 429 ? "PROVIDER_RATE_LIMIT" : "PROVIDER_UNAVAILABLE";
    throw new ApiError(code, "YouTube 콘텐츠 검색에 실패했습니다.", response.status === 429 ? 429 : 502);
  }
  try { return await response.json(); }
  catch { throw new ApiError("PROVIDER_INVALID_RESPONSE", "YouTube 응답을 읽지 못했습니다.", 502); }
}

export async function searchContentReferences({ input, apiKey, fetchImpl = fetch, now = () => new Date() }) {
  if (typeof apiKey !== "string" || !apiKey) throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "YouTube API 키 연결이 필요합니다.", 409);
  const capturedAt=now(),queries=marketDiscoveryQueries(input),seen=new Set(),found=new Map(),executed=[];
  if(!marketTerms(input).length)throw new ApiError("INVALID_INPUT","브랜드 설정에 제품 카테고리나 용도 키워드를 입력해주세요.");
  let extended=false;
  for(const periodDays of [input.periodDays]){
    if(found.size>=input.collectCount)break;
    extended=false;
    const window=analysisWindow(periodDays,capturedAt),publishedAfter=window.startAt;
    for(const query of queries){
      if(found.size>=input.collectCount)break;
      const endpoint=new URL("https://www.googleapis.com/youtube/v3/search");
      endpoint.search=new URLSearchParams({part:"snippet",type:"video",order:"viewCount",maxResults:"25",q:query,publishedAfter,publishedBefore:window.endAt,regionCode:"KR",relevanceLanguage:"ko",safeSearch:"moderate",key:apiKey}).toString();
      const search=await youtubeJson(endpoint,fetchImpl);executed.push({query,periodDays});
      const ids=[...new Set((Array.isArray(search?.items)?search.items:[]).map(item=>item?.id?.videoId).filter(id=>/^[A-Za-z0-9_-]{11}$/.test(id)&&!seen.has(id)))].slice(0,25);
      ids.forEach(id=>seen.add(id));if(!ids.length)continue;
      const videosEndpoint=new URL("https://www.googleapis.com/youtube/v3/videos");
      videosEndpoint.search=new URLSearchParams({part:"snippet,statistics",id:ids.join(","),key:apiKey}).toString();
      const payload=await youtubeJson(videosEndpoint,fetchImpl);
      for(const item of Array.isArray(payload?.items)?payload.items:[]){
        if(!ids.includes(item?.id)||!item?.snippet||!item?.statistics)continue;
        const views=count(item.statistics.viewCount),likes=count(item.statistics.likeCount),comments=count(item.statistics.commentCount);
        const row={platform:"YouTube",videoId:item.id,sourceUrl:"https://www.youtube.com/watch?v="+item.id,
          title:String(item.snippet.title||"제목 없음").slice(0,300),channelTitle:String(item.snippet.channelTitle||"채널 정보 없음").slice(0,200),
          thumbnailUrl:String(item.snippet.thumbnails?.medium?.url||item.snippet.thumbnails?.default?.url||"").slice(0,1000),
          publishedAt:item.snippet.publishedAt||null,viewCount:views,likeCount:likes,commentCount:comments,
          engagementRate:views&&likes!=null&&comments!=null?Number(((likes+comments)/views*100).toFixed(2)):null,capturedAt:capturedAt.toISOString()};
        const performance=contentPerformance(row,capturedAt.getTime());
        if(!item.snippet.publishedAt||Date.parse(item.snippet.publishedAt)<Date.parse(publishedAfter)||Date.parse(item.snippet.publishedAt)>Date.parse(window.endAt)||views<TREND_MINIMUM_VIEWS||!performance||!/[가-힣]/.test(row.title)||!topicMatches(row.title,marketTopicTerms(input)))continue;
        found.set(item.id,{...row,performance,discoveryQuery:query,discoveryPeriodDays:periodDays});
      }
    }
  }
  const rows=[...found.values()].sort((a,b)=>(a.performance.ageDays>30)-(b.performance.ageDays>30)||b.performance.score-a.performance.score).slice(0,input.collectCount);
  if(!rows.length)throw new ApiError("PROVIDER_NO_DATA","관련 주제로 선택한 기간을 탐색했지만 조회수 5만 이상인 한국어 카테고리 영상을 확보하지 못했습니다. 낮은 조회수로 채우지 않습니다.",404);
  return {query:queries.join(" · "),periodDays:input.periodDays,publishedAfter:analysisWindow(input.periodDays,capturedAt).startAt,capturedAt:capturedAt.toISOString(),rows,
    collectionPolicy:{minimumViews:TREND_MINIMUM_VIEWS,primaryDays:input.periodDays,fallbackDays:null,expanded:extended,executedQueries:executed,maximumSearchCalls:6}};
}
