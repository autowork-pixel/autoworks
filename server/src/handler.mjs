import { normalizeCreativeVideoInput } from './creative-video.mjs';
import { normalizeDetailedReportRequest } from "./detailed-report-service.mjs";
import { ApiError, newRequestId, normalizeBrandSearchInput, normalizeProjectInput } from "./domain.mjs";
import { normalizeWeeklyAdReport } from "./weekly-ad-report.mjs";
import { normalizeCollabYouTubeInput } from "./collab-youtube.mjs";
import { normalizeCollabInstagramInput } from "./collab-instagram.mjs";
import { normalizeContentReferenceInput } from "./content-reference.mjs";
import { normalizeBrandMentionInput } from "./brand-mentions.mjs";
import { normalizeInfluencerCandidateInput } from "./influencer-candidate.mjs";
import { normalizeAuthenticityInput } from "./account-authenticity.mjs";
import { normalizeAiBlogInput } from "./ai-blog.mjs";
import { normalizeNaverVisibilityInput } from "./naver-search-visibility.mjs";
import { normalizeContentPackInput } from "./content-pack.mjs";
import { normalizeAdReportInput } from "./ad-report.mjs";

const maximumBodyBytes = 64 * 1024;

function json(response, status, body, requestId) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-request-id": requestId
  });
  response.end(JSON.stringify(body));
}

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function csv(response, report, runId, requestId) {
  const header = ["날짜", "키워드", "PC 추정 검색량", "모바일 추정 검색량", "합계 추정 검색량", "데이터랩 비율", "PC 월간 검색량", "모바일 월간 검색량", "월간 합계", "월간 기준시각"];
  const rows = report.rows.flatMap(item => {
    const recordedAt = item.recordedAt instanceof Date ? item.recordedAt : item.recordedAt?.toDate?.();
    const recorded = recordedAt instanceof Date ? recordedAt.toISOString() : String(item.recordedAt || "");
    const daily = Array.isArray(item.daily) && item.daily.length ? item.daily : [{ date: "", pc: item.pc, mobile: item.mobile, total: item.total, ratio: "" }];
    return daily.map(day => [day.date, item.keyword, day.pc, day.mobile, day.total, day.ratio, item.pc, item.mobile, item.total, recorded]);
  });
  const body = `\ufeff${[header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
  response.writeHead(200, {
    "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="brand-search-${runId}.csv"`,
    "cache-control": "no-store", "x-content-type-options": "nosniff", "x-request-id": requestId
  });
  response.end(body);
}

async function readJson(request, limit = maximumBodyBytes) {
  let size = 0;
  let tooLarge = false;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) {
      tooLarge = true;
      continue;
    }
    chunks.push(chunk);
  }
  if (tooLarge) throw new ApiError("INVALID_INPUT", "요청 본문이 너무 큽니다.", 413);
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError("INVALID_INPUT", "JSON 형식이 올바르지 않습니다.");
  }
}

function bearer(request) {
  const value = request.headers.authorization;
  const match = typeof value === "string" && value.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new ApiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);
  return match[1];
}

import { normalizeAdLibraryInput } from "./ad-library.mjs";

export function createHandler({ verifyIdToken, repository, credentialService, collabYouTubeService, collabInstagramService, contentReferenceService, influencerCandidateService, accountAuthenticityService, aiBlogService, naverVisibilityService, contentPackService, creativeVideoService, creativeTrendPlanService, adReportService, adLibraryService, brandMentionService, detailedReportService, taskDispatcher, logger = console }) {
  return async function handler(request, response) {
    const requestId = newRequestId();
    try {
      if (request.method === "GET" && request.url === "/health-check") {
        return json(response, 200, { ok: true }, requestId);
      }
      const detailMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/detailed-report$/);
      if (request.method === "POST" && detailMatch && detailedReportService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) throw new ApiError("INVALID_INPUT","JSON 요청이 필요합니다.",415);
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); } catch { throw new ApiError("AUTH_REQUIRED","로그인을 확인해주세요.",401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED","로그인을 확인해주세요.",401);
        const input = normalizeDetailedReportRequest(await readJson(request));
        const html = await detailedReportService.render({ workspaceId:detailMatch[1], uid:decoded.uid, input });
        response.writeHead(200, {"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});
        return response.end(html);
      }
      const projectMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/projects$/);
      if (request.method === "POST" && projectMatch) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
          throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        }
        const token = bearer(request);
        let decoded;
        try {
          decoded = await verifyIdToken(token);
        } catch {
          throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const result = await repository.createProject({
          workspaceId: projectMatch[1], uid: decoded.uid, input: normalizeProjectInput(await readJson(request))
        });
        return json(response, 201, { ...result, requestId }, requestId);
      }
      const weeklyMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/weekly-ad-reports$/);
      if (request.method === "POST" && weeklyMatch) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
          throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        }
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); }
        catch { throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const input = normalizeWeeklyAdReport(await readJson(request, 4 * 1024 * 1024));
        const result = await repository.saveWeeklyAdReport({ workspaceId: weeklyMatch[1], uid: decoded.uid, input });
        return json(response, result.reused ? 200 : 201, { ...result, requestId }, requestId);
      }
      const libraryMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/ad-library-runs$/);
      if (request.method === "POST" && libraryMatch && adLibraryService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) throw new ApiError("INVALID_INPUT","JSON 요청이 필요합니다.",415);
        let decoded;try { decoded=await verifyIdToken(bearer(request)); } catch { throw new ApiError("AUTH_REQUIRED","로그인을 확인해주세요.",401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED","로그인을 확인해주세요.",401);
        const result = await adLibraryService.run({workspaceId:libraryMatch[1],uid:decoded.uid,input:normalizeAdLibraryInput(await readJson(request))});
        return json(response,result.reused?200:201,{...result,requestId},requestId);
      }
      const adReportMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/ad-report-runs$/);
      if (request.method === "POST" && adReportMatch && adReportService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
          throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        }
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); }
        catch { throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const result = await adReportService.run({ workspaceId: adReportMatch[1], uid: decoded.uid, input: normalizeAdReportInput(await readJson(request)) });
        return json(response, result.reused ? 200 : 201, { ...result, requestId }, requestId);
      }
      const collabMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/collab-youtube-runs$/);
      if (request.method === "POST" && collabMatch && collabYouTubeService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
          throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        }
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); }
        catch { throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const input = normalizeCollabYouTubeInput(await readJson(request));
        const result = await collabYouTubeService.run({ workspaceId: collabMatch[1], uid: decoded.uid, input });
        return json(response, result.reused ? 200 : 201, { ...result, requestId }, requestId);
      }
      const instagramMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/collab-instagram-runs$/);
      if (request.method === "POST" && instagramMatch && collabInstagramService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
          throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        }
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); }
        catch { throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const input = normalizeCollabInstagramInput(await readJson(request));
        const result = await collabInstagramService.run({ workspaceId: instagramMatch[1], uid: decoded.uid, input });
        return json(response, result.reused ? 200 : 201, { ...result, requestId }, requestId);
      }
      const referenceMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/content-reference-runs$/);
      const mentionsMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/brand-mention-runs$/);
      if(request.method==="POST"&&mentionsMatch&&brandMentionService){
        if(!String(request.headers["content-type"]||"").toLowerCase().startsWith("application/json"))throw new ApiError("INVALID_INPUT","Content-Type은 application/json이어야 합니다.",415);
        let decoded;try{decoded=await verifyIdToken(bearer(request))}catch{throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401)}
        if(!decoded?.uid)throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401);
        const result=await brandMentionService.run({workspaceId:mentionsMatch[1],uid:decoded.uid,input:normalizeBrandMentionInput(await readJson(request))});
        return json(response,result.reused?200:201,{...result,requestId},requestId);
      }
      if (request.method === "POST" && referenceMatch && contentReferenceService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
          throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        }
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); }
        catch { throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const input = normalizeContentReferenceInput(await readJson(request));
        const result = await contentReferenceService.run({ workspaceId: referenceMatch[1], uid: decoded.uid, input });
        return json(response, result.reused ? 200 : 201, { ...result, requestId }, requestId);
      }
      const influencerMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/influencer-candidate-runs$/);
      if (request.method === "POST" && influencerMatch && influencerCandidateService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); }
        catch { throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const input = normalizeInfluencerCandidateInput(await readJson(request));
        const result = await influencerCandidateService.run({ workspaceId: influencerMatch[1], uid: decoded.uid, input });
        return json(response, result.reused ? 200 : 201, { ...result, requestId }, requestId);
      }
      const authenticityMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/account-authenticity-runs$/);
      if(request.method==="POST"&&authenticityMatch&&accountAuthenticityService){
        if(!String(request.headers["content-type"]||"").toLowerCase().startsWith("application/json"))throw new ApiError("INVALID_INPUT","Content-Type은 application/json이어야 합니다.",415);
        let decoded;try{decoded=await verifyIdToken(bearer(request))}catch{throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401)}
        if(!decoded?.uid)throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401);
        const result=await accountAuthenticityService.run({workspaceId:authenticityMatch[1],uid:decoded.uid,input:normalizeAuthenticityInput(await readJson(request))});
        return json(response,result.reused?200:201,{...result,requestId},requestId);
      }
      const aiBlogMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/ai-blog-runs$/);
      if (request.method === "POST" && aiBlogMatch && aiBlogService) {
        if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
        let decoded;
        try { decoded = await verifyIdToken(bearer(request)); } catch { throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401); }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const result = await aiBlogService.run({ workspaceId: aiBlogMatch[1], uid: decoded.uid, input: normalizeAiBlogInput(await readJson(request)) });
        return json(response, result.reused ? 200 : 201, { ...result, requestId }, requestId);
      }
      const visibilityMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/naver-visibility-runs$/);
      if(request.method==="POST"&&visibilityMatch&&naverVisibilityService){if(!String(request.headers["content-type"]||"").toLowerCase().startsWith("application/json"))throw new ApiError("INVALID_INPUT","Content-Type은 application/json이어야 합니다.",415);let decoded;try{decoded=await verifyIdToken(bearer(request))}catch{throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401)}if(!decoded?.uid)throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401);const result=await naverVisibilityService.run({workspaceId:visibilityMatch[1],uid:decoded.uid,input:normalizeNaverVisibilityInput(await readJson(request))});return json(response,result.reused?200:201,{...result,requestId},requestId)}
      const trendPlanMatch=request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/creative-trend-plan$/);
      if(request.method==='POST'&&trendPlanMatch&&creativeTrendPlanService){
        if(!String(request.headers['content-type']||'').toLowerCase().startsWith('application/json'))throw new ApiError('INVALID_INPUT','JSON 요청이 필요합니다.',415);
        let decoded;try{decoded=await verifyIdToken(bearer(request));}catch{throw new ApiError('AUTH_REQUIRED','로그인을 확인해주세요.',401);}
        if(!decoded?.uid)throw new ApiError('AUTH_REQUIRED','로그인을 확인해주세요.',401);
        const result=await creativeTrendPlanService.plan({workspaceId:trendPlanMatch[1],uid:decoded.uid,input:await readJson(request)});return json(response,200,result,requestId);
      }
      const videoMatch=request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/creative-video-runs$/);
      if(request.method==='POST'&&videoMatch&&creativeVideoService){if(!String(request.headers['content-type']||'').toLowerCase().startsWith('application/json'))throw new ApiError('INVALID_INPUT','Content-Type은 application/json이어야 합니다.',415);let decoded;try{decoded=await verifyIdToken(bearer(request));}catch{throw new ApiError('AUTH_REQUIRED','로그인을 다시 확인해주세요.',401);}if(!decoded?.uid)throw new ApiError('AUTH_REQUIRED','로그인을 다시 확인해주세요.',401);const result=await creativeVideoService.run({workspaceId:videoMatch[1],uid:decoded.uid,input:normalizeCreativeVideoInput(await readJson(request,3*1024*1024))});return json(response,result.reused?200:201,{...result,requestId},requestId);}
      const packMatch=request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/content-pack-runs$/);if(request.method==="POST"&&packMatch&&contentPackService){if(!String(request.headers["content-type"]||"").toLowerCase().startsWith("application/json"))throw new ApiError("INVALID_INPUT","Content-Type은 application/json이어야 합니다.",415);let decoded;try{decoded=await verifyIdToken(bearer(request))}catch{throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401)}if(!decoded?.uid)throw new ApiError("AUTH_REQUIRED","로그인을 다시 확인해주세요.",401);const result=await contentPackService.run({workspaceId:packMatch[1],uid:decoded.uid,input:normalizeContentPackInput(await readJson(request))});return json(response,result.reused?200:201,{...result,requestId},requestId)}
      const credentialMatch = request.url?.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/provider-credentials\/(naver-searchad|naver-search|naver-api-hub|youtube|apify|openai|meta-ads|meta-adlibrary|google-ads|kakao-moment|higgsfield)$/);
      if (credentialMatch && credentialService) {
        const token = bearer(request);
        let decoded;
        try {
          decoded = await verifyIdToken(token);
        } catch {
          throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const context = { workspaceId: credentialMatch[1], provider: credentialMatch[2], uid: decoded.uid };
        if (request.method === "GET") return json(response, 200, await credentialService.status(context), requestId);
        if (request.method === "DELETE") return json(response, 200, await credentialService.remove(context), requestId);
        if (request.method === "PUT") {
          if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
            throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
          }
          return json(response, 200, await credentialService.save({ ...context, credentials: await readJson(request) }), requestId);
        }
        throw new ApiError("NOT_FOUND", "요청 경로를 찾을 수 없습니다.", 404);
      }
      const runUrl = new URL(request.url || "/", "http://localhost");
      const cancelMatch = runUrl.pathname.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/brand-search-runs\/([A-Za-z0-9_-]{1,128}):cancel$/);
      if (request.method === "POST" && cancelMatch) {
        const token = bearer(request);
        let decoded;
        try {
          decoded = await verifyIdToken(token);
        } catch {
          throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const projectId = runUrl.searchParams.get("projectId");
        if (!projectId || !/^[A-Za-z0-9_-]{1,128}$/.test(projectId)) throw new ApiError("INVALID_INPUT", "projectId 형식이 올바르지 않습니다.");
        const result = await repository.cancelBrandSearchRun({ workspaceId: cancelMatch[1], runId: cancelMatch[2], projectId, uid: decoded.uid });
        return json(response, 200, { runId: cancelMatch[2], status: result.status, reused: Boolean(result.reused), requestId }, requestId);
      }
      const reportMatch = runUrl.pathname.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/brand-search-runs\/([A-Za-z0-9_-]{1,128})\/report\.csv$/);
      const runMatch = runUrl.pathname.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/brand-search-runs\/([A-Za-z0-9_-]{1,128})$/);
      if (request.method === "GET" && (reportMatch || runMatch)) {
        const token = bearer(request);
        let decoded;
        try {
          decoded = await verifyIdToken(token);
        } catch {
          throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const route = reportMatch || runMatch;
        const projectId = runUrl.searchParams.get("projectId");
        if (!projectId || !/^[A-Za-z0-9_-]{1,128}$/.test(projectId)) throw new ApiError("INVALID_INPUT", "projectId 형식이 올바르지 않습니다.");
        const context = { workspaceId: route[1], runId: route[2], projectId, uid: decoded.uid };
        if (reportMatch) return csv(response, await repository.getBrandSearchReport(context), route[2], requestId);
        return json(response, 200, { ...await repository.getBrandSearchRun(context), requestId }, requestId);
      }
      const listUrl = new URL(request.url || "/", "http://localhost");
      const match = listUrl.pathname.match(/^\/v1\/workspaces\/([A-Za-z0-9_-]{1,128})\/brand-search-runs$/);
      if (request.method === "GET" && match) {
        const token = bearer(request);
        let decoded;
        try {
          decoded = await verifyIdToken(token);
        } catch {
          throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        }
        if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
        const rawLimit = listUrl.searchParams.get("limit");
        const limit = rawLimit === null ? 20 : Number(rawLimit);
        if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new ApiError("INVALID_INPUT", "목록 개수는 1~20이어야 합니다.");
        const projectId = listUrl.searchParams.get("projectId");
        if (projectId !== null && !/^[A-Za-z0-9_-]{1,128}$/.test(projectId)) throw new ApiError("INVALID_INPUT", "projectId 형식이 올바르지 않습니다.");
        return json(response, 200, { runs: await repository.listBrandSearchRuns({ workspaceId: match[1], uid: decoded.uid, projectId, limit }), requestId }, requestId);
      }
      if (request.method !== "POST" || !match || listUrl.search) throw new ApiError("NOT_FOUND", "요청 경로를 찾을 수 없습니다.", 404);
      if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
        throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
      }
      const token = bearer(request);
      let decoded;
      try {
        decoded = await verifyIdToken(token);
      } catch {
        throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
      }
      if (!decoded?.uid) throw new ApiError("AUTH_REQUIRED", "로그인을 다시 확인해주세요.", 401);
      const input = normalizeBrandSearchInput(await readJson(request));
      const result = await repository.reserveBrandSearchRun({
        workspaceId: match[1],
        uid: decoded.uid,
        input,
        requestId
      });
      if (taskDispatcher) await taskDispatcher.dispatch({ workspaceId: match[1], runId: result.runId });
      return json(response, result.reused ? 200 : 202, {
        runId: result.runId,
        status: result.status,
        reused: Boolean(result.reused),
        requestId
      }, requestId);
    } catch (error) {
      if (error instanceof ApiError) {
        return json(response, error.status, { error: { code: error.code, message: error.message }, requestId }, requestId);
      }
      logger.error("request_failed", { requestId, code: "INTERNAL_ERROR" });
      return json(response, 500, { error: { code: "INTERNAL_ERROR", message: "요청을 처리하지 못했습니다." }, requestId }, requestId);
    }
  };
}


