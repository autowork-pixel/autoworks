import {periodSearchSummary} from './report-period.mjs';
import {searchAdReport} from './search-ad-report.mjs';
import {renderConsoleSearchReport} from './naver-console-report.mjs';
import {influencerReport} from './influencer-report.mjs';
import {creativeRecommendationOverview} from './creative-recommendations.mjs';
import { creativeVideoReports, unmatchedCreativeVideoReports } from './creative-video-report.mjs';
import { adCreativeKey } from "./ad-report-scope.mjs";
import { reportDepthHtml, depthExecutiveSummary } from "./report-depth-html.mjs";
import { reportTakeaway, REPORT_SECTION_ORDER } from "./report-takeaways.mjs";
import { analyzeAdDepth } from "./report-depth.mjs";
import { creativeLearningReport } from "./creative-learning.mjs";
import {REPORT_READABILITY_STYLE,REPORT_FIX_STYLE} from "./report-readability.mjs";
import {naverVisibilityReport} from "./naver-visibility-report.mjs";
import {adLibraryReport} from "./ad-library-report.mjs";
import {brandMentionReport} from "./brand-mention-report.mjs";
import { actionCards, metricCoverage, creativeExplorer, PRESENTATION_STYLE } from "./report-presentation.mjs";
import { aggregateMetrics, analyzeDisplay, analyzeSearch, analyzeVisibility, divide, rankCandidates, weeklySearchSeries } from "./report-intelligence.mjs";
import { buildPlainRecommendations } from "./report-recommendations.mjs";
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const num=value=>value==null?"미집계":Number(value).toLocaleString("ko-KR",{maximumFractionDigits:1});
const pct=value=>value==null?"산출 불가":num(value)+"%";
const won=value=>value==null?"미집계":num(value)+"원";
function table(headers,rows) {
  const content='<div class="table-wrap"><table><thead><tr>'+headers.map(x=>"<th>"+esc(x)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(row=>"<tr>"+row.map(cell=>"<td>"+esc(cell)+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>";
  return headers.length>=7||rows.length>10?'<details class="report-data-table"><summary>'+rows.length+'개 항목 · 상세 수치 펼쳐보기</summary>'+content+'</details>':content;
}
function note(meaning,action) { return '<div class="interpret"><div><b>이 숫자의 의미</b><p>'+esc(meaning)+'</p></div><div><b>보강할 일</b><p>'+esc(action)+"</p></div></div>"; }
function bars(rows,unit="") {
  const max=Math.max(1,...rows.map(row=>row.value||0));
  return '<div class="bars" role="img" aria-label="'+esc(rows.map(row=>row.label+" "+num(row.value)+unit).join(", "))+'">'+rows.map(row=>'<div><span>'+esc(row.label)+'</span><i><b style="width:'+((row.value||0)/max*100)+'%"></b></i><strong>'+num(row.value)+esc(unit)+"</strong></div>").join("")+"</div>";
}
function lines(series) {
  const colors=["#d45e53","#6485b2","#b09b69","#8c9f7c"];
  const observedMax=Math.max(1,...series.flatMap(s=>s.values).filter(Number.isFinite));
  const magnitude=10**Math.floor(Math.log10(observedMax/5));
  const step=Math.max(1,Math.ceil(([1,2,2.5,5,10].find(value=>value*magnitude>=observedMax/5)||10)*magnitude));
  const max=Math.ceil(observedMax/step)*step;
  const width=800,height=230,left=Math.max(64,num(max).length*8+20),right=24,top=15,bottom=35;
  const plotWidth=width-left-right,plotHeight=height-top-bottom;
  const grid=Array.from({length:Math.round(max/step)+1},(_,i)=>{const value=i*step,y=top+plotHeight*(1-value/max);return '<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y+'" y2="'+y+'" stroke="#e4e8ed"/><text class="chart-y-tick" x="'+(left-12)+'" y="'+(y+4)+'" text-anchor="end">'+num(value)+"</text>";}).join("");
  const paths=series.map((s,j)=>{const points=s.values.map((v,i)=>!Number.isFinite(v)?null:[left+i*plotWidth/Math.max(1,s.values.length-1),top+plotHeight*(1-v/max)]);let segments=[],chunk=[];for(const p of points){if(p)chunk.push(p);else{segments.push(chunk);chunk=[];}}segments.push(chunk);
    return segments.filter(s=>s.length).map(segment=>'<polyline points="'+segment.map(p=>p.join(",")).join(" ")+'" fill="none" stroke="'+colors[j%4]+'" stroke-width="2.5"/>').join("");}).join("");
  const first=series[0];
  const labels=first?first.labels.filter((_,i)=>i%4===0||i===first.labels.length-1).map(label=>{const i=first.labels.indexOf(label);return '<text x="'+(left+i*plotWidth/Math.max(1,first.labels.length-1))+'" y="220" text-anchor="middle">'+esc(label)+"</text>";}).join(""):"";
  return '<div class="line-chart"><svg role="img" aria-label="기간별 추이. 정확한 수치는 아래 표에서 확인할 수 있습니다." viewBox="0 0 800 230">'+grid+paths+labels+'</svg><div class="legend">'+series.map((s,i)=>'<span><i style="background:'+colors[i%4]+'"></i>'+esc(s.label)+"</span>").join("")+"</div></div>";
}
function dailyComparison(rows,brand,limit=4) {
  const reference=rows.find(row=>row.brand===brand)||rows[0];
  if(!reference)return {dates:[],series:[]};
  const comparable=rows.filter(row=>row.basis===reference.basis&&row.unit===reference.unit&&row.source===reference.source);
  const dates=[...new Set(comparable.map(row=>row.date))].sort().slice(-14);
  const brands=[brand,...new Set(comparable.map(row=>row.brand).filter(name=>name!==brand))].filter(name=>comparable.some(row=>row.brand===name)).slice(0,limit);
  return {dates,series:brands.map(name=>({label:name,labels:dates.map(date=>date.slice(5)),values:dates.map(date=>comparable.find(row=>row.brand===name&&row.date===date)?.value??null)}))};
}
function adTable(rows,currency="KRW") { const money=value=>currency==="KRW"?won(value):(value==null?"미집계":num(value)+" "+currency); return table(["항목","비용","매출","ROAS","전환","CPA","노출","CPM","클릭","CTR","CPC"],rows.map(row=>{const m=row.metrics||row;return[row.label||row.date||row.keyword,money(m.cost),money(m.revenue)+(m.coverage?.revenue?.complete===false?" (확인된 부분합)":""),pct(m.roas),num(m.conversions),money(m.cpa),num(m.impressions),money(m.cpm),num(m.clicks),pct(m.ctr),money(m.cpc)];})); }
function creativeTable(rows) {
  const groups=new Map();
  for(const row of rows) {
    const key=adCreativeKey(row);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  return table(["매체","캠페인","광고세트","소재","비용","매출","ROAS","구매","CPA","노출","CPM","클릭","CTR","CPC","3초 시청률","집행일"],[...groups.values()].map(items=>{
    const first=items[0],m=aggregateMetrics(items),money=value=>first.currency==="KRW"?won(value):value==null?"미집계":num(value)+" "+(first.currency||"통화 미확인");
    const starts=items.every(row=>Number.isFinite(row.videoStarts)&&Number.isFinite(row.video3sViews))?items.reduce((sum,row)=>sum+row.videoStarts,0):null;
    const views=starts==null?null:items.reduce((sum,row)=>sum+row.video3sViews,0);
    const dates=items.map(row=>row.date).filter(Boolean).sort();
    return [first.platform||"미지정",first.campaignName||first.campaignId||"미분류",first.adGroupName||first.adGroupId||"미분류",first.adName||first.adId||"소재 미분류",money(m.cost),money(m.revenue),pct(m.roas),num(m.conversions),money(m.cpa),num(m.impressions),money(m.cpm),num(m.clicks),pct(m.ctr),money(m.cpc),pct(divide(views,starts,100)),dates.length?dates[0]+" – "+dates.at(-1):"날짜 미확인"];
  }));
}
function surfaceTable(rows) { return table(["제품·브랜드", "검색어", "검색 영역", "자사 칸 / 전체 칸", "점유율"], rows.flatMap(row => (row.surfaces || []).map(surface => [row.productLine || row.brand || "전체", row.keyword, surface.surface, surface.ownedSlots + " / " + surface.totalSlots, pct(surface.share)]))); }
function surfaceOverview(rows) {
  const priority=rows.find(row=>row.keyword==="제품 추천")||rows[0];
  if(!priority)return "";
  return '<div class="surface-overview">'+(priority.surfaces||[]).map(surface=>'<div><span>'+esc(surface.surface)+'</span><strong>'+num(surface.ownedSlots)+'<small> / '+num(surface.totalSlots)+'칸</small></strong><em>'+(surface.ownedSlots?"자사 노출":"빈자리")+'</em></div>').join("")+'</div><p class="meta">'+esc(priority.keyword)+' · '+esc(priority.device||"기기 미기록")+' · '+esc(priority.capturedAt||"수집 시각 미기록")+'</p>';
}
function hierarchy(nodes,currency="KRW") { return nodes.map(node=>'<details class="hierarchy"><summary><strong>'+esc(node.label)+'</strong><span>'+esc(({accountId:"광고 계정",campaignId:"캠페인",adGroupId:"광고세트",adId:"소재",date:"일별"})[node.level]||node.level)+' · '+(currency==="KRW"?won(node.metrics.cost):num(node.metrics.cost)+" "+currency)+' · ROAS '+pct(node.metrics.roas)+'</span></summary>'+adTable([node],currency)+hierarchy(node.children,currency)+"</details>").join(""); }
function marketMentionStack(activity,isSample=false) {
  const channels=[["instagram","인스타그램","#aa78b7"],["youtube","유튜브","#e46e64"],["x","X","#5b748c"],["threads","스레드","#c9a462"],["blog","블로그","#38957a"]];
  const valid=v=>Number.isFinite(v)&&v>=0;
  const rows=(activity||[]).map(row=>({...row,channels:row.mentionsByChannel||{}}));
  const max=Math.max(1,...rows.map(r=>channels.reduce((n,[key])=>n+(valid(r.channels[key])?r.channels[key]:0),0)));
  const ceiling=Math.ceil(max/50)*50,plotHeight=210,left=42,plotWidth=730,step=plotWidth/Math.max(1,rows.length),barWidth=Math.min(32,step*.65),base=235;
  const grid=[0,.25,.5,.75,1].map(t=>'<line x1="42" x2="780" y1="'+(base-t*plotHeight)+'" y2="'+(base-t*plotHeight)+'" stroke="#e2e9e4"/><text x="32" y="'+(base-t*plotHeight+4)+'" text-anchor="end" fill="#71877a" font-size="11">'+num(ceiling*t)+'</text>').join('');
  const bars=rows.map((r,i)=>{let y=base;return channels.map(([key,label,color])=>{const value=r.channels[key];if(!valid(value))return '';const height=value/ceiling*plotHeight;y-=height;return '<rect x="'+(left+i*step+(step-barWidth)/2)+'" y="'+y+'" width="'+barWidth+'" height="'+height+'" rx="1" fill="'+color+'"><title>'+esc(r.week+' · '+label+' '+value+'건')+'</title></rect>';}).join('')+((i%3===0||i===rows.length-1)?'<text x="'+(left+i*step+step/2)+'" y="258" text-anchor="middle" font-size="11" fill="#71877a">'+esc(r.week)+'</text>':'');}).join('');
  const current=rows.at(-1),previous=rows.at(-2),known=current?channels.filter(([key])=>valid(current.channels[key])):[];
  const total=known.reduce((sum,[key])=>sum+current.channels[key],0);
  const top=known.slice().sort((a,b)=>current.channels[b[0]]-current.channels[a[0]])[0];
  let mentionMeaning=known.length?'최근 주에 확인된 브랜드 언급은 '+num(total)+'건이에요.'+(top?' '+top[1]+'가 '+num(current.channels[top[0]])+'건으로 가장 많아요.':''):'채널별 언급 원본이 없어 어느 채널의 이야기가 많은지 판단하기 어려워요.';
  if(previous&&known.length===5&&channels.every(([key])=>valid(previous.channels[key]))){const old=channels.reduce((sum,[key])=>sum+previous.channels[key],0),change=total-old;mentionMeaning+=' 앞선 주보다 '+num(Math.abs(change))+'건 '+(change>0?'늘었어요.':change<0?'줄었어요.':'차이가 없어요.');}
  const mentionAction=top?top[1]+'의 원본 게시물을 열어 고객이 자주 묻는 내용을 확인하세요. 언급이 적은 채널은 고객이 실제로 이용하는 곳인지 살펴보고, 맞는 채널에 사용 후기나 짧은 사용 영상을 추가해보세요.':'먼저 채널별 수집 상태를 확인하고 원본을 연결하세요. 미수집을 언급 0건으로 판단하지 마세요.';
  const observed=rows.some(r=>channels.some(([key])=>valid(r.channels[key])));
  return '<h3>채널별 시장 언급 · 주차별 누적 막대</h3>'+
    (observed?'<div class="line-chart" style="padding:20px;background:#f1f7f2;border-radius:18px"><svg viewBox="0 0 800 275" role="img" aria-label="주차별 브랜드 언급을 인스타그램, 유튜브, X, 스레드, 블로그로 나눈 누적 막대그래프">'+grid+bars+'</svg><div class="legend">'+channels.map(([,label,color])=>'<span><i style="background:'+color+'"></i>'+label+'</span>').join('')+'</div></div>':'<p>채널별 언급 원본이 없습니다. 합계만 있는 값은 채널별로 나누어 추정하지 않습니다.</p>')+
    note(mentionMeaning,mentionAction)+table(["주차",...channels.map(([,label])=>label),"확인된 언급 합계","자사 발행"],rows.slice(-6).map(r=>{const count=channels.filter(([key])=>valid(r.channels[key]));return [r.week,...channels.map(([key])=>num(valid(r.channels[key])?r.channels[key]:null)),count.length?num(count.reduce((n,[key])=>n+r.channels[key],0))+(count.length<5?" (일부 채널)":''):"미집계",num(r.published)];}))+
    '';
}


function skuNames(model) {
  const names=new Set((model.searchMonthly||[]).filter(row=>row.keyword!==model.brand&&(row.type==='sku'||row.sku||row.productLine||row.keyword?.startsWith(model.brand))).map(row=>row.keyword));
  for(const row of model.searchDaily||[])if(row.type==='sku'||row.sku||row.productLine)names.add(row.brand);
  return names;
}
function skuSearchComparison(model,period) {
  const names=skuNames(model);
  if(!names.size)return '';
  const raw=model.searchDaily||[],reference=raw.find(row=>row.brand===model.brand)||raw[0];
  const rows=raw.filter(row=>names.has(row.brand)&&row.basis===reference?.basis&&row.unit===reference?.unit&&row.source===reference?.source);
  const dates=[...new Set(raw.filter(row=>row.brand===model.brand).map(row=>row.date))].sort().slice(-14);
  let series,headers,values;
  if(period==='daily'){
    series=[...names].map(name=>({label:name,labels:dates.map(date=>date.slice(5)),values:dates.map(date=>rows.find(row=>row.brand===name&&row.date===date)?.value??null)}));
    headers=['날짜',...names];values=dates.map((date,i)=>[date,...series.map(row=>num(row.values[i]))]);
  } else {
    const weekly=weeklySearchSeries(rows),weeks=[...new Set(weeklySearchSeries(raw.filter(row=>row.brand===model.brand)).flatMap(row=>row.weeks.map(w=>w.week)))].sort();
    series=[...names].map(name=>({label:name,labels:weeks.map(week=>week.slice(5)),values:weeks.map(week=>weekly.find(row=>row.brand===name)?.weeks.find(w=>w.week===week)?.value??null)}));
    headers=['주차',...names];values=weeks.map((week,i)=>[week,...series.map(row=>num(row.values[i]))]);
  }
  const observed=series.some(row=>row.values.some(Number.isFinite));
  return '<section class="sku-comparison"><h3>SKU 검색량 · '+(period==='daily'?'일별':'주간 합계')+'</h3>'+(observed?lines(series):'<p class="meta">같은 기간의 SKU 검색량이 아직 수집되지 않았어요.</p>')+table(headers,values.length?values:[[period==='daily'?'일별 미집계':'주간 미집계',...[...names].map(()=> '미집계')]])+'</section>';
}

function trendGraphNotes(model,daily,trends) {
  const own=daily.series.find(row=>row.label===model.brand)||daily.series[0];
  const first=own?.values[0],last=own?.values.at(-1);
  let dailyMeaning=Number.isFinite(first)&&Number.isFinite(last)?model.brand+'의 검색량은 '+daily.dates[0]+' '+num(first)+'회에서 '+daily.dates.at(-1)+' '+num(last)+'회로 '+(last>first?'늘었어요.':last<first?'줄었어요.':'같았어요.'):'시작일과 마지막 날의 검색량이 모두 없어 변화 폭은 비교하기 어려워요.';
  const competitor=daily.series.filter(row=>row!==own&&Number.isFinite(row.values.at(-1))).sort((a,b)=>b.values.at(-1)-a.values.at(-1))[0];
  if(competitor&&Number.isFinite(last)){const gap=competitor.values.at(-1)-last;dailyMeaning+=' 마지막 날 '+competitor.label+'보다 '+num(Math.abs(gap))+'회 '+(gap>0?'적어요.':gap<0?'많아요.':'차이가 없어요.');}
  const weekly=trends.find(row=>row.brand===model.brand);
  const latestDate=(model.searchDaily||[]).filter(row=>row.brand===weekly?.brand).map(row=>row.date).sort().at(-1);
  const complete=(weekly?.weeks||[]).filter(row=>{const end=new Date(row.week+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+6);return Number.isFinite(row.value)&&latestDate&&end.toISOString().slice(0,10)<=latestDate;});
  const current=complete.at(-1),previous=complete.at(-2);
  let weeklyMeaning='이전 동일 기간과 비교할 연속 주차의 수치가 아직 부족해요.';
  if(current&&previous&&Date.parse(current.week)-Date.parse(previous.week)===7*86400000){const change=divide(current.value-previous.value,previous.value,100);weeklyMeaning=model.brand+'의 주간 검색량은 '+num(previous.value)+'회에서 '+num(current.value)+'회로 바뀌었어요.'+(change==null?' 이전 동일 기간가 0회라 변화율은 계산하지 않아요.':' 이전 동일 기간과 비교해 '+num(Math.abs(change))+'% '+(change>0?'늘었어요.':change<0?'줄었어요.':'변화가 없어요.'));}
  return {daily:note(dailyMeaning,'검색량이 크게 움직인 날에 어떤 광고·게시물·행사가 있었는지 확인하세요. 경쟁사와 차이가 큰 날에는 고객이 찾는 제품 정보와 사용법을 보강해보세요.'),weekly:note(weeklyMeaning,'반응이 좋았던 주의 콘텐츠와 광고를 살펴보고 다음 주에도 시험해보세요. 검색량이 줄었다면 발행량·광고 집행·행사 종료 여부부터 확인하세요.')};
}



function displayWeekAnalysis(scope,rows,previousRows,policy={}) {
  const comparison=scope.comparison;
  if(comparison.status!=='comparable')return '';
  const changes=Object.fromEntries(comparison.metrics.map(row=>[row.key,row]));
  const changeText=(key,label)=>{const c=changes[key];return c?.percent==null?'':label+'는 '+num(Math.abs(c.percent))+'% '+(c.percent>0?'늘었어요':c.percent<0?'줄었어요':'변화가 없어요');};
  const volume=[changeText('cost','광고비'),changeText('revenue','광고 기여 매출'),changeText('conversions','구매 수')].filter(Boolean).join(', ')+'.';
  const oldCreatives=new Set(previousRows.filter(row=>row.adId).map(adCreativeKey)).size;
  const currentCreatives=new Set(rows.filter(row=>row.adId).map(adCreativeKey)).size;
  let meaning=volume;
  if(changes.roas?.delta!=null)meaning+=' 광고비 대비 매출은 '+num(Math.abs(changes.roas.delta))+'%p '+(changes.roas.delta>0?'높아졌어요.':changes.roas.delta<0?'낮아졌어요.':'차이가 없어요.');
  if(changes.cpa?.percent!=null)meaning+=' 구매 한 건에 든 비용은 '+num(Math.abs(changes.cpa.percent))+'% '+(changes.cpa.percent>0?'늘었어요.':changes.cpa.percent<0?'줄었어요.':'차이가 없어요.');
  if(Number.isFinite(policy.targetRoas)&&policy.targetRoas>0&&changes.roas?.current!=null&&changes.roas.current<policy.targetRoas)meaning+=' 다만 목표 '+pct(policy.targetRoas)+'에는 아직 못 미쳐요.';
  if(oldCreatives&&currentCreatives)meaning+=' 집행 기록이 있는 소재는 '+oldCreatives+'개에서 '+currentCreatives+'개로 바뀌었어요.';
  const hook=data=>data.length&&data.every(row=>Number.isFinite(row.videoStarts)&&Number.isFinite(row.video3sViews)&&row.videoStarts>=row.video3sViews)?divide(data.reduce((sum,row)=>sum+row.video3sViews,0),data.reduce((sum,row)=>sum+row.videoStarts,0),100):null;
  const beforeHook=hook(previousRows),nowHook=hook(rows);
  let action=changes.roas?.delta>0&&changes.revenue?.delta<0?'효율은 좋아졌지만 매출 총액은 줄었어요. 구매당 비용이 낮은 소재를 유지하면서, 줄어든 매출이 어느 캠페인에서 발생했는지 확인하세요.':changes.cpa?.delta>0?'구매 한 건에 쓰는 돈이 늘었어요. 비용이 큰 소재부터 클릭 이후 상품 페이지와 구매 추적을 점검하세요.':'효율이 유지되는 소재를 기준으로 새 버전을 하나씩 비교하세요. 매출과 구매당 비용을 함께 확인하세요.';
  if(beforeHook!=null&&nowHook!=null&&nowHook<beforeHook)action+=' 3초 시청률도 낮아졌다면 첫 장면에 제품을 쓰는 상황을 먼저 보여주세요.';
  return '<h3>이전 동일 기간과 비교하면 무엇이 달라졌나요?</h3>'+note(meaning,action);
}

function displayOverview(model,recommendations=[]) {
  const scopes=analyzeAdDepth(model.displayRows||[],model.previousDisplayRows||[],model.displayPolicy||{});
  if(!scopes.length)return '<h2>광고 성과를 확인할 원본이 없어요.</h2><p>광고비·구매·매출이 포함된 저장 결과를 연결해주세요.</p>';
  const provider=value=>({'meta-ads':'Meta 광고','google-ads':'Google Ads','naver-gfa':'네이버 GFA','kakao-moment':'카카오모먼트','x-ads':'X 광고','danggeun-ads':'당근마켓','other-ads':'기타 매체'})[value]||value||'매체 미확인';
  return '<h2>쓴 광고비, 돌아온 매출, 다음에 바꿀 광고</h2>'+scopes.sort((a,b)=>(a.platform==='meta-ads'?0:1)-(b.platform==='meta-ads'?0:1)).map((s,scopeIndex)=>{
    const same=row=>JSON.stringify([row.platform,row.accountId,row.currency||'통화 미확인',row.attributionWindow,row.conversionEventType])===JSON.stringify([s.platform,s.accountId,s.currency,s.attributionWindow,s.conversionEventType]);
    const rows=(model.displayRows||[]).filter(same),previousRows=(model.previousDisplayRows||[]).filter(same);
    const money=v=>v==null?'미집계':num(v)+(s.currency==='KRW'?'원':' '+esc(s.currency));
    const measured=key=>s.metrics.coverage[key]?.complete?s.metrics[key]:null;
    const value=(key,v)=>v==null?'미집계':key==='roas'?pct(v):key==='conversions'?num(v)+'건':money(v);
    const delta=key=>{const change=s.comparison.status==='comparable'?s.comparison.metrics.find(row=>row.key===key):null;if(change?.delta==null)return '전주 비교 불가';const movement=key==='roas'?(change.delta>0?'+':'')+num(change.delta)+'%p':change.percent==null?'변화율 산출 불가':(change.percent>0?'+':'')+num(change.percent)+'%';return '이전 동일 기간 '+value(key,change.previous)+' · '+movement;};
    const cards=[['cost','광고비'],['revenue','광고 기여 매출'],['roas','광고비 대비 매출'],['conversions','구매·전환'],['cpa','구매당 비용']].map(([key,label])=>'<div><span>'+label+'</span><strong>'+value(key,['roas','cpa'].includes(key)?s.metrics[key]:measured(key))+'</strong><small>'+esc(delta(key))+'</small></div>').join('');
    const alerts=[];
    if(s.audit.duplicateRows)alerts.push('같은 날짜·소재가 반복된 '+s.audit.duplicateRows+'행을 먼저 확인하세요. 확인 전에는 합계로 예산을 판단하지 마세요.');
    if(s.audit.missingTrackingCost)alerts.push('광고비 '+money(s.audit.missingTrackingCost)+'의 구매 또는 매출이 미집계예요. 일부 성과만 확인된 상태예요. 미집계를 구매 0건으로 보지 마세요.');
    if(s.audit.zeroCostRevenue)alerts.push('비용 0원에 매출이 기록된 항목이 있어 비용 원본을 확인해야 해요.');
    const max=Math.max(1,...s.campaigns.map(c=>c.metrics.roas||0),model.displayPolicy?.targetRoas||0);
    const campaigns='<h3>어느 캠페인에 비용이 쓰였나요?</h3><div class="display-efficiency">'+s.campaigns.map(c=>'<div class="display-efficiency-row"><div><b>'+esc(c.name)+'</b><small>광고비 '+money(c.metrics.cost)+' · 구매 '+(c.metrics.coverage.conversions.complete?num(c.metrics.conversions)+'건':'미집계')+'</small></div><div class="display-efficiency-bar"><i style="width:'+Math.max(0,(c.metrics.roas||0)/max*100)+'%"></i></div><strong>'+pct(c.metrics.roas)+'</strong><span>'+esc(c.decision.label)+'</span></div>').join('')+'</div>'+note('막대는 광고비 대비 매출이에요. 효율과 함께 구매 수를 봐야 적은 구매로 높아진 수치를 구분할 수 있어요.','목표에 못 미친 캠페인의 비용이 큰 소재부터 살펴보세요. 목표를 충족해도 바로 예산을 늘리기보다 다음 기간의 구매당 비용을 확인하세요.');
    const actions=creativeExplorer(rows,recommendations,'display-'+scopeIndex,{sample:model.isSample,compactNotes:true,measuredAdvice:true,policy:model.displayPolicy||{}});
    const daily=s.period.days?'<h3>날짜별 광고비와 매출</h3>'+lines([{label:'광고비',labels:s.daily.map(r=>r.date.slice(5)),values:s.daily.map(r=>r.metrics.coverage.cost.complete?r.metrics.cost:null)},{label:'광고 기여 매출',labels:s.daily.map(r=>r.date.slice(5)),values:s.daily.map(r=>r.metrics.coverage.revenue.complete?r.metrics.revenue:null)}])+note('같은 계정의 일별 광고비와 광고 기여 매출이에요. 두 선이 벌어진 날은 아래 일별 표로 구매 수도 함께 확인하세요.','비용은 늘었는데 매출이 따라오지 않은 날의 소재·상품 페이지·구매 추적을 확인하세요. 하루 수치만으로 광고를 중단하지 마세요.'):'';
    const details='<details class="block display-raw"><summary>캠페인·광고세트·소재·일별 상세 수치</summary>'+creativeTable(rows)+adTable(s.daily.map(r=>({label:r.date,metrics:r.metrics})),s.currency)+(s.previousOnlyCampaigns.length?'<h4>이전 기간에만 확인된 캠페인</h4>'+table(['캠페인','이전 광고비','확인할 일'],s.previousOnlyCampaigns.map(c=>[c.name,money(c.metrics.cost),'종료·중단 또는 현재 수집 누락 여부'])):'')+'</details>';
    return '<section class="display-report-scope"><div class="display-scope-title"><h3>'+esc(rows[0]?.platformName||provider(s.platform))+'</h3></div><div class="kpis">'+cards+'</div>'+(alerts.length?'<div class="display-data-alert">'+alerts.map(a=>'<p>'+esc(a)+'</p>').join('')+'</div>':'')+displayWeekAnalysis(s,rows,previousRows,model.displayPolicy)+campaigns+actions+creativeRecommendationOverview({...model,displayRows:rows},'display-'+scopeIndex)+daily+details+'</section>';
  }).join('')+unmatchedCreativeVideoReports(model.displayRows||[],model.creativeVideoAnalyses||[])+'<style>.display-report-scope{margin:30px 0 50px}.display-scope-title{display:flex;align-items:baseline;gap:18px;flex-wrap:wrap}.display-scope-title span{font-size:13px;color:#71877a}.display-data-alert{background:#fff4e5;border-left:3px solid #c39b59;padding:8px 18px;border-radius:8px}.display-data-alert p{margin:6px 0}.display-efficiency{background:#f1f7f3;padding:18px;border-radius:18px}.display-efficiency-row{display:grid;grid-template-columns:1.3fr 1.4fr 80px 90px;align-items:center;gap:15px;margin:18px 0}.display-efficiency-row small{display:block;font-size:12px;color:#71877a}.display-efficiency-row>span{font-size:12px}.display-efficiency-bar{height:18px;background:#e0eae5;border-radius:8px;overflow:hidden}.display-efficiency-bar i{display:block;height:100%;background:#388e74;border-radius:8px}.display-next{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.display-next article{padding:22px;background:#eff4fa;border-radius:16px}.display-next article>span{font-size:12px;color:#547ca6;font-weight:700}.display-next h4{margin:10px 0;overflow-wrap:anywhere}.display-mini{display:flex;gap:8px;flex-wrap:wrap;font-size:13px}.display-next small{color:#71877a}.display-next p{font-size:15px}@media(max-width:800px){.display-next{grid-template-columns:1fr}.display-efficiency-row{grid-template-columns:1fr 70px}.display-efficiency-bar{grid-column:1}.display-efficiency-row>span{grid-column:2}}</style>';
}

function periodTrendsHtml(model){
 const w=model.analysisWindow,dates=[];for(let d=new Date(w.since+'T00:00:00Z');d.toISOString().slice(0,10)<=w.until;d.setUTCDate(d.getUTCDate()+1))dates.push(d.toISOString().slice(0,10));
 const names=[...new Set([model.brand,...(model.searchDaily||[]).map(row=>row.brand),...[...skuNames(model)]])],skus=skuNames(model);
 const chart=selected=>{const series=selected.map(name=>({label:name,labels:dates.map(day=>day.slice(5)),values:dates.map(day=>model.searchDaily.find(row=>row.brand===name&&row.date===day)?.value??null)}));return lines(series)+table(['날짜',...selected],dates.map((day,i)=>[day,...series.map(row=>num(row.values[i]))]));};
 const own=periodSearchSummary(model),valid=own?.current!=null&&own?.previous!=null;
 const meaning=valid?'이전 동일 기간 '+num(own.previous)+' → 선택 기간 '+num(own.current)+' (추정 검색 건)':'선택 기간 또는 이전 동일 기간에 미집계 날짜가 있어 합계·증감률을 계산하지 않습니다.';
 return '<h2>최근 '+w.periodDays+'일 브랜드 검색량 추이</h2><p>'+esc(model.period)+'</p><p class="meta">검색 노출·팔로워는 수집 시각의 스냅샷이며 선택 기간 전체의 실적이 아닙니다. 검색 횟수 실측값이 아닌 월간 검색량·데이터랩 비율의 배분 추정값입니다. 최근 30일 보정 원본은 계산에만 사용하며 선택 기간 밖의 값은 합계에 넣지 않습니다. 미집계는 0으로 처리하지 않습니다.</p>'+chart(names.filter(name=>!skus.has(name)))+(skus.size?'<h3>SKU 검색량 · 최근 '+w.periodDays+'일</h3>'+chart([...skus]):'')+'<h3>선택 기간 합계 · 이전 동일 기간 비교</h3><p>'+w.previousSince+' ~ '+w.previousUntil+' → '+w.since+' ~ '+w.until+'</p>'+table(['검색어','이전 '+w.periodDays+'일 합계','최근 '+w.periodDays+'일 합계'],names.map(name=>{const value=periodSearchSummary(model,name);return [name,num(value.previous),num(value.current)];}))+note(meaning,'선택 기간 안의 광고·게시물과 함께 확인하세요. 데이터가 부족하면 과거의 완전한 기간으로 대신 비교하지 않습니다.')+(model.mentions?brandMentionReport(model.mentions):'');
}

export function renderDetailedReport(model) {
  const selected=new Set(model.selected.map(id=>id==="adtrends"?"creative":id));
  const display=analyzeDisplay(selected.has("display")?model.displayRows||[]:[]),search=analyzeSearch(selected.has("search")?model.searchRows||[]:[],model.searchPolicy||{});
  const visibility=analyzeVisibility(selected.has("seo")?model.visibility||[]:[]),candidates=rankCandidates(selected.has("influencers")?model.candidates||[]:[],{brand:model.brand,keywords:model.keywords||[]});
  const brandRows=(model.searchDaily||[]).filter(row=>!skuNames(model).has(row.brand));
  const trends=weeklySearchSeries(brandRows);
  const daily=dailyComparison(selected.has("trends")?brandRows:[],model.brand);
  const graphNotes=trendGraphNotes(model,daily,trends);
  const plainRecommendations=buildPlainRecommendations({...model,displayRows:(selected.has("display")||selected.has("creative"))?model.displayRows:[],searchRows:selected.has("search")?model.searchRows:[],visibility:selected.has("seo")?model.visibility:[],candidates:selected.has("influencers")?model.candidates:[],searchDaily:selected.has("trends")?model.searchDaily:[],referencesContent:selected.has("references")?model.referencesContent:[]});
  if(selected.has("mentions"))selected.add("trends");
  const sections=[];
  const put=(id,title,body)=>{
    if(!selected.has(id))return;
    const available=model.availability?.[id]!==false;
    if(!available)body='<h2>'+esc(title)+'</h2><p>선택한 저장 결과에 이 분석의 상세 원본이 없습니다. 해당 분석을 실행하거나 원본 데이터를 연결해주세요.</p>';
    if(id==='display'||id==='search'||id==='seo'||id==='influencers'||(id==='creative'&&available)){sections.push({id,title,body:(id==='creative'?'':id==='search'&&model.naverConsoleSources?.length?'<header class="report-takeaway"><p>네이버 검색광고 상세 분석</p><h2>검색어·키워드별 전환과 매출을 분석했어요.</h2><p>총 전환과 구매완료 전환을 구분해, 아래 원본별 제안에서 다음 할 일을 확인하세요.</p></header>':reportTakeaway(id,title,model,plainRecommendations))+body});return;}
    const more=available&&id!=='trends'?plainRecommendations.filter(row=>row.section===id).slice(1,3):[];
    const original=available&&['display','search','seo','influencers','references'].includes(id)?'<details class="depth-original"><summary>전체 원본·'+esc(title)+' 상세 내역</summary>'+body+'</details>':body;
    sections.push({id,title,body:(id==="creative"&&available?"":reportTakeaway(id,title,model,plainRecommendations))+(id==="trends"?original+(model.analysisWindow?'':reportDepthHtml(id,model)):reportDepthHtml(id,model))+(more.length?'<details class="block"><summary>다른 대상의 실행 제안 보기</summary>'+actionCards(more)+'</details>':'')+ (id==='trends'?'':original)});
  };
  put("display","디스플레이 광고",displayOverview(model,plainRecommendations));
  put("creative","광고 소재 트렌드",adLibraryReport([],model.referencesContent||[],[],{trendsOnly:true})+((model.creativeVideoAnalyses||[]).length?'<details class="block"><summary>자료실 원본의 수정·신규 제작 추천</summary>'+creativeVideoReports(model.creativeVideoAnalyses)+'</details>':''));
  if(model.naverConsoleSources?.length){
    const baseline=searchAdReport({...model,searchTermRows:[],suppressSearchTermDetails:true});
    const sourceBody=model.naverConsoleSources.slice().sort((a,b)=>a.kind==='search-term'?-1:1).map(renderConsoleSearchReport).join('');
    put('search','검색광고',baseline+sourceBody);
  }else put("search","검색광고",searchAdReport(model));
  put("seo","네이버 검색 노출",naverVisibilityReport(model.visibilitySearchRows||[],{measurements:model.visibility||[],isSample:model.isSample}));
  put("influencers","인플루언서 후보",influencerReport(model));
  put("trends","브랜드 검색량 추이",model.analysisWindow?periodTrendsHtml(model):'<h2>일별 수치</h2><p>최근 14일 · 브랜드와 경쟁사의 일별 검색량</p>'+(daily.series.length?lines(daily.series)+skuSearchComparison(model,'daily')+graphNotes.daily+table(["날짜",...daily.series.map(s=>s.label)],daily.dates.map((date,i)=>[date,...daily.series.map(s=>num(s.values[i]))])):'<p>비교할 일별 원본이 없습니다.</p>'+skuSearchComparison(model,'daily'))+'<h3>주간 합계로 보는 긴 흐름</h3>'+lines(trends.map(s=>({label:s.brand,labels:s.weeks.map(w=>w.week.slice(5)),values:s.weeks.map(w=>w.value)})))+skuSearchComparison(model,'weekly')+graphNotes.weekly+'<h3>전체 주차 실적</h3>'+table(["주차",...trends.map(t=>t.brand)],(trends[0]?.weeks||[]).map(w=>[w.week,...trends.map(t=>num(t.weeks.find(x=>x.week===w.week)?.value))]))+marketMentionStack(model.activity,model.isSample)+(model.mentions?brandMentionReport(model.mentions):''));

  sections.push({id:'agent',title:'AI 에이전트 제작 문의',body:'<section class="summary-hero"><span>AI AGENT FOR YOUR BUSINESS</span><h2>반복 업무를 줄이는 AI 에이전트,<br>우리 회사에 맞게 만들어보세요.</h2><p>데이터 수집, 보고 자동화, 콘텐츠 검토 등 원하는 업무와 사용 중인 도구를 알려주세요. 필요한 연결과 제작 범위를 확인해 안내드립니다.</p><div class="two-col"><article class="block"><h3>어떤 업무인가요?</h3><p>현재 처리 방식, 반복 빈도, 원하는 결과를 알려주세요.</p></article><article class="block"><h3>어떤 도구를 쓰시나요?</h3><p>연결할 서비스와 결과를 받을 곳을 함께 정리합니다.</p></article></div><a class="button" href="https://www.autoworks.kr/#agent" target="_blank" rel="noopener noreferrer">로그인하고 AI 에이전트 제작 문의 ↗</a><p class="meta">문의 접수만으로 결제되거나 제작이 시작되지는 않습니다.</p></section>'});
  sections.sort((a,b)=>REPORT_SECTION_ORDER.indexOf(a.id)-REPORT_SECTION_ORDER.indexOf(b.id));
  const all=sections;
  const navigation='<h2 class="sidebar-brand">autoworks<small>주간 비즈니스 보고서</small></h2>'+all.map((s,i)=>{const rank=REPORT_SECTION_ORDER.indexOf(s.id);return '<button role="tab" aria-selected="'+(i===0)+'" aria-controls="panel-'+s.id+'" id="tab-'+s.id+'" data-tab="'+s.id+'">'+(rank>=0&&rank<6?'<span class="report-tab-index" aria-hidden="true">'+String(rank+1).padStart(2,'0')+'</span>':'')+esc(s.title)+"</button>";}).join("");
  const body=all.map((s,i)=>'<section role="tabpanel" aria-labelledby="tab-'+s.id+'" id="panel-'+s.id+'" class="report-panel"'+'>'+s.body+"</section>").join("");
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="./typography.css"><title>'+esc(model.brand)+' 통합 분석 보고서 | 오토웍스</title><style>'+REPORT_STYLE+REPORT_VISUAL_STYLE+PRESENTATION_STYLE+REPORT_READABILITY_STYLE+REPORT_FIX_STYLE+'</style></head><body><main><header class="report-header"><div><span>AUTOWORKS · BUSINESS REPORT</span><h1>'+esc(model.brand)+' 통합 분석 보고서</h1><p>'+(model.isSample?'00.00 – 00.00':esc(model.period))+'</p></div><button id="printReport">인쇄 / PDF 저장</button></header><div class="sample-banner">'+(model.isSample?'가상 데이터 샘플 · 실제 계정·캠페인·인플루언서의 실적과 무관합니다.':'고객이 선택한 저장 원본 기반 · 선택 기간에서 확보된 자료만 표시합니다. 광고 원본이 일부 날짜만 있으면 기간 전체의 실적으로 해석하지 마세요. 검색 노출·팔로워는 표시된 수집 시각의 스냅샷입니다.')+'</div><fieldset class="selection"><legend>어떤 분석을 살펴볼까요?</legend><p>확인할 항목을 선택하세요. 선택한 분석이 왼쪽 메뉴에 표시됩니다.</p><div>'+sections.filter(s=>s.id!=='agent').map(s=>'<label><input type="checkbox" checked data-select="'+s.id+'"><span>'+s.title+"</span></label>").join("")+'</div></fieldset><nav class="report-tabs" role="tablist" aria-label="분석 보고서">'+navigation+"</nav>"+body+'</main><script>'+REPORT_SCRIPT+'</script></body></html>';
}
const REPORT_VISUAL_STYLE = `.surface-overview{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}.surface-overview>div{padding:16px;background:#eff6f2;border-radius:9px}.surface-overview span,.surface-overview em{display:block;font-size:12px;color:#627d6f}.surface-overview strong{display:block;font-size:27px;color:#24775e;line-height:1.3}.surface-overview small{font-size:13px;font-weight:500}.surface-overview em{font-style:normal}.share-visual{display:flex;align-items:center;gap:24px;min-height:180px}.share-ring{width:142px;height:142px;flex:none;border-radius:50%;background:conic-gradient(#2e8a73 0 var(--share),#e6efea var(--share) 100%);display:grid;place-items:center}.share-ring>div{width:108px;height:108px;border-radius:50%;background:white;display:flex;flex-direction:column;align-items:center;justify-content:center}.share-ring strong{font-size:25px;color:#246e5a}.share-ring span{font-size:11px;color:#6c8176}.share-visual b{color:#2b6858}.share-visual p{font-size:14px;margin:5px 0}.share-visual small{font-size:12px;color:#81948a}@media(max-width:760px){.share-visual{gap:16px}.share-ring{width:112px;height:112px}.share-ring>div{width:86px;height:86px}.share-ring strong{font-size:21px}}`;
const REPORT_SCRIPT = `const foldedForPrint=[];window.addEventListener("beforeprint",()=>{for(const item of document.querySelectorAll(".report-data-table:not([open]),.display-raw:not([open]),.diagnosis-more:not([open]),.depth-original:not([open])")){foldedForPrint.push(item);item.open=true;}});window.addEventListener("afterprint",()=>{for(const item of foldedForPrint.splice(0))item.open=false;});const tabs=[...document.querySelectorAll("[data-tab]")];function show(id){if(!tabs.some(button=>button.dataset.tab===id&&!button.hidden))return;for(const button of tabs){const active=button.dataset.tab===id;button.setAttribute("aria-selected",String(active));document.getElementById("panel-"+button.dataset.tab).hidden=!active;}window.scrollTo({top:0});}show(tabs.find(button=>button.dataset.tab===location.hash.slice(1).replace(/^(tab-|panel-)/,'')&&!button.hidden)?.dataset.tab||tabs.find(button=>!button.hidden)?.dataset.tab);for(const button of tabs)button.addEventListener("click",()=>show(button.dataset.tab));for(const button of document.querySelectorAll("[data-jump]"))button.addEventListener("click",()=>{const target=tabs.find(tab=>tab.dataset.tab===button.dataset.jump);if(target){target.hidden=false;const input=document.querySelector('[data-select="'+button.dataset.jump+'"]');if(input)input.checked=true;document.getElementById("panel-"+button.dataset.jump).dataset.excluded="false";}show(button.dataset.jump);document.getElementById("tab-"+button.dataset.jump)?.focus();window.scrollTo({top:0,behavior:"smooth"});});const creativeButtons=[...document.querySelectorAll("[data-creative]")];function selectCreative(button){if(!button)return;const explorer=button.closest(".creative-explorer");for(const recommendation of (explorer.closest(".display-report-scope")||explorer.closest(".report-panel"))?.querySelectorAll("[data-creative-recommendation]")||[])recommendation.hidden=recommendation.dataset.creativeRecommendation!==button.dataset.creative;for(const summary of explorer.closest(".creative-response")?.querySelectorAll("[data-creative-summary]")||[])summary.hidden=summary.dataset.creativeSummary!==button.dataset.creative;for(const item of explorer.querySelectorAll("[data-creative]")){const active=item===button;item.setAttribute("aria-pressed",String(active));const panel=document.getElementById(item.getAttribute("aria-controls"));if(panel)panel.hidden=!active;}}for(const explorer of document.querySelectorAll(".creative-explorer"))selectCreative(explorer.querySelector("[data-creative]"));for(const button of creativeButtons)button.addEventListener("click",()=>selectCreative(button));for(const input of document.querySelectorAll("[data-select]"))input.addEventListener("change",()=>{const button=tabs.find(b=>b.dataset.tab===input.dataset.select);button.hidden=!input.checked;document.getElementById("panel-"+input.dataset.select).dataset.excluded=String(!input.checked);if(!input.checked&&button.getAttribute("aria-selected")==="true"){document.getElementById("panel-"+input.dataset.select).hidden=true;show(tabs.find(button=>!button.hidden)?.dataset.tab);}});for(const button of document.querySelectorAll("[data-platform]"))button.addEventListener("click",()=>{for(const row of document.querySelectorAll("[data-candidate-platform]"))row.hidden=button.dataset.platform!=="all"&&row.dataset.candidatePlatform!==button.dataset.platform;});let printState;window.addEventListener("beforeprint",()=>{printState=[...document.querySelectorAll(".report-panel,.creative-detail,details")].map(node=>({node,hidden:node.hidden,open:node.open}));for(const button of tabs)document.getElementById("panel-"+button.dataset.tab).hidden=button.hidden;for(const node of document.querySelectorAll(".creative-detail"))node.hidden=false;for(const node of document.querySelectorAll("details"))node.open=true;});window.addEventListener("afterprint",()=>{for(const entry of printState||[]){entry.node.hidden=entry.hidden;if(entry.node.tagName==="DETAILS")entry.node.open=entry.open;}});document.getElementById("printReport").addEventListener("click",()=>window.print());document.querySelector("[role=tablist]").addEventListener("keydown",event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;const available=tabs.filter(b=>!b.hidden);if(!available.length)return;let index=available.indexOf(document.activeElement);index=event.key==="Home"?0:event.key==="End"?available.length-1:(index+(event.key==="ArrowRight"?1:-1)+available.length)%available.length;event.preventDefault();available[index].focus();show(available[index].dataset.tab);});`;
const REPORT_STYLE = `*{box-sizing:border-box}body{margin:0;background:#f3f5f8;color:#24344b;font:16px/1.75 "Pretendard","Malgun Gothic",system-ui,sans-serif}main{max-width:1350px;margin:auto;padding:32px}.report-header{display:flex;justify-content:space-between;align-items:center;gap:20px;border-bottom:2px solid #293e54;padding-bottom:24px}.report-header span{font-size:12px;letter-spacing:2px;color:#6b7e92}h1{font-size:32px;letter-spacing:-1px;margin:10px 0}h2{font-size:26px;line-height:1.55;margin:12px 0 20px}h3{font-size:20px;margin:18px 0 12px}h4{font-size:17px;margin:22px 0 10px}p{color:#69798c;margin:8px 0 18px}button{font:inherit;font-size:14px;border:1px solid #d7dfe8;border-radius:7px;background:white;color:#314761;padding:10px 15px;cursor:pointer}button:focus-visible,summary:focus-visible,input:focus-visible{outline:3px solid #8eabce;outline-offset:3px}.sample-banner{padding:12px 16px;background:#fff3d9;color:#866329;margin:20px 0;font-size:14px;border-radius:7px}.selection{font-size:14px;margin:16px 0}.selection>div{display:flex;gap:16px;flex-wrap:wrap;padding:16px 0}label{display:flex;gap:7px;align-items:center}.report-tabs{display:flex;gap:7px;overflow-x:auto;padding:14px 0;position:sticky;top:0;background:#f3f5f8;z-index:3}.report-tabs button{white-space:nowrap}.report-tabs button[aria-selected=true]{background:#244e51;color:#fff;border-color:#244e51}.report-panel{background:white;border:1px solid #e0e6ec;border-radius:12px;padding:28px;margin-top:8px}[hidden]{display:none!important}.summary-hero{background:#edf5f1;border-radius:10px;padding:25px;margin-bottom:24px}.summary-hero>span{color:#3e7d6b;font-size:14px;font-weight:700}.summary-hero h2{color:#245449;font-size:30px}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;margin:22px 0}.kpis>div{background:#f5f7fa;border:1px solid #e7ecf1;border-radius:9px;padding:19px}.kpis span,.kpis small{display:block;font-size:13px;color:#738096}.kpis strong{font-size:27px;letter-spacing:-1px}.two-col{display:grid;grid-template-columns:1fr 1fr;gap:20px}.block{background:#fff;border:1px solid #e1e7ed;border-radius:9px;padding:20px;margin:20px 0}.table-wrap{overflow-x:auto;margin:16px 0}table{width:100%;border-collapse:collapse;font-size:14px}th{background:#f3f6f8;font-weight:600;color:#607189;white-space:nowrap}td,th{padding:12px 14px;text-align:left;border-bottom:1px solid #e7ebf0;vertical-align:top}td{min-width:75px}td:first-child{font-weight:600;min-width:120px}.hierarchy{border-left:2px solid #dce7e2;padding:10px 0 10px 16px;margin:10px 0}.hierarchy summary{display:list-item;cursor:pointer;font-size:15px}.hierarchy summary span{display:inline-block;margin-left:15px;color:#738096;font-size:13px}.interpret{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:22px 0}.interpret>div{background:#eff6f3;border-radius:8px;padding:18px}.interpret>div+div{background:#fbf4e7}.interpret b{color:#326d5e;font-size:14px}.interpret>div+div b{color:#946b2f}.interpret p{font-size:15px;color:#50647a;margin:8px 0}.meta{font-size:13px;color:#7c899a}.bars>div{display:grid;grid-template-columns:minmax(90px,1fr) 2fr minmax(80px,1fr);gap:14px;align-items:center;margin:17px 0;font-size:14px}.bars i{height:13px;display:block;background:#edf1f4;border-radius:4px;overflow:hidden}.bars b{height:100%;display:block;background:#6d9c91;border-radius:4px}.bars strong{text-align:right;font-size:14px}.line-chart{margin:22px 0}.line-chart svg{width:100%;height:auto;font:11px system-ui;fill:#8491a3}.legend{display:flex;gap:20px;flex-wrap:wrap;font-size:13px}.legend i{display:inline-block;width:12px;height:4px;margin-right:8px;vertical-align:middle}.quadrants{display:grid;grid-template-columns:1fr 1fr;gap:10px}.quadrants>div{padding:20px;background:#eff5f3;border:1px solid #dfe8e4;border-radius:8px}.quadrants p{font-size:14px}.platform-filters{display:flex;gap:8px;flex-wrap:wrap}summary{cursor:pointer}footer{padding:28px 0;font-size:13px;color:#8391a3}@media(max-width:760px){main{padding:16px}.report-header{align-items:flex-start;flex-direction:column}h1{font-size:26px}.report-panel{padding:18px}.two-col,.interpret{grid-template-columns:1fr}.summary-hero h2{font-size:24px}.kpis{grid-template-columns:1fr 1fr}.kpis strong{font-size:22px}.hierarchy{padding-left:10px}.bars>div{grid-template-columns:80px minmax(40px,1fr) 85px;gap:8px}.report-tabs{top:0}.line-chart{min-width:0}}@media print{body{background:white}main{padding:0}.report-tabs,.selection,#printReport{display:none}.report-panel{break-before:page;border:0;padding:0}.table-wrap{overflow:visible}table{font-size:10px}td,th{padding:5px}.interpret,.block{break-inside:avoid}}`;
