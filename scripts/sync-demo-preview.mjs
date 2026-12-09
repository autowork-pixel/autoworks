// The accepted detailed preview is the source for its compact demo summaries.
// Do not run the older report-preview template here: it predates the newer sections.
import { readFileSync, writeFileSync } from 'node:fs';

function section(html,id) {
  const marker=html.indexOf(`id="${id}"`);
  if(marker<0)throw new Error(`Missing preview section: ${id}`);
  const start=html.lastIndexOf('<section',marker);
  const end=html.indexOf('</section>',start)+10;
  if(start<0 || end<10) throw new Error(`Missing preview section: ${id}`);
  return html.slice(start,end);
}
const text = value => value.replace(/<br\s*\/?>/g,' ').replace(/<[^>]*>/g,'').trim();
const next = block => block.match(/class="rv-next"><span>다음에 해볼 일<\/span><p>([\s\S]*?)<\/p>/)[1];
const heading = (eyebrow,title,pill,theme='') => `<div class="demo-panel-top"><div><p>${eyebrow}</p><h3>${title}</h3></div><span class="demo-pill ${theme}">${pill}</span></div>`;
const action = copy => `<div class="demo-insight"><span>그래서, 이번 주에는</span><p><b>${copy}</b></p></div>`;
const link = (target,label) => `<a class="demo-detail-link" href="#${target}">${label} <span aria-hidden="true">↓</span></a>`;
const panel = (key,target,body) => `<section role="tabpanel" id="demo-${key}" aria-labelledby="demo-tab-${key}" class="demo-panel" data-demo-panel="${key}" data-summary-for="${target}"${key==='search'?'':' hidden'}>${body}</section>`;

for(const file of ['public/index.html','public/reports-next.html']) {
  let html=readFileSync(file,'utf8');
  const search=section(html,'preview-search'),seo=section(html,'preview-seo'),ads=section(html,'preview-ads');
  const searchValue=search.match(/<strong>(\d+)<small>회<\/small>/)[1];
  const change=search.match(/class="rv-change">([^<]+)</)[1];
  const figure=search.match(/<svg[\s\S]*?<\/svg>/)[0]
    .replace('class="rv-grid"','class="demo-chart-grid"').replaceAll('class="rv-grid"','class="demo-chart-grid"')
    .replace('class="rv-own"','class="demo-line" pathLength="1"')
    .replace('class="rv-rival-a"','class="demo-line muted" pathLength="1"')
    .replace('class="rv-rival-b"','class="demo-line rival-b" pathLength="1"')
    .replace('class="rv-end-label"','class="demo-chart-label"');
  const previous=section(html,'demo-search');
  const mentions=previous.match(/<div class="demo-mention-strip">[\s\S]*?<\/div>/)?.[0] || '';
  const searchBody=heading('SEARCH INSIGHT','검색은 늘었지만, 경쟁사와의 차이는 남아 있어요.',change)+`<div class="demo-number"><strong>${searchValue}<small>회</small></strong><span>11/29 우리 브랜드 검색량</span></div><div class="demo-chart demo-matching-chart">${figure}</div><div class="demo-legend"><span>우리 브랜드</span><span>경쟁 A</span><span class="rival-b">경쟁 B</span></div>`+mentions+action(next(search))+link('preview-search','검색량 보고서 자세히 보기');
  html=html.replace(previous,panel('search','preview-search',searchBody));

  const slots=[...seo.matchAll(/<span>(가격비교|플러스스토어|클립|인플루언서 탭)<\/span><strong>(\d+)<small> \/ (\d+)칸<\/small>/g)].map(([,name,own,total])=>({name,own:Number(own),total:Number(total)}));
  if(slots.length!==4)throw new Error('Expected four search visibility surfaces.');
  const seoTitle=seo.match(/<h3>([\s\S]*?)<\/h3>/)[1];
  const seoBody=heading('SEARCH VISIBILITY',seoTitle,'검색 화면 점검')+`<div class="demo-visibility" role="img" aria-label="${slots.map(s=>`${s.name} ${s.total}칸 중 ${s.own}칸 노출`).join(', ')}">${slots.map(s=>`<div class="${s.own?'':'empty'}"><span>${s.name}</span><strong>${s.own}<small> / ${s.total}칸</small></strong><div class="demo-slot-dots" aria-hidden="true">${Array.from({length:s.total},(_,i)=>`<i${i<s.own?' class="owned"':''}></i>`).join('')}</div><small>${s.own?'우리 브랜드가 보이는 자리':'아직 보이지 않는 영역'}</small></div>`).join('')}</div><p class="demo-basis">‘제품 추천’ 검색 · PC 화면 · 확인한 슬롯 기준 · 가상 데이터</p>`+action(next(seo))+link('preview-seo','검색 노출 점검 자세히 보기');
  html=html.replace(section(html,'demo-content'),panel('content','preview-seo',seoBody));
  html=html.replace('<span>콘텐츠의 기회</span><strong>다음 콘텐츠는<br>무엇이 좋을까요?</strong>','<span>검색 노출</span><strong>우리 브랜드는<br>어디에 보일까요?</strong>');

  const creatives=[...ads.matchAll(/<article class="rv-creative[^\"]*">([\s\S]*?)<\/article>/g)].map(([,block])=>({
    name:text(block.match(/<h4>([\s\S]*?)<\/h4>/)[1]),
    roas:Number(block.match(/<dt>광고비 대비 매출<\/dt><dd>([\d.]+)%<\/dd>/)[1]),
    purchases: Number(block.match(/<dt>구매<\/dt><dd>(\d+)건<\/dd>/)[1])
  }));
  if(creatives.length!==3)throw new Error('Expected three comparable ad creatives.');
  const best=creatives.reduce((a,b)=>a.roas>b.roas?a:b);
  const adsBody=heading('PERFORMANCE INSIGHT','소재별 효율과 구매 수를 함께 봐야 해요.','동일 소재 3개 비교','blue')+`<div class="demo-number"><strong>${best.roas}<small>%</small></strong><span>${best.name} · 광고비 대비 매출</span></div><div class="demo-bars" role="img" aria-label="${creatives.map(c=>`${c.name} ROAS ${c.roas}%, 구매 ${c.purchases}건`).join(', ')}">${creatives.map(c=>`<div${c===best?' class="best"':''}><span>${c.name}</span><i><b style="--bar:${(c.roas/best.roas*100).toFixed(1)}%"></b></i><strong>${c.roas}%</strong></div>`).join('')}</div><p class="demo-basis">Meta 소재 예시 · 동일 기간의 관찰 수치 · 가상 데이터</p>`+action(`효율이 가장 높은 ‘${best.name}’의 구매는 ${best.purchases}건이에요. 비율만으로 예산을 늘리기보다 소재별 구매 수와 구매당 비용을 함께 확인하세요.`)+link('preview-ads','광고 성과 보고서 자세히 보기');
  html=html.replace(section(html,'demo-ads'),panel('ads','preview-ads',adsBody));
  for(const [key,target] of [['creative','preview-creative'],['influencer','preview-influencer']]) {
    const block=section(html,`demo-${key}`);
    if(!block.includes(`href="#${target}"`)&&!(key==='creative'&&block.includes('reports-sample.html#creative')))throw new Error(`Incorrect detail destination for ${key}`);
    if(!block.includes('data-summary-for='))html=html.replace(block,block.replace(`data-demo-panel="${key}"`,`data-demo-panel="${key}" data-summary-for="${target}"`));
  }
  writeFileSync(file,html);
  console.log(`${file}: all five demo summaries mapped to their detailed previews.`);
}
