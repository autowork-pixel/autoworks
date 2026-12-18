// Isolated real-component fixture: no customer uploads, paid calls, or cloud writes.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><title>자료실→04 통합 검증</title><style>body{font:16px sans-serif;max-width:1000px;margin:30px auto}label{display:block;margin:12px}input,select,textarea{padding:8px}details{padding:20px;border:1px solid #bdd3c7;margin:20px 0}button{padding:10px;margin:5px}</style>
<button id="library">자료실의 검증 이미지 분석</button><main id="root"></main><pre id="payload"></pre>
<script type="module">
import {createAnalysisWorkspace} from '/analysis-workspace.js';
const profile={brandName:'검증 브랜드',website:'https://example.com',industry:'헤어',subKeywords:['검증 제품'],competitors:[]};
const asset={path:'report-assets/test-user/asset/product.png',name:'product.png',kind:'product',product:'검증 제품',note:'사용 상황 강조',brandName:profile.brandName};
const canvas=document.createElement('canvas');canvas.width=canvas.height=80;canvas.getContext('2d').fillRect(0,0,80,80);const file=new File([await new Promise(r=>canvas.toBlob(r,'image/png'))],asset.name,{type:'image/png'});
const reports=[{id:'ref',projectId:'p',status:'ready',tool:'ad-library',query:'헤어',capturedAt:'2026-12-18',createdAt:'2026-12-18',rows:[{title:'제품 사용법'}]}];
const actor={user:{getIdToken:async()=> 'fixture'},workspaceId:'fixture',generation:1};
window.fetch=async(url,options)=>{
 if(!String(url).startsWith('http://127.0.0.1:4318/v1/workspaces/fixture/'))throw Error('외부 요청 금지');
 if(String(url).includes('/provider-credentials/'))return new Response(JSON.stringify({status:'active'}));
 if(String(url).endsWith('/creative-video-runs')){const body=JSON.parse(options.body);document.getElementById('payload').textContent=JSON.stringify({mode:body.mode,assetPath:body.assetPath,hasImage:Boolean(body.image),hasVideo:Boolean(body.video),facts:body.facts,referenceReportIds:body.referenceReportIds,confirmSource:body.confirmSource});return new Response(JSON.stringify({status:'succeeded',runId:'new',markdown:'프레임/이미지 근거 기반 수정안 · 신규 제작안'}));}
 throw Error('검증에서 허용하지 않는 요청');
};
const sdk={doc:(_db,...parts)=>parts.join('/'),getDoc:async path=>({exists:()=>true,data:()=>path.includes('subscriptions')?{planId:'starter',status:'active',periodEnd:new Date('2099-01-01'),runLimit:100}:{runs:0,runsReserved:0}}),collection:()=>null,orderBy:()=>null,limit:()=>null,query:()=>null,getDocs:async()=>({docs:reports.map(row=>({id:row.id,data:()=>row}))})};
const editor=createAnalysisWorkspace({root:document.getElementById('root'),context:()=>actor,current:()=>true,apiBase:'http://127.0.0.1:4318',sdk,db:{},assets:()=>[asset],loadAssetFile:async()=>file});
await editor.load({profile,projects:[{id:'p',brandName:profile.brandName}],reports});
document.getElementById('library').onclick=()=>editor.openCreative(asset.path);
</script></html>`;
createServer(async(req,res)=>{
 const path=req.url.split('?')[0];
 if(path==='/'){res.setHeader('content-type','text/html;charset=utf-8');res.end(html);return;}
 if(!/^\/[a-z0-9-]+\.js$/.test(path)){res.writeHead(404);res.end();return;}
 try{res.setHeader('content-type','text/javascript;charset=utf-8');res.end(await readFile(new URL('../public'+path,import.meta.url)));}catch{res.writeHead(404);res.end();}
}).listen(4318,'127.0.0.1',()=>console.log('Integrated library fixture: http://127.0.0.1:4318'));
