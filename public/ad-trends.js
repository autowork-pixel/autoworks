import { brandSearchScope } from "./report-keywords.js?v=20261206";

export function createAdTrends({ root, context, current, apiBase, sdk, db }) {
  let generation = 0;
  const node = (tag, text = "") => { const el = document.createElement(tag); el.textContent = text; return el; };
  function reset() { generation++; root.replaceChildren(); }
  function renderRows(rows, result) {
    result.replaceChildren();
    if (!rows.length) { result.append(node("p", "이 조건에서 수집된 광고 소재가 없습니다. 광고가 없다는 뜻은 아니며 원본 라이브러리에서도 확인해주세요.")); return; }
    for (const row of rows) {
      const card = node("article"); card.className = "card creative-trend";
      const media = row.media?.[0];
      if (media?.videoUrl) { const video = node("video"); video.src = media.videoUrl; video.poster = media.imageUrl || ""; video.controls = true; video.preload = "none"; video.playsInline = true; card.append(video); }
      else if (media?.imageUrl) { const image = node("img"); image.src = media.imageUrl; image.alt = row.advertiser + " 광고 소재"; image.loading = "lazy"; image.referrerPolicy = "no-referrer"; card.append(image); }
      else card.append(node("p", "소재는 원본 라이브러리에서 확인할 수 있어요."));
      card.append(node("h3", row.advertiser), node("strong", row.title || ""), node("p", row.body || "광고 문구 미제공"));
      card.append(node("small", `${row.startDate?.slice(0,10) || "시작일 미제공"} · ${row.active === true ? "집행 중" : row.active === false ? "집행 종료" : "집행 상태 미제공"}`));
      const link = node("a", "원본 광고 보기 ↗"); link.href = row.snapshotUrl; link.target = "_blank"; link.rel = "noopener noreferrer"; card.append(link); result.append(card);
    }
  }
  async function load({ profile, projects }, captured = context()) {
    reset(); const active = generation;
    if (!captured.user || !captured.workspaceId) return;
    const form = node("form"); form.className = "card creative-search";
    const field = (labelText, element) => { const label = node("label", labelText); label.append(element); form.append(label); return element; };
    const project = field("분석 프로젝트", node("select")); project.required = true; project.append(new Option("프로젝트 선택", ""));
    projects.forEach(item => project.append(new Option(item.name || item.brandName || item.id, item.id)));
    const selectedProject = projects.find(item => item.brandName === profile?.brandName); if (selectedProject) project.value = selectedProject.id;
    const keyword = field("브랜드·경쟁사·서브 키워드", node("select")); keyword.required = true;
    brandSearchScope(profile).forEach(text => keyword.append(new Option(text, text)));
    const source = field("소재 수집 방식", node("select")); source.append(new Option("국내 광고 소재 · Apify", "apify"), new Option("Meta 공식 API · EU", "meta"));
    const country = field("광고 노출 국가", node("select")); [["대한민국", "KR"], ["독일 · EU", "DE"], ["프랑스 · EU", "FR"], ["스페인 · EU", "ES"], ["네덜란드 · EU", "NL"]].forEach(([label,code]) => country.append(new Option(label,code)));
    source.onchange = () => { if (source.value === "meta" && country.value === "KR") country.value = "DE"; if (source.value === "apify") country.value = "KR"; };
    const mediaType = field("광고 형식", node("select")); [["이미지·영상 전체","all"],["이미지","image"],["영상","video"]].forEach(([label,value])=>mediaType.append(new Option(label,value)));
    const submit = node("button", "광고 소재 찾기"); submit.type = "submit"; submit.className = "primary"; submit.disabled = !apiBase || !keyword.options.length;
    const status = node("p", "등록한 브랜드와 서브 키워드에서 검색합니다. 소재 수집에 Apify 사용량이 발생할 수 있어요."); status.setAttribute("role", "status");
    const external = node("a", "Meta 광고 라이브러리에서 직접 보기 ↗"); external.target = "_blank"; external.rel = "noopener noreferrer";
    function updateLink() { const url = new URL("https://www.facebook.com/ads/library/"); for (const [key,value] of Object.entries({active_status:"active",ad_type:"all",country:country.value,media_type:mediaType.value,q:keyword.value,search_type:"keyword_unordered"})) url.searchParams.set(key,value); external.href=url.href; }
    form.addEventListener("change", updateLink); updateLink(); form.append(submit, external, status);
    const history = field("저장된 탐색", node("select")); history.append(new Option("결과 선택", ""));
    const result = node("div"); result.className = "creative-trend-grid"; root.append(form, result);
    let saved = [];
    function displayHistory() { history.replaceChildren(new Option("결과 선택", "")); saved.filter(item=>item.projectId===project.value).forEach(item=>history.append(new Option(`${item.query} · ${item.rows.length}개 · ${(item.capturedAt||"").slice(0,10)}`,item.id))); }
    project.addEventListener("change",()=>{displayHistory();result.replaceChildren();});
    async function refresh() {
      const snapshot = await sdk.getDocs(sdk.query(sdk.collection(db,"workspaces",captured.workspaceId,"reports"),sdk.where("tool","==","ad-library"),sdk.limit(50)));
      if (!current(captured) || active !== generation) return;
      saved = snapshot.docs.map(item=>({id:item.id,...item.data()})).sort((a,b)=>(b.capturedAt||"").localeCompare(a.capturedAt||""));
      displayHistory();
    }
    history.onchange = () => { const item = saved.find(row=>row.id===history.value); if(item)renderRows(item.rows,result); };
    form.onsubmit = async event => {
      event.preventDefault(); if (!current(captured) || active !== generation) return;
      submit.disabled = true; status.textContent = "광고 소재를 수집하고 있어요. 최대 2분 정도 걸릴 수 있습니다.";
      const selected = keyword.value;
      try {
        const response = await fetch(`${apiBase}/v1/workspaces/${encodeURIComponent(captured.workspaceId)}/ad-library-runs`, { method:"POST", headers:{authorization:`Bearer ${await captured.user.getIdToken()}`,"content-type":"application/json"},body:JSON.stringify({projectId:project.value,keyword:selected,source:source.value,country:country.value,mediaType:mediaType.value,limit:20,idempotencyKey:crypto.randomUUID()}) });
        const body = await response.json(); if (!response.ok) throw new Error(body.error?.message || "소재를 불러오지 못했습니다.");
        if (!current(captured) || active !== generation) return;
        renderRows(body.rows || [],result); status.textContent = `${selected} · ${body.rows?.length||0}개 소재를 저장했습니다. 공개 소재만으로 광고 매출·ROAS를 알 수는 없습니다.`; await refresh();
      } catch(error) { if(current(captured)&&active===generation)status.textContent=error.message; }
      finally { if(current(captured)&&active===generation)submit.disabled=false; }
    };
    try { await refresh(); } catch { if(current(captured)&&active===generation)status.textContent="저장된 탐색을 읽지 못했습니다. 잠시 후 다시 확인해주세요."; }
  }
  return { load, reset };
}
