import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createPublicPreview} from '../server/fixtures/public-preview.mjs';
import {renderDetailedReport} from '../server/src/report-html.mjs';
import {aggregateMetrics} from '../server/src/report-intelligence.mjs';
import {adCreativeKey} from '../server/src/ad-report-scope.mjs';
import {analyzeCreativeLearning} from '../server/src/creative-learning.mjs';
import {creativeTakeaway} from '../server/src/report-takeaways.mjs';
import {reportCandidateSelection} from '../server/src/influencer-report.mjs';
import {naverVisibilityReport} from '../server/src/naver-visibility-report.mjs';
import {adLibraryReport} from '../server/src/ad-library-report.mjs';
import {renderSearchAdsDemo,renderSearchAdsPreview} from './search-ads-preview.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>v==null?'미집계':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
const pct=v=>n(v)+'%',won=v=>n(Math.round(v))+'원';
const old=readFileSync('public/reports-sample.html','utf8');
const chrome=[...new Set([...old.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)].map(m=>m[0]))].join('')+'<script src="./public-navigation.js?v=20261218-order" defer></script></head><body class="report-sample-page">'+(old.match(/<header class="aw-site-header">[\s\S]*?<\/header>/)?.[0]||'');
const footer=old.match(/<footer class="site-footer"[\s\S]*?<\/footer>/)?.[0]||'';
const periodNav=days=>'<nav class="preview-period" aria-label="예시 보고서 분석 기간"><b>분석 기간</b>'+[3,7,30].map(d=>'<a href="./reports-sample'+(d===7?'':'-'+d)+'.html" data-preview-period="'+d+'"'+(days===d?' aria-current="page"':'')+'>최근 '+d+'일</a>').join('')+'<small>같은 기간의 데이터로 모든 탭을 비교해요.</small></nav>';
function decorate(html){
 let i=0;
 html=html.replace(/href="https:\/\/(?:www\.)?(?:youtube\.com\/@|instagram\.com\/|x\.com\/)aw_demo_\d+"/g,'href="#sampleExplanation" title="가상 계정 URL 형식 예시"').replace('class="sample-banner"','class="sample-banner" id="sampleExplanation"');
 html=html.replace(/<span class="if-row-number">/g,()=>'<img class="if-profile-image" src="./preview-avatar-'+((i++%3)+1)+'.svg" alt="가상 계정 프로필 예시" loading="lazy"><span class="if-row-number">');
 html=html.replace(/<article class="block"><small>(YouTube|Instagram)/g,(_,p)=>'<article class="block"><img class="preview-trend-image" src="./preview-trend-'+(p==='YouTube'?1:2)+'.svg" alt="가상 콘텐츠 구성 예시" loading="lazy"><small>'+p);
 return html;
}
const previewCSS='.preview-period{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:18px 0 24px}.preview-period b{font-size:14px}.preview-period a{padding:8px 16px;border:1px solid #d6e5dc;border-radius:24px;color:#28664f;text-decoration:none;background:#fff;font-size:14px}.preview-period a[aria-current=page]{background:#21795d;color:white}.preview-period small{font-size:12px;color:#708677}.preview-trend-image{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin:0 0 18px}.report-tabs{top:76px!important;height:calc(100dvh - 76px)}.report-sample-page>main{padding-top:110px}@media(max-width:760px){.report-tabs{top:68px!important;height:auto}.report-sample-page>main{padding-top:100px}}@media print{.aw-site-header,.site-footer,.preview-period{display:none!important}.report-sample-page>main{padding-top:0}}';
for(const days of [3,7,30]){
 const model=createPublicPreview(days);let html=decorate(renderDetailedReport(model));
 html=html.replace('</head><body>',chrome).replace('<main>','<main data-preview-version="20261228-shared-report" data-period-days="'+days+'">');
 html=html.replace('00.00 – 00.00',model.period+' · 최근 '+days+'일');
 html=html.replace(/<fieldset class="selection">[\s\S]*?<\/fieldset>/,periodNav(days));
 html=html.replace(/<button id="printReport">[\s\S]*?<\/button>/,'').replace('document.getElementById("printReport").addEventListener','document.getElementById("printReport")?.addEventListener');
 html=html.replace('</head>','<style>'+previewCSS+'</style></head>');
 html=html.replace('</body>',footer+'<script src="./public-report-preview.js" defer></script></body>');
 writeFileSync('public/reports-sample'+(days===7?'':'-'+days)+'.html',html);
}
const model=createPublicPreview(7),candidateSelection=reportCandidateSelection(model),creators=candidateSelection.rows;
const metrics=aggregateMetrics(model.displayRows),previous=aggregateMetrics(model.previousDisplayRows);
const learning=analyzeCreativeLearning(model.displayRows,model.displayPolicy),creativeNames=['실제 사용 장면','제품 소개 영상','혜택 안내 영상','고객 후기 영상'];
const creativeRows=[...new Set(model.displayRows.map(adCreativeKey))].slice(0,4).map((key,i)=>{const rows=model.displayRows.filter(r=>adCreativeKey(r)===key),m=aggregateMetrics(rows),starts=rows.reduce((s,r)=>s+(r.videoStarts||0),0),three=rows.reduce((s,r)=>s+(r.video3sViews||0),0),diagnosis=learning.creatives.find(c=>c.sourceKey===key);return {id:key,name:'소재 '+String(i+1).padStart(2,'0')+' · '+creativeNames[i],...m,advice:creativeTakeaway(diagnosis,learning.policy),retention:starts?three/starts*100:null,starts,three};});
const kpis=items=>'<div class="sync-kpis">'+items.map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join('')+'</div>';
const reading=(meaning,action)=>'<div class="rv-reading"><div><span>이 숫자의 의미</span><p>'+esc(meaning)+'</p></div><div class="rv-next"><span>다음에 해볼 일</span><p>'+esc(action)+'</p></div></div>';
const heading=(rank,label,title)=>'<div class="rv-detail-heading"><span class="rv-number">'+rank+'</span><div><p>'+label+'</p><h3>'+title+'</h3></div></div>';
const detailLink=(id,label)=>'<a class="demo-detail-link" href="#preview-'+id+'">'+label+' 자세히 보기 ↓</a>';
const demoTop=(label,title,pill)=>'<div class="demo-panel-top"><div><p>'+label+'</p><h3>'+title+'</h3></div><span class="demo-pill">'+pill+'</span></div>';
const own=model.searchDaily.filter(r=>r.brand===model.brand&&r.date>=model.analysisWindow.since),last=own.at(-1),total=own.reduce((s,r)=>s+r.value,0),prior=model.searchDaily.filter(r=>r.brand===model.brand&&r.date>=model.analysisWindow.previousSince&&r.date<=model.analysisWindow.previousUntil).reduce((s,r)=>s+r.value,0);
function chart(names,sku=false){const dates=own.map(r=>r.date),series=names.map(name=>dates.map(date=>model.searchDaily.find(r=>r.brand===name&&r.date===date)?.value??0)),max=Math.ceil(Math.max(...series.flat())/100)*100,colors=['#218466','#6c91bf','#b49a68'];return '<div class="demo-chart sync-chart"><svg viewBox="0 0 640 230" role="img" aria-label="최근 7일 '+(sku?'SKU':'브랜드와 경쟁사')+' 검색량 추이">'+[0,1,2].map(i=>'<path stroke="#dde8e2" d="M40 '+(25+i*75)+'H610"/><text x="0" y="'+(30+i*75)+'">'+n(max*(1-i/2))+'</text>').join('')+series.map((values,i)=>'<polyline fill="none" stroke="'+colors[i]+'" stroke-width="3" points="'+values.map((v,j)=>(40+j*95)+','+(175-v/max*150)).join(' ')+'"/>').join('')+dates.filter((_,i)=>i%3===0).map((d,i)=>'<text x="'+(40+i*285)+'" y="215">'+d.slice(5)+'</text>').join('')+'</svg><div class="sync-legend">'+names.map((name,i)=>'<span style="--legend:'+colors[i]+'">'+esc(name)+'</span>').join('')+'</div></div>';}
const creativeCards=creativeRows.map((r,i)=>'<button type="button" class="sync-creative-card" data-sync-creative="'+i+'" aria-pressed="'+(i===0)+'" aria-controls="sync-creative-'+i+'"><span class="sync-cover cover-'+i+'"><small>0'+(i+1)+'</small><b>'+['실제 사용','고객 질문','제품 소개','전후 비교'][i]+'</b><i>▶</i></span><strong>'+esc(r.name)+'</strong><small>구매 '+n(r.conversions)+'건 · ROAS '+pct(r.roas)+'</small></button>').join('');
const creativeDetails=creativeRows.map((r,i)=>'<article class="sync-creative-detail" id="sync-creative-'+i+'"'+(i?' hidden':'')+'><h4>'+esc(r.name)+'</h4>'+kpis([['광고비',won(r.cost)],['구매',n(r.conversions)+'건'],['구매당 비용',won(r.cpa)],['ROAS',pct(r.roas)],['노출',n(r.impressions)+'회'],['클릭',n(r.clicks)+'회'],['CPC',won(r.cpc)],['CPM',won(r.cpm)],['CTR',pct(r.ctr)],['3초 시청률',pct(r.retention)]])+'<p class="sync-metric-note">3초 시청 '+n(r.three)+'회 ÷ 영상 재생 시작 '+n(r.starts)+'회</p>'+reading('클릭 한 번에 '+won(r.cpc)+', 1,000회 노출에 '+won(r.cpm)+'이 들었어요. 노출된 사람 중 '+pct(r.ctr)+'가 클릭했어요.',r.advice.action)+'</article>').join('');
// Use the actual group's order, without relying on internal band identifiers.
const creatorExamples=['YouTube','Instagram','X'].flatMap(p=>{const rows=creators.filter(r=>r.platform===p);return [rows.find(r=>r.subscriberCount>=100000),rows.find(r=>r.subscriberCount<100000)];}).filter(Boolean);
const creatorTable=rows=>'<div class="if-scroll"><table class="if-table"><thead><tr><th>계정 · 팔로워</th><th>최근 콘텐츠 반응</th><th>협업 판단 · 공개 연락</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><td><img class="sync-avatar" src="./preview-avatar-'+(i%3+1)+'.svg" alt="가상 계정 프로필"><strong>'+esc(r.channelTitle)+'</strong><small>'+r.platform+' · '+n(r.subscriberCount)+'명</small><small>@'+esc(r.handle)+'</small></td><td>평균 조회 '+n(r.avgViews)+'회<small>참여율 '+pct(r.engagementPercent)+' · 관련 글 '+r.categoryPostCount+'개</small></td><td><span class="if-badge">'+esc(r.collaborationDecision)+'</span><small>'+esc(r.selectionReason)+'</small><small>'+esc(r.publicEmail||'공개 이메일 미확인')+'</small></td></tr>').join('')+'</tbody></table></div>';
const mentions=[['인스타그램','Instagram'],['유튜브','YouTube'],['X','X'],['스레드','Threads'],['네이버 블로그','Blog']].map(([name,p])=>[name,model.mentions.counts[p]]);
const fragments={
 'demo-search':demoTop('SEARCH INSIGHT','검색량은 늘었지만,<br>경쟁사와 차이가 남아 있어요.','최근 7일')+kpis([['우리 브랜드 검색량',n(total)+'회'],['이전 7일 대비','+'+pct((total/prior-1)*100)]])+chart(['우리 브랜드','경쟁 브랜드 A','경쟁 브랜드 B'])+reading('같은 날짜의 검색량을 비교해 경쟁사와 차이가 벌어진 날을 찾을 수 있어요.','검색량이 늘어난 날의 마케팅 활동을 확인하고 후속 마케팅을 준비하세요.')+detailLink('search','브랜드 검색'),
 'preview-search':heading('01','브랜드 검색 · 같은 기간 비교','브랜드와 SKU의 검색량을<br>경쟁사와 나란히 비교해요.')+kpis([['최근 7일',n(total)+'회'],['이전 7일',n(prior)+'회']])+chart(['우리 브랜드','경쟁 브랜드 A','경쟁 브랜드 B'])+reading('우리 브랜드의 검색량은 이전 7일보다 '+pct((total/prior-1)*100)+' 늘었어요. 관심 증가가 매출 증가를 뜻하지는 않아요.','관심이 늘어난 날에 어떤 광고와 게시물이 있었는지 확인하고, 제품 정보와 구매 링크를 점검하세요.')+'<h4>SKU 검색량 · 같은 최근 7일</h4>'+chart(['우리 브랜드 주력 제품'],true)+reading('브랜드 전체와 주력 제품 검색량을 같은 날짜로 비교해요.','브랜드 관심이 제품 검색으로 이어지지 않으면 제품명과 사용법을 광고·콘텐츠에서 더 분명하게 알려주세요.'),
 'preview-mentions':heading('01','브랜드 언급 · 최근 7일','어떤 채널에서 우리 브랜드를<br>이야기하는지 확인해요.')+'<div class="sync-mention-stack" role="img" aria-label="인스타그램 12건, 유튜브 4건, X 2건, 스레드 3건, 네이버 블로그 18건">'+mentions.map(([name,count],i)=>'<span style="flex:'+count+';background:'+['#a784ba','#e37768','#6f879b','#cba866','#359878'][i]+'">'+count+'</span>').join('')+'</div>'+kpis(mentions.map(([name,count])=>[name,count+'건']))+reading('5개 채널에서 브랜드가 언급된 글 39건을 확인한 가상 예시예요. 자사 계정에서 올린 글과 구분해 확인해요.','원본의 제품 질문과 구매 관심을 읽고, 질문이 반복되는 채널에 사용법 콘텐츠를 준비하세요.'),
 'demo-ads':demoTop('PERFORMANCE INSIGHT','효율과 반응을 함께 보고<br>바꿀 소재를 정해요.','Meta · 최근 7일')+kpis([['광고비',won(metrics.cost)],['ROAS',pct(metrics.roas)],['구매당 비용',won(metrics.cpa)],['CTR',pct(metrics.ctr)]])+reading('이전 7일 ROAS '+pct(previous.roas)+' → 최근 7일 '+pct(metrics.roas)+'예요.','소재를 눌러 CPC·CPM·CTR과 3초 시청률을 함께 확인하고 바꿀 지점을 찾으세요.')+detailLink('ads','소재별 성과'),
 'preview-ads':heading('02','디스플레이 광고 · 효율과 소재별 반응','어느 소재를 바꿀지,<br>클릭해서 숫자와 이유를 확인해요.')+kpis([['광고비',won(metrics.cost)],['구매',n(metrics.conversions)+'건'],['ROAS',pct(metrics.roas)],['이전 7일 ROAS',pct(previous.roas)]])+'<div class="sync-creative-explorer"><div class="sync-creative-list">'+creativeCards+'</div><div>'+creativeDetails+'</div></div>',
 'demo-searchads':renderSearchAdsDemo().replace(/^[\s\S]*?<div class="demo-panel-top">/,'<div class="demo-panel-top">').replace(/<\/section>\s*$/,''),
 'preview-searchads':renderSearchAdsPreview().replace(/^<section[^>]*>/,'').replace(/<\/section>\s*$/,''),
 'preview-seo':heading('04','네이버 검색 노출 · 검색 API 결과','검색어별로 공식 페이지가<br>어디에 있는지 살펴봐요.')+naverVisibilityReport(model.visibilitySearchRows),
 'demo-creative':demoTop('CREATIVE TREND','우리 카테고리에서<br>최근 반응이 좋은 콘텐츠를 봐요.','조회수 5만 이상')+kpis([['선택 기간','최근 7일'],['관련 콘텐츠',model.referencesContent.length+'개']])+'<div class="cv-route-cards">'+model.referencesContent.slice(0,2).map((r,i)=>'<article><img class="preview-trend-image" src="./preview-trend-'+(i+1)+'.svg" alt="가상 콘텐츠 구성"><h4>'+esc(r.title)+'</h4><p>'+r.platform+' · 조회 '+n(r.views)+'회</p></article>').join('')+'</div>'+reading('브랜드명 언급 수집과 달리, 비슷한 카테고리에서 최근 반응이 좋은 콘텐츠를 찾아요.','전후 비교·질문·사용 순서 등 제목과 본문에서 확인한 형식을 새 소재에 시험하세요.')+detailLink('creative','광고 소재 트렌드'),
 'preview-creative':heading('05','광고 소재 트렌드 · 최근 카테고리 반응','조회수만 나열하지 않고,<br>참고할 구성과 적용 방법을 보여줘요.')+decorate(adLibraryReport([],model.referencesContent,[],{trendsOnly:true})),
 'demo-influencer':demoTop('CREATOR SHORTLIST','계정 규모별로,<br>협업할 이유까지 비교해요.','플랫폼별 최대 10명')+'<div class="sync-band"><b>10만~100만 · 5명</b><b>1만~10만 미만 · 5명</b></div>'+creatorTable(creatorExamples.slice(0,2))+detailLink('influencer','플랫폼별 후보와 추천 근거'),
 'preview-influencer':heading('06','인플루언서 후보 · 최근 카테고리 반응','YouTube · Instagram · X에서<br>규모별로 5명씩 살펴봐요.')+'<div class="sync-band"><b>플랫폼마다 10만~100만 5명</b><b>1만~10만 미만 5명</b></div><p>프로필, 최근 콘텐츠 반응, 광고 표기와 공개 연락처를 함께 확인해요. 아래는 30명 중 6명의 가상 예시예요.</p>'+creatorTable(creatorExamples)+reading('최근 7일의 관련 콘텐츠와 수집된 댓글·반응을 근거로 협업 여부를 검토해요.','조회수뿐 아니라 우리 제품 사용 장면을 잘 설명하는지 확인하고, 후보별로 구체적인 협업을 제안하세요.')+'<a class="demo-detail-link" href="./reports-sample.html#tab-influencers">전체 30명과 확보·제외 내역 보기 ↗</a>'
};
function replaceSection(html,id,body){const start=html.search(new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>'));if(start<0)throw Error('Missing '+id);const openEnd=html.indexOf('>',start)+1;let depth=1,end=openEnd;const tags=/<\/?section\b[^>]*>/g;tags.lastIndex=openEnd;for(let m;(m=tags.exec(html));){depth+=m[0].startsWith('</')?-1:1;if(!depth){end=m.index;break;}}if(depth)throw Error('Unclosed '+id);return html.slice(0,openEnd)+body+html.slice(end);}
for(const file of ['public/index.html','public/reports-next.html']){
 let html=readFileSync(file,'utf8');
 for(const [id,body] of Object.entries(fragments))html=replaceSection(html,id,body);
 html=html.replace(/<div class="preview-period main-preview-period">[\s\S]*?<\/nav><\/div>/g,'');
 html=html.replace('<!-- report-preview:start -->','<!-- report-preview:start --><div class="preview-period main-preview-period">'+periodNav(7)+'</div>');
 if(!html.includes('./public-report-preview.js'))html=html.replace('</head>','<link rel="stylesheet" href="./public-report-preview.css"><script src="./public-report-preview.js" defer></script></head>');
 html=html.replace('<body','<body data-preview-version="20261228-shared-report"');
 html=html.replace(/data-preview-version="20261228-shared-report"\s+data-preview-version="20261228-shared-report"/g,'data-preview-version="20261228-shared-report"');
 writeFileSync(file,html);
}
for(let i=1;i<=3;i++)writeFileSync('public/preview-avatar-'+i+'.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="'+['#e3eee7','#e7eaf6','#f5e9d6'][i-1]+'"/><circle cx="60" cy="45" r="22" fill="'+['#6f9c86','#8796ba','#bc9b6f'][i-1]+'"/><path d="M19 118c0-44 82-44 82 0" fill="'+['#6f9c86','#8796ba','#bc9b6f'][i-1]+'"/></svg>');
for(let i=1;i<=2;i++)writeFileSync('public/preview-trend-'+i+'.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="'+(i===1?'#e5efe7':'#ece7f4')+'"/><rect x="55" y="50" width="240" height="260" rx="20" fill="#fff"/><rect x="345" y="50" width="240" height="260" rx="20" fill="#fff"/><path d="M150 250l55-130 35 130M400 250l65-155 50 155" fill="none" stroke="'+(i===1?'#4e9577':'#9a85b6')+'" stroke-width="24" stroke-linecap="round"/><circle cx="320" cy="180" r="35" fill="#ffffff"/><path d="M311 163l25 17-25 17" fill="#427b64"/></svg>');
console.log('Updated main, alternate landing and 3/7/30-day previews from the current report renderer.');
