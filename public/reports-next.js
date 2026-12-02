const $ = id => document.getElementById(id);
const state = { user: null, workspaceId: null, generation: 0, assets: [], reports: [], upload: null, profilePayload: null };
const allowedHosts = new Set(["localhost", "127.0.0.1", "autoworks-c9a6a.web.app", "autoworks-c9a6a.firebaseapp.com", "autoworks.kr", "www.autoworks.kr"]);
let auth, db, storage, sdk;
const message = text => { $("notice").textContent = text; };
const current = context => context.generation === state.generation && context.user === state.user && context.workspaceId === state.workspaceId;
const context = () => ({ user: state.user, workspaceId: state.workspaceId, generation: state.generation });
const list = value => [...new Set(value.split(/[,\n]/).map(item => item.trim()).filter(Boolean))];
const safeUrl = value => { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; } catch { return null; } };
function textNode(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
function openTab(name) {
  document.querySelectorAll(".panel").forEach(panel => { panel.hidden = panel.id !== name; });
  document.querySelectorAll("[data-tab]").forEach(button => button.setAttribute("aria-selected", String(button.dataset.tab === name)));
}
document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => openTab(button.dataset.tab)));
document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openTab(button.dataset.open)));
function sample() {
  const node = document.createElement("article");
  node.className = "card";
  node.innerHTML = '<p class="sample-period">리스테린 · 2026.11.23 – 11.29 · 가상 데이터</p><h2>관심과 구매는 늘었어요.<br>이제 비용이 높은 검색어를 살펴보세요.</h2><div class="sample-metrics"><div><span>브랜드 월간 검색량</span><b>128,400회</b></div><div><span>검색 노출 점검</span><b>6 / 10개</b></div><div><span>광고비 대비 매출</span><b>4.2배</b></div></div><p>광고비 1만 원당 광고에 연결된 매출이 4만 2천 원 발생한 예시예요. 원가와 수수료를 빼기 전 금액이에요.</p><div class="sample-detail"></div>';
  const entries = [
    ["브랜드 검색량 추이", "브랜드와 경쟁사에 대한 관심을 월간 검색량과 조회 시점별 기록으로 살펴봐요. 월간 수치를 주간 검색 건수와 구분해 읽어요."],
    ["SEO 점유 현황", "검색어 10개 중 6개에서 대상 콘텐츠가 상위 10위에 보이는 예시예요. 나머지 검색어에서는 고객이 우리를 찾기 어려울 수 있어요."],
    ["주간 광고 분석", "일반 검색어 광고는 구매 한 건에 12,500원이 들었어요. 상품 한 건을 팔아 남는 금액과 비교하고, 지출이 큰 검색어부터 확인해보세요."],
    ["협업 게시물 성과", "대상 영상의 누적 조회수 합계는 84,200회인 예시예요. 누적 조회수와 이번 주 증가량을 구분하고 구매 추적 여부도 확인해요."],
    ["계정 진정도 분석", "공개 활동과 반응 패턴에서 추가 확인이 필요한 신호를 정리해요. 관찰 신호만으로 실제 고객 여부를 단정할 수는 없어요."],
    ["인플루언서 후보 찾기", "브랜드와 어울리는 가상 후보 3명을 검토하는 구성이에요. 채널의 주제, 콘텐츠 방식, 선정 근거를 함께 전달해요."],
    ["화제 콘텐츠 레퍼런스", "참고할 콘텐츠와 우리 제품에 적용할 아이디어를 정리해요. 실제 보고서에서는 원본 링크와 선정 이유를 함께 볼 수 있어요."],
    ["AI 블로그 스튜디오", "가글 사용법을 다룬 글 초안을 제공하는 예시예요. 제품별 공식 정보와 문구를 확인한 뒤 발행하세요."],
    ["콘텐츠 자동 제작", "등록한 누끼·연출컷·영상 소스로 카드뉴스나 영상 초안을 준비해요. 제작 도구와 사용 자료가 준비돼야 해요."]
  ];
  for (const [title, copy] of entries) {
    const card = document.createElement("div");
    card.className = "card";
    card.append(textNode("h3", title), textNode("p", copy));
    node.querySelector(".sample-detail").append(card);
  }
  node.append(textNode("p", "이번 주 할 일 · 일반 검색어 지출 확인, 사용법 콘텐츠 검토, 협업 게시물의 방문·구매 추적 준비", "paper-note"));
  return node;
}
$("sampleBody").append(sample());
$("memberSample").append(sample());
function addCompetitor(data = {}) {
  if ($("competitorFields").children.length >= 5) return;
  const row = document.createElement("div");
  row.className = "competitor";
  for (const [key, label, type, max] of [["name", "경쟁 브랜드명", "text", 80], ["website", "경쟁사 사이트", "url", 500], ["keywords", "경쟁사 파생 검색어 · 쉼표로 구분", "text", 1000]]) {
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
  const candidate = textNode("button", "경쟁 브랜드명으로 기본 후보 추가");
  candidate.type = "button";
  candidate.addEventListener("click", () => {
    const name = row.querySelector('[data-field="name"]').value.trim();
    const input = row.querySelector('[data-field="keywords"]');
    input.value = [...new Set([...list(input.value), name].filter(Boolean))].join(", ");
  });
  const remove = textNode("button", "이 경쟁 브랜드 제외");
  remove.type = "button";
  remove.addEventListener("click", () => row.remove());
  row.append(candidate, remove);
  $("competitorFields").append(row);
}
$("addCompetitor").addEventListener("click", () => addCompetitor());
$("suggestKeywords").addEventListener("click", () => {
  const name = $("brandName").value.trim();
  $("keywordCandidates").replaceChildren();
  if (!name) return message("브랜드명을 먼저 입력해주세요.");
  for (const word of [...new Set([name, name.replace(/\s+/g, "")])]) {
    const button = textNode("button", word + " 추가");
    button.type = "button";
    button.addEventListener("click", () => { $("keywords").value = [...new Set([...list($("keywords").value), word])].join(", "); button.disabled = true; });
    $("keywordCandidates").append(button);
  }
});
function populate(profile) {
  for (const id of ["brandName", "website", "industry", "audience", "recipient"]) $(id).value = profile?.[id] || "";
  $("recipient").value ||= state.user?.email || "";
  $("keywords").value = (profile?.keywords || []).join(", ");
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
  for (const [label, status] of [["브랜드와 웹사이트", profile?.brandName ? "등록됨" : "입력 필요"], ["경쟁 브랜드", profile?.competitors?.length ? profile.competitors.length + "개 등록" : "등록 가능"], ["브랜드 자료", state.assets.length + "개 등록"], ["정기 보고서·메일", "서비스 준비 중"]]) {
    const item = document.createElement("li");
    item.append(textNode("strong", label), textNode("span", status));
    $("checklist").append(item);
  }
}
const serviceLinks = [
  ["브랜드 검색량", "./brand-search.html", "브랜드와 경쟁사의 검색 수요"],
  ["SEO 점유 현황", "./naver-visibility.html", "검색 결과에서 브랜드가 보이는 정도"],
  ["인플루언서 후보", "./influencer-candidates.html", "브랜드에 어울리는 채널 탐색"],
  ["계정 진정도", "./account-authenticity.html", "공개 반응과 활동 패턴 점검"],
  ["화제 콘텐츠", "./content-reference.html", "참고할 콘텐츠와 적용 아이디어"],
  ["협업 게시물", "./collab-post.html", "등록한 게시물의 공개 성과"],
  ["광고 효율", "./weekly-ad.html", "고객 광고 계정 연결 또는 Excel 분석"],
  ["AI 블로그", "./ai-blog.html", "제작 API와 제품 정보 준비"],
  ["콘텐츠 자동 제작", "./content-pack.html", "제작 도구와 제품 자료 준비"]
];
for (const [title, href, copy] of serviceLinks) {
  const card = document.createElement("article");
  card.className = "card";
  const link = textNode("a", "연결과 분석 준비하기", "button");
  link.href = href;
  card.append(textNode("h3", title), textNode("p", copy), link);
  if (["브랜드 검색량", "SEO 점유 현황", "인플루언서 후보", "계정 진정도", "화제 콘텐츠", "협업 게시물"].includes(title)) card.append(textNode("p", "운영자 API 연동 전환 준비 중 · 현재는 기존 서비스의 연결 기준이 적용돼요.", "hint"));
  $("connectionCards").append(card);
}
function formatDate(value) {
  const date = value?.toDate?.() || new Date(value);
  return Number.isNaN(date.getTime()) ? "날짜 미확인" : date.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}
function renderReports() {
  for (const id of ["recentReports", "archiveReports"]) {
    $(id).replaceChildren();
    if (!state.reports.length) $(id).append(textNode("p", "저장된 분석 결과가 아직 없어요.", "hint"));
    for (const report of state.reports.slice(0, id === "recentReports" ? 5 : 50)) {
      const row = document.createElement("article");
      row.className = "report-row";
      row.append(textNode("strong", report.title || "분석 결과"), textNode("p", formatDate(report.createdAt), "hint"));
      if (typeof report.summary === "string") row.append(textNode("p", report.summary.slice(0, 1000)));
      $(id).append(row);
    }
  }
}
async function profilePayload() {
  const competitors = [...$("competitorFields").children].map(row => Object.fromEntries([...row.querySelectorAll("input")].map(input => [input.dataset.field, input.dataset.field === "keywords" ? list(input.value).slice(0, 20) : input.value.trim()])));
  const profile = { schemaVersion: 1, brandName: $("brandName").value.trim(), website: $("website").value.trim(), industry: $("industry").value.trim(), audience: $("audience").value.trim(), recipient: $("recipient").value.trim(), keywords: list($("keywords").value).slice(0, 20), competitors, assets: state.assets };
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
    message("브랜드 정보를 저장했어요.");
    openTab("overview");
  } catch { if (current(captured)) message("저장하지 못했어요. 로그인·네트워크 상태와 보고서 설정 규칙 배포 여부를 확인해주세요."); }
  finally { if (current(captured)) $("saveBrand").disabled = false; }
});
async function renderAssets() {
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
    card.append(button);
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
  const asset = { path, name: file.name.slice(0, 200), product: $("assetProduct").value.trim(), kind, note: $("assetNote").value.trim() };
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
    $("assetForm").reset();
    renderAssets();
    renderChecklist(profile);
    $("uploadProgress").textContent = "자료를 저장했어요.";
  } catch {
    if (uploaded) await sdk.deleteObject(sdk.ref(storage, path)).catch(() => {});
    if (current(captured)) $("uploadProgress").textContent = "저장하지 못했어요. 저장소와 보고서 설정 규칙 배포 여부를 확인해주세요.";
  } finally {
    if (current(captured)) { $("uploadAsset").disabled = false; state.upload = null; }
  }
});
async function renderAccount(user) {
  state.upload?.cancel();
  state.generation++;
  state.user = user;
  state.workspaceId = null;
  state.reports = [];
  state.profilePayload = null;
  populate(null);
  renderReports();
  $("publicView").hidden = !!user;
  $("memberView").hidden = !user;
  $("logout").hidden = !user;
  $("login").hidden = !!user;
  $("saveBrand").disabled = true;
  $("uploadAsset").disabled = true;
  $("accountLabel").textContent = user?.email || "";
  if (!user) { message("별도 개발 페이지 · 자동 보고서 구독은 준비 중입니다."); return; }
  const generation = state.generation;
  message("로그인 계정의 비즈니스 정보를 확인하고 있어요.");
  try {
    const owned = await sdk.getDocs(sdk.query(sdk.collection(db, "workspaces"), sdk.where("ownerUid", "==", user.uid), sdk.limit(1)));
    if (generation !== state.generation) return;
    if (owned.empty) {
      const workspace = await sdk.addDoc(sdk.collection(db, "workspaces"), { ownerUid: user.uid, name: "내 워크스페이스", createdAt: sdk.serverTimestamp(), updatedAt: sdk.serverTimestamp() });
      if (generation !== state.generation) return;
      state.workspaceId = workspace.id;
    } else state.workspaceId = owned.docs[0].id;
    const captured = context();
    const results = await Promise.allSettled([
      sdk.getDoc(sdk.doc(db, "workspaces", state.workspaceId, "reportProfiles", "current")),
      sdk.getDocs(sdk.query(sdk.collection(db, "workspaces", state.workspaceId, "reports"), sdk.orderBy("createdAt", "desc"), sdk.limit(50)))
    ]);
    if (!current(captured)) return;
    if (results[0].status === "fulfilled") {
      const profile = results[0].value;
      state.profilePayload = profile.exists() ? profile.data().payload : null;
      populate(state.profilePayload ? JSON.parse(state.profilePayload) : null);
      $("saveBrand").disabled = false;
      $("uploadAsset").disabled = false;
    }
    if (results[1].status === "fulfilled") state.reports = results[1].value.docs.map(item => ({ id: item.id, ...item.data() }));
    renderReports();
    message(results.some(result => result.status === "rejected") ? "일부 정보를 읽지 못했어요. 보고서 설정 규칙 배포와 연결을 확인해주세요." : "비즈니스 정보를 확인했어요. 정기 보고서·메일 발송은 준비 중입니다.");
  } catch { if (generation === state.generation) message("비즈니스 정보를 읽지 못했어요. 잠시 후 다시 로그인해주세요."); }
}
async function login() {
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
    sdk.onAuthStateChanged(auth, renderAccount);
    window.addEventListener("pagehide", event => { state.upload?.cancel(); if (event.persisted) state.generation++; });
    window.addEventListener("pageshow", event => { if (event.persisted) renderAccount(auth.currentUser); });
  } catch { message("로그인 연결을 준비하지 못했어요. 새로고침 후 다시 확인해주세요."); $("login").textContent = "로그인 연결 확인 필요"; }
} else {
  message("샘플 화면입니다. 실제 로그인과 저장은 오토웍스 도메인에서 사용할 수 있어요.");
  $("login").textContent = "오토웍스 도메인에서 로그인";
}
