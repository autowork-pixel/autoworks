import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REPORT_SECTION_ORDER} from '../server/src/report-takeaways.mjs';
const read=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const expected=['search','ads','searchads','content','creative','influencer'];
test('main demos and the generated report keep search ads third without changing semantic IDs',()=>{
 for(const file of ['index.html','reports-next.html']){
  const html=read(file);
  assert.deepEqual([...html.matchAll(/<button role="tab"[^>]*data-demo-tab="([^"]+)"/g)].map(m=>m[1]),expected,file);
  assert.deepEqual([...html.matchAll(/<section[^>]*data-demo-panel="([^"]+)"/g)].map(m=>m[1]),expected,file);
 }
 assert.deepEqual([...read('reports-sample.html').matchAll(/<button role="tab"[^>]*data-tab="([^"]+)"/g)].map(m=>m[1]),REPORT_SECTION_ORDER);
});
test('main, preview and pricing use the common header and preview offers a home link',()=>{
 for(const file of ['index.html','reports-sample.html','pricing.html']){
  const html=read(file);assert.ok(html.includes('aw-site-header'),file);assert.ok(html.includes('./site-header.css'),file);
 }
 for(const file of ['reports-sample.html','pricing.html'])assert.match(read(file),/href="\.\/index\.html" aria-label="오토웍스 메인으로"/);
 const pricing=read('pricing.html');
 assert.deepEqual([...pricing.matchAll(/class="pricing-icon [^"]+" aria-hidden="true">(\d{2})<\/span><h3>([^<]+)/g)].map(m=>[m[1],m[2]]),[['01','브랜드 검색량 추이'],['02','디스플레이 광고'],['03','검색광고'],['04','네이버 검색 노출'],['05','광고 소재 트렌드'],['06','인플루언서 후보']]);
});
