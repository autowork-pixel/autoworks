import {analysisPeriod,analysisWindow} from './analysis-period.mjs';
import {scopedBrandMentions} from './brand-mention-relevance.mjs';
import {createHash} from "node:crypto";
import {ApiError} from "./domain.mjs";

const platforms=["Instagram","YouTube","Blog","Threads","X"];
const hosts={Instagram:["instagram.com","www.instagram.com"],YouTube:["youtube.com","www.youtube.com","youtu.be"],Blog:["blog.naver.com","m.blog.naver.com"],Threads:["threads.com","www.threads.com","threads.net","www.threads.net"],X:["x.com","www.x.com","twitter.com","www.twitter.com"]};
const plain=value=>String(value??"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
export function brandMentionLink(value,platform){
  try{
    const url=new URL(value);
    if(url.protocol!=="https:"||!hosts[platform]?.includes(url.hostname)||url.username||url.password||url.port)return null;
    if(platform==="YouTube"){
      const id=url.hostname==="youtu.be"?url.pathname.slice(1).split("/")[0]:url.pathname==="/watch"?url.searchParams.get("v"):url.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1];
      return /^[A-Za-z0-9_-]{11}$/.test(id||"")?`https://www.youtube.com/watch?v=${id}`:null;
    }
    if(platform==="Blog"&&url.pathname==="/PostView.naver"){
      const blog=url.searchParams.get("blogId"),post=url.searchParams.get("logNo");
      return /^[\w-]+$/.test(blog||"")&&/^\d+$/.test(post||"")?`https://blog.naver.com/${blog}/${post}`:null;
    }
    const paths={Instagram:/^\/(?:p|reel|tv)\/[^/]+\/?$/,Blog:/^\/[^/]+\/\d+\/?$/,Threads:/^\/@[^/]+\/post\/[^/]+\/?$/,X:/^\/[^/]+\/status\/\d+\/?$/};
    if(!paths[platform]?.test(url.pathname))return null;
    const canonical={Instagram:"www.instagram.com",Blog:"blog.naver.com",Threads:"www.threads.com",X:"x.com"};
    return `https://${canonical[platform]}${url.pathname.replace(/\/$/,"")}`;
  }catch{return null;}
}
const dateValue=value=>{if(value==null||value==="")return null;const numeric=typeof value==="number"||/^\d{10,13}$/.test(value)?Number(value):null;const date=new Date(numeric==null?value:numeric<1e12?numeric*1000:numeric);return Number.isFinite(date.getTime())?date.toISOString():null};
export function normalizeBrandMentionInput(body){
  if(!body||typeof body.projectId!=="string"||typeof body.idempotencyKey!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(body.projectId)||!/^[A-Za-z0-9_-]{16,128}$/.test(body.idempotencyKey)||typeof body.brand!=="string"||!body.brand.trim()||body.brand.length>80||/[\u0000-\u001f\u007f]/.test(body.brand))throw new ApiError("INVALID_INPUT","브랜드명과 프로젝트를 확인해주세요.");
  return {periodDays:analysisPeriod(body.periodDays??7),projectId:body.projectId,brand:body.brand.trim(),idempotencyKey:body.idempotencyKey};
}
export const brandMentionDigest=input=>createHash("sha256").update(JSON.stringify({tool:"brand-mentions",projectId:input.projectId,brand:input.brand,periodDays:input.periodDays??7})).digest("hex");
async function getJson(url,options,fetchImpl){let response;try{response=await fetchImpl(url,{...options,redirect:"error",signal:AbortSignal.timeout(130000)})}catch{throw new ApiError("PROVIDER_UNAVAILABLE","공개 게시물 수집에 연결하지 못했습니다.",503)}if(!response.ok)throw new ApiError(response.status===429?"PROVIDER_RATE_LIMIT":"PROVIDER_UNAVAILABLE","공개 게시물 수집이 완료되지 않았습니다.",502);return response.json().catch(()=>{throw new ApiError("PROVIDER_INVALID_RESPONSE","게시물 응답 형식이 올바르지 않습니다.",502)})}
async function apify(actor,input,token,fetchImpl){return getJson(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?timeout=120&memory=1024&maxTotalChargeUsd=0.5`,{method:"POST",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},body:JSON.stringify(input)},fetchImpl)}
function normalizeRows(platform,items,brand,since,until){
  if(!Array.isArray(items)||items.some(item=>!item||typeof item!=="object"||item.error||item.errorDescription))throw new ApiError("PROVIDER_INVALID_RESPONSE","게시물 수집 응답을 확인할 수 없습니다.",502);
  const unique=new Map(),normalize=value=>plain(value).normalize("NFKC").replace(/\s+/g,"").toLowerCase();
  let recognized=0;
  for(const item of items){
    const url=brandMentionLink(item.sourceUrl||item.url||item.postUrl||item.tweetUrl||item.permalink||item.link,platform);
    const title=plain(item.title||item.caption||item.text||item.fullText||item.full_text||item.content||item.description);
    const publishedAt=dateValue(item.publishedAt??item.postedAt??item.posted_at??item.date??item.timestamp??item.takenAt??item.createdAt??item.created_at??item.postdate);
    if(!url||!publishedAt)continue;
    recognized++;
    if(publishedAt<since||publishedAt>until||!normalize(title+" "+(item.description||"")).includes(normalize(brand)))continue;
    unique.set(url,{platform,title:(title+" "+plain(item.description)).trim().slice(0,1200),url,publishedAt});
  }
  if(items.length&&!recognized)throw new ApiError("PROVIDER_INVALID_RESPONSE","게시물 원본과 게시일을 확인할 수 없습니다.",502);
  return [...unique.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,platform==="Blog"?100:50);
}
function responseItems(data){if(!data||!Array.isArray(data.items))throw new ApiError("PROVIDER_INVALID_RESPONSE","게시물 응답 목록을 확인할 수 없습니다.",502);return data.items;}
export async function collectBrandMentions({brand,profile,periodDays=7,credentials,fetchImpl=fetch,now=()=>new Date(),onProviderCall=()=>{}}){
  const captured=now(),window=analysisWindow(periodDays,captured),until=window.endAt,since=window.startAt;
  // Record attempts before fetch, including rate limits and transport errors. Never pass credentials to the meter.
  const metered=(provider)=>async(url,options)=>{onProviderCall(provider);return fetchImpl(url,options);};
  const jobs={};
  if(credentials.youtube?.apiKey)jobs.YouTube=(async()=>{const url=new URL("https://www.googleapis.com/youtube/v3/search");url.search=new URLSearchParams({part:"snippet",type:"video",order:"date",q:brand,publishedAfter:since,publishedBefore:until,maxResults:"50",regionCode:"KR"}).toString();const data=await getJson(url,{headers:{accept:"application/json","X-Goog-Api-Key":credentials.youtube.apiKey}},metered("youtube"));return normalizeRows("YouTube",responseItems(data).map(item=>({sourceUrl:`https://www.youtube.com/watch?v=${item.id?.videoId}`,title:item.snippet?.title,description:item.snippet?.description,publishedAt:item.snippet?.publishedAt})),brand,since,until)})();
  const naver=credentials["naver-search"]||credentials["naver-api-hub"];
  if(naver?.clientId&&naver?.clientSecret)jobs.Blog=(async()=>{const url=new URL("https://openapi.naver.com/v1/search/blog.json");url.search=new URLSearchParams({query:brand,display:"100",start:"1",sort:"date"}).toString();const data=await getJson(url,{headers:{"x-naver-client-id":naver.clientId,"x-naver-client-secret":naver.clientSecret}},metered("naver-search"));return normalizeRows("Blog",responseItems(data).map(item=>({url:item.link,title:plain(item.title)+" "+plain(item.description),postdate:item.postdate?.replace(/^(\d{4})(\d{2})(\d{2})$/,"$1-$2-$3T00:00:00+09:00")})),brand,since,until)})();
  if(credentials.apify?.token){const token=credentials.apify.token;
    jobs.Instagram=(async()=>normalizeRows("Instagram",await apify("apify~instagram-scraper",{search:brand.replace(/\s+/g,""),searchType:"hashtag",searchLimit:1,resultsType:"posts",resultsLimit:50,onlyPostsNewerThan:since},token,metered("apify")),brand,since,until))();
    jobs.Threads=(async()=>normalizeRows("Threads",await apify("corvuslab~threads-scraper",{searchQueries:[brand],searchSort:"recent",postedAfter:since.slice(0,10),postedBefore:until.slice(0,10),maxPosts:50},token,metered("apify")),brand,since,until))();
    jobs.X=(async()=>normalizeRows("X",await apify("scrapersdelight~x-tweet-search-scraper",{searchTerms:[brand],since:since.slice(0,10),until:new Date(captured.getTime()+86400000).toISOString().slice(0,10),maxTweets:50,maxTweetsPerTerm:50,maxPagesPerTerm:5},token,metered("apify")),brand,since,until))();
  }
  const settled=await Promise.allSettled(platforms.map(platform=>jobs[platform]||Promise.resolve(null)));
  const sources=Object.fromEntries(platforms.map((platform,index)=>[platform,!jobs[platform]?"미연결":settled[index].status==="fulfilled"?"수집됨":"수집 실패"]));
  const rows=settled.flatMap((item,index)=>item.status==="fulfilled"&&Array.isArray(item.value)?item.value:[]);
  if(!platforms.some(platform=>sources[platform]==="수집됨"))throw new ApiError("PROVIDER_UNAVAILABLE","연결된 게시물 수집 API가 없거나 모두 실패했습니다.",503);
  return scopedBrandMentions({brand,periodDays,since,until,capturedAt:captured.toISOString(),sources,counts:Object.fromEntries(platforms.map(platform=>[platform,sources[platform]==="수집됨"?rows.filter(row=>row.platform===platform).length:null])),rows},profile||{brandName:brand});
}
