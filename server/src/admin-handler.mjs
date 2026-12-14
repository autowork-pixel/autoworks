import { ApiError, newRequestId } from "./domain.mjs";
import { normalizeWeeklyPublication } from "./weekly-report-publication.mjs";

function json(response, status, body, requestId) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-request-id": requestId });
  response.end(JSON.stringify(body));
}

async function body(request, maximum = 16 * 1024) {
  let size = 0; const chunks = [];
  for await (const chunk of request) { size += chunk.length; if (size > maximum) throw new ApiError("INVALID_INPUT", "요청 본문이 너무 큽니다.", 413); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new ApiError("INVALID_INPUT", "JSON 형식이 올바르지 않습니다."); }
}

export function createAdminHandler({ verifyIdToken, repository, operatorCredentialService, logger = console }) {
  return async (request, response) => {
    const requestId = newRequestId();
    try {
      const parsedUrl = new URL(request.url || "/", "http://localhost");
      const sessionMatch=parsedUrl.pathname==='/v1/admin/session'&&!parsedUrl.search;
      const operatorImport=parsedUrl.pathname==='/v1/admin/provider-credentials:import-own'&&!parsedUrl.search&&request.method==='POST';
      const operatorMatch=!parsedUrl.search&&parsedUrl.pathname.match(/^\/v1\/admin\/provider-credentials\/(naver-searchad|naver-api-hub|naver-search|youtube|apify|openai|meta-adlibrary)$/);
      const weeklyMatch = parsedUrl.pathname.match(/^\/v1\/admin\/workspaces\/([A-Za-z0-9_-]{1,128})\/weekly-reports\/(\d{4}-\d{2}-\d{2})$/);
      const accessMatch = request.url?.match(/^\/v1\/admin\/workspaces\/([A-Za-z0-9_-]{1,128})\/access$/);
      const inquiryMatch = request.url?.match(/^\/v1\/admin\/workspaces\/([A-Za-z0-9_-]{1,128})\/inquiries\/([A-Za-z0-9_-]{1,128}):answer$/);
      const inquiryStatusMatch = request.url?.match(/^\/v1\/admin\/workspaces\/([A-Za-z0-9_-]{1,128})\/inquiries\/([A-Za-z0-9_-]{1,128}):status$/);
      const automationMatch = parsedUrl.pathname === "/v1/admin/system/automation" && !parsedUrl.search;
      const automationAuditMatch = parsedUrl.pathname === "/v1/admin/system/automation/audit-logs";
      const validGet = request.method === "GET" && (automationMatch || automationAuditMatch || sessionMatch || operatorMatch);
      const validPut = request.method === "PUT" && (accessMatch || inquiryMatch || inquiryStatusMatch || automationMatch || weeklyMatch || operatorMatch);
      if (!validGet && !validPut && !operatorImport && !(request.method==='DELETE'&&operatorMatch)) throw new ApiError("NOT_FOUND", "요청 경로를 찾을 수 없습니다.", 404);
      const bearer = String(request.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
      if (!bearer) throw new ApiError("AUTH_REQUIRED", "관리자 로그인이 필요합니다.", 401);
      let decoded; try { decoded = await verifyIdToken(bearer[1]); } catch { throw new ApiError("AUTH_REQUIRED", "관리자 로그인을 다시 확인해주세요.", 401); }
      if (!decoded?.uid || (decoded.admin !== true && !(typeof repository.isReportAdmin==='function' && await repository.isReportAdmin(decoded.uid)))) throw new ApiError("AUTH_REQUIRED", "관리자 권한이 필요합니다.", 403);
      if(sessionMatch)return json(response,200,{admin:true,uid:decoded.uid,requestId},requestId);
      if(operatorImport&&operatorCredentialService)return json(response,200,await operatorCredentialService.importOwn({uid:decoded.uid}),requestId);
      if(operatorMatch&&operatorCredentialService){
        const context={provider:operatorMatch[1],uid:decoded.uid};
        if(request.method==='GET')return json(response,200,await operatorCredentialService.status(context),requestId);
        if(request.method==='DELETE')return json(response,200,await operatorCredentialService.remove(context),requestId);
        if(!String(request.headers['content-type']||'').toLowerCase().startsWith('application/json'))throw new ApiError('INVALID_INPUT','Content-Type은 application/json이어야 합니다.',415);
        return json(response,200,await operatorCredentialService.save({...context,credentials:await body(request)}),requestId);
      }
      if (validGet) {
        if (automationAuditMatch) {
          const rawLimit = parsedUrl.searchParams.get("limit");
          const limit = rawLimit === null ? 20 : Number(rawLimit);
          if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new ApiError("INVALID_INPUT", "감사 기록 개수는 1~50이어야 합니다.");
          return json(response, 200, { audits: await repository.listAutomationAudits({ limit }), requestId }, requestId);
        }
        const result = await repository.getAutomationControl();
        return json(response, 200, { blocked: result.blocked, reason: result.reason, source: result.source, updatedAt: result.updatedAt, requestId }, requestId);
      }
      if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) throw new ApiError("INVALID_INPUT", "Content-Type은 application/json이어야 합니다.", 415);
      const input = await body(request, weeklyMatch ? 900 * 1024 : 16 * 1024);
      if (weeklyMatch) {
        const normalized = normalizeWeeklyPublication(input, weeklyMatch[2]);
        const result = await repository.save({workspaceId:weeklyMatch[1],actorUid:decoded.uid,input:normalized,requestId});
        return json(response,200,{...result,requestId},requestId);
      }
      if (automationMatch) {
        const reason = typeof input.reason === "string" ? input.reason.trim() : "";
        const confirmation = input.blocked ? "BLOCK_AUTOMATION" : "RESUME_AUTOMATION";
        if (typeof input.blocked !== "boolean" || input.confirmation !== confirmation || reason.length < 10 || reason.length > 500 || /[\r\n\0]/.test(reason)) throw new ApiError("INVALID_INPUT", "자동화 상태, 확인 문구와 10~500자의 사유가 필요합니다.");
        const result = await repository.setAutomationBlocked({ blocked: input.blocked, reason, actorUid: decoded.uid, requestId });
        return json(response, 200, { blocked: result.blocked, reused: result.reused, requestId }, requestId);
      }
      if (accessMatch) {
        const reason = typeof input.reason === "string" ? input.reason.trim() : "";
        if (typeof input.blocked !== "boolean" || reason.length < 5 || reason.length > 500 || /[\r\n\0]/.test(reason)) throw new ApiError("INVALID_INPUT", "차단 여부와 5~500자의 사유가 필요합니다.");
        const result = await repository.setWorkspaceBlocked({ workspaceId: accessMatch[1], blocked: input.blocked, reason, actorUid: decoded.uid, requestId });
        return json(response, 200, { workspaceId: accessMatch[1], blocked: result.blocked, reused: result.reused, requestId }, requestId);
      }
      if (inquiryMatch) {
        const reply = typeof input.reply === "string" ? input.reply.trim() : "";
        if (reply.length < 1 || reply.length > 4000 || /\0/.test(reply)) throw new ApiError("INVALID_INPUT", "1~4000자의 답변이 필요합니다.");
        const result = await repository.answerInquiry({ workspaceId: inquiryMatch[1], inquiryId: inquiryMatch[2], reply, actorUid: decoded.uid, requestId });
        return json(response, 200, { workspaceId: inquiryMatch[1], inquiryId: inquiryMatch[2], status: result.status, reused: result.reused, requestId }, requestId);
      }
      const reason = typeof input.reason === "string" ? input.reason.trim() : "";
      if (!["reviewing", "closed"].includes(input.status) || reason.length < 5 || reason.length > 500 || /[\r\n\0]/.test(reason)) throw new ApiError("INVALID_INPUT", "문의 상태와 5~500자의 사유가 필요합니다.");
      const result = await repository.updateInquiryStatus({ workspaceId: inquiryStatusMatch[1], inquiryId: inquiryStatusMatch[2], status: input.status, reason, actorUid: decoded.uid, requestId });
      return json(response, 200, { workspaceId: inquiryStatusMatch[1], inquiryId: inquiryStatusMatch[2], status: result.status, reused: result.reused, requestId }, requestId);
    } catch (error) {
      if (error instanceof ApiError) return json(response, error.status, { error: { code: error.code, message: error.message }, requestId }, requestId);
      logger.error("admin_request_failed", { requestId, code: "INTERNAL_ERROR" });
      return json(response, 500, { error: { code: "INTERNAL_ERROR", message: "요청을 처리하지 못했습니다." }, requestId }, requestId);
    }
  };
}
