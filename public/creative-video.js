// Local video decoding: only bounded JPEG samples are sent to the authenticated API.
export function frameTimes(duration){
  const times=[0,.5,1,1.5,2,2.5,2.95,...Array.from({length:9},(_,i)=>duration*i/8),duration-.05];
  return [...new Set(times.filter(t=>t>=0&&t<duration).map(t=>Math.round(t*1000)/1000))].sort((a,b)=>a-b).slice(0,18);
}
export async function sampleVideo(file){
  if(!file||file.size>50*1024*1024||!file.type.startsWith('video/'))throw Error('50MB 이하의 영상 파일을 선택해주세요.');
  const url=URL.createObjectURL(file),video=document.createElement('video');video.preload='auto';video.muted=true;video.playsInline=true;
  const wait=event=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('영상 읽기 시간이 초과됐습니다.')),15000);const done=()=>finish(),fail=()=>finish(Error('이 브라우저에서 영상을 읽을 수 없습니다. MP4로 다시 시도해주세요.'));function finish(err){clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',fail);err?reject(err):resolve();}video.addEventListener(event,done,{once:true});video.addEventListener('error',fail,{once:true});});
  try{
    const ready=wait('loadeddata');video.src=url;await ready;
    const duration=video.duration;if(!Number.isFinite(duration)||duration<1||duration>180)throw Error('1~180초 영상을 선택해주세요.');
    const canvas=document.createElement('canvas'),scale=Math.min(1,512/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));const ctx=canvas.getContext('2d'),frames=[];
    for(const time of frameTimes(duration)){if(Math.abs(video.currentTime-time)>.001){const seeked=wait('seeked');video.currentTime=time;await seeked;}ctx.drawImage(video,0,0,canvas.width,canvas.height);frames.push({time,image:canvas.toDataURL('image/jpeg',.5)});}
    const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());const sha256=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
    return {name:file.name,duration,sha256,frames};
  }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
}
const sourceKey=r=>JSON.stringify([r.platform,r.currency,r.attributionWindow,r.accountId,r.campaignId,r.adGroupId,r.adId,...(r.conversionEventType?[r.conversionEventType]:[])]);
export function mountCreativeVideo({root,projects,reports,request,valid,onSaved}){
  const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const box=el('details');box.className='card';box.append(el('summary','광고 소재 추천 · 브랜드와 트렌드로 다음 소재 만들기'));
  const form=el('form'),field=(label,input)=>{const row=el('label',label);row.append(input);form.append(row);return input;};
  form.append(el('p','기존 광고가 있으면 성과·브랜드·트렌드로 수정안과 신규 제작안을, 없으면 브랜드·트렌드로 신규 제작안을 만듭니다. OpenAI 연결과 유료 구독이 필요하며 분석 1회 사용량이 차감됩니다.'));
  const project=field('프로젝트',el('select'));for(const p of projects)project.append(new Option(p.brandName||p.name||p.id,p.id));
  const source=field('분석할 광고 소재',el('select')),references=field('비교할 저장 광고 라이브러리 · 선택',el('select'));references.append(new Option('비교 자료 없이 분석',''));
  const route=el('p');route.className='demo-insight';form.append(route);let sources=[];
  const updateMode=()=>{const hasAds=sources.length>0;route.textContent=hasAds?'기존 광고 있음 → 성과 분석 + 우리 브랜드 + 트렌드 → 수정 소재 · 신규 제작 소재 추천':'기존 광고 없음 → 우리 브랜드 + 트렌드 → 신규 제작 소재 추천';file.disabled=!hasAds;file.required=false;references.required=true;confirmation.checked=false;};
  function refresh(){sources=[];source.replaceChildren();references.replaceChildren(new Option('비교 자료 없이 분석',''));for(const report of (typeof reports==='function'?reports():reports).filter(r=>r.projectId===project.value&&r.status==='ready')){if(report.tool==='ad-library')references.append(new Option((report.query||'공개 광고')+' · '+(report.capturedAt||'').slice(0,10),report.id));const seen=new Set();for(const row of (report.provider==='naver-searchad'?[]:report.adPerformance?.rows||[])){if(!row.adId)continue;const key=sourceKey(row);if(seen.has(key))continue;seen.add(key);sources.push({reportId:report.id,key});source.append(new Option((row.adName||row.adId)+' · '+(report.since||row.date||''),String(sources.length-1)));}}updateMode();}
  project.onchange=refresh;const reload=el('button','저장된 소재 새로 불러오기');reload.type='button';reload.onclick=async()=>{try{await onSaved?.();if(valid())refresh();}catch(error){if(valid())status.textContent=error.message;}};form.append(reload);
  const file=field('기존 소재 원본 영상 · 선택 · 50MB·180초 이하',el('input'));file.type='file';file.accept='video/*';file.required=false;
  const facts=field('확인된 제품 사실·허용 표현',el('textarea'));facts.required=true;facts.maxLength=5000;
  const audience=field('타깃 고객',el('input'));audience.required=true;audience.maxLength=160;
  const cta=field('원하는 행동 · 예: 상품 페이지 방문',el('input'));cta.required=true;cta.maxLength=200;
  const confirmation=field('입력한 브랜드·제품 정보와 선택한 원본으로 OpenAI 추천을 생성합니다. 영상 첨부 시 선택한 광고의 원본임을 확인합니다.',el('input'));confirmation.type='checkbox';confirmation.required=true;source.addEventListener('change',()=>confirmation.checked=false);project.addEventListener('change',()=>confirmation.checked=false);file.addEventListener('change',()=>confirmation.checked=false);
  const submit=el('button','수정안·신규 제작안 추천받기');submit.type='submit';submit.className='primary';const status=el('p');status.setAttribute('role','status');const output=el('div');form.append(submit,status,output);box.append(form);root.append(box);
  refresh();
  form.onsubmit=async event=>{event.preventDefault();if(!valid())return;const selected=sources[Number(source.value)];const mode=selected?'improve':'new';if(!references.value){status.textContent='트렌드 비교에 사용할 공개 광고 표본을 먼저 저장해주세요.';return;}submit.disabled=true;output.replaceChildren();try{status.textContent='추천에 사용할 브랜드·성과·트렌드 원본을 준비하고 있어요.';const video=selected&&file.files[0]?await sampleVideo(file.files[0]):null;if(!valid())return;status.textContent='브랜드 맥락과 트렌드를 연결해 다음 소재를 추천하고 있어요.';const r=await request('creative-video-runs',{mode,projectId:project.value,...(selected?{sourceReportId:selected.reportId,sourceKey:selected.key}:{}),referenceReportIds:references.value?[references.value]:[],video,facts:facts.value,audience:audience.value,callToAction:cta.value,confirmSource:confirmation.checked,idempotencyKey:crypto.randomUUID()});const result=await r.json();if(!valid())return;status.textContent='분석을 저장했습니다. 저장된 최신 결과 보기에서 통합 결과를 확인하세요.';const pre=el('pre',result.markdown||'기존 실행 결과를 분석 이력에서 확인하세요.');pre.style.whiteSpace='pre-wrap';output.append(pre);await onSaved?.();}catch(error){if(valid())status.textContent=error.message;}finally{if(valid())submit.disabled=false;}};
}
