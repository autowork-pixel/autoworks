import {analysisWindow} from './analysis-period.js?v=20261227-periods';
import {createMemberArchive} from "./member-archive.js?v=20261217-ready";
import {memberReportSection,currentMemberReports} from './member-report-tools.js?v=20261215-operator';
import {memberAccountTab} from './member-account.js?v=20261217-ready';
import {mountAgentInquiry,openAgentInquiry as routeAgentInquiry} from './agent-inquiry.js?v=20261220-entry';
import {parseSubKeywords} from "./report-keywords.js?v=20261206";
import {customerReportDocument} from "./report-document.js?v=20261227-profile-images";
import {createAdConnections} from "./ad-connections.js?v=20261218-order";
import {createAnalysisWorkspace} from "./analysis-workspace.js?v=20261218-order";
import {isBrandSetupComplete,resolveReportTab} from "./report-onboarding.js?v=20261215-supportfold";
const $ = id => document.getElementById(id);
const state = { projects: [], user: null, workspaceId: null, generation: 0, assets: [], reports: [], upload: null, profilePayload: null, savedProfile: null };
const allowedHosts = new Set(["localhost", "127.0.0.1", "autoworks-c9a6a.web.app", "autoworks-c9a6a.firebaseapp.com", "autoworks.kr", "www.autoworks.kr"]);
let auth, db, storage, sdk, connectionsEditor, analysisEditor;
const message = text => { $("notice").textContent = text; };
const current = context => context.generation === state.generation && context.user === state.user && context.workspaceId === state.workspaceId;
const context = () => ({ user: state.user, workspaceId: state.workspaceId, generation: state.generation });
const safeUrl = value => { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; } catch { return null; } };
function textNode(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
function openTab(name) {
  if(['support','inquiries','accountDeletion'].includes(name))document.getElementById('support').open=true;
  name=memberAccountTab(name)||name;
  if(state.user){const requested=name;name=resolveReportTab(name,state.savedProfile);if(name!==requested)message("분석을 준비하려면 브랜드명·웹사이트·업종을 먼저 저장해주세요.");}
  const titles={overview:(state.savedProfile?.brandName?state.savedProfile.brandName+" 분석":"분석하기"),brand:isBrandSetupComplete(state.savedProfile)?"브랜드 설정":"브랜드 설정을 먼저 완료해주세요",connections:"분석 연결",assets:"브랜드 자료실",archive:"분석 이력",subscription:"구독·사용량",support:"문의·탈퇴",agent:"AI 에이전트 제작 문의"};
  $("businessTitle").textContent=titles[name]||titles.overview;
  document.querySelectorAll("#memberView .panel").forEach(panel => { panel.hidden = panel.id !== name; });
  document.querySelectorAll("[data-tab]").forEach(button => button.setAttribute("aria-selected", String(button.dataset.tab === name)));
}
document.querySelectorAll("#memberView [data-tab]").forEach(button => button.addEventListener("click", () => {openTab(button.dataset.tab);history.replaceState(null,"", "#"+resolveReportTab(button.dataset.tab,state.savedProfile));}));
document.getElementById("memberView")?.addEventListener("click",event=>{const button=event.target.closest("[data-open]");if(!button)return;openTab(button.dataset.open);history.replaceState(null,"","#"+resolveReportTab(button.dataset.open,state.savedProfile));});
window.addEventListener("hashchange",()=>{if(location.hash==="#agent"){openAgentInquiry();return;}if(state.user&&["overview","brand","connections","assets","archive","agent","subscription","support","subscriptionCard","paymentCard","accountData","inquiries","accountDeletion"].includes(location.hash.slice(1)))openTab(location.hash.slice(1));});
window.addEventListener("autoworks-member-tab",event=>{if(state.user)openTab(event.detail);});
window.addEventListener('message',event=>{
  if(event.data?.type!=='AUTOWORKS_OPEN_CREATIVE'||!state.user)return;
  const trusted=[...document.querySelectorAll('#analysisWorkspace iframe,#archiveReports iframe')].some(frame=>event.source===frame.contentWindow);
  if(!trusted)return;openTab('overview');history.replaceState(null,'','#overview');analysisEditor?.openCreative('',typeof event.data.sourceKey==='string'?event.data.sourceKey:'');
});
const archiveEditor=createMemberArchive({root:$("archiveReports"),context,current,getSdk:()=>sdk,getDb:()=>db,apiBase:String(window.AUTOWORKS_API_BASE||'').replace(/\/$/,''),onReportsLoaded:(reports,actor)=>{if(current(actor)){state.reports=currentMemberReports(reports);updateWorkspaceStats();renderComposition();}}});
const agentInquiry=mountAgentInquiry({context,current,getSdk:()=>sdk,getDb:()=>db,getBrand:()=>state.savedProfile?.brandName});
function openAgentInquiry(){routeAgentInquiry({user:state.user,openTab});}
document.querySelectorAll('[data-agent-open]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();history.replaceState(null,'','#agent');openAgentInquiry();}));
function addCompetitor(data = {}) {
  if ($("competitorFields").children.length >= 5) return;
  const row = document.createElement("div");
  row.className = "competitor";
  for (const [key, label, type, max] of [["name", "경쟁 브랜드명", "text", 80]]) {
    const field = textNode("label", label);
    const input = document.createElement("input");
    input.dataset.field = key;
    input.type = type;
    input.maxLength = max;
    input.required = key === "name";
    input.value = Array.isArray(data[key]) ? data[key].join(", ") : data[key] || "";
    field.append(input);
    row.append(field);
  }
  const remove = textNode("button", "이 경쟁 브랜드 제외");
  remove.type = "button";
  remove.addEventListener("click", () => row.remove());
  row.append(remove);
  $("competitorFields").append(row);
}
$("addCompetitor").addEventListener("click", () => addCompetitor());
function populate(profile) {
  state.savedProfile=profile;
  $("memberWelcome").textContent=profile?.brandName||"우리 브랜드";
  $("subKeywords").value=(profile?.subKeywords||[]).join("\n");
  for (const id of ["brandName", "website", "industry", "snsInstagram", "snsYoutube", "snsThreads"]) $(id).value = profile?.[id] || "";
  $("competitorFields").replaceChildren();
  for (const competitor of profile?.competitors || []) addCompetitor(competitor);
  state.assets = profile?.assets || [];
  $("businessTitle").textContent = profile?.brandName ? profile.brandName + " 비즈니스 현황" : "우리 비즈니스 현황";
  $("readiness").textContent = profile?.brandName ? "브랜드 정보가 저장됐어요. 분석 계정과 자료를 준비해주세요." : "브랜드 정보를 등록해주세요.";
  renderChecklist(profile);
  renderAssets();
}
function renderChecklist(profile) {
  $("checklist").replaceChildren();
  for (const [label, status] of [["브랜드와 웹사이트", profile?.brandName ? "등록됨" : "입력 필요"], ["경쟁 브랜드", profile?.competitors?.length ? profile.competitors.length + "개 등록" : "등록 가능"], ["브랜드 자료", state.assets.length + "개 등록"], ["결과 확인", "웹 분석 · 파일 저장 선택"]]) {
    const item = document.createElement("li");
    item.append(textNode("strong", label), textNode("span", status));
    $("checklist").append(item);
  }
}
function formatDate(value) {
  const date = value?.toDate?.() || new Date(value);
  return Number.isNaN(date.getTime()) ? "날짜 미확인" : date.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}
function updateWorkspaceStats() {
  for(const [id,value]of [['savedReportCount',state.reports.length],['projectCount',state.projects.length],['assetCount',state.assets.length]]){const el=$(id);if(el)el.textContent=value+'개';}
}
function renderReports(){updateWorkspaceStats();renderComposition();archiveEditor.update(state.reports);}
async function profilePayload() {
  const brandName=$("brandName").value.trim();
  const competitors=[...$("competitorFields").children].map(row=>{const name=row.querySelector('[data-field="name"]').value.trim();return {...(state.savedProfile?.competitors||[]).find(item=>item.name===name),name};});
  const subKeywords=parseSubKeywords($("subKeywords").value);
  const profile={...state.savedProfile,schemaVersion:4,keywordPolicy:"explicit",subKeywords,brandName,website:$("website").value.trim(),industry:$("industry").value.trim(),snsInstagram:$("snsInstagram").value.trim(),snsYoutube:$("snsYoutube").value.trim(),snsThreads:$("snsThreads").value.trim(),recipient:state.savedProfile?.recipient||state.user?.email||"",keywords:subKeywords,competitors,assets:state.assets};
  for(const key of ["snsInstagram","snsYoutube","snsThreads"]){if(profile[key]&&!safeUrl(profile[key]))throw new Error("SNS 주소는 https://로 시작하는 주소를 입력해주세요.");}
  if(!isBrandSetupComplete(profile))throw new Error("브랜드명·웹사이트·업종을 확인해주세요.");
  if (!safeUrl(profile.website)) throw new Error("사이트 주소를 확인해주세요.");
  return profile;
}
async function saveProfile(profile, captured) {
  if (!current(captured) || !captured.user || !captured.workspaceId) throw new Error("로그인 상태를 확인해주세요.");
  const reference = sdk.doc(db, "workspaces", captured.workspaceId, "reportProfiles", "current");
  const expectedPayload = state.profilePayload;
  const payload = JSON.stringify(profile);
  if (payload.length > 28000) throw new Error("등록 정보가 너무 큽니다.");
  await sdk.runTransaction(db, async transaction => {
    const snapshot = await transaction.get(reference);
    if ((snapshot.exists() ? snapshot.data().payload : null) !== expectedPayload) throw new Error("다른 화면에서 정보가 변경됐습니다. 새로고침 후 다시 저장해주세요.");
    transaction.set(reference, { payload, updatedAt: sdk.serverTimestamp() });
  });
  if (current(captured)) state.profilePayload = payload;
}
$("brandForm").addEventListener("submit", async event => {
  event.preventDefault();
  const captured = context();
  $("saveBrand").disabled = true;
  try {
    const profile = await profilePayload();
    await saveProfile(profile, captured);
    if (!current(captured)) return;
    populate(profile);
    refreshCustomerTools(captured);
    message("브랜드 정보를 저장했어요. 분석하기에서 바로 시작할 수 있습니다.");
    openTab("overview");
  } catch(error) { if (current(captured)) message(error.code?"브랜드 정보를 저장하지 못했어요. 로그인과 연결 상태를 확인해주세요.":error.message||"브랜드 정보를 확인해주세요."); }
  finally { if (current(captured)) $("saveBrand").disabled = false; }
});
async function renderAssets() {
  updateWorkspaceStats();
  const captured = context();
  $("assetList").replaceChildren();
  for (const asset of state.assets) {
    const card = document.createElement("article");
    card.className = "card";
    card.append(textNode("h3", asset.product), textNode("p", asset.name), textNode("p", asset.note || "", "hint"));
    const button = textNode("button", "파일 열기");
    button.addEventListener("click", async () => {
      try {
        const url = await sdk.getDownloadURL(sdk.ref(storage, asset.path));
        if (!current(captured)) return;
        const media = document.createElement(asset.kind === "video" ? "video" : "img");
        media.className = "asset-preview";
        if (asset.kind === "video") media.controls = true;
        else media.alt = asset.product;
        media.src = url;
        button.replaceWith(media);
      } catch { if (current(captured)) message("파일을 열지 못했어요. 저장소 연결과 권한을 확인해주세요."); }
    });
    const analyze=textNode("button","05 소재 분석·수정 추천");analyze.type="button";analyze.addEventListener("click",()=>{if(!current(captured))return;openTab("overview");history.replaceState(null,"","#overview");analysisEditor?.openCreative(asset.path);});
    card.append(button,analyze);
    $("assetList").append(card);
  }
}
$("assetForm").addEventListener("submit", async event => {
  event.preventDefault();
  const captured = context();
  const file = $("assetFile").files[0], kind = $("assetKind").value;
  if (!captured.user || !captured.workspaceId) return message("로그인 후 등록해주세요.");
  if (!$("brandForm").checkValidity()) { openTab("brand"); return message("브랜드 정보를 먼저 저장해주세요."); }
  if (state.assets.length >= 20) return message("최대 20개까지 등록할 수 있어요.");
  const video = kind === "video";
  const accepted = video ? ["video/mp4", "video/webm"] : ["image/jpeg", "image/png", "image/webp"];
  if (!file || !accepted.includes(file.type) || file.size > (video ? 200 : 10) * 1024 * 1024) return message("자료 종류에 맞는 형식과 파일 크기를 확인해주세요.");
  const path = "report-assets/" + captured.user.uid + "/" + crypto.randomUUID() + "/" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const asset = { path, name: file.name.slice(0, 200), product: $("assetProduct").value.trim(), kind, note: $("assetNote").value.trim(),brandName:state.savedProfile?.brandName||$("brandName").value.trim(),contentType:file.type,size:file.size };
  $("uploadAsset").disabled = true;
  let uploaded = false;
  try {
    const profile = await profilePayload();
    const task = sdk.uploadBytesResumable(sdk.ref(storage, path), file, { contentType: file.type });
    state.upload = task;
    await new Promise((resolve, reject) => task.on("state_changed", snapshot => { if (current(captured)) $("uploadProgress").textContent = Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100) + "% 업로드 중"; }, reject, resolve));
    uploaded = true;
    if (!current(captured)) { await sdk.deleteObject(sdk.ref(storage, path)); return; }
    profile.assets = [...state.assets, asset];
    await saveProfile(profile, captured);
    if (!current(captured)) return;
    state.assets = profile.assets;
    state.savedProfile = profile;
    $("assetForm").reset();
    renderAssets();
    refreshCustomerTools(captured);
    renderChecklist(profile);
    $("uploadProgress").textContent = "자료를 저장했어요.";
  } catch {
    if (uploaded) await sdk.deleteObject(sdk.ref(storage, path)).catch(() => {});
    if (current(captured)) $("uploadProgress").textContent = "저장하지 못했어요. 저장소와 보고서 설정 규칙 배포 여부를 확인해주세요.";
  } finally {
    if (current(captured)) { $("uploadAsset").disabled = false; state.upload = null; }
  }
});
function refreshCustomerTools(captured) {
  const apiBase=String(window.AUTOWORKS_API_BASE||"").replace(/\/$/,"");
  connectionsEditor ||= createAdConnections({root:$("adConnectionForms"),context,current,apiBase,onSaved:actor=>{if(current(actor))analysisEditor?.load({profile:state.savedProfile,projects:state.projects,reports:state.reports},actor);}});
  analysisEditor ||= createAnalysisWorkspace({root:$("analysisWorkspace"),context,current,apiBase,sdk,db,onReportsChanged:(reports,actor)=>{if(current(actor)){state.reports=reports;renderReports();}},assets:()=>state.assets,loadAssetFile:async asset=>{const actor=context();if(!actor.user||!asset.path.startsWith("report-assets/"+actor.user.uid+"/"))throw Error("본인 자료실의 원본만 선택해주세요.");const blob=await sdk.getBlob(sdk.ref(storage,asset.path),asset.kind==="video"?200*1024*1024:10*1024*1024);if(!current(actor))throw Error("로그인 상태가 변경됐습니다.");return new File([blob],asset.name,{type:asset.contentType||blob.type});},saveDeliveryPreferences:async(preferences,actor)=>{const profile={...state.savedProfile,deliveryPreferences:preferences};await saveProfile(profile,actor);if(current(actor))state.savedProfile=profile;}});
  connectionsEditor.load(captured);
  analysisEditor.load({profile:state.savedProfile,projects:state.projects,reports:state.reports},captured);
}
async function renderAccount(user,hostWorkspaceId=null,pending=false,failed=false) {
  if(pending){state.generation++;state.user=user;state.workspaceId=null;state.upload?.cancel();window.autoworksSessionView?.begin();return;}
  connectionsEditor?.reset();analysisEditor?.reset();agentInquiry?.reset();archiveEditor.reset();
  state.upload?.cancel();
  state.generation++;
  state.user = user;
  state.workspaceId = null;
  state.reports = [];
  state.projects = [];
  state.profilePayload = null;
  populate(null);
  renderReports();
  $("publicView").hidden = !!user;
  $("memberView").hidden = !user;
  $("logout").hidden = !user;
  $("login").hidden = !!user;
  $("saveBrand").disabled = true;
  $("uploadAsset").disabled = true;
  $("accountLabel").textContent = user?.displayName || user?.email || "";

  if (!user) { window.autoworksSessionView?.finish(false);if(location.hash==="#agent"){message("AI 에이전트 제작 문의를 접수하려면 로그인해주세요.");document.getElementById("agentInquiryIntro")?.scrollIntoView({behavior:"smooth"});}else message("브랜드 정보를 등록하고 웹에서 분석 결과를 확인하세요."); return; }
  window.autoworksSessionView?.begin();
  if(failed){openTab('subscription');message("작업 공간을 불러오지 못했어요. 새로고침 후 다시 시도해주세요.");window.autoworksSessionView?.finish(true);return;}
  const generation = state.generation;
  message("로그인 계정의 비즈니스 정보를 확인하고 있어요.");
  try {
    const owned = hostWorkspaceId ? {empty:false,docs:[{id:hostWorkspaceId}]} : await sdk.getDocs(sdk.query(sdk.collection(db, "workspaces"), sdk.where("ownerUid", "==", user.uid), sdk.limit(1)));
    if (generation !== state.generation) return;
    if (owned.empty) {
      const workspace = await sdk.addDoc(sdk.collection(db, "workspaces"), { ownerUid: user.uid, name: "내 워크스페이스", createdAt: sdk.serverTimestamp(), updatedAt: sdk.serverTimestamp() });
      if (generation !== state.generation) return;
      state.workspaceId = workspace.id;
    } else state.workspaceId = owned.docs[0].id;
    const captured = context();
    const results = await Promise.allSettled([
      sdk.getDoc(sdk.doc(db, "workspaces", state.workspaceId, "reportProfiles", "current")),
      sdk.getDocs(sdk.query(sdk.collection(db, "workspaces", state.workspaceId, "reports"), sdk.orderBy("createdAt", "desc"), sdk.limit(50))),
      sdk.getDocs(sdk.collection(db, "workspaces", state.workspaceId, "projects"))
    ]);
    if (!current(captured)) return;
    if (results[0].status === "fulfilled") {
      const profile = results[0].value;
      state.profilePayload = profile.exists() ? profile.data().payload : null;
      populate(state.profilePayload ? JSON.parse(state.profilePayload) : null);
      $("saveBrand").disabled = false;
      $("uploadAsset").disabled = false;
    }
    if (results[1].status === "fulfilled") state.reports = currentMemberReports(results[1].value.docs.map(item => ({ id: item.id, ...item.data() })));
    if (results[2].status === "fulfilled") state.projects = results[2].value.docs.map(item=>({id:item.id,...item.data()}));
    renderReports();
    archiveEditor.load(captured,results[1].status==="fulfilled"?results[1].value:null);
    refreshCustomerTools(captured);
    openTab(location.hash.slice(1)||"overview");
    if(location.hash==="#agent")openAgentInquiry();
    message(location.hash==="#agent"?"자동화하고 싶은 업무와 회신 연락처를 남겨주세요. 브랜드 등록 없이도 문의할 수 있습니다.":results.some(result => result.status === "rejected") ? "일부 정보를 읽지 못했어요. 보고서 설정 규칙 배포와 연결을 확인해주세요." : isBrandSetupComplete(state.savedProfile)?"비즈니스 정보를 확인했어요. 분석할 항목을 선택해주세요.":"먼저 브랜드명·웹사이트·업종을 입력하고 저장해주세요. 경쟁사와 SNS는 아는 항목부터 추가할 수 있어요.");
  } catch { if (generation === state.generation) {openTab('subscription');message("비즈니스 정보를 읽지 못했어요. 새로고침 후 다시 시도해주세요.");} }
  finally {if(generation===state.generation)window.autoworksSessionView?.finish(true);}
}
async function login() {
  if(window.AUTOWORKS_REPORT_MAIN){document.getElementById("loginButton").click();return;}
  if (!auth || !sdk) return message("로그인 연결을 준비하지 못했어요.");
  try { await sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider()); }
  catch { message("로그인을 완료하지 못했어요. 팝업과 네트워크 상태를 확인해주세요."); }
}
$("login").addEventListener("click", login);
document.querySelectorAll("[data-start]").forEach(button => button.addEventListener("click", login));
$("logout").addEventListener("click", async () => { try { await sdk.signOut(auth); } catch { message("로그아웃하지 못했어요. 다시 시도해주세요."); } });
if (allowedHosts.has(location.hostname)) {
  try {
    const [appSdk, authSdk, firestoreSdk, storageSdk] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js"),
      import("https://www.gstatic.com/firebasejs/13.1.0/firebase-storage.js")
    ]);
    sdk = { ...authSdk, ...firestoreSdk, ...storageSdk };
    const app = appSdk.getApps()[0] || appSdk.initializeApp({ apiKey: "AIzaSyC4j2aelRB3uEyGmZJbvW0OGNL5-Oi2uvA", authDomain: "autoworks-c9a6a.firebaseapp.com", projectId: "autoworks-c9a6a", storageBucket: "autoworks-c9a6a.firebasestorage.app", appId: "1:823085494995:web:3be4bdd40fe0519bc59a26" });
    auth = sdk.getAuth(app);
    db = sdk.getFirestore(app);
    storage = sdk.getStorage(app);
    $("login").disabled = false;
    $("login").textContent = "Google로 로그인";
    if(window.AUTOWORKS_REPORT_MAIN){
      const apply=session=>renderAccount(session?.user||null,session?.workspaceId||null,session?.pending===true,session?.error===true);
      window.addEventListener("autoworks-report-session",event=>apply(event.detail));
      if(window.autoworksReportSession!==undefined)apply(window.autoworksReportSession);
    }else sdk.onAuthStateChanged(auth, renderAccount);
    window.addEventListener("pagehide", event => { state.upload?.cancel(); if (event.persisted) state.generation++; });
    window.addEventListener("pageshow", event => { if (event.persisted) renderAccount(auth.currentUser); });
  } catch { window.autoworksSessionView?.finish(false);message("로그인 연결을 준비하지 못했어요. 새로고침 후 다시 확인해주세요."); $("login").textContent = "로그인 연결 확인 필요"; }
} else {
  message("샘플 화면입니다. 실제 로그인과 저장은 오토웍스 도메인에서 사용할 수 있어요.");
  $("login").textContent = "오토웍스 도메인에서 로그인";
}

function renderComposition() {
  const project=$("composeProject");
  if(!project)return;
  const selected=project.value;
  project.replaceChildren(new Option("프로젝트 선택",""));
  for(const item of state.projects)project.add(new Option(item.name||item.brandName||item.id,item.id));
  project.value=selected;
  renderCompositionSources();
}
function renderCompositionSources() {
  const selectedCurrent=new Set([...document.querySelectorAll('[name="composeSource"]:checked')].map(row=>row.value));
  const selectedPrevious=new Set([...document.querySelectorAll('[name="composeComparison"]:checked')].map(row=>row.value));
  $("composeSources").replaceChildren();
  const items=state.reports.filter(report=>report.projectId===$("composeProject").value && report.status==="ready");
  for(const report of items) {
    const label=textNode("label","");
    const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.name="composeSource";checkbox.value=report.id;checkbox.checked=selectedCurrent.has(report.id);
    label.append(checkbox,textNode("span",(report.title||"분석 결과")+" · "+formatDate(report.createdAt)));
    const row=document.createElement('div');row.className='compose-source-entry';
    const period=report.since&&report.until?' · '+report.since+' ~ '+report.until:'';
    if(period)label.append(textNode('small',period));
    row.append(label);
    if(['weekly-ad','ad-performance'].includes(report.tool)&&report.provider!=='naver-searchad'){
      const priorLabel=textNode('label',''),prior=document.createElement('input');prior.type='checkbox';prior.name='composeComparison';prior.value=report.id;prior.checked=selectedPrevious.has(report.id);
      priorLabel.append(prior,textNode('span','이전 기간 비교용'));row.append(priorLabel);
      checkbox.addEventListener('change',()=>{if(checkbox.checked)prior.checked=false;});
      prior.addEventListener('change',()=>{if(prior.checked)checkbox.checked=false;});
    }
    $("composeSources").append(row);
  }
  $("composeSubmit").disabled=!items.length||!state.user||!window.AUTOWORKS_API_BASE;
}
const composePeriod=document.createElement("select");composePeriod.setAttribute("aria-label","보고서 전체 분석 기간");for(const days of [3,7,30])composePeriod.append(new Option("최근 "+days+"일",String(days)));composePeriod.value="7";const composePeriodLabel=document.createElement("label");composePeriodLabel.textContent="전체 분석 기간";composePeriodLabel.append(composePeriod);$("composeProject").closest("label")?.after(composePeriodLabel);
$("composeProject").addEventListener("change",renderCompositionSources);
$("composeReport").addEventListener("submit",async event=>{
  event.preventDefault();
  const captured=context(),projectId=$("composeProject").value;
  const reportIds=[...document.querySelectorAll('[name="composeSource"]:checked')].map(input=>input.value);
  const comparisonReportIds=[...document.querySelectorAll('[name="composeComparison"]:checked')].map(input=>input.value);
  const sections=[...document.querySelectorAll('[name="reportSection"]:checked')].map(input=>input.value);
  if(!reportIds.length||reportIds.length+comparisonReportIds.length>12||!sections.length)return $("composeStatus").textContent="분석 결과 1~12개와 표시할 탭을 선택해주세요.";
  $("composeSubmit").disabled=true;composePeriod.disabled=true;
  const targetRoas=$("composeTargetRoas")?.value.trim(),targetCpa=$("composeTargetCpa")?.value.trim();
  try {
    const token=await captured.user.getIdToken();
    const base=String(window.AUTOWORKS_API_BASE||"").replace(/\/$/,"");
    const response=await fetch(base+"/v1/workspaces/"+encodeURIComponent(captured.workspaceId)+"/detailed-report",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({projectId,reportIds,periodDays:Number(composePeriod.value),until:analysisWindow(Number(composePeriod.value)).until,sections,...(comparisonReportIds.length?{comparisonReportIds}:{}),...(targetRoas?{targetRoas:Number(targetRoas)}:{}),...(targetCpa?{targetCpa:Number(targetCpa)}:{})})});
    if(!response.ok)throw new Error("보고서를 생성하지 못했습니다. 상세 보고서 서버 배포와 선택한 원본을 확인해주세요.");
    const html=await response.text();
    if(!current(captured)||projectId!==$("composeProject").value)return;
    const frame=document.createElement("iframe");frame.title="선택한 분석 결과";frame.sandbox="allow-scripts allow-modals";frame.referrerPolicy="no-referrer";frame.style.cssText="width:100%;height:85vh;border:1px solid #dce3eb";frame.srcdoc=customerReportDocument(html,{web:true});$("compositionOutput").replaceChildren(frame);
    $("composeStatus").textContent="선택한 분석 결과를 아래에 표시했어요. 파일 저장은 분석하기 화면에서 선택할 수 있습니다.";
  }catch(error){if(current(captured))$("composeStatus").textContent=error.message;}
  finally{composePeriod.disabled=false;if(current(captured))renderCompositionSources();}
});
