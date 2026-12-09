import { creativeScopeHash } from "../src/ad-report-scope.mjs";
import { evaluateAuthenticity } from "../src/account-authenticity.mjs";
export function createSampleModel() {
  const displayRows=[];
  for(const [providerIndex,platform] of ["meta-ads","google-ads","naver-gfa"].entries()) {
    for(let campaign=0;campaign<2;campaign++)for(let creative=0;creative<3;creative++)for(let day=0;day<7;day++) {
      const cost=12000+providerIndex*3000+campaign*3500+creative*1500+day*800;
      const conversions=2+((day+creative+campaign)%5);
      displayRows.push({platform,accountId:platform+"-sample",accountName:platform+" 가상 광고계정",campaignId:"campaign-"+campaign,campaignName:campaign?"재방문 캠페인":"신규 고객 캠페인",adGroupId:"group-"+campaign,adGroupName:campaign?"방문자 30일":"일상 관심 고객",adId:"creative-"+campaign+"-"+creative,adName:["제품 소개 카드","제품 사용 장면","사용 전후 비교"][creative],date:"2026-11-"+String(23+day),currency:"KRW",attributionWindow:"샘플 구매 전환 기준",conversionEventType:"sample_purchase",impressions:Math.round(cost/[9000,12000,18000][creative]*1000),clicks:Math.round(cost/[9000,12000,18000][creative]*1000*[.008,.021,.016][creative]),videoStarts:providerIndex===0?200+day*5:null,video3sViews:providerIndex===0?Math.round((200+day*5)*(creative===0?.2:.6)):null,cost,conversions:providerIndex===2&&creative===1?null:conversions,revenue:providerIndex===2&&creative===1?null:conversions*(creative===0?6000:24000)});
    }
  }
  // Fictional prior week is kept separate, never added to the current-period total.
  const previousDisplayRows=displayRows.map(row=>{const prior=new Date(row.date+'T00:00:00Z');prior.setUTCDate(prior.getUTCDate()-7);const factor=row.adId.endsWith('-0')?.78:1.12;return {...row,date:prior.toISOString().slice(0,10),cost:Math.round(row.cost*factor),impressions:Math.round(row.impressions*factor*.9),clicks:Math.round(row.clicks*factor*1.1),conversions:row.conversions==null?null:Math.max(0,row.conversions-1),revenue:row.revenue==null?null:Math.round(row.revenue*(row.adId.endsWith('-0')?1.15:.82)),videoStarts:row.videoStarts==null?null:Math.round(row.videoStarts*.9),video3sViews:row.video3sViews==null?null:Math.round(row.video3sViews*.85)};});
  for(const row of displayRows)if(row.adId.endsWith('-2')){const parent=row.adId.replace(/-2$/,'-0');row.adName='첫 장면 수정 [B-'+creativeScopeHash(row)+'-'+parent+'-2026-11-22]';}
  const searchRows=[
    {campaign:"브랜드 검색",keyword:"우리 브랜드",impressions:50000,clicks:1500,cost:600000,conversions:100,revenue:3000000},
    {campaign:"브랜드 검색",keyword:"우리 브랜드 제품",impressions:25000,clicks:800,cost:360000,conversions:50,revenue:1500000},
    {campaign:"일반 키워드",keyword:"제품 추천",impressions:40000,clicks:500,cost:650000,conversions:30,revenue:900000},
    {campaign:"일반 키워드",keyword:"생활용품 관리",impressions:18000,clicks:130,cost:169000,conversions:0,revenue:0},
    {campaign:"일반 키워드",keyword:"휴대용 제품",impressions:5000,clicks:90,cost:72000,conversions:9,revenue:270000},
    {campaign:"일반 키워드",keyword:"제품 사용 순서",impressions:2400,clicks:8,cost:8000,conversions:0,revenue:0},
    {campaign:"집계 확인",keyword:"우리 브랜드 제품명",impressions:1200,clicks:30,cost:0,conversions:12,revenue:360000}
  ];
  const visibility=[["제품 추천",3100,95,3,"주력 제품군과 직접 연결"],["생활용품 관리",5200,90,2,"일상 관리 관심과 연결"],["휴대용 제품",1200,85,4,"제품 사용 상황과 연결"],["관련 소모품",14000,25,0,"검색 수요는 높지만 제품형이 다름"]].map(([keyword,monthlyVolume,fitness,count,fitnessReason])=>({
    keyword,monthlyVolume,fitness,fitnessReason,capturedAt:"2026-11-30T09:00:00+09:00",device:"PC",slots:Array.from({length:20},(_,i)=>({id:String(i+1),surface:i<6?"가격비교":i<10?"플러스스토어":i<15?"클립":i<19?"인플루언서 탭":"블로그",brand:[0,1,6,7].slice(0,count).includes(i)?"우리 브랜드":["경쟁 브랜드 A","경쟁 브랜드 B","기타 브랜드"][i%3],title:[0,1,6,7].slice(0,count).includes(i)?"우리 브랜드 관련 가상 노출":"기타 가상 노출",owned:[0,1,6,7].slice(0,count).includes(i),ad:i<2}))
  }));
  const platforms=["YouTube","Instagram","X","Threads"];
  const urls=["https://www.youtube.com/@sample-creator-","https://www.instagram.com/sample_creator_","https://x.com/sample_creator_","https://www.threads.net/@sample_creator_"];
  const candidates=Array.from({length:12},(_,i)=>({platform:platforms[i%4],channelTitle:"가상 크리에이터 "+String.fromCharCode(65+i),channelUrl:urls[i%4]+i,subscriberCount:15000+i*4200,avgViews:22000+i*1700,engagementPercent:1.2+(i%4)*.4,description:i%3?"생활용품 관리와 제품 추천을 다루는 생활용품 리뷰":"생활 루틴과 외출 아이템",capturedAt:"2026-11-30T09:00:00+09:00",contactStatus:"공개 연락 방법 확인 필요",history:i%4?"협업 이력 미등록":"가상 이전 협업 1회"}));
  for(let i=0;i<candidates.length;i++){const candidate=candidates[i],er=candidate.engagementPercent/100;candidate.recentPosts=[.75,.9,1,1.1,1.25].map((factor,index)=>{const views=Math.round(candidate.avgViews*factor);return {title:i%3?'생활용품 관리·제품 추천 '+(index+1):'외출 준비 일상 '+(index+1),caption:i%3?'생활용품 관리와 제품 추천의 실제 사용 과정':'개인 일상 기록',views,likes:Math.round(views*er*.85),comments:Math.round(views*er*.15)};});}
  const adLibraryRows=Array.from({length:6},(_,i)=>({adId:'sample-public-'+i,advertiser:['우리 브랜드','경쟁 브랜드 A','경쟁 브랜드 B'][i%3],title:['제품 사용 순서 소개','사용 전후 비교','고객 질문에 답하기'][i%3],body:'공개 광고 분석 구성용 가상 예시입니다. '+['사용 상황을 먼저 보여주고 제품을 소개해요.','같은 조건의 전후 장면을 나란히 보여줘요.','제품 선택 전에 궁금한 질문을 자막으로 정리해요.'][i%3],startDate:'2026-11-'+String(10+i*2),active:i<4,platforms:['Facebook','Instagram'],media:[{type:i%2?'image':'video',imageUrl:null,videoUrl:null}],snapshotUrl:null,landingUrl:null}));
  const makeAssessment=(platform,weak)=>evaluateAuthenticity({platform,followers:50000,posts:Array.from({length:20},(_,i)=>({views:20000+i*2300,likes:weak?20:700+i*20,comments:weak?1:35+i,caption:"일상에서 제품 사용하는 이야기",isShort:i%3!==0})),comments:Array.from({length:30},(_,i)=>({text:weak?"좋아요":i%5===0?"제품 어디서 구매할 수 있나요?":"사용 장면이 자세해서 도움이 됐어요 "+i})),ownerReplies:weak?0:5});
  const authenticity=[{name:"가상 크리에이터 A",platform:"youtube",followers:50000,medianViews:42000,assessment:makeAssessment("youtube",false),advertising:{count:5,checked:3,rebound:1,pending:1,unknown:1}},{name:"가상 크리에이터 B",platform:"instagram",followers:50000,medianViews:42000,assessment:makeAssessment("instagram",true),advertising:{count:4,checked:2,rebound:0,pending:1,unknown:1}}];
  const searchMonthly=[{keyword:"우리 브랜드",pc:1240,mobile:5720,total:6960},{keyword:"경쟁 브랜드 A",pc:1820,mobile:8410,total:10230},{keyword:"경쟁 브랜드 B",pc:2140,mobile:9960,total:12100},{keyword:"우리 브랜드 주력 제품",pc:420,mobile:2180,total:2600}];
  const searchDaily=[],activity=[];
  const brands=["우리 브랜드","경쟁 브랜드 A","경쟁 브랜드 B","경쟁 브랜드 C","우리 브랜드 주력 제품"];
  // Explicit fictional weekly scenarios; never use these as customer observations.
  const weeklyTotals=[
    [1890,2030,1975,2160,2080,2275,2460,2300,2520,2490,2670,2580,2720,2640,2810,2730,2600,2780,2650,2840],
    [2940,2820,3100,3010,3190,3090,3300,3140,3030,3250,3180,3360,3220,3420,3310,3190,3380,3290,3510,3438],
    [3360,3550,3420,3690,3580,3460,3740,3890,3710,3520,3790,3950,3820,4110,4230,4020,3890,4140,4020,3915],
    [2600,2820,2770,2690,2920,3100,2950,3160,3070,3210,3040,3290,3180,3370,3260,3430,3350,3520,3410,3560],
    [560,585,570,610,605,645,680,655,715,700,745,725,780,760,815,790,770,825,810,875]
  ];
  // The final week agrees with the public landing example, including each daily value.
  const lastWeek=[[393,373,399,450,427,387,411],[473,507,465,480,518,504,491],[553,571,525,546,594,555,571]];
  const dayPatterns=[[.13,.15,.12,.16,.14,.17,.13],[.15,.12,.16,.14,.13,.14,.16],[.12,.14,.15,.13,.17,.16,.13]];
  const weeklyDays=weeklyTotals.map((totals,b)=>totals.map((total,week)=>{
    if(week===19&&lastWeek[b])return lastWeek[b];
    const days=dayPatterns[(b+week)%dayPatterns.length].slice(0,6).map(weight=>Math.round(total*weight));
    return [...days,total-days.reduce((sum,value)=>sum+value,0)];
  }));
  for(let week=0;week<20;week++) {
    const start=new Date("2026-07-13T00:00:00Z");start.setUTCDate(start.getUTCDate()+week*7);
    for(let b=0;b<brands.length;b++)for(let day=0;day<7;day++){
      const date=new Date(start);date.setUTCDate(date.getUTCDate()+day);
      searchDaily.push({brand:brands[b],...(b===4?{type:"sku"}:{}),date:date.toISOString().slice(0,10),value:weeklyDays[b][week][day],basis:"월간량 배분 추정 예시",unit:"추정 검색 건",source:"가상 일별 데이터"});
    }
    const mentions=90+week*9+(week%3)*18;
    const instagram=Math.round(mentions*(.25+(week%3)*.02)),youtube=Math.round(mentions*.16),x=Math.round(mentions*.09),threads=Math.round(mentions*.12);
    activity.push({week:start.toISOString().slice(5,10),mentions,mentionsByChannel:{instagram,youtube,x,threads,blog:mentions-instagram-youtube-x-threads},published:5+(week*7)%34});
  }
  return {isSample:true,brand:"우리 브랜드",period:"2026.11.23 – 11.29",generatedAt:"2026.11.30",selected:["display","search","seo","influencers","authenticity","trends","references","production","adtrends"],keywords:["생활용품 관리","제품 추천"],adLibraryRows,displayRows,previousDisplayRows,displayPolicy:{targetRoas:200},searchRows,searchPolicy:{minimumClicks:20,minimumConversions:3,targetCpa:9000,targetRoas:300},visibility,candidates,authenticity,searchDaily,searchMonthly,activity,
    sourceSnapshots:[{tool:"가상 디스플레이 광고",provider:"Meta·Google·GFA 예시",records:displayRows.length},{tool:"가상 검색광고",provider:"검색어 예시",records:searchRows.length},{tool:"가상 검색 점유",provider:"PC 슬롯 예시",records:visibility.length},{tool:"가상 후보",provider:"공개 계정 예시",records:candidates.length},{tool:"가상 검색량",provider:"일별 추정 예시",records:searchDaily.length}],
    references:null,
    referencesContent:[{platform:"YouTube",title:"출근 전 루틴 가상 영상",days:5,views:42000,likes:1260,comments:84,shares:52,commentSignals:{questions:24,purchaseIntent:16,needsReview:9},reaction:"좋아요 1,260 · 댓글 84 · 공유 52",reason:"선택 키워드와 사용 장면이 연결됨",idea:"제품 표시사항을 확인하는 사용 장면 구성"},{platform:"Instagram",title:"외출 준비 가상 릴스",days:3,views:28400,likes:852,comments:57,shares:31,commentSignals:{questions:14,purchaseIntent:8,needsReview:6},reaction:"좋아요 852 · 댓글 57 · 공유 31",reason:"휴대 상황과 관련",idea:"누끼 이미지와 휴대 장면 결합"},{platform:"Threads",title:"생활용품 질문 가상 게시물",days:2,views:13800,likes:null,comments:28,shares:12,commentSignals:{questions:12,purchaseIntent:3,needsReview:5},reaction:"댓글 28 · 재게시 12",reason:"제품 선택 질문이 나타남",idea:"자주 묻는 질문 카드뉴스"}]};
}
