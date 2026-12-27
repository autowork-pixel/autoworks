import {selectCandidateBands,CANDIDATE_BANDS} from './candidate-bands.mjs';
import {analysisWindow,inWindow} from './analysis-period.mjs';
import {marketTerms,marketTopicTerms,topicMatches,contentPerformance,marketDiscoveryQueries,isBrandAccount} from './market-discovery.mjs';
import {excludeRecommended} from './recommendation-history.mjs';
import {ApiError} from './domain.mjs';
import {isAdPost} from './ad-disclosure.mjs';
const text=v=>String(v??'').slice(0,3000);
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
export const CANDIDATE_BATCH_SIZE=10;
export function candidateSearchPlan(input){
 const keywords=marketTerms(input),contexts=marketTerms({brand:input.brand,contextKeywords:input.contextKeywords});
 if(!keywords.length)throw new ApiError('INVALID_INPUT','브랜드명 대신 제품 카테고리와 사용 용도 키워드를 입력해주세요.');
 const sceneRules=[[/가글|구강|치약|입냄새/,'파우치 털기','직장인 아침루틴'],[/수면|코골이|숙면/,'부부 일상 브이로그','침실 루틴'],[/뷰티|스킨|화장|세럼|보습/,'스킨케어 루틴','파우치 털기'],[/헤어|모발|스타일링|스프레이/,'헤어 스타일링','남자 머리 손질'],[/청소|세제|생활용품/,'자취방 청소 루틴','살림템 사용 후기']];
 const scenes=sceneRules.filter(([rule])=>keywords.some(k=>rule.test(k))).flatMap(([, ...terms])=>terms);
 const queries=[...new Set([...contexts,...scenes,...keywords,...keywords.map(k=>k+' 사용 후기')])].slice(0,12);
 return {discoveryBasis:'category-recent-performance',brand:input.brand,keywords,queries,query:queries[(input.searchOffset||0)%queries.length],periodDays:input.periodDays??7,platform:input.platform||'YouTube',searchOffset:input.searchOffset||0,batchSize:10,followerBands:CANDIDATE_BANDS};
}
const shortDuration=value=>{const m=String(value||'').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);return Boolean(m&&(Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0))<=180);};
const mean=values=>values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length):null;
function safeProfile(value,platform){try{const u=new URL(value),hosts={YouTube:['www.youtube.com','youtube.com'],Instagram:['www.instagram.com','instagram.com'],X:['x.com','www.x.com','twitter.com','www.twitter.com']};if(u.protocol!=='https:'||!hosts[platform]?.includes(u.hostname)||u.username||u.password||u.port)return null;const path=u.pathname.replace(/\/$/,'');if(platform==='YouTube'?!/^\/(?:channel\/[\w-]+|@[\w.-]+)$/.test(path):!/^\/[\w.]{1,30}$/.test(path)||/^\/(p|reel|explore|home|search|intent)$/i.test(path))return null;u.search='';u.hash='';return u.href;}catch{return null}}
export function assessCandidate(row,input){
 const observedAt=Date.parse(row.capturedAt||'')||Date.now();
 const recent=(row.recentPosts||[]).filter(p=>{return inWindow(p.date||p.publishedAt,analysisWindow(input.periodDays??7,new Date(observedAt)));}).slice(0,10),comments=(row.commentSamples||[]).slice(0,100),topicPosts=recent.filter(p=>topicMatches([p.title,p.caption].filter(Boolean).join(' '),marketTopicTerms(input))),metricPosts=topicPosts.length?topicPosts:recent,valid=metricPosts.filter(p=>number(p.views)>0);
 const complete=valid.filter(p=>number(p.likes)!==null&&number(p.comments)!==null),views=complete.reduce((n,p)=>n+Number(p.views),0);
 const er=views?complete.reduce((n,p)=>n+Number(p.likes)+Number(p.comments)+(row.platform==='X'?(number(p.shares)||0):0),0)/views*100:null;
 const corpus=[row.description,...recent.map(p=>[p.title,p.caption].filter(Boolean).join(' '))].filter(Boolean).join(' '),keywords=marketTopicTerms(input);
 const matched=keywords.filter(k=>topicMatches(corpus,[k])),excluded=(input.excludeKeywords||[]).filter(k=>corpus.toLowerCase().includes(k.toLowerCase()));
 const official=isBrandAccount(row,input)||/(?:공식\s*(?:계정|채널|스토어)|official\s*(?:account|store)|쇼핑몰\s*공식)/i.test(row.description||'');
 const emails=corpus.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[],publicEmail=emails[0]||null;
 const performances=topicPosts.map(p=>contentPerformance(p,observedAt)).filter(Boolean);
 const momentum=performances.length?mean(performances.map(p=>p.viewsPerDay)):null;
 const categoryPostCount=recent.filter(p=>Number.isFinite(Date.parse(p.date||p.publishedAt||''))&&topicMatches([p.title,p.caption].filter(Boolean).join(' '),keywords)).length;
 const performanceScore=performances.length?performances.reduce((n,p)=>n+p.score,0)/performances.length:0;
 const status=excluded.length||official?'제외 검토':!matched.length?'관련성 확인':categoryPostCount>=2&&performances.length>=3?'우선 검토':recent.length<3?'추가 확인':'반응 확인';
 const {authenticity:retiredAssessment,...candidate}=row;
 return {...candidate,performanceScore,viewsPerDay:momentum,categoryPostCount,performanceSample:performances.length,channelUrl:safeProfile(row.channelUrl,row.platform),recentPosts:recent,commentSamples:comments,avgViews:mean(valid.map(p=>Number(p.views))),engagementPercent:er,engagementSample:complete.length,matchedKeywords:matched,excludedKeywords:excluded,collaborationDecision:status,selectionReason:excluded.length?'제외 키워드 '+excluded.join(', ')+' 확인':official?'공식·판매 계정으로 보여 개인 창작자인지 확인하세요.':matched.length?'최근 '+(input.periodDays??7)+'일 카테고리 콘텐츠 '+categoryPostCount+'개 · 조회 1,000회 이상 표본 '+performances.length+'개'+(momentum!=null?' · 하루 평균 조회 '+momentum.toLocaleString('ko-KR')+'회':''):'검색 결과에 포함됐지만 최근 콘텐츠의 카테고리 관련성은 추가 확인이 필요해요.',publicEmail,publicEmailSource:publicEmail?row.channelUrl:null,contactStatus:publicEmail?'공개 소개·본문에서 이메일 확인':'공개 이메일 미확인 · 원본 프로필 확인',advertising:{count:recent.filter(isAdPost).length,checkedPosts:recent.length},coverage:{posts:recent.length,metricPosts:valid.length,comments:comments.length},collaborationIdea:matched.length?'최근 '+matched[0]+' 콘텐츠의 형식에 제품 사용 장면을 자연스럽게 연결해보세요.':'최근 게시물에서 제품이 자연스럽게 등장할 생활 장면을 먼저 확인하세요.'};
}
async function candidatePool(rows,process){let cursor=0;await Promise.all(Array.from({length:Math.min(3,rows.length)},async()=>{while(cursor<rows.length){const row=rows[cursor++];await process(row);}}));}
async function json(url,options,fetchImpl){let r;try{r=await fetchImpl(url,{...options,redirect:'error',signal:options.signal||AbortSignal.timeout(125000)})}catch{throw new ApiError('PROVIDER_UNAVAILABLE','공개 계정 자료를 가져오지 못했습니다.',503)}if(!r.ok)throw new ApiError([401,403].includes(r.status)?'PROVIDER_AUTH_FAILED':r.status===429?'PROVIDER_RATE_LIMIT':'PROVIDER_UNAVAILABLE','계정 수집 제공자 응답을 확인해주세요.',r.status===429?429:502);try{return await r.json()}catch{throw new ApiError('PROVIDER_INVALID_RESPONSE','계정 응답 형식이 올바르지 않습니다.',502)}}
export async function collectCandidateBatch({input,apiKey,apifyToken,excludedAccountKeys=[],fetchImpl=fetch,now=()=>new Date()}){
 const deadline=Date.now()+210000;const signal=()=>{if(Date.now()>=deadline)throw new ApiError('PROVIDER_UNAVAILABLE','실행 시간 내 일부 표본을 확보하지 못했습니다.',503);return AbortSignal.timeout(Math.min(125000,Math.max(1,deadline-Date.now())));};
 const plan=candidateSearchPlan(input),capturedAt=now().toISOString(),usage={youtubeCalls:0,youtubeQuotaUnits:0,apifyCalls:0},warnings=[];
 const yt=async(resource,params)=>{usage.youtubeCalls++;usage.youtubeQuotaUnits+=resource==='search'?100:1;return json(new URL('https://www.googleapis.com/youtube/v3/'+resource+'?'+new URLSearchParams(params)),{signal:signal(),headers:{accept:'application/json','x-goog-api-key':apiKey}},fetchImpl)};
 const ap=async(actor,body)=>{usage.apifyCalls++;const r=await json('https://api.apify.com/v2/acts/'+actor+'/run-sync-get-dataset-items?timeout=120&memory=1024&maxTotalChargeUsd=0.5',{signal:signal(),method:'POST',headers:{authorization:'Bearer '+apifyToken,'content-type':'application/json'},body:JSON.stringify(body)},fetchImpl);if(!Array.isArray(r))throw new ApiError('PROVIDER_INVALID_RESPONSE','계정 목록 응답이 올바르지 않습니다.',502);return r.filter(r=>r&&!r.error).slice(0,10)};
 let rows=[],historyExcludedCount=0;const unseen=items=>{const filtered=excludeRecommended(items,excludedAccountKeys);historyExcludedCount+=filtered.excludedCount;return filtered.rows;};
 const eligible=r=>{const n=r.subscriberCount??r.followers;return n!=null&&n>=input.subscriberMin&&n<=input.subscriberMax};
 if(plan.platform==='YouTube'){
  if(!apiKey)throw new ApiError('PROVIDER_CREDENTIAL_REQUIRED','YouTube API 연결이 필요합니다.',409);
  const rotated=plan.queries.slice(plan.searchOffset%plan.queries.length).concat(plan.queries.slice(0,plan.searchOffset%plan.queries.length));
  const searches=[...new Set([plan.query,...marketDiscoveryQueries(input),...rotated])].slice(0,3),channelIds=new Set(),foundVideos=new Map();
  plan.executedQueries=[];
  for(const query of searches){
    const search=await yt('search',{part:'snippet',type:'video',maxResults:'50',q:query,order:'viewCount',publishedAfter:analysisWindow(input.periodDays??7,new Date(capturedAt)).startAt,publishedBefore:analysisWindow(input.periodDays??7,new Date(capturedAt)).endAt,regionCode:'KR',relevanceLanguage:'ko',safeSearch:'moderate'});
    plan.executedQueries.push(query);
    for(const item of search.items||[]){const id=item.snippet?.channelId||item.id?.channelId;if(/^[\w-]{1,128}$/.test(id||'')){channelIds.add(id);const videoId=item.id?.videoId;if(/^[\w-]{11}$/.test(videoId||'')){if(!foundVideos.has(id))foundVideos.set(id,[]);foundVideos.get(id).push(videoId);}}}
  }
  const ids=[...channelIds].slice(0,50);plan.discoveredChannels=channelIds.size;plan.searchResultLimit=150;plan.profileLimit=50;plan.maximumQueries=3;

  if(ids.length){const channels=await yt('channels',{part:'snippet,statistics,contentDetails',id:ids.join(',')});rows=(channels.items||[]).filter(c=>ids.includes(c.id)).map(c=>({platform:'YouTube',platformAccountId:c.id,channelId:c.id,channelTitle:text(c.snippet?.title),description:text(c.snippet?.description),channelUrl:'https://www.youtube.com/channel/'+encodeURIComponent(c.id),subscriberCount:c.statistics?.hiddenSubscriberCount?null:number(c.statistics?.subscriberCount),thumbnailUrl:c.snippet?.thumbnails?.medium?.url||null,uploads:c.contentDetails?.relatedPlaylists?.uploads||null,capturedAt})).filter(eligible).slice(0,50);
   plan.eligibleChannels=rows.length;rows=unseen(rows);plan.historyExcludedChannels=historyExcludedCount;await candidatePool(rows,async row=>{try{if(!row.uploads)return;const playlist=await yt('playlistItems',{part:'contentDetails',playlistId:row.uploads,maxResults:'10'}),videoIds=[...new Set([...(foundVideos.get(row.channelId)||[]),...(playlist.items||[]).map(r=>r.contentDetails?.videoId)])].filter(id=>/^[\w-]{11}$/.test(id||'')).slice(0,50);if(!videoIds.length)return;const videos=await yt('videos',{part:'snippet,statistics,contentDetails',id:videoIds.join(',')});row.recentPosts=(videos.items||[]).filter(v=>inWindow(v.snippet?.publishedAt,analysisWindow(input.periodDays??7,new Date(capturedAt)))).sort((a,b)=>Number(foundVideos.get(row.channelId)?.includes(b.id))-Number(foundVideos.get(row.channelId)?.includes(a.id))).slice(0,10).map(v=>({title:text(v.snippet?.title),caption:text(v.snippet?.description),date:v.snippet?.publishedAt||null,url:'https://www.youtube.com/watch?v='+v.id,views:number(v.statistics?.viewCount),likes:number(v.statistics?.likeCount),comments:number(v.statistics?.commentCount),isShort:shortDuration(v.contentDetails?.duration)}));}catch{warnings.push(row.channelTitle+': 최근 영상 일부 미수집')}delete row.uploads;});
  }
 }else{
  if(!apifyToken)throw new ApiError('PROVIDER_CREDENTIAL_REQUIRED','Apify 연결이 필요합니다.',409);
  if(plan.platform==='Instagram'){
   const results=await ap('apify~instagram-search-scraper',{search:plan.query,searchType:'user',searchLimit:10}),handles=[...new Set(results.map(r=>r.username).filter(v=>/^[\w.]{1,30}$/.test(v||'')))].slice(0,10);
   if(handles.length){const profiles=await ap('apify~instagram-profile-scraper',{usernames:handles});rows=profiles.filter(p=>handles.includes(p.username)&&!p.private&&!p.isPrivate).map(p=>({platform:'Instagram',platformAccountId:String(p.id||''),handle:p.username,channelTitle:text(p.fullName||p.username),description:text(p.biography),thumbnailUrl:p.profilePicUrlHD||p.profilePicUrl||null,channelUrl:'https://www.instagram.com/'+p.username+'/',subscriberCount:number(p.followersCount),capturedAt})).filter(eligible).slice(0,10);
    rows=unseen(rows);await candidatePool(rows,async row=>{try{const posts=await ap('apify~instagram-reel-scraper',{username:[row.handle],resultsLimit:10});row.recentPosts=posts.filter(p=>!p.ownerUsername||p.ownerUsername.toLowerCase()===row.handle.toLowerCase()).map(p=>({caption:text(p.caption),url:text(p.url),date:p.timestamp||null,views:number(p.videoPlayCount??p.videoViewCount),likes:number(p.likesCount),comments:number(p.commentsCount),isShort:true,sponsored:p.isSponsored===true||p.paidPartnership===true}));row.commentSamples=posts.flatMap(p=>(p.latestComments||[]).map(c=>({text:text(c.text)}))).slice(0,100);}catch{warnings.push(row.channelTitle+': 릴스 표본 미수집')}});
   }
  }else{
   const tweets=await ap('apidojo~tweet-scraper',{searchTerms:[plan.query],maxItems:10,sort:'Latest',tweetLanguage:'ko'}),authors=new Map();for(const t of tweets){const a=t.author||{};if(/^[\w]{1,15}$/.test(a.userName||'')&&!authors.has(a.userName.toLowerCase()))authors.set(a.userName.toLowerCase(),a)}
   rows=[...authors.values()].map(a=>({platform:'X',platformAccountId:String(a.id||''),handle:a.userName,channelTitle:text(a.name||a.userName),description:text(a.description),thumbnailUrl:a.profilePicture||a.profileImageUrl||null,channelUrl:'https://x.com/'+a.userName,subscriberCount:number(a.followers),capturedAt})).filter(eligible).slice(0,10);
   rows=unseen(rows);await candidatePool(rows,async row=>{try{const posts=await ap('apidojo~tweet-scraper',{searchTerms:['from:'+row.handle],maxItems:10,sort:'Latest'});row.recentPosts=posts.filter(p=>(p.author?.userName||'').toLowerCase()===row.handle.toLowerCase()).map(p=>({caption:text(p.text),url:text(p.url),date:p.createdAt||null,views:number(p.viewCount),likes:number(p.likeCount),comments:number(p.replyCount),shares:number(p.retweetCount)}));}catch{warnings.push(row.channelTitle+': 게시물 표본 미수집')}});
  }
 }
 rows=rows.map(r=>assessCandidate({...r,discoveryQuery:plan.query},{...input,contextKeywords:[...(input.contextKeywords||[]),plan.query]})).filter(r=>r.channelUrl);const unique=new Map(rows.map(r=>[r.channelUrl.toLowerCase().replace(/\/$/,''),r]));
 const shortlist=selectCandidateBands([...unique.values()].filter(row=>row.collaborationDecision!=='제외 검토'&&row.categoryPostCount>0).sort((a,b)=>(b.collaborationDecision==='우선 검토')-(a.collaborationDecision==='우선 검토')||(b.performanceScore||0)-(a.performanceScore||0)||(b.categoryPostCount||0)-(a.categoryPostCount||0)),[plan.platform]);plan.followerGroups=shortlist.groups;
 return {query:plan.query,searchPlan:plan,capturedAt,rows:shortlist.rows,usage,warnings,historyExcludedCount,collectionSummary:plan.platform==='YouTube'?'검색어별 최대 50건 · 최대 3개 검색어 · 중복 채널을 합친 뒤 후보 최대 10명':'검색 10건 이내 · 중복·범위 제외 후 실제 확보한 계정만 표시'};
}
