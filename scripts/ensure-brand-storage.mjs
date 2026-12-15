// Uses the deployment identity; never writes or prints its access token.
import {execFileSync} from 'node:child_process';
const project='autoworks-c9a6a',bucket=project+'.firebasestorage.app';
const token=execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8'}).trim();
const headers={authorization:'Bearer '+token,'content-type':'application/json'};
const response=await fetch('https://storage.googleapis.com/storage/v1/b/'+bucket,{headers});
if(response.status===404){
 const created=await fetch('https://firebasestorage.googleapis.com/v1alpha/projects/'+project+'/defaultBucket',{method:'POST',headers,body:JSON.stringify({location:'ASIA-NORTHEAST3'})});
 if(!created.ok){const value=await created.json().catch(()=>({}));throw Error('브랜드 저장소 초기화 실패: '+created.status+' '+String(value.error?.message||''));}
 console.log('브랜드 자료실의 Firebase 기본 저장소를 생성·연결했습니다.');
}else if(!response.ok)throw Error('브랜드 저장소 확인 실패: '+response.status);
else console.log('기존 브랜드 자료실 저장소를 사용합니다.');
