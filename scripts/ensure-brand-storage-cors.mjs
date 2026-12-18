// Read existing metadata first so routine deploys need no bucket-update grant.
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const bucket='autoworks-c9a6a.firebasestorage.app';
const desired=JSON.parse(await readFile(new URL('../storage.cors.json',import.meta.url),'utf8'));
const token=execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8'}).trim();
const response=await fetch('https://storage.googleapis.com/storage/v1/b/'+bucket+'?fields=cors',{headers:{authorization:'Bearer '+token}});
if(!response.ok)throw Error('브랜드 저장소 CORS 확인 실패: '+response.status);
const metadata=await response.json();
const normalize=rows=>JSON.stringify((rows||[]).map(row=>({origin:[...(row.origin||[])].sort(),method:[...(row.method||[])].map(x=>x.toUpperCase()).sort(),responseHeader:[...(row.responseHeader||[])].map(x=>x.toLowerCase()).sort(),maxAgeSeconds:row.maxAgeSeconds??3600})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
if(normalize(metadata.cors)===normalize(desired))console.log('서비스 도메인으로 제한한 기존 CORS 설정을 확인했습니다.');
else execFileSync('gcloud',['storage','buckets','update','gs://'+bucket,'--cors-file=storage.cors.json','--quiet'],{stdio:'inherit'});
