import { connectionGuides, createConnectionGuide } from "./ad-connection-guides.js?v=20261215-google-cloud";
export const providerDefinitions = [
  { id:"naver-api-hub",title:"브랜드 검색 추이 · 네이버 DataLab",copy:"01 브랜드·SKU 검색 추이 · 데이터랩 사용 권한이 있는 키",guide:"https://developers.naver.com/apps/",fields:[["clientId","Client ID","text"],["clientSecret","Client Secret","password"]]},
  { id:"naver-search",title:"검색 노출 · 네이버 검색 API",copy:"03 블로그·웹 검색 노출 · 네이버 검색 API 권한",guide:"https://developers.naver.com/apps/",fields:[["clientId","Client ID","text"],["clientSecret","Client Secret","password"]]},
  { id:"youtube",title:"YouTube 공개 데이터",copy:"01 언급 · 04 참고 영상 · 05 인플루언서 후보",guide:"https://console.cloud.google.com/apis/library/youtube.googleapis.com",fields:[["apiKey","YouTube Data API Key","password"]]},
  { id:"openai",title:"OpenAI · 소재 AI 분석",copy:"성과·브랜드·프레임·트렌드에 근거한 수정안과 신규 아이디어",guide:"https://platform.openai.com/api-keys",fields:[["apiKey","OpenAI API Key","password"]]},
  { id: "meta-ads", title: "Meta 광고", copy: "내 Facebook·Instagram 광고 성과", guide: "https://developers.facebook.com/docs/marketing-api/get-started/", fields: [["accessToken", "Access Token", "password"], ["adAccountId", "광고 계정 ID", "text"]] },
  { id: "naver-searchad", title: "네이버 검색광고", copy: "캠페인별 광고비·클릭·전환 성과", guide: "https://searchad.naver.com/", fields: [["apiKey", "API 라이선스", "password"], ["secretKey", "Secret Key", "password"], ["customerId", "고객 ID", "text"]] },
  { id: "google-ads", title: "Google Ads", copy: "내 Google 광고 계정의 성과 · Cloud API 접근 승인과 OAuth 연결", guide: "https://developers.google.com/google-ads/api/docs/oauth/single-user-authentication", fields: [["clientId", "OAuth Client ID", "text"], ["clientSecret", "OAuth Client Secret", "password"], ["refreshToken", "Refresh Token", "password"], ["customerId", "광고 고객 ID", "text"], ["loginCustomerId", "관리자 고객 ID · MCC 사용 시", "text", true]] },
  { id: "apify", title: "SNS·공개 광고 수집 · Apify", copy: "브랜드 언급·공개 광고·Instagram·X 후보 탐색", guide: "https://apify.com/apify/facebook-ads-scraper", fields: [["token", "Apify API Token", "password"]] },
  { id: "meta-adlibrary", title: "Meta 광고 라이브러리 API", copy: "공식 API 제공 범위의 광고 탐색 · EU", guide: "https://www.facebook.com/ads/library/api/", fields: [["accessToken", "Ad Library 접근 권한이 있는 Access Token", "password"]] }
];
const privateProviders = new Set(['meta-ads','naver-searchad','google-ads']);
export const connectionProviders = providerDefinitions.filter(provider=>privateProviders.has(provider.id));
export const operatorProviders = providerDefinitions.filter(provider=>!privateProviders.has(provider.id)||provider.id==='naver-searchad').map(provider=>provider.id==='naver-searchad'?{...provider,title:'브랜드·SKU 검색량 조회',copy:'공개 키워드 검색량 조회 전용 · 고객 광고 성과에 사용하지 않음'}:provider);

export function createAdConnections({ root, context, current, apiBase, onSaved, operator = false }) {
  let generation = 0;
  const statuses = [];
  const walkthrough = createConnectionGuide({ root });
  const node = (tag, text = "") => { const el = document.createElement(tag); el.textContent = text; return el; };
  async function request(provider, method, captured, body) {
    if(!current(captured))throw new Error("로그인 상태가 변경됐습니다.");
    const token = await captured.user.getIdToken();
    if(!current(captured))throw new Error("로그인 상태가 변경됐습니다.");
    const path=operator?`/v1/admin/provider-credentials/${provider}`:`/v1/workspaces/${encodeURIComponent(captured.workspaceId)}/provider-credentials/${provider}`;
    const response = await fetch(`${apiBase}${path}`, {
      method, headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error?.message || "연결 정보를 처리하지 못했습니다.");
    return result;
  }
  function reset() { generation++; walkthrough.reset(); root.replaceChildren(); statuses.length = 0; }
  async function load(captured = context()) {
    reset();
    if (!captured.user || (!operator&&!captured.workspaceId)) return;
    const active = generation;
    for (const provider of operator?operatorProviders:connectionProviders) {
      const card = node("article"); card.className = "card ad-connection-card";
      const badge = node("span", "확인 중"); badge.className = "connection-badge";
      card.append(node("h3", provider.title), node("p", provider.copy), badge);
      const details = node("details"), summary = node("summary", "연결 정보 등록·변경"), form = node("form");
      form.autocomplete = "off";
      details.append(summary, form);
      for (const [key, title, type, optional] of provider.fields) {
        const label = node("label", title), input = node("input");
        input.name = key; input.type = type; input.required = !optional; input.maxLength = 512; input.autocomplete = "off";
        label.append(input); form.append(label);
      }
      const save = node("button", "연결 정보 저장"), result = node("p"); save.type = "submit"; save.className = "primary"; result.setAttribute("role", "status");
      const guide = node(connectionGuides[provider.id] ? "button" : "a", "발급·권한 안내 ↗");
      if (connectionGuides[provider.id]) { guide.type="button";guide.className="connection-guide-trigger";guide.setAttribute("aria-haspopup","dialog");guide.onclick=()=>{if(current(captured)&&active===generation)walkthrough.open(provider.id,guide);}; }
      else { guide.href=provider.guide;guide.target="_blank";guide.rel="noopener noreferrer"; }
      form.append(save, guide, result); card.append(details);
      if (!operator&&["meta-ads", "naver-searchad", "google-ads"].includes(provider.id)) {
        const report = node("a", "광고 성과 조회하기 →"); report.href = `./weekly-ad.html?provider=${provider.id}`; card.append(report);
      }
      if(provider.id==="naver-searchad"&&!operator){
        const updateId=node("button","고객 ID만 변경");updateId.type="button";
        updateId.onclick=async()=>{
          if(!current(captured)||active!==generation||!apiBase)return;
          const customerId=form.elements.namedItem("customerId").value.trim();
          if(!/^\d{1,20}$/.test(customerId)){result.textContent="SA API 사용 관리 화면의 CUSTOMER_ID 숫자를 입력해주세요.";return;}
          updateId.disabled=true;result.textContent="기존 키를 유지하고 고객 ID를 변경하고 있습니다.";
          try{const response=await request(provider.id,"PUT",captured,{customerId});if(!current(captured)||active!==generation)return;displayStatus(response);result.textContent="고객 ID "+response.customerId+"로 변경했습니다. 기존 API 키·시크릿은 유지했습니다.";onSaved?.(captured);}
          catch(error){if(current(captured)&&active===generation)result.textContent=error.message;}
          finally{if(current(captured)&&active===generation)updateId.disabled=false;}
        };
        form.append(updateId);
      }
      root.append(card);
      const displayStatus = value => { badge.textContent = value.status === "active" ? "등록됨 " + (value.apiKeyHint || "") : value.status === "attention" ? "확인 필요" : "미등록"; };
      statuses.push({ provider: provider.id, displayStatus });
      save.disabled = !apiBase;
      form.onsubmit = async event => {
        event.preventDefault();
        if (!current(captured) || active !== generation || !apiBase) return;
        save.disabled = true; result.textContent = "저장 중입니다.";
        const credentials = Object.fromEntries(provider.fields.map(([key]) => [key, form.elements.namedItem(key).value.trim()]));
        try {
          const response = await request(provider.id, "PUT", captured, credentials);
          if (!current(captured) || active !== generation) return;
          form.reset(); displayStatus(response); result.textContent = "암호화해 저장했습니다. 실제 조회 시 제공자 권한을 확인합니다."; onSaved?.(captured);
        } catch (error) { if (current(captured) && active === generation) result.textContent = error.message; }
        finally { if (current(captured) && active === generation) save.disabled = false; }
      };
    }
    await Promise.allSettled(statuses.map(async item => {
      try { const value = await request(item.provider, "GET", captured); if (current(captured) && active === generation) item.displayStatus(value); }
      catch { if (current(captured) && active === generation) item.displayStatus({ status: "attention" }); }
    }));
  }
  return { load, reset };
}
