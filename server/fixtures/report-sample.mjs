import {assessCandidate} from '../src/candidate-discovery.mjs';
import { metaReportExample } from "./meta-report-example.mjs";
import { evaluateAuthenticity } from "../src/account-authenticity.mjs";
export function createSampleModel() {
  const example=metaReportExample();
  const displayRows=example.filter(row=>row.date>="2026-12-01");
  const previousDisplayRows=example.filter(row=>row.date<"2026-12-01");
  const searchSeeds=[
    {campaign:'브랜드 키워드_MO',adType:'파워링크',keyword:'우리 브랜드',impressions:50000,clicks:1500,cost:600000,conversions:100,revenue:3000000},
    {campaign:'브랜드 키워드_MO',adType:'파워링크',keyword:'우리 브랜드 제품',impressions:25000,clicks:800,cost:360000,conversions:50,revenue:1500000},
    {campaign:'일반 키워드_MO',adType:'파워링크',keyword:'제품 추천',impressions:40000,clicks:500,cost:650000,conversions:30,revenue:900000,sku:'주력 상품'},
    {campaign:'일반 키워드_MO',adType:'파워링크',keyword:'생활용품 관리',impressions:18000,clicks:130,cost:169000,conversions:0,revenue:0},
    {campaign:'일반 키워드_MO',adType:'파워링크',keyword:'휴대용 제품',impressions:5000,clicks:90,cost:72000,conversions:9,revenue:270000},
    {campaign:'일반 키워드_MO',adType:'파워링크',keyword:'제품 사용 순서',impressions:2400,clicks:8,cost:8000,conversions:0,revenue:0},
    {campaign:'일반 키워드_MO',adType:'파워링크',keyword:'청소도구 추천',impressions:20000,clicks:500,cost:200000,conversions:40,revenue:1600000},
    {campaign:'일반 키워드_PC',adType:'파워링크',keyword:'제품 추천',impressions:8000,clicks:80,cost:160000,conversions:4,revenue:160000},
    {campaign:'일반 확장_MO',adType:'파워링크',keyword:'제품 추천',impressions:6500,clicks:50,cost:80000,conversions:2,revenue:80000},
    {campaign:'브랜드검색',adType:'브랜드검색',keyword:'우리 브랜드 제품명',impressions:1200,clicks:30,cost:0,conversions:12,revenue:360000},
    {platform:'coupang-search',campaign:'상품 검색',adType:'매출최적화(CPC)',keyword:'생활용품 추천',sku:'주력 상품',placement:'검색 결과',impressions:12000,clicks:200,cost:100000,conversions:4,revenue:200000},
    {platform:'coupang-search',campaign:'상품 검색',adType:'매출최적화(CPC)',keyword:null,sku:'리필 상품',placement:'비검색 지면',impressions:60000,clicks:1200,cost:120000,conversions:2,revenue:100000},
    {platform:'coupang-search',campaign:'상품 검색',adType:'매출최적화(CPC)',keyword:'욕실 청소 도구',sku:'기획 세트',placement:'검색 결과',impressions:18000,clicks:400,cost:200000,conversions:30,revenue:2000000},
    {platform:'coupang-search',campaign:'신규 고객 도달',adType:'신규구매확보(CPM)',bidType:'CPM',keyword:null,impressions:80000,clicks:200,cost:100000,conversions:null,revenue:350000}
  ];
  const spread=(value,day)=>value==null?null:Math.floor(value/7)+(day<value%7?1:0);
  const weeklySearchRows=(before=false)=>searchSeeds.flatMap((r,i)=>Array.from({length:7},(_,day)=>{
    const platform=r.platform||'naver-searchad',since=before?'2026-11-16':'2026-11-23',until=before?'2026-11-22':'2026-11-29';
    const values=Object.fromEntries(['impressions','clicks','cost','conversions','revenue'].map(key=>{let value=r[key];if(before&&value!=null)value=Math.round(value*(key==='cost'?.95:key==='revenue'?(i===7?.65:.9):.9));return[key,spread(value,day)];}));
    return {...r,...values,platform,accountId:platform==='naver-searchad'?'우리 브랜드 네이버 계정':'우리 브랜드 쿠팡 계정',currency:'KRW',attributionWindow:platform==='coupang-search'?'클릭 후 14일':'클릭 후 7일',conversionEventType:'구매',group:'광고그룹 '+String(i%3+1).padStart(2,'0'),date:new Date(Date.parse(since)+day*86400000).toISOString().slice(0,10),since,until};
  }));
  const searchRows=weeklySearchRows(),previousSearchRows=weeklySearchRows(true);
  const searchKeywordSuggestions=[{keyword:'생활용품 보관 방법',pc:320,mobile:1580,competition:'중간'},{keyword:'욕실 관리 도구',pc:140,mobile:960,competition:'낮음'},{keyword:'청소 루틴 용품',pc:80,mobile:420,competition:'중간'}];
  const visibility=[["연관키워드 1",3100,95,3,"주력 제품군과 직접 연결"],["연관키워드 2",5200,90,2,"일상 관리 관심과 연결"],["연관키워드 3",1200,85,4,"제품 사용 상황과 연결"]].map(([keyword,monthlyVolume,fitness,count,fitnessReason],keywordIndex)=>({
    keyword,monthlyVolume,fitness,fitnessReason,capturedAt:"2026-11-30T09:00:00+09:00",device:"PC",slots:Array.from({length:20},(_,i)=>({id:String(i+1),surface:i<6?"가격비교":i<10?"플러스스토어":i<15?"클립":i<19?"인플루언서 탭":"블로그",brand:[[0,1,6],[10,11],[0,6,15,19]][keywordIndex].includes(i)?"우리 브랜드":["경쟁 브랜드 A","경쟁 브랜드 B","기타 브랜드"][i%3],title:[[0,1,6],[10,11],[0,6,15,19]][keywordIndex].includes(i)?"우리 브랜드 관련 가상 노출":"기타 가상 노출",owned:[[0,1,6],[10,11],[0,6,15,19]][keywordIndex].includes(i),ad:i<2}))
  }));
  const names=['나래의 아침루틴','살림노트 민','지안의 자취생활','하루정리 수아','써보는 윤슬','퇴근후 리셋','소소한 집수리','오늘도 가볍게','모아의 생활기록','우리집 사용설명서'];
  const platforms=['YouTube','Instagram','X'];
  const candidates=names.map((name,i)=>{
    const platform=platforms[i%3],handle='autoworks_demo_'+String(i+1).padStart(2,'0');
    const views=[32400,21800,7400,48900,15600,9200,28100,11000,6300,19400][i];
    const recentPosts=Array.from({length:10},(_,j)=>({title:['자취방 욕실 청소 루틴','매일 쓰는 생활용품 관리','직접 써본 제품 추천'][j%3],caption:i===7?'주말 일상 기록':'생활용품 관리와 제품 추천. '+(j%4===0?'#광고':'직접 사용한 후기'),date:'2026-11-'+String(29-j).padStart(2,'0'),views:Math.round(views*(.6+j*.09)),likes:i===4?8:Math.round(views*(.016+i*.001)),comments:i===4?0:25+j*3,isShort:platform!=='YouTube'||i%2===0}));
    const row={platform,handle,channelTitle:name,channelUrl:(platform==='YouTube'?'https://www.youtube.com/@':platform==='Instagram'?'https://www.instagram.com/':'https://x.com/')+handle,subscriberCount:[48200,31600,8900,67500,22800,15400,36200,19200,6800,28400][i],description:(i===7?'일상과 여행':'생활용품 관리와 제품 추천을 직접 써보고 소개해요.')+(i%3===0?' 비즈니스 문의: creator'+(i+1)+'@example.com':''),recentPosts,commentSamples:Array.from({length:20},(_,j)=>({text:i===4?'좋아요':j%3===0?'어디서 구매할 수 있나요?':'사용 순서 설명이 도움이 됐어요 '+j})),capturedAt:'2026-11-30T09:00:00+09:00',exampleOnly:true};
    return assessCandidate(row,{brand:'우리 브랜드',keywords:['생활용품 관리','제품 추천']});
  });
  const adLibraryRows=[{"advertiser":"메디큐브 - Medicube","adId":"1406391491599195","title":"1+1 · 올영 단독 사은품","format":"고민 제시 → 구성 혜택 → 구매","publishedAt":"2026-09-30","lastObserved":"2026-10-21","sourceUrl":"https://trycrush.ai/ad-library/ad/1406391491599195","imageUrl":"https://ads-analytics.nyc3.digitaloceanspaces.com/ads/images/076c8534cf7e0326129099d66b508c38-1792553188111.jpg","hook":"속건조 미스트 10월 특가","observation":"속건조·화장 들뜸이라는 고민을 먼저 적고, 본품 1+1과 키링 증정을 묶어 제안합니다. 구매 버튼은 Shop now로 연결됩니다.","application":"첫 문장을 제품명보다 고객의 불편으로 시작하세요. 그 아래에는 본품 수량과 사은품을 각각 구분해 한눈에 보이게 정리해보세요.","idea":"화장 들뜸 고민 한 문장 → 실제 구성품 → 구매 버튼","cta":"Shop now","referenceOnly":true,"sourceLabel":"Crush 공개 Meta 광고 보관본","collectedAt":"2026-12-10"},{"advertiser":"뷰티꿀팁","adId":"1705118250582859","title":"한교동 × 메디큐브 협업 혜택","format":"취향 후킹 → 캐릭터 사은품 → 할인","publishedAt":"2026-08-29","lastObserved":"2026-10-02","sourceUrl":"https://trycrush.ai/ad-library/ad/1705118250582859","imageUrl":"https://ads-analytics.nyc3.digitaloceanspaces.com/ads/images/9840c608cf15b96b8347c398cadb2fc4-1790583420900.jpg","hook":"민트코어의 최종본! 민트의 악마.","observation":"색상 취향을 부르는 문장으로 시작하고, 앰플 구매 시 캐릭터 거울키링을 주는 구성을 소개합니다. 뒤에서 최대 47% 할인과 올영세일을 안내합니다.","application":"고객의 취향을 부르는 짧은 문장을 먼저 시험해보세요. 사은품만 강조하지 말고 본품과 사은품을 나란히 보여줘 구매 구성을 명확하게 만드세요.","idea":"취향 문장 → 본품·사은품 함께 노출 → 적용되는 할인 안내","cta":"공개 본문에서 올영세일 방문 유도","referenceOnly":true,"sourceLabel":"Crush 공개 Meta 광고 보관본","collectedAt":"2026-12-10"},{"advertiser":"메디큐브 - Medicube","adId":"953088914389028","title":"물광 기기 · 가격 비교 소구","format":"추천 표현 → 비용 비교 → 추가 할인","publishedAt":"2026-06-18","lastObserved":"2026-11-12","sourceUrl":"https://trycrush.ai/ad-library/ad/953088914389028","imageUrl":"https://ads-analytics.nyc3.digitaloceanspaces.com/ads/images/3f84ad213cf6bcf45d371a4a70a49e8d-1792158113606.jpg","hook":"여배우 추천 물광 기기 할인","observation":"추천 표현으로 관심을 끌고 고가 관리 비용과 기기 가격을 비교한 뒤 추가 할인을 안내합니다. 자세히 알아보기 버튼은 브랜드몰로 연결됩니다.","application":"제품을 선택할 때 아낄 수 있는 비용을 설명하되 비교 대상·횟수·조건을 함께 적어주세요. 가격 문구와 실제 사용 장면 중 무엇이 클릭을 만드는지 나눠 시험하세요.","idea":"고객이 부담하는 비용 → 확인 가능한 비교 조건 → 제품 사용 모습","cta":"Learn more → themedicube.co.kr","referenceOnly":true,"sourceLabel":"Crush 공개 Meta 광고 보관본","collectedAt":"2026-12-10"}];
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
  return {isSample:true,brand:"우리 브랜드",period:"2026.11.23 – 11.29",generatedAt:"2026.11.30",selected:["display","search","seo","influencers","authenticity","trends","references","production","adtrends"],keywords:["생활용품 관리","제품 추천"],adLibraryRows,displayRows,previousDisplayRows,displayPolicy:{targetRoas:200},searchRows,previousSearchRows,searchKeywordSuggestions,searchPolicy:{minimumClicks:20,minimumConversions:3,targetCpa:9000,targetRoas:300},visibility,candidates,authenticity,searchDaily,searchMonthly,activity,
    sourceSnapshots:[{tool:"가상 디스플레이 광고",provider:"Meta·Google·GFA 예시",records:displayRows.length},{tool:"가상 검색광고",provider:"검색어 예시",records:searchRows.length},{tool:"가상 검색 점유",provider:"PC 슬롯 예시",records:visibility.length},{tool:"가상 후보",provider:"공개 계정 예시",records:candidates.length},{tool:"가상 검색량",provider:"일별 추정 예시",records:searchDaily.length}],
    references:null,
    referencesContent:[{platform:"YouTube",title:"출근 전 루틴 가상 영상",days:5,views:42000,likes:1260,comments:84,shares:52,commentSignals:{questions:24,purchaseIntent:16,needsReview:9},reaction:"좋아요 1,260 · 댓글 84 · 공유 52",reason:"선택 키워드와 사용 장면이 연결됨",idea:"제품 표시사항을 확인하는 사용 장면 구성"},{platform:"Instagram",title:"외출 준비 가상 릴스",days:3,views:28400,likes:852,comments:57,shares:31,commentSignals:{questions:14,purchaseIntent:8,needsReview:6},reaction:"좋아요 852 · 댓글 57 · 공유 31",reason:"휴대 상황과 관련",idea:"누끼 이미지와 휴대 장면 결합"},{platform:"Threads",title:"생활용품 질문 가상 게시물",days:2,views:13800,likes:null,comments:28,shares:12,commentSignals:{questions:12,purchaseIntent:3,needsReview:5},reaction:"댓글 28 · 재게시 12",reason:"제품 선택 질문이 나타남",idea:"자주 묻는 질문 카드뉴스"}]};
}
