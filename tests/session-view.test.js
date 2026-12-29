import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/session-view.js',import.meta.url),'utf8');
function setup(){
 const root={dataset:{},style:{scrollBehavior:'smooth'}},scrolls=[],routes=[];
 const window={scrollTo:value=>scrolls.push(value)};
 vm.runInNewContext(source,{window,document:{documentElement:root,addEventListener(){}},location:{hostname:'www.autoworks.kr',pathname:'/index.html',search:'?demo=ads'},history:{replaceState:(_a,_b,url)=>routes.push(url)}});
 return {view:window.autoworksSessionView,root,scrolls,routes};
}
test('restoration stays gated until ready and does not reset the restored scroll position',()=>{
 const {view,root,scrolls}=setup();assert.equal(root.dataset.sessionPending,'true');
 view.finish(true);assert.equal(root.dataset.sessionPending,undefined);assert.equal(scrolls.length,0);
 view.begin();view.finish(true);assert.equal(scrolls.length,0);
});
test('signout clears the member fragment and returns to the top once without smooth scrolling',()=>{
 const {view,root,scrolls,routes}=setup();view.finish(true);view.begin();view.finish(false);
 assert.deepEqual(routes,['/index.html?demo=ads']);assert.equal(scrolls.length,1);assert.equal(scrolls[0].behavior,'instant');
 assert.equal(root.style.scrollBehavior,'smooth');view.finish(false);assert.equal(scrolls.length,1);
 view.begin();view.finish(true);assert.equal(scrolls.length,2);assert.equal(routes.length,1);
});
test('workspace preparation publishes pending instead of signout, and ignores a late login after logout',async()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const fn=html.slice(html.indexOf('async function renderAuthState(user)'),html.indexOf('window.addEventListener("autoworks-usage-refresh"'));
 const events=[],nodes=new Map();let resolveWorkspace;
 const pending=new Promise(resolve=>{resolveWorkspace=resolve;});
 const context={authGeneration:0,billingRequestKey:null,auth:{currentUser:{uid:'a'}},window:{dispatchEvent:event=>events.push(event.detail)},
  document:{getElementById:id=>{if(!nodes.has(id))nodes.set(id,{classList:{toggle(){},contains(){return false;}}});return nodes.get(id);}},
  location:{hash:'#archive',search:''},checkoutReturnPath:()=>null,resetAccountUi(){},hideAuth(){},showAuth(){},ensureWorkspace:()=>pending,
  authMessage:{},authModal:{classList:{contains:()=>false}},CustomEvent:class {constructor(_name,{detail}){this.detail=detail;}},console};
 vm.createContext(context);vm.runInContext(fn,context);
 const loading=context.renderAuthState(context.auth.currentUser);
 assert.equal(events.length,1);assert.equal(events[0].pending,true);assert.equal(events[0].user.uid,'a');
 context.auth.currentUser=null;await context.renderAuthState(null);
 resolveWorkspace('old-workspace');await loading;
 assert.equal(events.length,2);assert.equal(events[1].user,null);assert.equal(context.window.autoworksWorkspaceId,undefined);
});
