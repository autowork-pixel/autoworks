// Local-only UI fixture. No customer files, credentials, provider calls or usage.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><title>자료실 연결 검증</title><main id="root"></main><pre id="payload"></pre><script type="module">
import {mountCreativeVideo} from '/creative-video.js';
const asset={path:'report-assets/test-user/asset/product.png',name:'product.png',kind:'product',product:'검증 제품',note:'사용 상황을 강조',brandName:'검증 브랜드'};
const canvas=document.createElement('canvas');canvas.width=canvas.height=100;const ctx=canvas.getContext('2d');ctx.fillStyle='#87c4a3';ctx.fillRect(0,0,100,100);
const file=new File([await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))],'product.png',{type:'image/png'});
mountCreativeVideo({root:document.getElementById('root'),projects:[{id:'project',brandName:'검증 브랜드'}],reports:[{id:'reference',projectId:'project',status:'ready',tool:'ad-library',query:'검증 브랜드'}],brandName:'검증 브랜드',assets:[asset],initialAssetPath:asset.path,valid:()=>true,loadAssetFile:async()=>file,onSaved:async()=>[],request:async(path,body)=>{
if(path!=='creative-video-runs')throw Error('검증에서는 새 수집을 실행하지 않습니다.');
document.getElementById('payload').textContent=JSON.stringify({path,mode:body.mode,assetPath:body.assetPath,media:body.image?'image':body.video?'video':'none',facts:body.facts,referenceReportIds:body.referenceReportIds,confirmSource:body.confirmSource});
return{json:async()=>({markdown:'검증 수정안 · 신규 제작안'})};
}});
</script></html>`;
const server=createServer(async(req,res)=>{
 const name=req.url.split('?')[0];
 if(name==='/'){res.setHeader('content-type','text/html;charset=utf-8');res.end(html);return;}
 if(!['/creative-video.js','/brand-assets.js'].includes(name)){res.writeHead(404);res.end();return;}
 res.setHeader('content-type','text/javascript;charset=utf-8');res.end(await readFile(new URL('../public'+name,import.meta.url)));
});
server.listen(4317,'127.0.0.1',()=>console.log('Brand library UI fixture: http://127.0.0.1:4317'));
