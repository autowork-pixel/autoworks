import {createHash} from "node:crypto";
import {ApiError} from "./domain.mjs";

const platforms=["Instagram","YouTube","Blog","Threads","X"];
const hosts={Instagram:["instagram.com","www.instagram.com"],YouTube:["youtube.com","www.youtube.com","youtu.be"],Blog:["blog.naver.com","m.blog.naver.com"],Threads:["threads.com","www.threads.com","threads.net","www.threads.net"],X:["x.com","www.x.com","twitter.com","www.twitter.com"]};
const plain=value=>String(value??"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
const safeLink=(value,platform)=>{try{const url=new URL(value);return url.protocol==="https:"&&hosts[platform].includes(url.hostname)&&!url.username&&!url.password?url.href:null}catch{return null}};
const dateValue=value=>{const date=new Date(value);return Number.isFinite(date.getTime())?date.toISOString():null};
export function normalizeBrandMentionInput(body){
  if(!body||!/^[A-Za-z0-9_-]{1,128}$/.test(body.projectId||"")||!/^[A-Za-z0-9_-]{16,128}$/.test(body.idempotencyKey||"")||typeof body.brand!=="string"||!body.brand.trim()||body.brand.length>80||/[\u0000-\u001f\u007f]/.test(body.brand))throw new ApiError("INVALID_INPUT","브랜드명과 프로젝트를 확인해주세요.");
  return {projectId:body.projectId,brand:body.brand.trim(),idempotencyKey:body.idempotencyKey};
}
export const brandMentionDigest=input=>createHash("sha256").update(JSON.stringify({projectId:input.projectId,brand:input.brand})).digest("hex");
async function getJson(url,options,fetchImpl){let response;try{response=await fetchImpl(url,{...options,redirect:"error",signal:AbortSignal.timeout(130000)})}catch{throw new ApiError("PROVIDER_UNAVAILABLE","공개 게시물 수집에 연결하지 못했습니다.",503)}if(!response.ok)throw new ApiError(response.status===429?"PROVIDER_RATE_LIMIT":"PROVIDER_UNAVAILABLE","공개 게시물 수집이 완료되지 않았습니다.",502);return response.json().catch(()=>{throw new ApiError("PROVIDER_INVALID_RESPONSE","게시물 응답 형식이 올바르지 않습니다.",502)})}
async function apify(actor,input,token,fetchImpl){return getJson(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?timeout=120&memory=1024&maxTotalChargeUsd=0.5`,{method:"POST",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},body:JSON.stringify(input)},fetchImpl)}
function normalizeRows(platform,items,brand,since,until){const unique=new Map();for(const item of items||[]){const url=safeLink(item.sourceUrl||item.url||item.postUrl||item.tweetUrl||item.permalink||item.link,platform),title=plain(item.title||item.caption||item.text||item.fullText||item.content||item.description),publishedAt=dateValue(item.publishedAt||item.postedAt||item.posted_at||item.timestamp||item.takenAt||item.createdAt||item.created_at||item.postdate);if(!url||!publishedAt||publishedAt<since||publishedAt>until||!title.toLocaleLowerCase().includes(brand.toLocaleLowerCase()))continue;unique.set(url,{platform,title:title.slice(0,300),url,publishedAt})}return [...unique.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,100)}
export async function collectBrandMentions({brand,credentials,fetchImpl=fetch,now=()=>new Date()}){
  const until=now().toISOString(),since=new Date(now().getTime()-7*86400000).toISOString();
  const jobs={};
  if(credentials.youtube?.apiKey)jobs.YouTube=(async()=>{const url=new URL("https://www.googleapis.com/youtube/v3/search");url.search=new URLSearchParams({part:"snippet",type:"video",order:"date",q:brand,publishedAfter:since,publishedBefore:until,maxResults:"50",regionCode:"KR",key:credentials.youtube.apiKey}).toString();const data=await getJson(url,{headers:{accept:"application/json"}},fetchImpl);return normalizeRows("YouTube",(data.items||[]).map(item=>({sourceUrl:`https://www.youtube.com/watch?v=${item.id?.videoId}`,title:item.snippet?.title,publishedAt:item.snippet?.publishedAt})),brand,since,until)})();
  const naver=credentials["naver-api-hub"]||credentials["naver-search"];
  if(naver?.clientId&&naver?.clientSecret)jobs.Blog=(async()=>{const url=new URL("https://openapi.naver.com/v1/search/blog.json");url.search=new URLSearchParams({query:brand,display:"100",start:"1",sort:"date"}).toString();const data=await getJson(url,{headers:{"x-naver-client-id":naver.clientId,"x-naver-client-secret":naver.clientSecret}},fetchImpl);return normalizeRows("Blog",(data.items||[]).map(item=>({url:item.link,title:plain(item.title)+" "+plain(item.description),postdate:item.postdate?.replace(/^(\d{4})(\d{2})(\d{2})$/,"$1-$2-$3T00:00:00+09:00")})),brand,since,until)})();
  if(credentials.apify?.token){const token=credentials.apify.token;
    jobs.Instagram=(async()=>normalizeRows("Instagram",await apify("apify~instagram-scraper",{search:brand,searchType:"hashtag",resultsType:"posts",resultsLimit:50,onlyPostsNewerThan:since.slice(0,10)},token,fetchImpl),brand,since,until))();
    jobs.Threads=(async()=>normalizeRows("Threads",await apify("corvuslab~threads-scraper",{searchQueries:[brand],searchSort:"recent",postedAfter:since.slice(0,10),maxPosts:50},token,fetchImpl),brand,since,until))();
    jobs.X=(async()=>normalizeRows("X",await apify("scrapersdelight~x-tweet-search-scraper",{searchTerms:[brand],since:since.slice(0,10),until:until.slice(0,10),maxTweets:50,maxTweetsPerTerm:50,maxPagesPerTerm:5},token,fetchImpl),brand,since,until))();
  }
  const settled=await Promise.allSettled(platforms.map(platform=>jobs[platform]||Promise.resolve(null)));
  const sources=Object.fromEntries(platforms.map((platform,index)=>[platform,!jobs[platform]?"미연결":settled[index].status==="fulfilled"?"수집됨":"수집 실패"]));
  const rows=settled.flatMap((item,index)=>item.status==="fulfilled"&&Array.isArray(item.value)?item.value:[]);
  if(!platforms.some(platform=>sources[platform]==="수집됨"))throw new ApiError("PROVIDER_UNAVAILABLE","연결된 게시물 수집 API가 없거나 모두 실패했습니다.",503);
  return {brand,since,until,capturedAt:until,sources,counts:Object.fromEntries(platforms.map(platform=>[platform,sources[platform]==="수집됨"?rows.filter(row=>row.platform===platform).length:null])),rows};
}
