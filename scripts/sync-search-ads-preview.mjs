import {readFileSync,writeFileSync} from 'node:fs';
import {renderSearchAdsDemo,renderSearchAdsPreview} from './search-ads-preview.mjs';
for(const file of ['public/index.html','public/reports-next.html']){
 let html=readFileSync(file,'utf8');
 for(const [id,render]of [['demo-searchads',renderSearchAdsDemo],['preview-searchads',renderSearchAdsPreview]]){
  const pattern=new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>[\\s\\S]*?<\\/section>');
  if(!pattern.test(html))throw Error(file+': '+id+' 누락');
  html=html.replace(pattern,render());
 }
 writeFileSync(file,html);console.log(file+': 검색광고 보고서와 같은 샘플·판단으로 메인 06 동기화');
}
