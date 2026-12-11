const aliases = {
  campaign: ["캠페인", "캠페인명", "Campaign name"], group: ["광고그룹", "광고그룹명", "광고세트", "광고세트명", "Ad set name"], keyword: ["검색어", "키워드", "소재명", "광고 이름", "Ad name"],
  platform:['매체','광고매체','채널'],adType:['캠페인유형','광고유형'],bidType:['입찰유형'],device:['기기','디바이스','PC/MO'],sku:['광고집행 상품명','상품명','SKU'],placement:['광고 노출 지면','노출지면','지면'],brand:['브랜드'],since:['시작일','기간 시작'],until:['종료일','기간 종료'],conv14:['총 주문수(14일)'],revenue14:['총 전환매출액(14일)'],
  date:["날짜","일자","Day","Date"],adId:["소재ID","광고ID","Ad ID"],accountId:["계정ID","Account ID"],accountName:["계정명","Account name"],currency:["통화","Currency"],attributionWindow:["기여 기준","Attribution window"],conversionEventType:["구매 이벤트","Conversion event"],videoStarts:["영상 시작","동영상 재생","Video plays"],video3sViews:["3초 시청","3초 시청수","3-second video plays"],
  impr: ["노출수", "노출", "Impressions"], click: ["클릭수", "클릭", "Clicks"], cost: ["총비용", "광고비", "비용", "Amount spent"],
  conv: ["총 전환수", "전환수", "구매완료 전환수", "구매", "Purchases"],
  revenue: ["총 전환매출액(원)", "전환매출액", "매출액", "구매완료 전환매출액(원)", "매출", "Purchase conversion value"]
};
const normalize = value => String(value ?? "").replace(/\s+/g, "").toLowerCase();
const number = value => Number(String(value ?? "").replaceAll(",", "").replaceAll("%", "").trim()) || 0;
const integer = value => Math.round(value).toLocaleString("ko-KR");
const money = value => `${integer(value)}원`;
const percent = value => `${value.toFixed(1)}%`;
const optionalInteger = value => value == null ? "미제공" : integer(value);
const optionalMoney = value => value == null ? "미제공" : money(value);
const optionalPercent = value => value == null ? "미제공" : percent(value);
const apiBase = String(window.AUTOWORKS_API_BASE || "").replace(/\/$/, "");
const accountState = { user: null, workspaceId: null };
const providerLabels = { "meta-ads": "Meta Ads", "google-ads": "Google Ads", "kakao-moment": "카카오모먼트", "naver-searchad": "네이버 검색광고" };
const excelPlatform=document.getElementById("excel-platform"),otherPlatform=document.getElementById("other-platform");
const sourceType = document.getElementById("source-type"), excelSource = document.getElementById("excel-source"), apiPeriod = document.getElementById("api-period");
const account = document.createElement("div"), loginButton = document.createElement("button"), projectSelect = document.createElement("select"), historySelect = document.createElement("select"), saveButton = document.createElement("button"), saveStatus = document.createElement("p");
account.className = "card account-card";
account.innerHTML = '<h2>내 계정에 결과 저장</h2><p class="section-note">프로젝트별로 결과를 보관하고 다시 확인합니다.</p>';
loginButton.type = "button"; loginButton.textContent = "Google로 로그인";
projectSelect.setAttribute("aria-label", "저장할 프로젝트"); projectSelect.add(new Option("로그인 후 프로젝트 선택", "")); projectSelect.disabled = true;
historySelect.setAttribute("aria-label", "저장된 주간 광고 결과"); historySelect.add(new Option("로그인 후 결과 조회", "")); historySelect.disabled = true;
saveButton.type = "button"; saveButton.textContent = "내 계정에 저장"; saveButton.disabled = true;
saveStatus.className = "state";
saveStatus.textContent = apiBase ? "로그인하고 프로젝트를 선택해 주세요." : "서버 연결 전에는 결과를 계정에 저장할 수 없습니다.";
account.append(loginButton, projectSelect, saveButton, saveStatus, historySelect);
document.getElementById("results").after(account);
let viewedStored = false;
  function enableSave() { saveButton.disabled = !navigator.onLine || sourceType.value !== "excel" || !latest || viewedStored || !apiBase || !accountState.user || !accountState.workspaceId || !projectSelect.value; }

async function unzip(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer), decoder = new TextDecoder();
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("올바른 Excel 파일이 아닙니다.");
  const count = view.getUint16(end + 10, true), entries = new Map();
  let offset = view.getUint32(end + 16, true), expanded = 0;
  if (count > 500) throw new Error("Excel 파일의 내부 항목이 너무 많습니다.");
  for (let i = 0; i < count; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("Excel 압축 구조를 읽을 수 없습니다.");
    const method = view.getUint16(offset + 10, true), size = view.getUint32(offset + 20, true);
    const outputSize = view.getUint32(offset + 24, true), nameSize = view.getUint16(offset + 28, true);
    const extraSize = view.getUint16(offset + 30, true), commentSize = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameSize));
    expanded += outputSize;
    if (expanded > 30 * 1024 * 1024) throw new Error("압축을 푼 Excel 크기가 너무 큽니다.");
    if (name === "xl/workbook.xml" || name === "xl/_rels/workbook.xml.rels" || name === "xl/sharedStrings.xml" || /^xl\/worksheets\/[^/]+\.xml$/.test(name)) {
      if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Excel 내부 파일을 읽을 수 없습니다.");
      const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
      const part = bytes.slice(start, start + size);
      let data;
      if (method === 0) data = part;
      else if (method === 8) {
        const stream = new Blob([part]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        data = new Uint8Array(await new Response(stream).arrayBuffer());
      } else throw new Error("지원하지 않는 Excel 압축 방식입니다.");
      if (data.length !== outputSize) throw new Error("Excel 내부 파일의 크기가 올바르지 않습니다.");
      entries.set(name, decoder.decode(data));
    }
    offset += 46 + nameSize + extraSize + commentSize;
  }
  return entries;
}

function xml(source) {
  if (!source) throw new Error("Excel 내부 파일이 없습니다.");
  const document = new DOMParser().parseFromString(source, "application/xml");
  if (document.querySelector("parsererror")) throw new Error("Excel 내용을 읽을 수 없습니다.");
  return document;
}
const elements = (node, name) => [...node.getElementsByTagNameNS("*", name)];
function workbookSheets(entries) {
  const workbook = xml(entries.get("xl/workbook.xml"));
  const relations = xml(entries.get("xl/_rels/workbook.xml.rels"));
  const targets = new Map(elements(relations, "Relationship").map(item => [item.getAttribute("Id"), item.getAttribute("Target")]));
  const shared = entries.has("xl/sharedStrings.xml")
    ? elements(xml(entries.get("xl/sharedStrings.xml")), "si").map(item => elements(item, "t").map(part => part.textContent).join("")) : [];
  const sheets = new Map();
  for (const sheet of elements(workbook, "sheet")) {
    const target = targets.get(sheet.getAttribute("r:id"));
    if (!target) continue;
    const path = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
    const document = xml(entries.get(path));
    const rows = [];
    for (const row of elements(document, "row")) {
      if (rows.length > 10000) throw new Error("데이터가 10,000행을 넘습니다.");
      const values = [];
      for (const cell of elements(row, "c")) {
        const letters = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
        if (!letters) continue;
        const index = [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
        if (index > 200) throw new Error("열이 너무 많습니다.");
        const kind = cell.getAttribute("t"), raw = elements(cell, "v")[0]?.textContent ?? "";
        values[index] = kind === "s" ? shared[Number(raw)] ?? "" : kind === "inlineStr"
          ? elements(cell, "t").map(part => part.textContent).join("") : raw;
      }
      if (values.some(value => value !== undefined && value !== "")) rows.push(values);
    }
    sheets.set(sheet.getAttribute("name"), rows);
  }
  return sheets;
}

function findTable(sheets) {
  let best;
  for (const [name, rows] of sheets) for (let i = 0; i < Math.min(30, rows.length); i++) {
    const header = rows[i].map(normalize), mapping = {};
    for (const [key, choices] of Object.entries(aliases)) {
      const index = header.findIndex(value => choices.some(choice => normalize(choice) === value));
      if (index >= 0) mapping[key] = index;
    }
    if (["impr", "click", "cost"].every(key => key in mapping) && (!best || Object.keys(mapping).length > best.score)) {
      best = { name, rows, index: i, mapping, score: Object.keys(mapping).length };
    }
  }
  if (!best) throw new Error("노출수·클릭수·비용 열을 찾지 못했습니다.");
  const { name, rows, index, mapping } = best;
  const parsed = rows.slice(index + 1).map(row => {
    const get = key => row[mapping[key]] ?? "";
    const optional=key=>{const v=get(key);if(v==null||String(v).trim()==="")return null;const n=Number(String(v).replaceAll(",","").replace(/원$/,"").trim());if(!Number.isFinite(n)||n<0)throw new Error("광고 수치에 잘못된 값이 있어요.");return n;};
    const required=key=>{const v=optional(key);if(v==null)throw new Error("노출·클릭·비용의 빈칸을 채워주세요.");return v;};
    const dateValue=get("date"),date=typeof dateValue==="number"||/^\d{5}(\.0+)?$/.test(String(dateValue))?new Date((Number(dateValue)-25569)*86400000).toISOString().slice(0,10):String(dateValue||"").slice(0,10);
    return {platform:String(get('platform')||(mapping.conv14!==undefined||mapping.revenue14!==undefined?'coupang-search':'')),adType:String(get('adType')),bidType:String(get('bidType')),device:String(get('device')),sku:String(get('sku')),placement:String(get('placement')),brand:String(get('brand')),since:String(get('since')),until:String(get('until')), date,adId:String(get("adId")),accountId:String(get("accountId")),accountName:String(get("accountName")),currency:String(get("currency")||"KRW"),attributionWindow:String(get("attributionWindow")||((mapping.conv14!==undefined||mapping.revenue14!==undefined)?"클릭 후 14일":"")),conversionEventType:String(get("conversionEventType")),videoStarts:optional("videoStarts"),video3sViews:optional("video3sViews"),campaign: String(get("campaign") || "미분류"), group: String(get("group")), keyword: String(get("keyword")),
      impr: required("impr"), click: required("click"), cost: required("cost"),
      conv: optional(mapping.conv14!==undefined?"conv14":"conv"), revenue: optional(mapping.revenue14!==undefined?"revenue14":"revenue") };
  }).filter(row => row.impr || row.click || row.cost || row.conv || row.revenue);
  if (!parsed.length) throw new Error("분석할 광고 데이터 행이 없습니다.");
  return { sheet: name, rows: parsed };
}

function aggregate(rows) {
  const sum = key => rows.every(row => row[key] != null) ? rows.reduce((total, row) => total + (row[key] ?? 0), 0) : null;
  const result = Object.fromEntries(["impr", "click", "cost", "conv", "revenue"].map(key => [key, sum(key)]));
  result.ctr = result.impr > 0 && result.click != null ? result.click / result.impr * 100 : null;
  result.cpc = result.click > 0 && result.cost != null ? result.cost / result.click : null;
  result.cvr = result.click > 0 && result.conv != null ? result.conv / result.click * 100 : null;
  result.roas = result.cost > 0 && result.revenue != null ? result.revenue / result.cost * 100 : null;
  return result;
}
function analyze(rows) {
  const total = aggregate(rows), groups = new Map();
  for (const row of rows) groups.set(row.campaign, [...(groups.get(row.campaign) || []), row]);
  const campaigns = [...groups].map(([name, items]) => ({ name, ...aggregate(items) })).sort((a, b) => b.cost - a.cost).slice(0, 20);
  const enriched = rows.map(row => ({ ...row, ...aggregate([row]) }));
  const waste = enriched.filter(row => row.cost >= 1000 && row.click >= 20 && row.conv != null && (row.conv === 0 || (total.roas != null && row.roas != null && row.roas < total.roas * .5))).sort((a, b) => b.cost - a.cost).slice(0, 30);
  const winners = enriched.filter(row => row.cost > 0 && row.click >= 20 && row.conv >= 3 && row.revenue > 0 && row.roas != null).sort((a, b) => b.roas - a.roas || b.revenue - a.revenue).slice(0, 20);
  return { total, campaigns, waste, winners, rawRows: enriched, rowCount: rows.length };
}

function addTable(target, rows) {
  target.replaceChildren();
  if (!rows.length) {
    const row = target.insertRow(), cell = row.insertCell(); cell.colSpan = 5; cell.textContent = "해당 항목 없음";
  }
  for (const item of rows) {
    const row = target.insertRow();
    for (const value of [item.keyword || item.name || item.campaign, optionalMoney(item.cost), optionalInteger(item.click), item.conv == null ? "미제공" : item.conv.toFixed(1), optionalPercent(item.roas)]) {
      row.insertCell().textContent = value;
    }
  }
}
function render(source, sheet, result) {
  document.getElementById("source").textContent = `${source} · ${sheet === "API" ? "API 조회" : `${sheet} 탭`} · ${integer(result.rowCount)}행 · 규칙 기반 분석`;
  const metrics = [["광고비", optionalMoney(result.total.cost)], ["전환매출", optionalMoney(result.total.revenue)], ["ROAS", optionalPercent(result.total.roas)],
    ["CTR", optionalPercent(result.total.ctr)], ["CPC", optionalMoney(result.total.cpc)], ["전환수", result.total.conv == null ? "미제공" : result.total.conv.toFixed(1)]];
  const grid = document.getElementById("metrics"); grid.replaceChildren();
  for (const [label, value] of metrics) {
    const box = document.createElement("div"), title = document.createElement("span"), number = document.createElement("b");
    box.className = "metric"; title.textContent = label; number.textContent = value; box.append(title, number); grid.append(box);
  }
  const insights = document.getElementById("insights"); insights.replaceChildren();
  for (const value of [
    `총 광고비 ${optionalMoney(result.total.cost)}, 전환매출 ${optionalMoney(result.total.revenue)}, ROAS ${optionalPercent(result.total.roas)}입니다.`,
    result.total.conv == null ? "이 매체 응답에는 전환·매출 지표가 없어 낭비·확대 판단에서 제외했습니다." : `전환이 없거나 평균 ROAS 절반 미만인 고비용 검색어가 ${result.waste.length}개 탐지됐습니다.`,
    "점검 후보는 최소 클릭 20회, 확대 후보는 최소 구매 3건을 확인합니다. 목표 CPA·ROAS와 전환 지연을 확인한 뒤 테스트하세요."
  ]) { const item = document.createElement("li"); item.textContent = value; insights.append(item); }
  addTable(document.getElementById("campaigns"), result.campaigns);
  addTable(document.getElementById("waste"), result.waste);
  addTable(document.getElementById("winners"), result.winners);
  const chart = document.getElementById("spendChart"); chart.replaceChildren();
  const top = result.campaigns.slice(0, 6), maximum = Math.max(0, ...top.map(item => item.cost || 0));
  if (!top.length) chart.textContent = "표시할 캠페인이 없습니다.";
  for (const campaign of top) {
    const item = document.createElement("div"), name = document.createElement("span"), track = document.createElement("div"), bar = document.createElement("i"), amount = document.createElement("b");
    item.className = "spend-item"; name.className = "name"; name.textContent = campaign.name;
    name.title = campaign.name; track.className = "bar"; bar.style.width = `${maximum ? campaign.cost / maximum * 100 : 0}%`;
    track.append(bar); amount.textContent = optionalMoney(campaign.cost); item.append(name, track, amount); chart.append(item);
  }
  document.getElementById("results").hidden = false;
}

let latest, analysisGeneration = 0, historyGeneration = 0, saveGeneration = 0;
function resetAnalysis() {
  latest = null; viewedStored = false; document.getElementById("results").hidden = true;
  document.getElementById("download").disabled = true; document.getElementById("analyze").disabled = sourceType.value !== "excel" && !navigator.onLine; enableSave();
}
function analysisCurrent(context) {
  return context.generation === analysisGeneration && context.provider === sourceType.value
    && context.user === accountState.user && context.workspaceId === accountState.workspaceId
    && context.projectId === projectSelect.value && context.since === document.getElementById("since").value
    && context.until === document.getElementById("until").value && context.file === document.getElementById("file").files[0];
}
function apiRows(rows) {
  return rows.map(row => ({
    campaign: row.campaignName || row.campaignId || "미분류", group: row.adGroupName || "", keyword: row.adName || "",
    impr: row.impressions, click: row.clicks, cost: row.cost, conv: row.conversions, revenue: row.revenue
  }));
}
function localDate(date) {
  const year = date.getFullYear(), month = String(date.getMonth() + 1).padStart(2, "0"), day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function setDefaultPeriod() {
  const until = new Date(); until.setDate(until.getDate() - 1);
  const since = new Date(until); since.setDate(since.getDate() - 6);
  if (!document.getElementById("since").value) document.getElementById("since").value = localDate(since);
  if (!document.getElementById("until").value) document.getElementById("until").value = localDate(until);
}
for (const button of document.querySelectorAll("[data-period]")) button.addEventListener("click", () => {
  const days = Number(button.dataset.period), until = new Date(); until.setDate(until.getDate() - 1);
  const since = new Date(until); since.setDate(since.getDate() - days + 1);
  document.getElementById("since").value = localDate(since);
  document.getElementById("until").value = localDate(until);
  for (const item of document.querySelectorAll("[data-period]")) item.classList.toggle("selected", item === button);
  analysisGeneration++; resetAnalysis();
});
for (const id of ["since", "until"]) document.getElementById(id).addEventListener("change", () => {
  for (const button of document.querySelectorAll("[data-period]")) button.classList.remove("selected");
  analysisGeneration++; resetAnalysis();
});
sourceType.addEventListener("change", () => {
  analysisGeneration++;
  const excel = sourceType.value === "excel";
  excelSource.hidden = !excel; apiPeriod.hidden = excel;
  document.getElementById("analyze").textContent = excel ? "분석하기" : `${providerLabels[sourceType.value]} 불러와 분석`;
  document.getElementById("status").textContent = excel ? "파일을 선택해 주세요." : "로그인·프로젝트 선택·광고 API 연결 후 조회할 수 있습니다.";
  if (!excel) setDefaultPeriod();
  resetAnalysis();
});
excelPlatform.addEventListener("change",()=>{otherPlatform.closest("label").hidden=excelPlatform.value!=="other-ads";analysisGeneration++;resetAnalysis();});
otherPlatform.addEventListener("input",()=>{analysisGeneration++;resetAnalysis();});
document.getElementById("file").addEventListener("change", () => { analysisGeneration++; resetAnalysis(); });
apiPeriod.addEventListener("input", () => { analysisGeneration++; resetAnalysis(); });
document.getElementById("analyze").addEventListener("click", async () => {
  const file = document.getElementById("file").files[0], status = document.getElementById("status"), button = document.getElementById("analyze");
  resetAnalysis();
  const provider = sourceType.value;
  if (provider !== "excel" && !navigator.onLine) { status.textContent = "인터넷 연결을 확인한 뒤 같은 기간으로 다시 시도해 주세요."; return; }
  if (provider === "excel" && (!file || !/\.xlsx$/i.test(file.name) || file.size > 5 * 1024 * 1024)) { status.textContent = "5MB 이하의 .xlsx 파일을 선택해 주세요."; return; }
  if (provider !== "excel" && (!apiBase || !accountState.user || !accountState.workspaceId || !projectSelect.value)) {
    status.textContent = "로그인하고 저장할 프로젝트를 선택한 뒤 다시 시도해 주세요."; return;
  }
  const since = document.getElementById("since").value, until = document.getElementById("until").value;
  const days = since && until ? Math.round((new Date(`${until}T00:00:00Z`) - new Date(`${since}T00:00:00Z`)) / 86400000) + 1 : 0;
  if (provider !== "excel" && (days < 1 || days > 31)) { status.textContent = "조회 기간을 1~31일로 선택해 주세요."; return; }
  button.disabled = true; status.textContent = provider === "excel" ? "Excel 파일을 분석하고 있습니다." : `${providerLabels[provider]} 성과를 안전하게 불러오고 있습니다.`;
  const context = { generation: ++analysisGeneration, provider, user: accountState.user, workspaceId: accountState.workspaceId,
    projectId: projectSelect.value, since, until, file };
  const requestUser = context.user, requestWorkspace = context.workspaceId, requestProject = context.projectId;
  try {
    if (provider === "excel") {
      if(excelPlatform.value==="other-ads"&&!otherPlatform.value.trim())throw new Error("기타 매체명을 입력해주세요.");
      const { sheet, rows } = findTable(workbookSheets(await unzip(await file.arrayBuffer())));
      if (!analysisCurrent(context)) return;
      const analysis = analyze(rows);
      latest = { generatedAt: new Date().toISOString(), source: file.name, sheet, analysis, analysisMode: "규칙 기반", sourceType: "excel",adPlatform:excelPlatform.value==="search" ? null : excelPlatform.value,platformName:otherPlatform.value.trim() };
      render(file.name, sheet, analysis);
      status.textContent = `${integer(analysis.rowCount)}행 분석을 마쳤습니다. 결과는 이 브라우저에서만 볼 수 있습니다.`;
    } else {
      const response = await fetch(`${apiBase}/v1/workspaces/${encodeURIComponent(requestWorkspace)}/ad-report-runs`, {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await requestUser.getIdToken()}` },
        body: JSON.stringify({ projectId: requestProject, provider, since, until, idempotencyKey: crypto.randomUUID().replaceAll("-", "") })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error?.code || "REQUEST_FAILED");
      if (!analysisCurrent(context)) return;
      const analysis = analyze(apiRows(body.rows || []));
      latest = { generatedAt: new Date().toISOString(), source: providerLabels[provider], sheet: "API", analysis, analysisMode: "규칙 기반", sourceType: "api", provider, since, until };
      viewedStored = true; render(providerLabels[provider], "API", analysis);
      status.textContent = `${providerLabels[provider]}에서 ${integer(analysis.rowCount)}행을 불러와 분석하고 계정에 저장했습니다.`;
      try { await accountState.loadReports?.(); } catch { if (analysisCurrent(context)) saveStatus.textContent = "분석 결과는 저장됐으며 목록은 새로고침 후 확인할 수 있습니다."; }
    }
    document.getElementById("download").disabled = false;
    enableSave();
  } catch (error) { if (analysisCurrent(context)) status.textContent = `분석하지 못했습니다. (${error.message || "REQUEST_FAILED"})`; }
  finally { if (analysisCurrent(context)) button.disabled = false; }
});
document.getElementById("download").addEventListener("click", () => {
  if (!latest) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(latest, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = "weekly-ad-analysis.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
projectSelect.addEventListener("change", () => {
  analysisGeneration++; saveGeneration++; resetAnalysis(); accountState.reports = new Map();
  historySelect.replaceChildren(new Option(projectSelect.value ? "저장된 결과 불러오는 중" : "프로젝트 선택 후 결과 조회", ""));
  historySelect.disabled = true;
  if (!navigator.onLine) { saveStatus.textContent = "오프라인에서는 저장 결과를 불러올 수 없습니다. Excel 로컬 분석은 계속 사용할 수 있습니다."; return; }
  const expectedHistoryGeneration = historyGeneration + 1, user = accountState.user, workspaceId = accountState.workspaceId, projectId = projectSelect.value;
  accountState.loadReports?.().catch(() => {
    if (expectedHistoryGeneration === historyGeneration && user === accountState.user && workspaceId === accountState.workspaceId && projectId === projectSelect.value)
      historySelect.replaceChildren(new Option("저장된 결과를 불러오지 못했습니다.", ""));
  });
});
historySelect.addEventListener("change", () => {
  const report = accountState.reports?.get(historySelect.value);
  if (!report) return;
  viewedStored = true;
  const api = report.sourceType === "api";
  const analysis = api ? analyze(apiRows(report.adPerformance?.rows || [])) : report.analysis;
  const source = api ? (providerLabels[report.provider] || report.provider || "광고 API") : report.sourceName;
  latest = { generatedAt: new Date().toISOString(), source, sheet: api ? "API" : report.sheet, analysis, analysisMode: report.analysisMode || "규칙 기반", sourceType: api ? "api" : "excel" };
  render(source, api ? "API" : report.sheet, analysis);
  document.getElementById("download").disabled = false;
  document.getElementById("status").textContent = "내 계정에 저장된 결과를 불러왔습니다.";
  enableSave();
});
saveButton.addEventListener("click", async () => {
  if (saveButton.disabled || !latest) return;
  const context = { generation: ++saveGeneration, user: accountState.user, workspaceId: accountState.workspaceId, projectId: projectSelect.value, result: latest };
  const user = context.user, workspaceId = context.workspaceId, selectedProject = context.projectId;
  saveButton.disabled = true; saveStatus.textContent = "결과를 계정에 저장하고 있습니다.";
  try {
    const response = await fetch(`${apiBase}/v1/workspaces/${encodeURIComponent(workspaceId)}/weekly-ad-reports`, {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ projectId: selectedProject, sourceName: context.result.source, sheet: context.result.sheet,
        analysis: context.result.analysis,...(context.result.adPlatform?{adPlatform:context.result.adPlatform,platformName:context.result.platformName}:{}), idempotencyKey: crypto.randomUUID().replaceAll("-", "") })
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error?.code || "REQUEST_FAILED");
    }
    if (context.generation !== saveGeneration || user !== accountState.user || workspaceId !== accountState.workspaceId || selectedProject !== projectSelect.value || context.result !== latest) return;
    viewedStored = true;
    saveStatus.textContent = "내 계정에 결과를 저장했습니다.";
    try { await accountState.loadReports?.(); }
    catch { if (context.generation === saveGeneration) saveStatus.textContent = "결과를 저장했습니다. 목록은 새로고침 후 확인해 주세요."; }
  } catch (error) { if (context.generation === saveGeneration && user === accountState.user && workspaceId === accountState.workspaceId && selectedProject === projectSelect.value && context.result === latest) saveStatus.textContent = `저장하지 못했습니다. (${error.message})`; }
  finally { if (context.generation === saveGeneration) enableSave(); }
});

async function initAccount() {
  if (!new Set(["localhost", "127.0.0.1", "autoworks-c9a6a.web.app", "autoworks-c9a6a.firebaseapp.com", "autoworks.kr", "www.autoworks.kr"]).has(location.hostname)) return;
  const [{ initializeApp }, { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged },
    { getFirestore, collection, query, where, orderBy, limit, getDocs }] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js")
    ]);
  const app = initializeApp({ apiKey: "AIzaSyC4j2aelRB3uEyGmZJbvW0OGNL5-Oi2uvA", authDomain: "autoworks-c9a6a.firebaseapp.com",
    projectId: "autoworks-c9a6a", appId: "1:823085494995:web:3be4bdd40fe0519bc59a26" });
  const auth = getAuth(app), database = getFirestore(app);
  accountState.loadReports = async () => {
    const currentHistoryGeneration = ++historyGeneration;
    const projectId = projectSelect.value;
    if (!navigator.onLine || !accountState.workspaceId || !projectId) return;
    const workspaceId = accountState.workspaceId, user = accountState.user;
    const snapshot = await getDocs(query(collection(database, "workspaces", workspaceId, "reports"), orderBy("createdAt", "desc"), limit(100)));
    if (currentHistoryGeneration !== historyGeneration || workspaceId !== accountState.workspaceId || user !== accountState.user || projectId !== projectSelect.value) return;
    accountState.reports = new Map(snapshot.docs.filter(item => { const report = item.data(); return report.tool === "weekly-ad" && report.projectId === projectId; }).map(item => [item.id, item.data()]));
    historySelect.replaceChildren(new Option(accountState.reports.size ? "저장된 결과 선택" : "저장된 주간 광고 결과 없음", ""));
    for (const [id, report] of accountState.reports) {
      const source = report.sourceType === "api" ? (providerLabels[report.provider] || "광고 API") : (report.sourceName || "Excel");
      historySelect.add(new Option(`${source} · ${report.summary}`, id));
    }
    historySelect.disabled = accountState.reports.size === 0;
  };
  loginButton.addEventListener("click", async () => {
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch { saveStatus.textContent = "Google 로그인에 실패했습니다."; }
  });
  let generation = 0;
  async function renderAccount(user) {
    const current = ++generation;
    analysisGeneration++; historyGeneration++; saveGeneration++;
    accountState.user = user; accountState.workspaceId = null;
    latest = null; viewedStored = false; document.getElementById("results").hidden = true;
    document.getElementById("download").disabled = true;
    saveStatus.textContent = user ? "프로젝트를 확인하고 있습니다." : (apiBase ? "로그인하고 프로젝트를 선택해 주세요." : "서버 연결 전에는 결과를 계정에 저장할 수 없습니다.");
    loginButton.hidden = Boolean(user); projectSelect.disabled = true; historySelect.disabled = true; accountState.reports = new Map();
    projectSelect.replaceChildren(new Option(user ? "프로젝트 불러오는 중" : "로그인 후 프로젝트 선택", "")); enableSave();
    historySelect.replaceChildren(new Option(user ? "저장된 결과 불러오는 중" : "로그인 후 결과 조회", ""));
    if (!user) return;
    try {
      const workspaces = await getDocs(query(collection(database, "workspaces"), where("ownerUid", "==", user.uid), limit(1)));
      if (current !== generation) return;
      if (workspaces.empty) { saveStatus.textContent = "먼저 홈에서 프로젝트를 만들어 주세요."; return; }
      accountState.workspaceId = workspaces.docs[0].id;
      const projects = await getDocs(collection(database, "workspaces", accountState.workspaceId, "projects"));
      if (current !== generation) return;
      projectSelect.replaceChildren(new Option("저장할 프로젝트 선택", ""));
      for (const project of projects.docs) projectSelect.add(new Option(project.data().name || "프로젝트", project.id));
      projectSelect.disabled = false; enableSave();
      await accountState.loadReports();
      saveStatus.textContent = apiBase ? "분석 결과를 프로젝트에 저장할 수 있습니다." : "서버 연결 전에는 결과를 계정에 저장할 수 없습니다.";
    } catch { if (current === generation) saveStatus.textContent = "프로젝트를 불러오지 못했습니다."; }
  }
  onAuthStateChanged(auth, renderAccount);
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return;
    generation++; analysisGeneration++; historyGeneration++; saveGeneration++;
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) renderAccount(auth.currentUser);
  });
  window.addEventListener("offline", () => {
    analysisGeneration++; historyGeneration++; saveGeneration++;
    document.getElementById("analyze").disabled = sourceType.value !== "excel";
    historySelect.disabled = true; enableSave();
    saveStatus.textContent = "인터넷 연결이 끊겼습니다. Excel 로컬 분석만 계속 사용할 수 있습니다.";
  });
  window.addEventListener("online", () => {
    document.getElementById("analyze").disabled = false; enableSave();
    saveStatus.textContent = "인터넷 연결이 복구되었습니다. 광고 API 조회와 결과 저장을 다시 사용할 수 있습니다.";
    if (accountState.user && accountState.workspaceId && projectSelect.value) accountState.loadReports().catch(() => { saveStatus.textContent = "연결은 복구됐지만 저장 결과를 불러오지 못했습니다."; });
  });
}
sourceType.dispatchEvent(new Event("change"));
initAccount().catch(() => { saveStatus.textContent = "계정 연결 화면을 준비하지 못했습니다."; });


const requestedAdProvider=new URLSearchParams(location.search).get("provider");if(Object.hasOwn(providerLabels,requestedAdProvider)){sourceType.value=requestedAdProvider;sourceType.dispatchEvent(new Event("change"));}
