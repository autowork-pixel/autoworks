import {readFileSync,writeFileSync} from 'node:fs';
import {visibilityDemoPanel,visibilityDemoBody} from '../public/search-visibility-demo.js';
for(const file of ['public/index.html','public/reports-next.html']){
 let html=readFileSync(file,'utf8');
 for(const[id,body]of [['demo-content',visibilityDemoPanel()],['preview-seo',`<section class="rv-detail rv-detail-wide" id="preview-seo"><div class="rv-detail-heading"><span class="rv-number">04</span><div><p>네이버 검색 노출</p><h3>검색어마다 노출과 보강할 일이 달라요.</h3></div></div>${visibilityDemoBody({heading:'h4'})}</section>`]]){
  const pattern=new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>[\\s\\S]*?<\\/section>');if(!pattern.test(html))throw Error(file+': '+id+' 누락');html=html.replace(pattern,body);
 }
 if(!html.includes('./search-visibility-demo.css'))html=html.replace('</head>','<link rel="stylesheet" href="./search-visibility-demo.css?v=20261218-visibility"><script type="module" src="./search-visibility-demo.js?v=20261218-visibility"></script></head>');
 writeFileSync(file,html);
}
