import {readFileSync,writeFileSync} from 'node:fs';
import {visibilityDemoPanel} from '../public/search-visibility-demo.js';
import {createSampleModel} from '../server/fixtures/report-sample.mjs';
import {naverVisibilityReport} from '../server/src/naver-visibility-report.mjs';
export function visibilityDetailPreview(){
 const report=naverVisibilityReport([],{measurements:createSampleModel().visibility,isSample:true}).replace(/^<h2>[\s\S]*?<\/h2>/,'').replaceAll('2026-11-30T09:00:00+09:00','00.00 09:00');
 return `<section class="rv-detail rv-detail-wide home-visibility-report" id="preview-seo"><div class="rv-detail-heading"><span class="rv-number">04</span><div><p>네이버 검색 노출 · 영역별 상세 분석</p><h3>어떤 검색어, 어느 영역부터 보강할까요?</h3></div></div><p class="hv-context">검색 화면을 점검한 가상 예시 · PC · 확인한 칸 안에서 자사와 경쟁사의 배치를 비교해요.</p>${report}<div class="hv-report-link"><span>실제 분석은 확보된 검색 화면과 수집 범위에 따라 제공됩니다.</span><a href="./reports-sample.html#tab-seo">검색 노출 전체 보고서 보기 ↗</a></div></section>`;
}
for(const file of ['public/index.html','public/reports-next.html']){
 let html=readFileSync(file,'utf8');
 for(const[id,body]of [['demo-content',visibilityDemoPanel()],['preview-seo',visibilityDetailPreview()]]){
  const pattern=new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>[\\s\\S]*?<\\/section>');if(!pattern.test(html))throw Error(file+': '+id+' 누락');html=html.replace(pattern,body);
 }
 if(!html.includes('./search-visibility-demo.css'))html=html.replace('</head>','<link rel="stylesheet" href="./search-visibility-demo.css?v=20261218-visibility"><script type="module" src="./search-visibility-demo.js?v=20261218-visibility"></script></head>');
 html=html.replace('./search-visibility-demo.css?v=20261218-visibility','./search-visibility-demo.css?v=20261218-depth');
 writeFileSync(file,html);
}
