import {prepareExternalWork} from './external-work-budget.mjs';
import { providerCredentialRef } from "./operator-credentials.mjs";
import {loadRecommendationHistory,recommendationHistoryQuery,historySnapshot,excludeRecommended,recommendedAccounts} from './recommendation-history.mjs';
import { assertBrandKeywordScope, explicitKeywordScope, inKeywordScope, parseReportProfile } from "./report-keyword-policy.mjs";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { ApiError, privateIdempotencyId, requestDigest } from "./domain.mjs";
import { createRunRepository } from "./run-repository.mjs";
import { reserveUsageCapacity } from "./usage-policy.mjs";
import { assertUsableSubscription, resolveBrandSearchPlan } from "./subscription-policy.mjs";
import { assertAutomationAllowed } from "./automation-control-policy.mjs";
import { PAID_PLANS } from "./plan-catalog.mjs";
import { weeklyAdReportDigest } from "./weekly-ad-report.mjs";
import { collabYouTubeDigest } from "./collab-youtube.mjs";
import { collabInstagramDigest } from "./collab-instagram.mjs";
import { contentReferenceDigest } from "./content-reference.mjs";
import { influencerCandidateDigest } from "./influencer-candidate.mjs";
import { aiBlogDigest } from "./ai-blog.mjs";
import { naverVisibilityDigest } from "./naver-search-visibility.mjs";
import { contentPackDigest } from "./content-pack.mjs";
import { adReportDigest } from "./ad-report.mjs";

if (!getApps().length) initializeApp();
export const database = getFirestore();
export const serverTimestamp = () => FieldValue.serverTimestamp();
export const runLifecycleRepository = createRunRepository({ database, serverTimestamp });
export const tokenIssuer = getAuth();

function usagePeriod(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit" })
    .format(now)
    .slice(0, 7);
}

// Signature, issuer, audience and expiry are verified locally on every request.
// Revocation lookup is intentionally omitted here: passing `true` additionally
// calls Firebase Auth's user API and makes every customer request depend on the
// runtime service account having broad user-read IAM. Short-lived ID tokens and
// the workspace owner check remain the request authorization boundary.
export const verifyIdToken = token => tokenIssuer.verifyIdToken(token);

export const repository = {
  async loadDetailedReportSources({ workspaceId, uid, projectId, reportIds }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const [owner, project, profile] = await Promise.all([workspace.get(), workspace.collection("projects").doc(projectId).get(), workspace.collection("reportProfiles").doc("current").get()]);
    if (!owner.exists || owner.data().ownerUid !== uid) throw new ApiError("AUTH_REQUIRED","워크스페이스 권한을 확인할 수 없습니다.",403);
    if (!project.exists) throw new ApiError("INVALID_INPUT","프로젝트를 찾을 수 없습니다.",404);
    const documents = await Promise.all(reportIds.map(id=>workspace.collection("reports").doc(id).get()));
    if (documents.some(doc=>!doc.exists || doc.data().projectId!==projectId || doc.data().status!=="ready")) throw new ApiError("INVALID_INPUT","선택한 프로젝트의 완료 결과만 사용할 수 있습니다.",403);
    const reports=[];
    for (const document of documents) {
      const report=document.data();
      if (report.analysis?.rawChunkCount) {
        const chunks=await document.ref.collection("rawRows").orderBy("index").get();
        if (chunks.size!==report.analysis.rawChunkCount) throw new ApiError("INVALID_INPUT","상세 원본 일부가 누락됐습니다.",409);
        report.analysis.rawRows=chunks.docs.flatMap(chunk=>chunk.data().rows);
      }
      if (report.adPerformance?.searchTerms?.chunkCount) {
        const count=report.adPerformance.searchTerms.chunkCount;
        if(!Number.isInteger(count)||count<1||count>100)throw new ApiError('INVALID_INPUT','검색어 원본 개수를 확인할 수 없습니다.',409);
        const chunks=await document.ref.collection('searchTerms').orderBy('index').get();
        if(chunks.size!==count||chunks.docs.some((doc,index)=>doc.data().index!==index||!Array.isArray(doc.data().rows)))throw new ApiError('INVALID_INPUT','검색어 원본 일부가 누락됐습니다.',409);
        report.adPerformance.searchTerms.rows=chunks.docs.flatMap(doc=>doc.data().rows);
        if(report.adPerformance.searchTerms.rows.length!==report.adPerformance.searchTerms.rowCount)throw new ApiError('INVALID_INPUT','검색어 원본 행이 누락됐습니다.',409);
      }
      if(report.adPerformance?.keywordStats?.chunkCount){
        const source=report.adPerformance.keywordStats,count=source.chunkCount;
        if(!Number.isInteger(count)||count<1||count>200)throw new ApiError('INVALID_INPUT','키워드 원본 개수를 확인할 수 없습니다.',409);
        const chunks=await document.ref.collection('keywordStats').orderBy('index').get();
        if(chunks.size!==count||chunks.docs.some((doc,index)=>doc.data().index!==index||!Array.isArray(doc.data().rows)))throw new ApiError('INVALID_INPUT','키워드 원본 일부가 누락됐습니다.',409);
        const all=chunks.docs.flatMap(doc=>doc.data().rows);source.rows=all.filter(r=>!r.previous).map(({previous,...row})=>row);source.previousRows=all.filter(r=>r.previous).map(({previous,...row})=>row);
        if(source.rows.length!==source.rowCount||source.previousRows.length!==source.previousRowCount)throw new ApiError('INVALID_INPUT','키워드 원본 행이 누락됐습니다.',409);
      }
      reports.push({...report,sourceReportId:document.id});
    }
    return {project:project.data(),reports,profile:parseReportProfile(profile)};
  },
  listBrandSearchRuns: input => runLifecycleRepository.listBrandSearchRuns(input),
  cancelBrandSearchRun: input => runLifecycleRepository.cancelBrandSearchRun(input),
  getBrandSearchRun: input => runLifecycleRepository.getBrandSearchRun(input),
  getBrandSearchReport: input => runLifecycleRepository.getBrandSearchReport(input),

  async createProject({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const subscription = workspace.collection("subscriptions").doc("current");
    const projects = workspace.collection("projects");
    return database.runTransaction(async transaction => {
      const [workspaceSnapshot, subscriptionSnapshot] = await Promise.all([
        transaction.get(workspace), transaction.get(subscription)
      ]);
      if (!workspaceSnapshot.exists || workspaceSnapshot.data().ownerUid !== uid) {
        throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      }
      const plan = resolveBrandSearchPlan(subscriptionSnapshot.exists ? subscriptionSnapshot.data() : null);
      const existing = await transaction.get(projects.limit(plan.projectLimit));
      if (existing.size >= plan.projectLimit) {
        throw new ApiError("PROJECT_LIMIT_EXCEEDED", `이 요금제는 프로젝트를 ${plan.projectLimit}개까지 만들 수 있습니다.`, 409);
      }
      const project = projects.doc();
      const timestamp = FieldValue.serverTimestamp();
      transaction.create(project, { ...input, createdAt: timestamp, updatedAt: timestamp });
      return { projectId: project.id, projectLimit: plan.projectLimit };
    });
  },

  async saveWeeklyAdReport({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const project = workspace.collection("projects").doc(input.projectId);
    const subscription = workspace.collection("subscriptions").doc("current");
    const access = workspace.collection("serverControls").doc("access");
    const control = database.doc("systemControls/automation");
    const usage = workspace.collection("usage").doc(usagePeriod());
    const idempotency = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = weeklyAdReportDigest(input);
    return database.runTransaction(async transaction => {
      const [workspaceSnapshot, projectSnapshot, subscriptionSnapshot, accessSnapshot, controlSnapshot, usageSnapshot, requestSnapshot] =
        await Promise.all([workspace, project, subscription, access, control, usage, idempotency].map(ref => transaction.get(ref)));
      assertAutomationAllowed(controlSnapshot.exists ? controlSnapshot.data() : null);
      if (!workspaceSnapshot.exists || workspaceSnapshot.data().ownerUid !== uid) {
        throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      }
      if (!projectSnapshot.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessSnapshot.exists && accessSnapshot.data().blocked === true) {
        throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      }
      const active = assertUsableSubscription(subscriptionSnapshot.exists ? subscriptionSnapshot.data() : null);
      const catalogPlan = PAID_PLANS[active.planId];
      if (!catalogPlan) throw new ApiError("SUBSCRIPTION_REQUIRED", "주간 광고 결과 저장은 유료 구독에서 사용할 수 있습니다.", 403);
      if (requestSnapshot.exists) {
        const previous = requestSnapshot.data();
        if (previous.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 요청 식별자를 다른 결과에 사용할 수 없습니다.", 409);
        return { runId: previous.runId, reused: true };
      }
      const capacity = reserveUsageCapacity({ plan: catalogPlan, usage: usageSnapshot.data() || {}, requestedKeywords: 0, allowZeroKeywords: true });
      const run = workspace.collection("runs").doc();
      const report = workspace.collection("reports").doc(run.id);
      const timestamp = FieldValue.serverTimestamp();
      transaction.set(run, {
        projectId: input.projectId, tool: "weekly-ad", toolLabel: "주간 광고 분석", status: "succeeded",
        inputSummary: `${input.sourceName} · ${input.analysis.rowCount}행`, reportId: report.id,
        usagePeriod: usage.id, createdAt: timestamp, completedAt: timestamp
      });
      const { rawRows, ...storedAnalysis } = input.analysis;
      if (rawRows?.length) {
        storedAnalysis.rawChunkCount = Math.ceil(rawRows.length / 100);
        for (let index = 0; index < storedAnalysis.rawChunkCount; index++) {
          transaction.set(report.collection("rawRows").doc(String(index).padStart(3,"0")), { index, rows: rawRows.slice(index*100,(index+1)*100) });
        }
      }
      transaction.set(report, {
        projectId: input.projectId, runId: run.id, tool: "weekly-ad", status: "ready", title: "주간 광고 분석",
        summary: `광고비 ${Math.round(input.analysis.total.cost).toLocaleString("ko-KR")}원 · ROAS ${input.analysis.total.roas==null?"미집계":input.analysis.total.roas.toFixed(1)+"%"}`,
        sourceName: input.sourceName, sheet: input.sheet, analysisMode: "브라우저 계산·고객 제출",
        ...(input.naverConsole?{naverConsole:input.naverConsole,provider:'naver-console-'+input.naverConsole.kind,sourceType:'naver-console-csv',since:input.naverConsole.since,until:input.naverConsole.until}:{}),
        ...(input.adPlatform?{adImport:true,provider:input.adPlatform,platformName:input.platformName}:{}),
        analysis: storedAnalysis, createdAt: timestamp
      });
      transaction.set(usage, {
        runs: capacity.runs + 1, succeeded: capacity.succeeded + 1,
        runsReserved: capacity.runsReserved, keywordLookups: capacity.keywordLookups,
        keywordLookupsReserved: capacity.keywordLookupsReserved, failed: capacity.failed,
        updatedAt: timestamp
      }, { merge: true });
      transaction.set(idempotency, { runId: run.id, status: "succeeded", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, reused: false };
    });
  },

  async reserveAdReportRun({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const project = workspace.collection("projects").doc(input.projectId);
    const profile = workspace.collection("reportProfiles").doc("current");
    const library = input.kind === "ad-library";
    const subscription = workspace.collection("subscriptions").doc("current");
    const access = workspace.collection("serverControls").doc("access");
    const control = database.doc("systemControls/automation");
    const credential = providerCredentialRef(database, workspace, input.provider);
    const usage = workspace.collection("usage").doc(usagePeriod());
    const request = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = adReportDigest(input);
    return database.runTransaction(async transaction => {
      const [owner, projectDoc, planDoc, accessDoc, controlDoc, credentialDoc, usageDoc, requestDoc, profileDoc] =
        await Promise.all([workspace, project, subscription, access, control, credential, usage, request, profile].map(ref => transaction.get(ref)));
      assertAutomationAllowed(controlDoc.exists ? controlDoc.data() : null);
      if (!owner.exists || owner.data().ownerUid !== uid) throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      if (library && !inKeywordScope(input.keyword,explicitKeywordScope(parseReportProfile(profileDoc))) && !(parseReportProfile(profileDoc)?.brandName===projectDoc.data()?.brandName && input.keyword===parseReportProfile(profileDoc)?.industry?.trim())) throw new ApiError("INVALID_INPUT","저장한 브랜드·경쟁사·서브 키워드만 탐색할 수 있습니다.");
      if (!projectDoc.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessDoc.exists && accessDoc.data().blocked === true) throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      const active = assertUsableSubscription(planDoc.exists ? planDoc.data() : null), plan = PAID_PLANS[active.planId];
      if (!plan) throw new ApiError("SUBSCRIPTION_REQUIRED", "광고 API 보고서는 유료 구독에서 사용할 수 있습니다.", 403);
      if (requestDoc.exists) {
        const previous = requestDoc.data();
        if (previous.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 요청 식별자를 다른 조건에 사용할 수 없습니다.", 409);
        return { runId: previous.runId, status: previous.status, reused: true };
      }
      if (!credentialDoc.exists || credentialDoc.data().status !== "active" || !credentialDoc.data().ciphertext) {
        throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "선택한 광고 매체의 API 연결이 필요합니다.", 409);
      }
      const externalUnits=library ? 1 : 0;const external=externalUnits?await prepareExternalWork({transaction,workspace,period:usage.id,digest,units:externalUnits,plan}):null;if(external?.reused)return external;
      const capacity = reserveUsageCapacity({ plan, usage: usageDoc.data() || {}, requestedKeywords: 0, allowZeroKeywords: true });
      const run = workspace.collection("runs").doc(), reservation = workspace.collection("usageReservations").doc(run.id);
      const timestamp = FieldValue.serverTimestamp();
      external?.commit(run.id);transaction.set(run, { projectId: input.projectId, tool: library ? "ad-library" : "weekly-ad-api", toolLabel: library ? "광고 소재 트렌드" : "주간 광고 API 분석", status: "running",
        provider: input.provider, inputSummary: library ? {keyword:input.keyword,source:input.source,country:input.country} : { provider: input.provider, since: input.since, until: input.until }, usagePeriod: usage.id,
        requestDocumentId: request.id, createdAt: timestamp, startedAt: timestamp });
      transaction.set(reservation, { runId: run.id, status: "reserved", runs: 1, keywordLookups: 0, usagePeriod: usage.id, createdAt: timestamp });
      transaction.set(usage, { runsReserved: capacity.nextRunsReserved, updatedAt: timestamp }, { merge: true });
      transaction.set(request, { runId: run.id, status: "running", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, status: "running", reused: false, envelope: credentialDoc.data() };
    });
  },

  async finishAdReportRun({ workspaceId, runId, result, errorCode, providerCalled }) {
    const workspace = database.doc(`workspaces/${workspaceId}`), run = workspace.collection("runs").doc(runId),
      reservation = workspace.collection("usageReservations").doc(runId);
    return database.runTransaction(async transaction => {
      const [runDoc, reservationDoc] = await Promise.all([transaction.get(run), transaction.get(reservation)]);
      if (!runDoc.exists || !reservationDoc.exists || !["weekly-ad-api","ad-library"].includes(runDoc.data().tool)) throw new ApiError("INVALID_INPUT", "실행을 찾을 수 없습니다.", 404);
      if (runDoc.data().status !== "running" || reservationDoc.data().status !== "reserved") return { status: runDoc.data().status, reused: true };
      const usage = workspace.collection("usage").doc(reservationDoc.data().usagePeriod), usageDoc = await transaction.get(usage), current = usageDoc.data() || {};
      const runsReserved = Number(current.runsReserved || 0);
      if (!Number.isSafeInteger(runsReserved) || runsReserved < 1) throw new ApiError("USAGE_STATE_INVALID", "사용량 상태를 확인할 수 없습니다.", 503);
      const library = runDoc.data().tool === "ad-library";
      const succeeded = library ? Array.isArray(result?.rows) : Boolean(result?.rows?.length), timestamp = FieldValue.serverTimestamp();
      let searchTerms=null,keywordStats=null;
      if(succeeded&&result.keywordStats){
        const source=result.keywordStats;
        if(!Array.isArray(source.rows)||!Array.isArray(source.previousRows)||source.rows.length>10000||source.previousRows.length>10000)throw new ApiError('PROVIDER_INVALID_RESPONSE','키워드 원본 행을 확인할 수 없습니다.',502);
        const all=[...source.rows.map(row=>({...row,previous:false})),...source.previousRows.map(row=>({...row,previous:true}))],chunks=[];
        for(let i=0;i<all.length;i+=100)chunks.push(all.slice(i,i+100));
        const {rows,previousRows,...metadata}=source;keywordStats={...metadata,rowCount:rows.length,previousRowCount:previousRows.length,chunkCount:chunks.length,...(!chunks.length?{rows:[],previousRows:[]}: {})};
        for(const[index,items]of chunks.entries())transaction.set(workspace.collection('reports').doc(runId).collection('keywordStats').doc(String(index).padStart(3,'0')),{index,rows:items});
      }
      if(succeeded&&result.searchTerms){
        const rows=result.searchTerms.rows;if(!Array.isArray(rows)||rows.length>10000)throw new ApiError('PROVIDER_INVALID_RESPONSE','검색어 원본 행을 확인할 수 없습니다.',502);
        const chunks=[];for(let i=0;i<rows.length;i+=100)chunks.push(rows.slice(i,i+100));
        searchTerms={coverage:result.searchTerms.coverage||[],rowCount:rows.length,chunkCount:chunks.length,...(!chunks.length?{rows:[]}:{} )};
        for(const [index,items]of chunks.entries())transaction.set(workspace.collection('reports').doc(runId).collection('searchTerms').doc(String(index).padStart(3,'0')),{index,rows:items});
      }
      if (succeeded && library) transaction.set(workspace.collection("reports").doc(runId), {runId,projectId:runDoc.data().projectId,tool:"ad-library",status:"ready",title:"광고 소재 트렌드",summary:`${result.rows.length}개 공개 광고 소재`,provider:result.provider,source:result.source,country:result.country,query:result.query,periodDays:result.periodDays??7,since:result.since??null,until:result.until??null,capturedAt:result.capturedAt,rows:result.rows,createdAt:timestamp});
      if (succeeded && !library) transaction.set(workspace.collection("reports").doc(runId), {
        runId, projectId: runDoc.data().projectId, tool: "weekly-ad", sourceType: "api", provider: result.provider,
        status: "ready", title: "주간 광고 API 분석", summary: `${result.rows.length}개 캠페인·일자 성과`,
        since: result.since, until: result.until, adPerformance: { rows: Array.from(result.rows), summary: result.summary, ...(result.previousRows?{previousRows:result.previousRows}:{}), ...(searchTerms?{searchTerms}:{}), ...(keywordStats?{keywordStats}:{}), detailSchemaVersion: 4 }, createdAt: timestamp
      });
      transaction.set(usage, { runsReserved: runsReserved - 1, runs: Number(current.runs || 0) + 1,
        succeeded: Number(current.succeeded || 0) + Number(succeeded), failed: Number(current.failed || 0) + Number(!succeeded),
        adProviderCalls: Number(current.adProviderCalls || 0) + Number(providerCalled), updatedAt: timestamp }, { merge: true });
      transaction.set(reservation, { status: "committed", actualRuns: 1, adProviderCalls: Number(providerCalled), updatedAt: timestamp }, { merge: true });
      transaction.set(run, { status: succeeded ? "succeeded" : "failed", resultReportId: succeeded ? runId : null,
        succeededItems: succeeded ? result.rows.length : 0, failedItems: succeeded ? 0 : 1,
        errorCode: succeeded ? null : errorCode || "PROVIDER_UNAVAILABLE", completedAt: timestamp, updatedAt: timestamp }, { merge: true });
      transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId), { status: succeeded ? "succeeded" : "failed", updatedAt: timestamp }, { merge: true });
      return { status: succeeded ? "succeeded" : "failed", reused: false };
    });
  },

  async reserveCollabYouTubeRun({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const project = workspace.collection("projects").doc(input.projectId);
    const subscription = workspace.collection("subscriptions").doc("current");
    const access = workspace.collection("serverControls").doc("access");
    const control = database.doc("systemControls/automation");
    const credential = providerCredentialRef(database, workspace, "youtube");
    const usage = workspace.collection("usage").doc(usagePeriod());
    const request = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = collabYouTubeDigest(input);
    return database.runTransaction(async transaction => {
      const [owner, projectDoc, planDoc, accessDoc, controlDoc, credentialDoc, usageDoc, requestDoc] =
        await Promise.all([workspace, project, subscription, access, control, credential, usage, request].map(ref => transaction.get(ref)));
      assertAutomationAllowed(controlDoc.exists ? controlDoc.data() : null);
      if (!owner.exists || owner.data().ownerUid !== uid) throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      if (!projectDoc.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessDoc.exists && accessDoc.data().blocked === true) throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      const active = assertUsableSubscription(planDoc.exists ? planDoc.data() : null);
      const plan = PAID_PLANS[active.planId];
      if (!plan) throw new ApiError("SUBSCRIPTION_REQUIRED", "협업 게시물 조회는 유료 구독에서 사용할 수 있습니다.", 403);
      if (requestDoc.exists) {
        const previous = requestDoc.data();
        if (previous.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 요청 식별자를 다른 게시물에 사용할 수 없습니다.", 409);
        return { runId: previous.runId, status: previous.status, reused: true };
      }
      if (!credentialDoc.exists || credentialDoc.data().status !== "active" || !credentialDoc.data().ciphertext) {
        throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.", 409);
      }
      const externalUnits=1;const external=externalUnits?await prepareExternalWork({transaction,workspace,period:usage.id,digest,units:externalUnits,plan}):null;if(external?.reused)return external;
      const capacity = reserveUsageCapacity({ plan, usage: usageDoc.data() || {}, requestedKeywords: 0, allowZeroKeywords: true });
      const run = workspace.collection("runs").doc();
      const reservation = workspace.collection("usageReservations").doc(run.id);
      const timestamp = FieldValue.serverTimestamp();
      external?.commit(run.id);transaction.set(run, {
        projectId: input.projectId, tool: "collab-post", toolLabel: "협업 게시물 성과 조회", status: "running",
        platform: "YouTube", inputSummary: input.url, usagePeriod: usage.id, requestDocumentId: request.id,
        createdAt: timestamp, startedAt: timestamp
      });
      transaction.set(reservation, { runId: run.id, status: "reserved", runs: 1, keywordLookups: 0, usagePeriod: usage.id, createdAt: timestamp });
      transaction.set(usage, { runsReserved: capacity.nextRunsReserved, updatedAt: timestamp }, { merge: true });
      transaction.set(request, { runId: run.id, status: "running", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, status: "running", reused: false, envelope: credentialDoc.data() };
    });
  },

  async finishCollabYouTubeRun({ workspaceId, runId, post, errorCode, providerCalled }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const run = workspace.collection("runs").doc(runId);
    const reservation = workspace.collection("usageReservations").doc(runId);
    return database.runTransaction(async transaction => {
      const [runDoc, reservationDoc] = await Promise.all([transaction.get(run), transaction.get(reservation)]);
      if (!runDoc.exists || !reservationDoc.exists || runDoc.data().tool !== "collab-post") throw new ApiError("INVALID_INPUT", "실행을 찾을 수 없습니다.", 404);
      if (runDoc.data().status !== "running" || reservationDoc.data().status !== "reserved") return { status: runDoc.data().status, reused: true };
      const usage = workspace.collection("usage").doc(reservationDoc.data().usagePeriod);
      const usageDoc = await transaction.get(usage);
      const current = usageDoc.data() || {};
      const runsReserved = Number(current.runsReserved || 0);
      if (!Number.isSafeInteger(runsReserved) || runsReserved < 1) throw new ApiError("USAGE_STATE_INVALID", "사용량 상태를 확인할 수 없습니다.", 503);
      const succeeded = Boolean(post);
      const timestamp = FieldValue.serverTimestamp();
      if (succeeded) transaction.set(workspace.collection("reports").doc(runId), {
        runId, projectId: runDoc.data().projectId, tool: "collab-post", status: "ready", title: "협업 게시물 성과 조회",
        summary: `YouTube · 조회수 ${post.views == null ? "미제공" : post.views.toLocaleString("ko-KR")}`,
        post, capturedAt: post.capturedAt, createdAt: timestamp
      });
      transaction.set(usage, {
        runsReserved: runsReserved - 1, runs: Number(current.runs || 0) + 1,
        succeeded: Number(current.succeeded || 0) + Number(succeeded), failed: Number(current.failed || 0) + Number(!succeeded),
        youtubeCalls: Number(current.youtubeCalls || 0) + Number(providerCalled), updatedAt: timestamp
      }, { merge: true });
      transaction.set(reservation, { status: "committed", actualRuns: 1, youtubeCalls: Number(providerCalled), updatedAt: timestamp }, { merge: true });
      transaction.set(run, { status: succeeded ? "succeeded" : "failed", resultReportId: succeeded ? runId : null,
        errorCode: succeeded ? null : errorCode || "PROVIDER_UNAVAILABLE", completedAt: timestamp, updatedAt: timestamp }, { merge: true });
      transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId), {
        status: succeeded ? "succeeded" : "failed", updatedAt: timestamp
      }, { merge: true });
      return { status: succeeded ? "succeeded" : "failed", reused: false };
    });
  },

  async reserveCollabInstagramRun({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const project = workspace.collection("projects").doc(input.projectId);
    const subscription = workspace.collection("subscriptions").doc("current");
    const access = workspace.collection("serverControls").doc("access");
    const control = database.doc("systemControls/automation");
    const credential = providerCredentialRef(database, workspace, "apify");
    const usage = workspace.collection("usage").doc(usagePeriod());
    const request = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = collabInstagramDigest(input);
    return database.runTransaction(async transaction => {
      const [owner, projectDoc, planDoc, accessDoc, controlDoc, credentialDoc, usageDoc, requestDoc] =
        await Promise.all([workspace, project, subscription, access, control, credential, usage, request].map(ref => transaction.get(ref)));
      assertAutomationAllowed(controlDoc.exists ? controlDoc.data() : null);
      if (!owner.exists || owner.data().ownerUid !== uid) throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      if (!projectDoc.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessDoc.exists && accessDoc.data().blocked === true) throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      const active = assertUsableSubscription(planDoc.exists ? planDoc.data() : null);
      const plan = PAID_PLANS[active.planId];
      if (!plan) throw new ApiError("SUBSCRIPTION_REQUIRED", "협업 게시물 조회는 유료 구독에서 사용할 수 있습니다.", 403);
      if (requestDoc.exists) {
        const previous = requestDoc.data();
        if (previous.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 요청 식별자를 다른 게시물에 사용할 수 없습니다.", 409);
        return { runId: previous.runId, status: previous.status, reused: true };
      }
      if (!credentialDoc.exists || credentialDoc.data().status !== "active" || !credentialDoc.data().ciphertext) {
        throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.", 409);
      }
      const externalUnits=1;const external=externalUnits?await prepareExternalWork({transaction,workspace,period:usage.id,digest,units:externalUnits,plan}):null;if(external?.reused)return external;
      const capacity = reserveUsageCapacity({ plan, usage: usageDoc.data() || {}, requestedKeywords: 0, allowZeroKeywords: true });
      const run = workspace.collection("runs").doc();
      const reservation = workspace.collection("usageReservations").doc(run.id);
      const timestamp = FieldValue.serverTimestamp();
      external?.commit(run.id);transaction.set(run, {
        projectId: input.projectId, tool: "collab-post", toolLabel: "협업 게시물 성과 조회", status: "running",
        platform: "Instagram", inputSummary: input.url, usagePeriod: usage.id, requestDocumentId: request.id,
        createdAt: timestamp, startedAt: timestamp
      });
      transaction.set(reservation, { runId: run.id, status: "reserved", runs: 1, keywordLookups: 0, usagePeriod: usage.id, createdAt: timestamp });
      transaction.set(usage, { runsReserved: capacity.nextRunsReserved, updatedAt: timestamp }, { merge: true });
      transaction.set(request, { runId: run.id, status: "running", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, status: "running", reused: false, envelope: credentialDoc.data() };
    });
  },

  async finishCollabInstagramRun({ workspaceId, runId, post, errorCode, providerCalled }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const run = workspace.collection("runs").doc(runId);
    const reservation = workspace.collection("usageReservations").doc(runId);
    return database.runTransaction(async transaction => {
      const [runDoc, reservationDoc] = await Promise.all([transaction.get(run), transaction.get(reservation)]);
      if (!runDoc.exists || !reservationDoc.exists || runDoc.data().tool !== "collab-post" || runDoc.data().platform !== "Instagram") {
        throw new ApiError("INVALID_INPUT", "실행을 찾을 수 없습니다.", 404);
      }
      if (runDoc.data().status !== "running" || reservationDoc.data().status !== "reserved") return { status: runDoc.data().status, reused: true };
      const usage = workspace.collection("usage").doc(reservationDoc.data().usagePeriod);
      const usageDoc = await transaction.get(usage);
      const current = usageDoc.data() || {};
      const runsReserved = Number(current.runsReserved || 0);
      if (!Number.isSafeInteger(runsReserved) || runsReserved < 1) throw new ApiError("USAGE_STATE_INVALID", "사용량 상태를 확인할 수 없습니다.", 503);
      const succeeded = Boolean(post);
      const timestamp = FieldValue.serverTimestamp();
      if (succeeded) transaction.set(workspace.collection("reports").doc(runId), {
        runId, projectId: runDoc.data().projectId, tool: "collab-post", status: "ready", title: "협업 게시물 성과 조회",
        summary: `Instagram · ${post.views == null ? "조회수 미제공" : `조회수 ${post.views.toLocaleString("ko-KR")}`}`,
        post, capturedAt: post.capturedAt, createdAt: timestamp
      });
      transaction.set(usage, {
        runsReserved: runsReserved - 1, runs: Number(current.runs || 0) + 1,
        succeeded: Number(current.succeeded || 0) + Number(succeeded), failed: Number(current.failed || 0) + Number(!succeeded),
        apifyCalls: Number(current.apifyCalls || 0) + Number(providerCalled), updatedAt: timestamp
      }, { merge: true });
      transaction.set(reservation, { status: "committed", actualRuns: 1, apifyCalls: Number(providerCalled), updatedAt: timestamp }, { merge: true });
      transaction.set(run, { status: succeeded ? "succeeded" : "failed", resultReportId: succeeded ? runId : null,
        errorCode: succeeded ? null : errorCode || "PROVIDER_UNAVAILABLE", completedAt: timestamp, updatedAt: timestamp }, { merge: true });
      transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId), {
        status: succeeded ? "succeeded" : "failed", updatedAt: timestamp
      }, { merge: true });
      return { status: succeeded ? "succeeded" : "failed", reused: false };
    });
  },

  async reserveContentReferenceRun({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const project = workspace.collection("projects").doc(input.projectId);
    const subscription = workspace.collection("subscriptions").doc("current");
    const access = workspace.collection("serverControls").doc("access");
    const control = database.doc("systemControls/automation");
    const credential = providerCredentialRef(database, workspace, "youtube");
    const usage = workspace.collection("usage").doc(usagePeriod());
    const request = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = contentReferenceDigest(input);
    return database.runTransaction(async transaction => {
      const [owner, projectDoc, planDoc, accessDoc, controlDoc, credentialDoc, usageDoc, requestDoc] =
        await Promise.all([workspace, project, subscription, access, control, credential, usage, request].map(ref => transaction.get(ref)));
      assertAutomationAllowed(controlDoc.exists ? controlDoc.data() : null);
      if (!owner.exists || owner.data().ownerUid !== uid) throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      if (!projectDoc.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessDoc.exists && accessDoc.data().blocked === true) throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      const active = assertUsableSubscription(planDoc.exists ? planDoc.data() : null);
      const plan = PAID_PLANS[active.planId];
      if (!plan) throw new ApiError("SUBSCRIPTION_REQUIRED", "화제 콘텐츠 레퍼런스는 유료 구독에서 사용할 수 있습니다.", 403);
      if (requestDoc.exists) {
        const previous = requestDoc.data();
        if (previous.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 요청 식별자를 다른 조건에 사용할 수 없습니다.", 409);
        return { runId: previous.runId, status: previous.status, reused: true };
      }
      if (!credentialDoc.exists || credentialDoc.data().status !== "active" || !credentialDoc.data().ciphertext) {
        throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.", 409);
      }
      const externalUnits=1;const external=externalUnits?await prepareExternalWork({transaction,workspace,period:usage.id,digest,units:externalUnits,plan}):null;if(external?.reused)return external;
      const capacity = reserveUsageCapacity({ plan, usage: usageDoc.data() || {}, requestedKeywords: 0, allowZeroKeywords: true });
      const run = workspace.collection("runs").doc();
      const reservation = workspace.collection("usageReservations").doc(run.id);
      const timestamp = FieldValue.serverTimestamp();
      external?.commit(run.id);transaction.set(run, {
        projectId: input.projectId, tool: "content-reference", toolLabel: "화제 콘텐츠 레퍼런스", status: "running",
        inputSummary: { brand: input.brand, category: input.category, periodDays: input.periodDays, collectCount: input.collectCount },
        usagePeriod: usage.id, requestDocumentId: request.id, createdAt: timestamp, startedAt: timestamp
      });
      transaction.set(reservation, { runId: run.id, status: "reserved", runs: 1, keywordLookups: 0, usagePeriod: usage.id, createdAt: timestamp });
      transaction.set(usage, { runsReserved: capacity.nextRunsReserved, updatedAt: timestamp }, { merge: true });
      transaction.set(request, { runId: run.id, status: "running", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, status: "running", reused: false, envelope: credentialDoc.data() };
    });
  },

  async finishContentReferenceRun({ workspaceId, runId, result, errorCode, providerCalled }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const run = workspace.collection("runs").doc(runId);
    const reservation = workspace.collection("usageReservations").doc(runId);
    return database.runTransaction(async transaction => {
      const [runDoc, reservationDoc] = await Promise.all([transaction.get(run), transaction.get(reservation)]);
      if (!runDoc.exists || !reservationDoc.exists || runDoc.data().tool !== "content-reference") throw new ApiError("INVALID_INPUT", "실행을 찾을 수 없습니다.", 404);
      if (runDoc.data().status !== "running" || reservationDoc.data().status !== "reserved") return { status: runDoc.data().status, reused: true };
      const usage = workspace.collection("usage").doc(reservationDoc.data().usagePeriod);
      const usageDoc = await transaction.get(usage);
      const current = usageDoc.data() || {};
      const runsReserved = Number(current.runsReserved || 0);
      if (!Number.isSafeInteger(runsReserved) || runsReserved < 1) throw new ApiError("USAGE_STATE_INVALID", "사용량 상태를 확인할 수 없습니다.", 503);
      const succeeded = Boolean(result?.rows?.length);
      const timestamp = FieldValue.serverTimestamp();
      if (succeeded) transaction.set(workspace.collection("reports").doc(runId), {
        runId, projectId: runDoc.data().projectId, tool: "content-reference", status: "ready", title: "화제 콘텐츠 레퍼런스",
        query: result.query, publishedAfter: result.publishedAfter, capturedAt: result.capturedAt,
        summary: `${result.rows.length}개 공개 영상 수집`, rows: result.rows, createdAt: timestamp
      });
      transaction.set(usage, {
        runsReserved: runsReserved - 1, runs: Number(current.runs || 0) + 1,
        succeeded: Number(current.succeeded || 0) + Number(succeeded), failed: Number(current.failed || 0) + Number(!succeeded),
        youtubeSearchAttempts: Number(current.youtubeSearchAttempts || 0) + Number(providerCalled),
        youtubeCalls: Number(current.youtubeCalls || 0) + (succeeded ? 2 : 0),
        youtubeQuotaUnits: Number(current.youtubeQuotaUnits || 0) + (succeeded ? 101 : 0), updatedAt: timestamp
      }, { merge: true });
      transaction.set(reservation, { status: "committed", actualRuns: 1, youtubeSearchAttempts: Number(providerCalled),
        youtubeCalls: succeeded ? 2 : 0, youtubeQuotaUnits: succeeded ? 101 : 0, updatedAt: timestamp }, { merge: true });
      transaction.set(run, { status: succeeded ? "succeeded" : "failed", resultReportId: succeeded ? runId : null,
        succeededItems: succeeded ? result.rows.length : 0, failedItems: succeeded ? 0 : 1,
        errorCode: succeeded ? null : errorCode || "PROVIDER_UNAVAILABLE", completedAt: timestamp, updatedAt: timestamp }, { merge: true });
      transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId), { status: succeeded ? "succeeded" : "failed", updatedAt: timestamp }, { merge: true });
      return { status: succeeded ? "succeeded" : "failed", reused: false };
    });
  },

  async loadInfluencerRecommendationHistory(args) {return loadRecommendationHistory({database,...args});},

  async reserveInfluencerCandidateRun({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`), project = workspace.collection("projects").doc(input.projectId), subscription = workspace.collection("subscriptions").doc("current"), access = workspace.collection("serverControls").doc("access"), control = database.doc("systemControls/automation"), credential = providerCredentialRef(database, workspace, input.platform&&input.platform!=="YouTube"?"apify":"youtube"), usage = workspace.collection("usage").doc(usagePeriod()), request = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = influencerCandidateDigest(input);
    return database.runTransaction(async transaction => {
      const [owner, projectDoc, planDoc, accessDoc, controlDoc, credentialDoc, usageDoc, requestDoc] = await Promise.all([workspace, project, subscription, access, control, credential, usage, request].map(ref => transaction.get(ref)));
      assertAutomationAllowed(controlDoc.exists ? controlDoc.data() : null);
      if (!owner.exists || owner.data().ownerUid !== uid) throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      if (!projectDoc.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessDoc.exists && accessDoc.data().blocked === true) throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      const active = assertUsableSubscription(planDoc.exists ? planDoc.data() : null), plan = PAID_PLANS[active.planId];
      if (!plan) throw new ApiError("SUBSCRIPTION_REQUIRED", "인플루언서 후보 찾기는 유료 구독에서 사용할 수 있습니다.", 403);
      if (requestDoc.exists) { const previous = requestDoc.data(); if (previous.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 요청 식별자를 다른 조건에 사용할 수 없습니다.", 409); return { runId: previous.runId, status: previous.status, reused: true }; }
      if (!credentialDoc.exists || credentialDoc.data().status !== "active" || !credentialDoc.data().ciphertext) throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "선택한 플랫폼의 API 연결이 필요합니다.", 409);
      const externalUnits=input.platform==='Instagram'?12:input.platform==='X'?11:1;const external=externalUnits?await prepareExternalWork({transaction,workspace,period:usage.id,digest,units:externalUnits,plan}):null;if(external?.reused)return external;
      const capacity = reserveUsageCapacity({ plan, usage: usageDoc.data() || {}, requestedKeywords: 0, allowZeroKeywords: true }), run = workspace.collection("runs").doc(), reservation = workspace.collection("usageReservations").doc(run.id), timestamp = FieldValue.serverTimestamp();
      external?.commit(run.id);transaction.set(run, { projectId: input.projectId, tool: "influencer-candidate", toolLabel: "인플루언서 후보 찾기", status: "running", inputSummary: { brand: input.brand, subscriberMin: input.subscriberMin, subscriberMax: input.subscriberMax, candidateCount: 10, platform:input.platform||"YouTube" }, usagePeriod: usage.id, requestDocumentId: request.id, createdAt: timestamp, startedAt: timestamp });
      transaction.set(reservation, { runId: run.id, status: "reserved", runs: 1, keywordLookups: 0, usagePeriod: usage.id, createdAt: timestamp });
      transaction.set(usage, { runsReserved: capacity.nextRunsReserved, updatedAt: timestamp }, { merge: true });
      transaction.set(request, { runId: run.id, status: "running", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, status: "running", reused: false, envelope: credentialDoc.data() };
    });
  },

  async finishInfluencerCandidateRun({ workspaceId, runId, result, errorCode, providerCalled }) {
    const workspace = database.doc(`workspaces/${workspaceId}`), run = workspace.collection("runs").doc(runId), reservation = workspace.collection("usageReservations").doc(runId);
    return database.runTransaction(async transaction => {
      const [runDoc, reservationDoc] = await Promise.all([transaction.get(run), transaction.get(reservation)]);
      if (!runDoc.exists || !reservationDoc.exists || runDoc.data().tool !== "influencer-candidate") throw new ApiError("INVALID_INPUT", "실행을 찾을 수 없습니다.", 404);
      if (runDoc.data().status !== "running" || reservationDoc.data().status !== "reserved") return { status: runDoc.data().status, reused: true };
      let finalResult=result;
      const project=workspace.collection('projects').doc(runDoc.data().projectId);
      if(result&&Array.isArray(result.rows)){
        const projectDoc=await transaction.get(project);
        if(!projectDoc.exists)throw new ApiError('INVALID_INPUT','프로젝트를 찾을 수 없습니다.',404);
        const history=historySnapshot(await transaction.get(recommendationHistoryQuery(workspace,runDoc.data().projectId)),{projectId:runDoc.data().projectId,platform:runDoc.data().inputSummary?.platform||'YouTube'});
        const filtered=excludeRecommended(result.rows,history.accountKeys),accounts=recommendedAccounts(filtered.rows);
        finalResult={...result,rows:filtered.rows,recommendedAccounts:accounts,recommendedAccountIds:accounts.map(a=>a.key),recommendationHistory:{windowDays:90,sourceReportCount:history.sourceReportCount,legacyReportCount:history.legacyReportCount,excludedCount:(result.recommendationHistory?.excludedCount||0)+filtered.excludedCount}};
      }
      const usage = workspace.collection("usage").doc(reservationDoc.data().usagePeriod), usageDoc = await transaction.get(usage), current = usageDoc.data() || {}, runsReserved = Number(current.runsReserved || 0);
      if (!Number.isSafeInteger(runsReserved) || runsReserved < 1) throw new ApiError("USAGE_STATE_INVALID", "사용량 상태를 확인할 수 없습니다.", 503);
      const youtubeAttempt=providerCalled&&((runDoc.data().inputSummary?.platform||"YouTube")==="YouTube");
      const succeeded = Boolean(finalResult&&Array.isArray(finalResult.rows)), timestamp = FieldValue.serverTimestamp();
      if(succeeded)transaction.update(project,{updatedAt:timestamp});
      if (succeeded) transaction.set(workspace.collection("reports").doc(runId), { runId, projectId: runDoc.data().projectId, tool: "influencer-candidate", status: "ready", title: "인플루언서 후보", query: finalResult.query, capturedAt: finalResult.capturedAt, summary: `${finalResult.rows.length}개 공개 채널 후보`, rows: finalResult.rows, recommendationHistoryVersion:1, recommendedAccounts:finalResult.recommendedAccounts, recommendedAccountIds:finalResult.recommendedAccountIds, recommendationHistory:finalResult.recommendationHistory, searchPlan:finalResult.searchPlan||null, warnings:finalResult.warnings||[], usage:finalResult.usage||null, createdAt: timestamp });
      transaction.set(usage, { runsReserved: runsReserved - 1, runs: Number(current.runs || 0) + 1, succeeded: Number(current.succeeded || 0) + Number(succeeded), failed: Number(current.failed || 0) + Number(!succeeded), apifyCalls:Number(current.apifyCalls||0)+(finalResult?.usage?.apifyCalls||0), youtubeChannelSearchAttempts: Number(current.youtubeChannelSearchAttempts || 0) + Number(youtubeAttempt), youtubeCalls: Number(current.youtubeCalls || 0) + (finalResult?.usage?.youtubeCalls ?? (youtubeAttempt ? 2 : 0)), youtubeQuotaUnits: Number(current.youtubeQuotaUnits || 0) + (finalResult?.usage?.youtubeQuotaUnits ?? (youtubeAttempt ? 101 : 0)), updatedAt: timestamp }, { merge: true });
      transaction.set(reservation, { status: "committed", actualRuns: 1, apifyCalls:finalResult?.usage?.apifyCalls||0, youtubeChannelSearchAttempts: Number(youtubeAttempt), youtubeCalls: finalResult?.usage?.youtubeCalls ?? (youtubeAttempt ? 2 : 0), youtubeQuotaUnits: finalResult?.usage?.youtubeQuotaUnits ?? (youtubeAttempt ? 101 : 0), updatedAt: timestamp }, { merge: true });
      transaction.set(run, { status: succeeded ? "succeeded" : "failed", resultReportId: succeeded ? runId : null, succeededItems: succeeded ? finalResult.rows.length : 0, failedItems: succeeded ? 0 : 1, errorCode: succeeded ? null : errorCode || "PROVIDER_UNAVAILABLE", completedAt: timestamp, updatedAt: timestamp }, { merge: true });
      transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId), { status: succeeded ? "succeeded" : "failed", updatedAt: timestamp }, { merge: true });
      return { status: succeeded ? "succeeded" : "failed", reused: false, ...(succeeded?{rows:finalResult.rows,recommendedAccounts:finalResult.recommendedAccounts,recommendedAccountIds:finalResult.recommendedAccountIds,recommendationHistory:finalResult.recommendationHistory}:{}) };
    });
  },

  async reserveAiBlogRun({ workspaceId, uid, input }) {
    const workspace = database.doc(`workspaces/${workspaceId}`), project = workspace.collection("projects").doc(input.projectId), subscription = workspace.collection("subscriptions").doc("current"), access = workspace.collection("serverControls").doc("access"), control = database.doc("systemControls/automation"), credential = providerCredentialRef(database, workspace, "openai"), usage = workspace.collection("usage").doc(usagePeriod()), request = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = aiBlogDigest(input);
    return database.runTransaction(async transaction => {
      const [owner, projectDoc, planDoc, accessDoc, controlDoc, credentialDoc, usageDoc, requestDoc] = await Promise.all([workspace, project, subscription, access, control, credential, usage, request].map(ref => transaction.get(ref)));
      assertAutomationAllowed(controlDoc.exists ? controlDoc.data() : null);
      if (!owner.exists || owner.data().ownerUid !== uid) throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      if (!projectDoc.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessDoc.exists && accessDoc.data().blocked === true) throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      const active = assertUsableSubscription(planDoc.exists ? planDoc.data() : null), plan = PAID_PLANS[active.planId];
      if (!plan) throw new ApiError("SUBSCRIPTION_REQUIRED", "AI 블로그 초안은 유료 구독에서 사용할 수 있습니다.", 403);
      if (requestDoc.exists) { const previous = requestDoc.data(); if (previous.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 요청 식별자를 다른 조건에 사용할 수 없습니다.", 409); return { runId: previous.runId, status: previous.status, reused: true }; }
      if (!credentialDoc.exists || credentialDoc.data().status !== "active" || !credentialDoc.data().ciphertext) throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.", 409);
      const externalUnits=4;const external=externalUnits?await prepareExternalWork({transaction,workspace,period:usage.id,digest,units:externalUnits,plan}):null;if(external?.reused)return external;
      const capacity = reserveUsageCapacity({ plan, usage: usageDoc.data() || {}, requestedKeywords: 0, allowZeroKeywords: true }), run = workspace.collection("runs").doc(), reservation = workspace.collection("usageReservations").doc(run.id), timestamp = FieldValue.serverTimestamp();
      external?.commit(run.id);transaction.set(run, { projectId: input.projectId, tool: "ai-blog", toolLabel: "AI 블로그 초안", status: "running", inputSummary: { topic: input.topic, contentType: input.contentType, tone: input.tone, targetLength: input.targetLength }, usagePeriod: usage.id, requestDocumentId: request.id, createdAt: timestamp, startedAt: timestamp });
      transaction.set(reservation, { runId: run.id, status: "reserved", runs: 1, keywordLookups: 0, usagePeriod: usage.id, createdAt: timestamp });
      transaction.set(usage, { runsReserved: capacity.nextRunsReserved, updatedAt: timestamp }, { merge: true });
      transaction.set(request, { runId: run.id, status: "running", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, status: "running", reused: false, envelope: credentialDoc.data() };
    });
  },

  async finishAiBlogRun({ workspaceId, runId, result, errorCode, providerCalled }) {
    const workspace = database.doc(`workspaces/${workspaceId}`), run = workspace.collection("runs").doc(runId), reservation = workspace.collection("usageReservations").doc(runId);
    return database.runTransaction(async transaction => {
      const [runDoc, reservationDoc] = await Promise.all([transaction.get(run), transaction.get(reservation)]);
      if (!runDoc.exists || !reservationDoc.exists || runDoc.data().tool !== "ai-blog") throw new ApiError("INVALID_INPUT", "실행을 찾을 수 없습니다.", 404);
      if (runDoc.data().status !== "running" || reservationDoc.data().status !== "reserved") return { status: runDoc.data().status, reused: true };
      const usage = workspace.collection("usage").doc(reservationDoc.data().usagePeriod), usageDoc = await transaction.get(usage), current = usageDoc.data() || {}, runsReserved = Number(current.runsReserved || 0);
      if (!Number.isSafeInteger(runsReserved) || runsReserved < 1) throw new ApiError("USAGE_STATE_INVALID", "사용량 상태를 확인할 수 없습니다.", 503);
      const succeeded = Boolean(result?.draft), timestamp = FieldValue.serverTimestamp(), inputTokens = succeeded && Number.isSafeInteger(result.inputTokens) ? result.inputTokens : 0, outputTokens = succeeded && Number.isSafeInteger(result.outputTokens) ? result.outputTokens : 0;
      if (succeeded) transaction.set(workspace.collection("reports").doc(runId), { runId, projectId: runDoc.data().projectId, tool: "ai-blog", status: "ready", title: "AI 블로그 초안", summary: runDoc.data().inputSummary.topic, draft: result.draft, model: result.model, generatedAt: result.generatedAt, inputTokens: result.inputTokens, outputTokens: result.outputTokens, reviewRequired: true, createdAt: timestamp });
      transaction.set(usage, { runsReserved: runsReserved - 1, runs: Number(current.runs || 0) + 1, succeeded: Number(current.succeeded || 0) + Number(succeeded), failed: Number(current.failed || 0) + Number(!succeeded), openAiAttempts: Number(current.openAiAttempts || 0) + Number(providerCalled), openAiInputTokens: Number(current.openAiInputTokens || 0) + inputTokens, openAiOutputTokens: Number(current.openAiOutputTokens || 0) + outputTokens, updatedAt: timestamp }, { merge: true });
      transaction.set(reservation, { status: "committed", actualRuns: 1, openAiAttempts: Number(providerCalled), inputTokens, outputTokens, updatedAt: timestamp }, { merge: true });
      transaction.set(run, { status: succeeded ? "succeeded" : "failed", resultReportId: succeeded ? runId : null, errorCode: succeeded ? null : errorCode || "PROVIDER_UNAVAILABLE", completedAt: timestamp, updatedAt: timestamp }, { merge: true });
      transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId), { status: succeeded ? "succeeded" : "failed", updatedAt: timestamp }, { merge: true });
      return { status: succeeded ? "succeeded" : "failed", reused: false };
    });
  },

  async reserveNaverVisibilityRun({ workspaceId, uid, input }) {
    const workspace=database.doc(`workspaces/${workspaceId}`),project=workspace.collection("projects").doc(input.projectId),subscription=workspace.collection("subscriptions").doc("current"),access=workspace.collection("serverControls").doc("access"),control=database.doc("systemControls/automation"),credential=providerCredentialRef(database, workspace, "naver-search"),usage=workspace.collection("usage").doc(usagePeriod()),request=workspace.collection("runRequests").doc(privateIdempotencyId(uid,input.idempotencyKey));const digest=naverVisibilityDigest(input);
    return database.runTransaction(async transaction=>{const[owner,projectDoc,planDoc,accessDoc,controlDoc,credentialDoc,usageDoc,requestDoc]=await Promise.all([workspace,project,subscription,access,control,credential,usage,request].map(ref=>transaction.get(ref)));assertAutomationAllowed(controlDoc.exists?controlDoc.data():null);if(!owner.exists||owner.data().ownerUid!==uid)throw new ApiError("AUTH_REQUIRED","워크스페이스 권한을 확인할 수 없습니다.",403);if(!projectDoc.exists)throw new ApiError("INVALID_INPUT","프로젝트를 찾을 수 없습니다.",404);if(accessDoc.exists&&accessDoc.data().blocked===true)throw new ApiError("AUTH_REQUIRED","현재 실행할 수 없는 계정입니다.",403);const active=assertUsableSubscription(planDoc.exists?planDoc.data():null),plan=PAID_PLANS[active.planId];if(!plan)throw new ApiError("SUBSCRIPTION_REQUIRED","네이버 검색 노출 점검은 유료 구독에서 사용할 수 있습니다.",403);if(requestDoc.exists){const previous=requestDoc.data();if(previous.requestDigest!==digest)throw new ApiError("INVALID_INPUT","같은 요청 식별자를 다른 조건에 사용할 수 없습니다.",409);return{runId:previous.runId,status:previous.status,reused:true}}if(!credentialDoc.exists||credentialDoc.data().status!=="active"||!credentialDoc.data().ciphertext)throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED","오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.",409);const capacity=reserveUsageCapacity({plan,usage:usageDoc.data()||{},requestedKeywords:input.keywords.length}),run=workspace.collection("runs").doc(),reservation=workspace.collection("usageReservations").doc(run.id),timestamp=FieldValue.serverTimestamp();transaction.set(run,{projectId:input.projectId,tool:"naver-visibility",toolLabel:"네이버 검색 노출 점검",status:"running",inputSummary:{brand:input.brand,keywordCount:input.keywords.length,resultCount:input.resultCount},usagePeriod:usage.id,requestDocumentId:request.id,createdAt:timestamp,startedAt:timestamp});transaction.set(reservation,{runId:run.id,status:"reserved",runs:1,keywordLookups:input.keywords.length,usagePeriod:usage.id,createdAt:timestamp});transaction.set(usage,{runsReserved:capacity.nextRunsReserved,keywordLookupsReserved:capacity.nextKeywordLookupsReserved,updatedAt:timestamp},{merge:true});transaction.set(request,{runId:run.id,status:"running",requestDigest:digest,createdAt:timestamp});return{runId:run.id,status:"running",reused:false,envelope:credentialDoc.data()}});
  },

  async finishNaverVisibilityRun({ workspaceId, runId, result, errorCode, providerCalled }) {
    const workspace=database.doc(`workspaces/${workspaceId}`),run=workspace.collection("runs").doc(runId),reservation=workspace.collection("usageReservations").doc(runId);return database.runTransaction(async transaction=>{const[runDoc,reservationDoc]=await Promise.all([transaction.get(run),transaction.get(reservation)]);if(!runDoc.exists||!reservationDoc.exists||runDoc.data().tool!=="naver-visibility")throw new ApiError("INVALID_INPUT","실행을 찾을 수 없습니다.",404);if(runDoc.data().status!=="running"||reservationDoc.data().status!=="reserved")return{status:runDoc.data().status,reused:true};const usage=workspace.collection("usage").doc(reservationDoc.data().usagePeriod),usageDoc=await transaction.get(usage),current=usageDoc.data()||{},runsReserved=Number(current.runsReserved||0),lookupsReserved=Number(current.keywordLookupsReserved||0),keywordLookups=Number(reservationDoc.data().keywordLookups||0);if(!Number.isSafeInteger(runsReserved)||runsReserved<1||!Number.isSafeInteger(lookupsReserved)||lookupsReserved<keywordLookups)throw new ApiError("USAGE_STATE_INVALID","사용량 상태를 확인할 수 없습니다.",503);const succeeded=Boolean(result?.rows?.length),timestamp=FieldValue.serverTimestamp(),calls=succeeded?Number(result.providerCalls||0):0;if(succeeded)transaction.set(workspace.collection("reports").doc(runId),{runId,projectId:runDoc.data().projectId,tool:"naver-visibility",status:"ready",title:"네이버 검색 노출 점검",summary:`${result.rows.length}개 키워드 · 블로그/웹문서 API`,scope:result.scope,capturedAt:result.capturedAt,rows:result.rows,reviewRequired:true,createdAt:timestamp});transaction.set(usage,{runsReserved:runsReserved-1,keywordLookupsReserved:lookupsReserved-keywordLookups,runs:Number(current.runs||0)+1,keywordLookups:Number(current.keywordLookups||0)+keywordLookups,succeeded:Number(current.succeeded||0)+Number(succeeded),failed:Number(current.failed||0)+Number(!succeeded),naverSearchAttempts:Number(current.naverSearchAttempts||0)+Number(providerCalled),naverSearchCalls:Number(current.naverSearchCalls||0)+calls,updatedAt:timestamp},{merge:true});transaction.set(reservation,{status:"committed",actualRuns:1,actualKeywordLookups:keywordLookups,naverSearchAttempts:Number(providerCalled),naverSearchCalls:calls,updatedAt:timestamp},{merge:true});transaction.set(run,{status:succeeded?"succeeded":"failed",resultReportId:succeeded?runId:null,errorCode:succeeded?null:errorCode||"PROVIDER_UNAVAILABLE",completedAt:timestamp,updatedAt:timestamp},{merge:true});transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId),{status:succeeded?"succeeded":"failed",updatedAt:timestamp},{merge:true});return{status:succeeded?"succeeded":"failed",reused:false}});
  },

  async reserveContentPackRun({ workspaceId, uid, input }) {
    const workspace=database.doc(`workspaces/${workspaceId}`),project=workspace.collection("projects").doc(input.projectId),subscription=workspace.collection("subscriptions").doc("current"),access=workspace.collection("serverControls").doc("access"),control=database.doc("systemControls/automation"),credential=providerCredentialRef(database, workspace, "openai"),usage=workspace.collection("usage").doc(usagePeriod()),request=workspace.collection("runRequests").doc(privateIdempotencyId(uid,input.idempotencyKey)),digest=contentPackDigest(input);return database.runTransaction(async transaction=>{const[owner,projectDoc,planDoc,accessDoc,controlDoc,credentialDoc,usageDoc,requestDoc]=await Promise.all([workspace,project,subscription,access,control,credential,usage,request].map(ref=>transaction.get(ref)));assertAutomationAllowed(controlDoc.exists?controlDoc.data():null);if(!owner.exists||owner.data().ownerUid!==uid)throw new ApiError("AUTH_REQUIRED","워크스페이스 권한을 확인할 수 없습니다.",403);if(!projectDoc.exists)throw new ApiError("INVALID_INPUT","프로젝트를 찾을 수 없습니다.",404);if(accessDoc.exists&&accessDoc.data().blocked===true)throw new ApiError("AUTH_REQUIRED","현재 실행할 수 없는 계정입니다.",403);const active=assertUsableSubscription(planDoc.exists?planDoc.data():null),plan=PAID_PLANS[active.planId];if(!plan)throw new ApiError("SUBSCRIPTION_REQUIRED","콘텐츠 자동 제작은 유료 구독에서 사용할 수 있습니다.",403);if(requestDoc.exists){const previous=requestDoc.data();if(previous.requestDigest!==digest)throw new ApiError("INVALID_INPUT","같은 요청 식별자를 다른 조건에 사용할 수 없습니다.",409);return{runId:previous.runId,status:previous.status,reused:true}}if(!credentialDoc.exists||credentialDoc.data().status!=="active"||!credentialDoc.data().ciphertext)throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED","오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.",409);const externalUnits=4;const external=externalUnits?await prepareExternalWork({transaction,workspace,period:usage.id,digest,units:externalUnits,plan}):null;if(external?.reused)return external;
      const capacity=reserveUsageCapacity({plan,usage:usageDoc.data()||{},requestedKeywords:0,allowZeroKeywords:true}),run=workspace.collection("runs").doc(),reservation=workspace.collection("usageReservations").doc(run.id),timestamp=FieldValue.serverTimestamp();external?.commit(run.id);transaction.set(run,{projectId:input.projectId,tool:"content-pack",toolLabel:"콘텐츠 자동 제작",status:"running",inputSummary:{campaign:input.campaign,channels:input.channels,topicContext:input.topicContext},usagePeriod:usage.id,requestDocumentId:request.id,createdAt:timestamp,startedAt:timestamp});transaction.set(reservation,{runId:run.id,status:"reserved",runs:1,keywordLookups:0,usagePeriod:usage.id,createdAt:timestamp});transaction.set(usage,{runsReserved:capacity.nextRunsReserved,updatedAt:timestamp},{merge:true});transaction.set(request,{runId:run.id,status:"running",requestDigest:digest,createdAt:timestamp});return{runId:run.id,status:"running",reused:false,envelope:credentialDoc.data()}});
  },

  async finishContentPackRun({ workspaceId, runId, result, errorCode, providerCalled }) {
    const workspace=database.doc(`workspaces/${workspaceId}`),run=workspace.collection("runs").doc(runId),reservation=workspace.collection("usageReservations").doc(runId);return database.runTransaction(async transaction=>{const[runDoc,reservationDoc]=await Promise.all([transaction.get(run),transaction.get(reservation)]);if(!runDoc.exists||!reservationDoc.exists||runDoc.data().tool!=="content-pack")throw new ApiError("INVALID_INPUT","실행을 찾을 수 없습니다.",404);if(runDoc.data().status!=="running"||reservationDoc.data().status!=="reserved")return{status:runDoc.data().status,reused:true};const usage=workspace.collection("usage").doc(reservationDoc.data().usagePeriod),usageDoc=await transaction.get(usage),current=usageDoc.data()||{},runsReserved=Number(current.runsReserved||0);if(!Number.isSafeInteger(runsReserved)||runsReserved<1)throw new ApiError("USAGE_STATE_INVALID","사용량 상태를 확인할 수 없습니다.",503);const succeeded=Boolean(result?.markdown),timestamp=FieldValue.serverTimestamp(),inputTokens=succeeded&&Number.isSafeInteger(result.inputTokens)?result.inputTokens:0,outputTokens=succeeded&&Number.isSafeInteger(result.outputTokens)?result.outputTokens:0;if(succeeded)transaction.set(workspace.collection("reports").doc(runId),{runId,projectId:runDoc.data().projectId,tool:"content-pack",status:"ready",title:result.creativeVideoAnalysis?"광고 소재 추천·개선":"채널별 콘텐츠 묶음",...(result.creativeVideoAnalysis?{creativeVideoAnalysis:result.creativeVideoAnalysis}:{}),summary:runDoc.data().inputSummary.campaign,channels:runDoc.data().inputSummary.channels,topicContext:runDoc.data().inputSummary.topicContext||null,markdown:result.markdown,model:result.model,generatedAt:result.generatedAt,inputTokens:result.inputTokens,outputTokens:result.outputTokens,reviewRequired:true,publishStatus:"not_published",createdAt:timestamp});transaction.set(usage,{runsReserved:runsReserved-1,runs:Number(current.runs||0)+1,succeeded:Number(current.succeeded||0)+Number(succeeded),failed:Number(current.failed||0)+Number(!succeeded),openAiAttempts:Number(current.openAiAttempts||0)+Number(providerCalled),openAiInputTokens:Number(current.openAiInputTokens||0)+inputTokens,openAiOutputTokens:Number(current.openAiOutputTokens||0)+outputTokens,updatedAt:timestamp},{merge:true});transaction.set(reservation,{status:"committed",actualRuns:1,openAiAttempts:Number(providerCalled),inputTokens,outputTokens,updatedAt:timestamp},{merge:true});transaction.set(run,{status:succeeded?"succeeded":"failed",resultReportId:succeeded?runId:null,errorCode:succeeded?null:errorCode||"PROVIDER_UNAVAILABLE",completedAt:timestamp,updatedAt:timestamp},{merge:true});transaction.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId),{status:succeeded?"succeeded":"failed",updatedAt:timestamp},{merge:true});return{status:succeeded?"succeeded":"failed",reused:false}});
  },

  async reserveBrandSearchRun({ workspaceId, uid, input, requestId }) {
    const workspace = database.doc(`workspaces/${workspaceId}`);
    const automationControl = database.doc("systemControls/automation");
    const project = workspace.collection("projects").doc(input.projectId);
    const access = workspace.collection("serverControls").doc("access");
    const subscription = workspace.collection("subscriptions").doc("current");
    const credential = providerCredentialRef(database, workspace, "naver-searchad", true);
    const trendCredential = providerCredentialRef(database, workspace, "naver-api-hub");
    const period = usagePeriod();
    const usage = workspace.collection("usage").doc(period);
    const idempotency = workspace.collection("runRequests").doc(privateIdempotencyId(uid, input.idempotencyKey));
    const digest = requestDigest(input);
    const profile = workspace.collection("reportProfiles").doc("current");

    return database.runTransaction(async transaction => {
      const [automationSnapshot, workspaceSnapshot, projectSnapshot, accessSnapshot, subscriptionSnapshot, credentialSnapshot, trendCredentialSnapshot, usageSnapshot, requestSnapshot, profileSnapshot] =
        await Promise.all([automationControl, workspace, project, access, subscription, credential, trendCredential, usage, idempotency, profile].map(ref => transaction.get(ref)));
      assertAutomationAllowed(automationSnapshot.exists ? automationSnapshot.data() : null);
      if (!workspaceSnapshot.exists || workspaceSnapshot.data().ownerUid !== uid) {
        throw new ApiError("AUTH_REQUIRED", "워크스페이스 권한을 확인할 수 없습니다.", 403);
      }
      if (!projectSnapshot.exists) throw new ApiError("INVALID_INPUT", "프로젝트를 찾을 수 없습니다.", 404);
      if (accessSnapshot.exists && accessSnapshot.data().blocked === true) {
        throw new ApiError("AUTH_REQUIRED", "현재 실행할 수 없는 계정입니다.", 403);
      }
      assertBrandKeywordScope(input,parseReportProfile(profileSnapshot));
      const plan = resolveBrandSearchPlan(subscriptionSnapshot.exists ? subscriptionSnapshot.data() : null);
      if (!credentialSnapshot.exists || credentialSnapshot.data().status !== "active" || !credentialSnapshot.data().ciphertext) {
        throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "네이버 검색광고 API 연결이 필요합니다.", 409);
      }
      if (!trendCredentialSnapshot.exists || trendCredentialSnapshot.data().status !== "active" || !trendCredentialSnapshot.data().ciphertext) {
        throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED", "오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.", 409);
      }
      if (requestSnapshot.exists) {
        const existing = requestSnapshot.data();
        if (existing.requestDigest !== digest) throw new ApiError("INVALID_INPUT", "같은 멱등키를 다른 요청에 사용할 수 없습니다.", 409);
        return { runId: existing.runId, status: existing.status || "queued", reused: true };
      }
      const currentUsage = usageSnapshot.data() || {};
      const capacity = reserveUsageCapacity({ plan, usage: currentUsage, requestedKeywords: input.keywords.length });
      const run = workspace.collection("runs").doc();
      const runInput = workspace.collection("runInputs").doc(run.id);
      const reservation = workspace.collection("usageReservations").doc(run.id);
      const timestamp = FieldValue.serverTimestamp();
      transaction.set(run, {
        projectId: input.projectId,
        tool: "brand-search",
        toolLabel: "브랜드 검색량",
        status: "queued",
        inputSummary: { brand: input.brand, keywordCount: input.keywords.length, displayPeriodDays: input.displayPeriodDays },
        requestId,
        requestDocumentId: idempotency.id,
        usagePeriod: period,
        attempt: 0,
        maxAttempts: 3,
        retryable: true,
        inputId: runInput.id,
        usageReservationId: reservation.id,
        createdAt: timestamp
      });
      transaction.set(runInput, {
        projectId: input.projectId,
        brand: input.brand,
        competitors: input.competitors,
        keywords: input.keywords,
        displayPeriodDays: input.displayPeriodDays,
        roundingUnit: input.roundingUnit,
        createdAt: timestamp
      });
      transaction.set(reservation, {
        runId: run.id,
        status: "reserved",
        runs: 1,
        keywordLookups: input.keywords.length,
        usagePeriod: period,
        createdAt: timestamp,
        updatedAt: timestamp
      });
      transaction.set(usage, {
        runsReserved: capacity.nextRunsReserved,
        keywordLookupsReserved: capacity.nextKeywordLookupsReserved,
        runs: capacity.runs,
        keywordLookups: capacity.keywordLookups,
        succeeded: capacity.succeeded,
        failed: capacity.failed,
        updatedAt: timestamp
      }, { merge: true });
      transaction.set(idempotency, { runId: run.id, status: "queued", requestDigest: digest, createdAt: timestamp });
      return { runId: run.id, status: "queued", reused: false };
    });
  }
};
