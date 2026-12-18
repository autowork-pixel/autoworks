import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {visibilityExamples,visibilityDemoPanel,mountVisibilityDemos} from '../public/search-visibility-demo.js';
import {createSampleModel} from '../server/fixtures/report-sample.mjs';
test('three keyword examples have distinct evidence, diagnosis and suggested actions',()=>{
 assert.equal(visibilityExamples.length,3);
 for(const key of ['keyword','headline','diagnosis','action'])assert.equal(new Set(visibilityExamples.map(row=>row[key])).size,3,key);
 assert.equal(visibilityExamples[2].web,null);assert.equal(visibilityExamples[2].blog,null);
 assert.match(visibilityExamples[2].diagnosis,/검색 전체에 노출되지 않는다는 뜻은 아니/);
});
test('selecting each keyword updates its own headline and keeps exactly one diagnosis visible',()=>{
 const buttons=visibilityExamples.map(row=>({dataset:{visibilityKey:row.key},addEventListener(_name,fn){this.click=fn},setAttribute(_name,value){this.selected=value}}));
 const details=visibilityExamples.map(row=>({dataset:{visibilityDetail:row.key},hidden:false})),heading={textContent:''};
 const root={querySelector:()=>heading,querySelectorAll:selector=>selector==='[data-visibility-key]'?buttons:details};
 mountVisibilityDemos({querySelectorAll:()=>[root]});
 for(let index=0;index<buttons.length;index++){
  buttons[index].click();assert.equal(heading.textContent,visibilityExamples[index].headline);
  assert.equal(details.filter(item=>!item.hidden).length,1);assert.equal(details[index].hidden,false);
  assert.equal(buttons[index].selected,'true');
 }
});
test('both public pages use the generated search visibility panel with the API scope stated',()=>{
 const expected=visibilityDemoPanel();
 for(const file of ['index.html','reports-next.html']){
  const html=readFileSync(new URL('../public/'+file,import.meta.url),'utf8');assert.ok(html.includes(expected),file);
  assert.ok(html.includes('./search-visibility-demo.js'),file);assert.ok(html.includes('./search-visibility-demo.css'),file);
 }
 assert.match(expected,/네이버 통합검색 첫 화면의 배치·점유율과는 다르며/);
});
test('lower preview uses the report slot observations rather than repeating the API-rank summary',()=>{
 const rows=createSampleModel().visibility,total=rows.reduce((sum,row)=>sum+row.slots.length,0),owned=rows.reduce((sum,row)=>sum+row.slots.filter(slot=>slot.owned).length,0);
 for(const file of ['index.html','reports-next.html']){
  const html=readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
  const lower=html.match(/<section\b[^>]*id="preview-seo"[^>]*>[\s\S]*?<\/section>/)[0];
  assert.ok(lower.includes('<strong>'+owned+' / '+total+'칸</strong>'));
  assert.ok(lower.includes('<strong>15%</strong>'));
  assert.equal((lower.match(/data-seo-key="/g)||[]).length,3);
  assert.equal((lower.match(/class="seo-map-row"/g)||[]).length,15);
  assert.equal((lower.match(/data-visibility-demo/g)||[]).length,0);
  for(const surface of ['가격비교','플러스스토어','클립','인플루언서 탭','블로그'])assert.ok(lower.includes(surface));
 }
});
