const providers = [
  { id: "meta-ads", title: "Meta 광고", copy: "내 Facebook·Instagram 광고 성과", guide: "https://developers.facebook.com/docs/marketing-api/get-started/", fields: [["accessToken", "Access Token", "password"], ["adAccountId", "광고 계정 ID", "text"]] },
  { id: "naver-searchad", title: "네이버 검색광고", copy: "캠페인별 광고비·클릭·전환 성과", guide: "https://searchad.naver.com/", fields: [["apiKey", "API 라이선스", "password"], ["secretKey", "Secret Key", "password"], ["customerId", "고객 ID", "text"]] },
  { id: "google-ads", title: "Google Ads", copy: "내 Google 광고 계정의 성과", guide: "https://developers.google.com/google-ads/api/docs/get-started/introduction", fields: [["developerToken", "Developer Token", "password"], ["clientId", "OAuth Client ID", "text"], ["clientSecret", "OAuth Client Secret", "password"], ["refreshToken", "Refresh Token", "password"], ["customerId", "광고 고객 ID", "text"], ["loginCustomerId", "관리자 고객 ID · MCC 사용 시", "text", true]] },
  { id: "apify", title: "광고 소재 탐색 · Apify", copy: "국내 브랜드의 공개 이미지·영상 광고", guide: "https://apify.com/apify/facebook-ads-scraper", fields: [["token", "Apify API Token", "password"]] },
  { id: "meta-adlibrary", title: "Meta 광고 라이브러리 API", copy: "공식 API 제공 범위의 광고 탐색 · EU", guide: "https://www.facebook.com/ads/library/api/", fields: [["accessToken", "Ad Library 접근 권한이 있는 Access Token", "password"]] }
];

export function createAdConnections({ root, context, current, apiBase }) {
  let generation = 0;
  const statuses = [];
  const node = (tag, text = "") => { const el = document.createElement(tag); el.textContent = text; return el; };
  async function request(provider, method, captured, body) {
    const token = await captured.user.getIdToken();
    const response = await fetch(`${apiBase}/v1/workspaces/${encodeURIComponent(captured.workspaceId)}/provider-credentials/${provider}`, {
      method, headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error?.message || "연결 정보를 처리하지 못했습니다.");
    return result;
  }
  function reset() { generation++; root.replaceChildren(); statuses.length = 0; }
  async function load(captured = context()) {
    reset();
    if (!captured.user || !captured.workspaceId) return;
    const active = generation;
    for (const provider of providers) {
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
      const guide = node("a", "발급·권한 안내 ↗"); guide.href = provider.guide; guide.target = "_blank"; guide.rel = "noopener noreferrer";
      form.append(save, guide, result); card.append(details);
      if (["meta-ads", "naver-searchad", "google-ads"].includes(provider.id)) {
        const report = node("a", "광고 성과 조회하기 →"); report.href = `./weekly-ad.html?provider=${provider.id}`; card.append(report);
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
          form.reset(); displayStatus(response); result.textContent = "암호화해 저장했습니다. 실제 조회 시 제공자 권한을 확인합니다.";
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
