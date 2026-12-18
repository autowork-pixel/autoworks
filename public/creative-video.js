import {brandAssetOptions,assetFacts,creativeAssetMode,sampleImage} from './brand-assets.js?v=20261216-library';
// Local video decoding: only bounded JPEG samples are sent to the authenticated API.
export function frameTimes(duration){
  const times=[0,.5,1,1.5,2,2.5,2.95,...Array.from({length:9},(_,i)=>duration*i/8),duration-.05];
  return [...new Set(times.filter(t=>t>=0&&t<duration).map(t=>Math.round(t*1000)/1000))].sort((a,b)=>a-b).slice(0,18);
}
export async function sampleVideo(file){
  if(!file||file.size>200*1024*1024||!['video/mp4','video/webm'].includes(file.type))throw Error('200MB 이하의 MP4·WebM 영상 파일을 선택해주세요.');
  const url=URL.createObjectURL(file),video=document.createElement('video');video.preload='auto';video.muted=true;video.playsInline=true;
  const wait=event=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('영상 읽기 시간이 초과됐습니다.')),15000);const done=()=>finish(),fail=()=>finish(Error('이 브라우저에서 영상을 읽을 수 없습니다. MP4로 다시 시도해주세요.'));function finish(err){clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',fail);err?reject(err):resolve();}video.addEventListener(event,done,{once:true});video.addEventListener('error',fail,{once:true});});
  try{
    const ready=wait('loadeddata');video.src=url;await ready;
    const duration=video.duration;if(!Number.isFinite(duration)||duration<1||duration>180)throw Error('1~180초 영상을 선택해주세요.');
    const canvas=document.createElement('canvas'),scale=Math.min(1,512/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));const ctx=canvas.getContext('2d'),frames=[];
    for(const time of frameTimes(duration)){if(Math.abs(video.currentTime-time)>.001){const seeked=wait('seeked');video.currentTime=time;await seeked;}ctx.drawImage(video,0,0,canvas.width,canvas.height);frames.push({time,image:canvas.toDataURL('image/jpeg',.5)});}
    const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());const sha256=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
    return {name:file.name.slice(0,180),duration,sha256,frames};
  }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
}
const sourceKey=r=>JSON.stringify([r.platform,r.currency,r.attributionWindow,r.accountId,r.campaignId,r.adGroupId,r.adId,...(r.conversionEventType?[r.conversionEventType]:[])]);
export function mountCreativeVideo({root,projects,reports,request,valid,onSaved,assets=()=>[],brandName='',loadAssetFile,initialAssetPath='',ensureProject}){
  const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const box=el('details');box.className='card';box.open=Boolean(initialAssetPath);box.append(el('summary','04 광고 소재 분석 · 자료실 원본으로 수정안과 신규 제작안 받기'));
  const form=el('form'),field=(label,input)=>{const row=el('label',label);row.append(input);form.append(row);return input;};
  form.append(el('p','자료실의 영상·이미지와 브랜드 정보, 최신 트렌드를 함께 분석합니다. 광고 성과는 선택해 연결할 수 있어요. 추천 실행 시 분석 1회가 차감됩니다.'));
  const availableProjects=()=>projects.filter(p=>!brandName||p.brandName===brandName);
  const project=field('프로젝트',el('select'));for(const p of availableProjects())project.append(new Option(p.brandName||p.name||p.id,p.id));
  const source=field('연결할 광고 성과 · 선택',el('select'));
  const assetSelect=field('브랜드 자료실에서 원본 선택',el('select'));
  const libraryHint=el('p');libraryHint.className='hint';form.append(libraryHint);
  const manage=el('button','브랜드 자료실 열기');manage.type='button';manage.dataset.open='assets';form.append(manage);
  const preview=el('div');preview.className='creative-library-preview';form.append(preview);
  const file=field('직접 첨부할 원본 영상 · 선택 · 200MB·180초 이하',el('input'));file.type='file';file.accept='video/mp4,video/webm';
  const references=field('함께 분석할 트렌드 원본 · 1~6개',el('select'));references.multiple=true;references.size=5;references.required=true;
  const route=el('p');route.className='demo-insight';form.append(route);
  const facts=field('확인된 제품 사실·허용 표현',el('textarea'));facts.required=true;facts.maxLength=5000;
  const audience=field('타깃 고객',el('input'));audience.required=true;audience.maxLength=160;
  const cta=field('원하는 행동 · 예: 상품 페이지 방문',el('input'));cta.required=true;cta.maxLength=200;
  const confirmation=field('선택한 원본과 제품 정보·사용 가이드를 OpenAI로 보내 분석·추천하는 데 동의합니다. 광고 성과를 연결했다면 같은 소재의 원본임을 확인합니다.',el('input'));confirmation.type='checkbox';confirmation.required=true;
  const submit=el('button','분석하고 수정안·신규 제작안 받기');submit.type='submit';submit.className='primary';
  const status=el('p');status.setAttribute('role','status');const output=el('div');form.append(submit,status,output);box.append(form);root.append(box);
  let sources=[],library=[],selectedFile=null,previewUrl='',selectionGeneration=0,busy=false,automaticFacts='';
  const selectedAsset=()=>library.find(asset=>asset.path===assetSelect.value);
  const selectedSource=()=>sources.find(item=>item.key===source.value);
  const clearPreview=()=>{selectionGeneration++;selectedFile=null;preview.replaceChildren();if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';};
  function updateMode(){
    const asset=selectedAsset(),performance=selectedSource(),mode=creativeAssetMode({hasPerformance:Boolean(performance),asset});
    route.textContent=mode==='improve'?'선택한 원본 + 실제 광고 성과 + 브랜드 + 트렌드 → 수정 추천 · 신규 제작 추천':mode==='asset'?'자료실 원본 + 브랜드 + 트렌드 → 원본 수정 추천 · 신규 제작 추천 · 광고 성과 미연결':'브랜드 + 트렌드 → 신규 제작 추천';
    file.disabled=Boolean(asset)||!performance;confirmation.checked=false;
  }
  async function chooseAsset(){
    clearPreview();const asset=selectedAsset(),choice=selectionGeneration;
    if(!facts.value||facts.value===automaticFacts){automaticFacts=assetFacts(asset);facts.value=automaticFacts;}
    updateMode();if(!asset)return;
    preview.append(el('p',(asset.product||'제품')+' · '+asset.name),el('p',asset.note||'사용 가이드 미등록'));
    const mediaSlot=el('div');preview.append(mediaSlot);status.textContent='자료실 원본을 불러오는 중입니다.';
    try{
      const value=await loadAssetFile(asset);if(!valid()||choice!==selectionGeneration)return;
      selectedFile=value;previewUrl=URL.createObjectURL(value);
      const media=el(asset.kind==='video'?'video':'img');media.src=previewUrl;media.style.cssText='display:block;max-width:100%;max-height:260px;border-radius:12px;margin:12px 0';
      if(asset.kind==='video'){media.controls=true;media.preload='metadata';}else media.alt=asset.product||asset.name;
      mediaSlot.append(media);status.textContent=asset.kind==='video'?'영상 연결 완료 · 첫 3초와 전체 길이의 대표 프레임을 분석합니다. 1~180초 영상만 지원합니다.':'이미지 연결 완료 · 제품 가시성·문구·정보 배치를 분석합니다.';
    }catch(error){if(valid()&&choice===selectionGeneration)status.textContent=error.message||'자료실 원본을 불러오지 못했습니다. 다시 선택해주세요.';}
  }
  function refresh(){
    const previousProject=project.value;project.replaceChildren();for(const p of availableProjects())project.append(new Option(p.brandName||p.name||p.id,p.id));if(availableProjects().some(p=>p.id===previousProject))project.value=previousProject;
    const previousAsset=assetSelect.value;clearPreview();sources=[];source.replaceChildren(new Option('광고 성과 없이 원본·브랜드·트렌드로 분석',''));
    references.replaceChildren();
    for(const report of (typeof reports==='function'?reports():reports).filter(r=>r.projectId===project.value&&r.status==='ready')){
      if(['ad-library','content-reference'].includes(report.tool))references.append(new Option((report.tool==='ad-library'?'광고 · ':'YouTube · ')+(report.query||'트렌드')+' · '+(report.capturedAt||'').slice(0,10),report.id));
      const seen=new Set();for(const row of (report.provider==='naver-searchad'?[]:report.adPerformance?.rows||[])){if(!row.adId)continue;const key=sourceKey(row);if(seen.has(key))continue;seen.add(key);const item={reportId:report.id,key:report.id+'|'+key,sourceKey:key};sources.push(item);source.append(new Option((row.adName||row.adId)+' · '+(report.since||row.date||''),item.key));}
    }
    [...references.options].slice(0,6).forEach(o=>o.selected=true);
    const matchingProject=projects.find(p=>p.id===project.value);
    library=!matchingProject||(matchingProject.brandName||matchingProject.name)===brandName?brandAssetOptions(typeof assets==='function'?assets():assets,brandName):[];
    assetSelect.replaceChildren(new Option('자료실 원본을 선택하세요',''));
    for(const asset of library)assetSelect.append(new Option((asset.kind==='video'?'영상 · ':'이미지 · ')+(asset.product||asset.name)+' · '+asset.name,asset.path));
    libraryHint.textContent=library.length?'저장된 자료 '+library.length+'개 · 선택 후 원본을 미리 확인하세요.':'이 브랜드의 자료실에 영상·이미지를 올린 뒤 선택해주세요.';
    assetSelect.value=library.some(a=>a.path===previousAsset)?previousAsset:library.some(a=>a.path===initialAssetPath)?initialAssetPath:'';
    updateMode();if(assetSelect.value)void chooseAsset();
  }
  assetSelect.onchange=chooseAsset;source.onchange=updateMode;project.onchange=refresh;file.onchange=()=>{confirmation.checked=false;};
  const reload=el('button','자료실·트렌드 목록 새로 불러오기');reload.type='button';reload.onclick=async()=>{if(busy)return;try{await onSaved?.();if(valid())refresh();}catch(error){if(valid())status.textContent=error.message;}};form.insertBefore(reload,submit);
  const collectBox=el('section');collectBox.className='card';const prepare=el('button','브랜드·경쟁사·카테고리 트렌드 수집 준비'),collect=el('button','선택한 범위 수집 실행');prepare.type=collect.type='button';collect.hidden=true;const collectionStatus=el('p');collectionStatus.setAttribute('role','status');collectBox.append(el('h3','최신 트렌드 콘텐츠 수집'),el('p','브랜드 설정의 업종과 경쟁사를 기준으로 공개 광고와 최근 28일 YouTube 콘텐츠를 수집합니다. 저장된 트렌드가 없으면 먼저 수집해주세요. 검색 대상·매체마다 분석 1회가 사용됩니다.'),prepare,collectionStatus,collect);form.prepend(collectBox);let plan=null;
  prepare.onclick=async()=>{prepare.disabled=true;try{if(!project.value){if(!ensureProject)throw Error('브랜드 정보를 먼저 저장해주세요.');await ensureProject();if(!valid())return;refresh();}plan=await(await request('creative-trend-plan',{projectId:project.value,idempotencyKey:crypto.randomUUID()})).json();if(!valid())return;collectionStatus.textContent='카테고리: '+plan.category+' / 검색: '+plan.terms.join(', ')+' / 최대 '+plan.maximumRuns+'회 수집. '+plan.basis;collect.textContent=plan.maximumRuns+'회 수집 실행';collect.hidden=false;}catch(e){if(valid())collectionStatus.textContent=e.message;}finally{if(valid())prepare.disabled=false;}};
  project.addEventListener('change',()=>{plan=null;collect.hidden=true;collectionStatus.textContent='프로젝트의 수집 범위를 다시 확인해주세요.';});
  const lock=value=>{busy=value;for(const control of [project,source,assetSelect,file,references,facts,audience,cta,confirmation,reload,submit,prepare,collect,manage])control.disabled=value;if(!value)updateMode();};
  collect.onclick=async()=>{if(!plan||!valid()||busy)return;const task=plan;lock(true);let ok=0;const failures=[];try{for(const [i,job]of task.jobs.entries()){if(!valid())return;collectionStatus.textContent=(i+1)+'/'+task.jobs.length+' '+job.label+' 수집 중';try{await request(job.path,job.body);ok++;}catch(e){failures.push(job.label+': '+e.message);}}await onSaved?.();if(!valid())return;refresh();collectionStatus.textContent='수집 완료 '+ok+'건 / 실패 '+failures.length+'건. '+failures.join(' / ');collect.hidden=true;}finally{if(valid())lock(false);}};
  refresh();
  form.onsubmit=async event=>{
    event.preventDefault();if(!valid()||busy)return;
    const selected=selectedSource(),asset=selectedAsset(),mode=creativeAssetMode({hasPerformance:Boolean(selected),asset}),referenceReportIds=[...references.selectedOptions].map(o=>o.value);
    if(!project.value){try{await ensureProject?.();if(!valid())return;refresh();}catch(error){if(valid())status.textContent=error.message;return;}if(!project.value){status.textContent='브랜드 정보를 먼저 저장해주세요.';return;}}
    if(!confirmation.checked){status.textContent='선택한 원본의 분석·전송 동의를 확인해주세요.';return;}
    if(!referenceReportIds.length||referenceReportIds.length>6){status.textContent='분석할 광고·YouTube 트렌드 원본을 1~6개 선택해주세요.';return;}
    if(asset&&!selectedFile){status.textContent='자료실 원본을 다시 선택해 파일을 불러온 뒤 실행해주세요.';return;}
    const original=asset?selectedFile:selected?file.files[0]:null;lock(true);output.replaceChildren();
    try{
      status.textContent='선택한 원본에서 분석할 이미지를 준비하고 있어요.';
      const media=original?(original.type.startsWith('video/')?{video:await sampleVideo(original)}:{image:await sampleImage(original)}):{};
      if(!valid())return;status.textContent='원본·브랜드·트렌드를 연결해 수정안과 신규 소재를 추천하고 있어요.';
      const r=await request('creative-video-runs',{mode,projectId:project.value,...(selected?{sourceReportId:selected.reportId,sourceKey:selected.sourceKey}:{}),...(asset?{assetPath:asset.path}:{}),referenceReportIds,...media,facts:facts.value,audience:audience.value,callToAction:cta.value,confirmSource:true,idempotencyKey:crypto.randomUUID()});
      const result=await r.json();if(!valid())return;status.textContent='분석·수정 추천을 저장했습니다. 날짜별 통합보고서의 04 광고 소재에서 다시 볼 수 있어요.';
      const pre=el('pre',result.markdown||'분석 이력에서 저장된 결과를 확인하세요.');pre.style.whiteSpace='pre-wrap';output.append(pre);await onSaved?.();window.dispatchEvent(new CustomEvent('autoworks-usage-refresh'));
    }catch(error){if(valid())status.textContent=error.message;}finally{if(valid())lock(false);}
  };
  return {destroy:()=>{clearPreview();box.remove();},refresh,selectAsset:(path,sourceKey)=>{refresh();const matched=sources.find(item=>item.sourceKey===sourceKey);if(matched){source.value=matched.key;updateMode();}if(path&&library.some(asset=>asset.path===path)){assetSelect.value=path;void chooseAsset();}box.open=true;box.scrollIntoView({behavior:'smooth',block:'start'});},open:()=>{box.open=true;box.scrollIntoView({behavior:'smooth',block:'start'});}};
}
