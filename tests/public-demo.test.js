import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../public/public-landing.js',import.meta.url),'utf8');
function fixture(reduced=false){
  const element=()=>({hidden:false,handlers:{},attributes:{},classList:{toggle(){}},addEventListener(name,handler){this.handlers[name]=handler},setAttribute(name,value){this.attributes[name]=value},getAttribute(name){return this.attributes[name]},focus(){}});
  const ids=[...html.matchAll(/role="tab" id="([^"]+)" aria-controls="([^"]+)"/g)].map(match=>match[2]);
  const panels=new Map(ids.map(id=>{assert.ok(html.includes('id="'+id+'"'));return[id,element()]}));
  const tabs=ids.map(id=>{const tab=element();tab.attributes['aria-controls']=id;return tab});
  const pause=element(),demo=element(),root=element(),media=element();media.matches=reduced;
  demo.querySelectorAll=()=>tabs;demo.querySelector=()=>pause;root.querySelector=()=>demo;
  let interval=null,observe;
  const context={document:{querySelector:()=>root,querySelectorAll:()=>[],getElementById:id=>panels.get(id),addEventListener(){},hidden:false},matchMedia:()=>media,clearInterval(){interval=null},setInterval(fn){interval=fn;return 1},IntersectionObserver:class{constructor(fn){observe=fn}observe(){}},MutationObserver:class{observe(){}},window:{addEventListener(){},IntersectionObserver:true}};
  vm.runInNewContext(script,context);
  return{tabs,panels,pause,media,visible(){observe([{isIntersecting:true}])},advance(){interval?.()},hasTimer:()=>Boolean(interval)};
}
test('all six menu controls open their own panel, including search exposure and search ads',()=>{
  const f=fixture();assert.equal(f.tabs.length,6);
  for(let index=0;index<f.tabs.length;index++){
    f.tabs[index].handlers.click();
    assert.deepEqual([...f.panels].filter(([,panel])=>!panel.hidden).map(([id])=>id),[f.tabs[index].attributes['aria-controls']]);
  }
});
test('manual selection stays visible until the customer resumes auto-advance',()=>{
  const f=fixture();f.visible();assert.equal(f.hasTimer(),true);
  f.tabs.at(-1).handlers.click();assert.equal(f.hasTimer(),false);
  f.pause.handlers.click();assert.equal(f.hasTimer(),true);
  f.advance();assert.equal(f.panels.get('demo-search').hidden,false);
});
test('reduced-motion preferences stop automatic panel changes, including live changes',()=>{
  const f=fixture(true);f.visible();assert.equal(f.hasTimer(),false);assert.equal(f.pause.disabled,true);
  f.media.matches=false;f.media.handlers.change();assert.equal(f.hasTimer(),true);
  f.media.matches=true;f.media.handlers.change();assert.equal(f.hasTimer(),false);
});
