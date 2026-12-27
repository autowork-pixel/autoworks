import {analysisWindow} from './analysis-period.js?v=20261227-periods';
import {mountCreativeVideo} from './creative-video.js?v=20261218-order';
import {subscriptionPurchaseState} from './billing-state.js?v=20261217-ready';
import {currentMemberReports} from './member-report-tools.js?v=20261215-operator';
import { previousAdSources } from "./report-comparison.js?v=20261208-depth2";
import { analysisChoices, analysisGroups, analysisProject, buildAnalysisJob, latestAnalysisSources } from "./analysis-plan.js?v=20261218-order";
import { brandSearchScope } from "./report-keywords.js?v=20261206";
import { customerReportDocument } from "./report-document.js?v=20261218-service-fixes";

export function createAnalysisWorkspace({ root, context, current, apiBase, sdk, db, onReportsChanged, saveDeliveryPreferences, assets=()=>[], loadAssetFile }) {
  let generation = 0, abort, creativeEditor, pendingAssetPath="", pendingSourceKey="";
  const node = (tag, text = "") => { const item = document.createElement(tag); item.textContent = text; return item; };
  function reset() { creativeEditor?.destroy();creativeEditor=null; generation++; abort?.abort(); root.replaceChildren(); }
  async function load({ profile, projects, reports }, captured = context()) {
    reset(); const active = generation, valid = () => active === generation && current(captured);
    if (!captured.user || !captured.workspaceId || !profile?.brandName) return;
    abort = new AbortController(); const signal = abort.signal;
    let project = analysisProject(projects, profile), projectCreation, resultHtml = "", busy = false, remainingRuns=null, paidAccess=false;
    const path = suffix => `${apiBase}/v1/workspaces/${encodeURIComponent(captured.workspaceId)}/${suffix}`;
    async function request(suffix, body) {
      if (!valid()) throw new Error("로그인 상태가 변경됐습니다.");
      const token = await captured.user.getIdToken();
      if (!valid()) throw new Error("로그인 상태가 변경됐습니다.");
      const response = await fetch(path(suffix), { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(/(?:runs|creative-trend-plan)$/.test(suffix)?{...body,periodDays:Number(period.value)}:body) : undefined, signal });
      if (!response.ok) { const error = await response.json().catch(() => ({})); throw Object.assign(new Error(error.error?.message || "분석을 완료하지 못했습니다."), { code: error.error?.code }); }
      return response;
    }
    const form = node("form"); form.className = "card web-analysis-form";
    form.append(node("h3", "1. 분석할 항목 선택"));
    const settings = node("div"); settings.className = "analysis-settings";
    const field = (title, control) => { const label = node("label", title); label.append(control); settings.append(label); return control; };
    const keyword = field("네이버 노출·공개 광고 점검 검색어", node("select")); brandSearchScope(profile).forEach(word => keyword.append(new Option(word, word)));
    const since = document.createElement("input"); since.type="hidden";
    const until = document.createElement("input"); until.type="hidden";
    const period=field("전체 분석 기간",node("select"));for(const days of [3,7,30])period.append(new Option("최근 "+days+"일",String(days)));period.value="7";
    const periodNote=node("p");const updatePeriod=()=>{const w=analysisWindow(Number(period.value));since.value=w.since;until.value=w.until;periodNote.textContent=w.since+" ~ "+w.until+" · 한국시간 어제까지 · 모든 항목에 적용";};period.onchange=updatePeriod;updatePeriod();
    const targetRoas = field("목표 ROAS (%) · 선택", node("input")); targetRoas.type="number";targetRoas.min="0.1";targetRoas.max="100000";targetRoas.step="any";targetRoas.placeholder="예: 200";
    const targetCpa=field("목표 구매당 비용 (원) · 선택",node("input"));targetCpa.type="number";targetCpa.min="1";targetCpa.max="10000000000";targetCpa.placeholder="예: 15000";
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
    const end = new Date(today + "T00:00:00Z"); end.setUTCDate(end.getUTCDate()-1); until.value = end.toISOString().slice(0,10);
    end.setUTCDate(end.getUTCDate()-6); since.value = end.toISOString().slice(0,10);
    const keywordFields=node("div"),adFields=node("div"),adDates=node("div"),adOptions=node("details");keywordFields.className=adDates.className="analysis-settings";
    keywordFields.append(keyword.closest("label"));keywordFields.append(node("p","이 검색어는 네이버 노출·공개 광고 점검에 사용합니다. 트렌드 영상과 협업 후보는 등록한 업종("+profile.industry+")을 기준으로 찾습니다."));
    adDates.append(since,until);adOptions.append(node("summary","광고 목표 설정 · 선택"),targetRoas.closest("label"),targetCpa.closest("label"));adFields.append(adDates,adOptions);
    settings.className="analysis-conditions";settings.append(node("h3","2. 분석 조건"),period.closest("label"),periodNote,keywordFields,adFields);settings.hidden=true;
    const choices = node("fieldset"), legend = node("legend", "필요한 항목을 여러 개 선택할 수 있어요"); choices.className = "analysis-choices"; choices.append(legend);
    const controls = new Map();
    const groupNodes=new Map();
    for(const group of analysisGroups){const box=node("fieldset"),title=node("legend",group.number+" "+group.title);box.className="analysis-group";box.append(title,node("p",group.copy));choices.append(box);groupNodes.set(group.id,box);}
    for (const choice of analysisChoices) {
      const label = node("label"), check = node("input"), hint = node("small", "연결 확인 중"); check.type = "checkbox"; check.value = choice.id; check.disabled = true;
      label.append(check, node("strong", choice.title), hint); (groupNodes.get(choice.section||choice.id)||choices).append(label); controls.set(choice.id, { check, hint, ...choice });
    }
    const submit = node("button", "선택한 항목 분석하기"), saved = node("button", "저장된 최신 결과 보기"); submit.type = "submit"; submit.className = "primary"; submit.disabled = true; saved.type = "button";
    const status = node("p", "연결 상태를 확인하고 있어요."); status.setAttribute("role", "status");
    const progress = node("ol"); progress.className = "analysis-progress";
    const cost=node("p","새로 수집할 항목을 선택해주세요. 저장된 결과 열람은 실행량을 차감하지 않습니다.");cost.className="analysis-cost";
    const connect=node("button","내 광고 계정 연결하기");connect.type="button";connect.dataset.open="connections";
    const actions=node("div");actions.className="analysis-actions";actions.append(submit,connect);
    const updateCost=()=>{const count=[...controls.values()].filter(item=>item.check.checked&&!item.check.disabled).length;cost.textContent=count?`선택한 새 수집 ${count}개 · 공통 실행 최대 ${count}회 차감 예정${remainingRuns===null?" · 남은 실행량 확인 필요":" · 현재 남은 실행 "+remainingRuns+"회"}. 24시간 이내 같은 조건의 성공 결과는 재사용하며 차감하지 않습니다.`:"새로 수집할 항목을 선택해주세요. 저장된 결과 열람은 실행량을 차감하지 않습니다.";};
    form.append(choices, settings, cost, actions, status, node("small", "새 수집은 구독과 사용량 한도 내에서 실행됩니다. 항목별 수집 기간과 출처는 결과에 표시합니다."), progress);
    const output = node("section"); output.className = "analysis-output"; output.hidden = true;
    const toolbar = node("div"); toolbar.className = "analysis-result-toolbar"; toolbar.append(node("h2", "분석 결과"));
    const htmlButton = node("button", "HTML 다운로드"); htmlButton.type = "button";
    const frame = node("iframe"); frame.title = "브랜드 분석 결과"; frame.sandbox = "allow-scripts allow-modals"; frame.referrerPolicy = "no-referrer";
    toolbar.append(htmlButton); output.append(toolbar, frame); const savedActions=node("div");savedActions.className="analysis-saved-actions";savedActions.append(node("span","새 수집 없이 이전 결과를 확인하려면"),saved);const creativeRoot=node("section");creativeRoot.className="creative-analysis-workspace";root.append(savedActions,form,creativeRoot,output);
    const updateConditions=()=>{const picked=[...controls.values()].filter(item=>item.check.checked);const ads=picked.some(item=>["meta","google","naver"].includes(item.id));const keywordNeeded=picked.some(item=>["seo","adtrends","references","influencers","instagram-creators","x-creators"].includes(item.id));
      settings.hidden=false;keywordFields.hidden=!keywordNeeded;adFields.hidden=!ads;keyword.disabled=!keywordNeeded;for(const input of [since,until,targetRoas,targetCpa])input.disabled=!ads;
      connect.hidden=![...controls.values()].some(item=>["meta","google","naver"].includes(item.id)&&item.available===false);
    };
    htmlButton.onclick = () => { if (!resultHtml || !valid()) return; const url = URL.createObjectURL(new Blob([resultHtml], { type: "text/html;charset=utf-8" })), link = node("a"); link.href = url; link.download = `${profile.brandName}-분석결과.html`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };

    const sections = () => withProduction([...new Set([...controls.values()].filter(item => item.check.checked).map(item => item.section || item.id))]);
    const withProduction = selected => selected.filter(id=>!["production","references","mentions"].includes(id));
    async function render(ids, selected) {
      const comparisonReportIds=previousAdSources(reports,ids,project.id);
      const response = await request("detailed-report", { projectId: project.id, periodDays:Number(period.value), until:until.value, reportIds: ids, sections: withProduction(selected), ...(selected.some(id=>["display","search"].includes(id))&&targetRoas.value.trim() ? {targetRoas:Number(targetRoas.value)} : {}),...(selected.some(id=>["display","search"].includes(id))&&targetCpa.value.trim()?{targetCpa:Number(targetCpa.value)}:{}),...(comparisonReportIds.length?{comparisonReportIds}:{}) });
      const html = await response.text(); if (!valid()) return;
      resultHtml = customerReportDocument(html,{web:true,printable:false}); frame.srcdoc = resultHtml; output.hidden = false;
      output.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    async function ensureProject() {
      if(project)return project;
      if(!projectCreation)projectCreation=(async()=>{const value=await (await request("projects",{name:profile.brandName+" 분석",brandName:profile.brandName,keywords:profile.subKeywords||[]})).json();if(!valid())throw Error("로그인 상태가 변경됐습니다.");project={id:value.projectId||value.id,brandName:profile.brandName};if(!project.id)throw Error("브랜드 프로젝트를 준비하지 못했습니다.");projects.push(project);return project;})().finally(()=>{projectCreation=null;});
      return projectCreation;
    }
    async function refreshReports() {
      const result = await sdk.getDocs(sdk.query(sdk.collection(db,"workspaces",captured.workspaceId,"reports"),sdk.orderBy("createdAt","desc"),sdk.limit(50)));
      if (!valid()) return [];
      reports = currentMemberReports(result.docs.map(doc => ({ id: doc.id, ...doc.data() }))); onReportsChanged?.(reports,captured); return reports;
    }
    saved.onclick = async () => {
      if (busy || !valid()) return; busy = true; period.disabled=true; saved.disabled = submit.disabled = true;
      output.hidden=true;resultHtml="";
      try {
        if (!project) throw new Error("아직 저장된 분석이 없습니다. 연결할 항목을 확인하고 첫 분석을 실행해주세요.");
        await refreshReports();if(!valid())return;
        const selected = sections().length ? sections() : withProduction(analysisChoices.map(item => item.section || item.id));
        if(reports.some(row=>row.projectId===project.id&&row.adImport&&row.status==="ready"))selected.push("display");
        const ids = latestAnalysisSources(reports, project.id, selected);
        if (!ids.length) throw new Error("선택한 항목에 저장된 결과가 없습니다. 새 분석을 실행해주세요.");
        await render(ids, selected); if (valid()) status.textContent = "저장된 최신 원본으로 분석했습니다. 새로 수집한 결과와 구분해 각 탭의 수집 날짜를 확인해주세요.";
      } catch(error) { if (valid()) status.textContent = error.message; }
      finally { if (valid()) { busy = false; period.disabled=false; saved.disabled = false; submit.disabled = ![...controls.values()].some(item=>item.check.checked && !item.check.disabled); } }
    };
    const pause = ms => new Promise((resolve,reject) => { const done=()=>{signal.removeEventListener("abort",stop);resolve();}, timer=setTimeout(done,ms);function stop(){clearTimeout(timer);reject(new Error("분석 상태 확인을 중단했습니다."));} signal.addEventListener("abort",stop,{once:true}); });
    async function awaitRun(job, result, entry) {
      if (!job.queued) return result;
      const deadline = Date.now() + 10 * 60 * 1000;
      while (!new Set(["succeeded","failed","canceled"]).has(result.status)) {
        if (!valid()) throw new Error("로그인 상태가 변경됐습니다.");
        if (Date.now() > deadline) throw new Error("서버 수집이 진행 중입니다. 잠시 후 저장된 최신 결과 보기를 눌러주세요.");
        entry.textContent = "브랜드·SKU 검색량 · 수집 중";
        await pause(3000); result = await (await request(`brand-search-runs/${encodeURIComponent(result.runId)}?projectId=${encodeURIComponent(project.id)}`)).json();
      }
      return result;
    }
    form.onsubmit = async event => {
      event.preventDefault(); if (busy || !valid()) return;
      const selected = [...controls.values()].filter(item=>item.check.checked && !item.check.disabled);
      if(remainingRuns!==null&&selected.length>remainingRuns){status.textContent="남은 실행량보다 선택한 항목이 많습니다. 항목을 줄이거나 저장된 결과를 확인해주세요.";return;}
      if (!selected.length) { status.textContent="연결된 분석 항목을 선택해주세요."; return; }
      const days = (Date.parse(until.value)-Date.parse(since.value))/86400000+1;
      if (selected.some(item=>["meta","google","naver"].includes(item.id)) && (!Number.isFinite(days)||![3,7,30].includes(days)||until.value>=today)) { status.textContent="집계 기간은 어제까지 최근 3일·7일·30일 중 선택해주세요."; return; }
      busy = true; period.disabled=true; submit.disabled = saved.disabled = true; settings.querySelectorAll("input,select").forEach(item=>item.disabled=true); controls.forEach(item=>item.check.disabled=true); progress.replaceChildren();
      output.hidden=true;resultHtml="";
      status.textContent="선택한 항목을 분석하고 있어요. 완료된 항목부터 결과를 준비합니다.";
      const ids = [], selectedSections = [...new Set(selected.map(item=>item.section||item.id))];
      try {
        await ensureProject();
        for (const choice of selected) {
          if (!valid()) break;
          const entry = node("li", choice.title+" · 시작"); progress.append(entry);
          try {
            const job = buildAnalysisJob(choice.id, { profile, projectId: project.id, keyword: keyword.value, since: since.value, until: until.value, periodDays:Number(period.value), idempotencyKey: crypto.randomUUID() });
            const result = await awaitRun(job, await (await request(job.path,job.body)).json(), entry);
            if (!valid()) break;
            if (result.status !== "succeeded") throw new Error("완료되지 않았습니다. 저장된 실행 이력을 확인해주세요.");
            const id = result.reportId || result.resultReportId || result.runId;
            if (id) ids.push(id); entry.textContent = choice.title+" · 완료";
          } catch(error) { if(valid())entry.textContent=choice.title+" · "+error.message; if(["SUBSCRIPTION_REQUIRED","USAGE_LIMIT_EXCEEDED","EXTERNAL_WORK_LIMIT","AUTH_REQUIRED"].includes(error.code))throw error; }
        }
        if (valid() && ids.length) { await render(ids,selectedSections); await refreshReports(); status.textContent=`${ids.length}개 분석이 완료됐습니다. 완료되지 않은 항목은 위 진행 내역에서 확인할 수 있어요.`; }
        else if(valid())status.textContent="완료된 분석이 없습니다. 연결 상태와 항목별 안내를 확인해주세요.";
      } catch(error) {
        if(valid()) {
          if(ids.length) {
            try { await render(ids,selectedSections);await refreshReports(); }
            catch { if(valid())status.textContent="완료된 원본은 저장됐지만 결과 화면을 열지 못했습니다. 저장된 최신 결과 보기에서 다시 확인해주세요.";return; }
          }
          if(valid())status.textContent=(ids.length?`${ids.length}개 분석 완료 · `:"")+error.message;
        }
      }
      finally { if(valid()){window.dispatchEvent(new CustomEvent("autoworks-usage-refresh"));busy=false;saved.disabled=false;settings.querySelectorAll("input,select").forEach(item=>item.disabled=false);controls.forEach(item=>item.check.disabled=!item.available);updateConditions();submit.disabled=![...controls.values()].some(item=>item.available&&item.check.checked);} }
    };
    choices.onchange = () => { if (!busy){submit.disabled = ![...controls.values()].some(item=>item.available&&item.check.checked);updateCost();updateConditions();} };
    try{const month=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit'}).format(new Date());const [usage,plan]=await Promise.all([sdk.getDoc(sdk.doc(db,'workspaces',captured.workspaceId,'usage',month)),sdk.getDoc(sdk.doc(db,'workspaces',captured.workspaceId,'subscriptions','current'))]);if(!valid())return;const data=usage.exists()?usage.data():{};paidAccess=plan.exists()&&subscriptionPurchaseState(plan.data()).reason==="current";const limit=paidAccess?plan.data().runLimit:30;const used=data.runs??0,reserved=data.runsReserved??0;if([limit,used,reserved].every(n=>Number.isSafeInteger(n)&&n>=0))remainingRuns=Math.max(0,limit-used-reserved);}catch{}
    const providers = [...new Set([...analysisChoices.flatMap(item=>item.providers),"apify","youtube","openai"])], connected = {};
    await Promise.allSettled(providers.map(async provider => { try { connected[provider]=(await (await request(`provider-credentials/${provider}`)).json()).status==="active"; } catch { connected[provider]=false; } }));
    if (!valid()) return;
    controls.forEach(item => {
      const required = item.providers;
      item.available=item.id==="mentions"?Boolean(connected.youtube||connected.apify||connected["naver-api-hub"]||connected["naver-search"]):Boolean(required && required.every(provider=>connected[provider])); if(!paidAccess&&item.id!=="trends")item.available=false; item.check.disabled=!item.available; item.check.checked=false;
      const privateAccount=required.some(provider=>['meta-ads','google-ads','naver-searchad'].includes(provider));
      item.hint.textContent=!paidAccess&&item.id!=="trends"?"멤버십 이용 기간 확인 필요":item.available?(privateAccount?'내 광고 계정 연결됨':'오토웍스 제공'):(privateAccount?'내 광고 계정 연결 필요':'공통 데이터 연결 준비 중 · 운영자 확인 필요');
    });
    if(paidAccess&&connected.openai){
      creativeEditor=mountCreativeVideo({root:creativeRoot,projects,reports:()=>reports,request,valid,brandName:profile.brandName,assets,loadAssetFile,initialAssetPath:pendingAssetPath,ensureProject,onSaved:refreshReports});
      if(pendingSourceKey)creativeEditor.selectAsset(pendingAssetPath,pendingSourceKey);pendingAssetPath="";pendingSourceKey="";
    }else{creativeRoot.append(node("h3","04 자료실 원본 분석·소재 추천"),node("p",!paidAccess?"소재 추천은 멤버십 이용 기간에 실행할 수 있습니다.":"소재 AI 연결을 준비 중입니다. 운영자에게 문의해주세요."));}
    submit.disabled=true; updateCost();updateConditions(); status.textContent="선택한 항목만 새로 분석합니다.";
  }
  return { load, reset, openCreative(assetPath="",sourceKey=""){pendingAssetPath=assetPath;pendingSourceKey=sourceKey;if(creativeEditor){creativeEditor.selectAsset(assetPath,sourceKey);pendingAssetPath="";pendingSourceKey="";}} };
}
