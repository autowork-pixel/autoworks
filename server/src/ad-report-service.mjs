import { credentialScope } from "./operator-credentials.mjs";
import { analyzeDisplay } from "./report-intelligence.mjs";
import { ApiError } from "./domain.mjs";
import { decryptCredentialPayload } from "./credential-crypto.mjs";
import { summarizeAdPerformance } from "./ad-performance.mjs";
import { fetchAdReport } from "./ad-report-client.mjs";

export function createAdReportService({ repository, keyManager, fetchReport = fetchAdReport }) {
  return {
    async run({ workspaceId, uid, input }) {
      const reserved = await repository.reserveAdReportRun({ workspaceId, uid, input });
      if (reserved.reused) return reserved;
      let providerCalled = false;
      let stage = '연결 확인';
      try {
        const plaintextDataKey = await keyManager.decryptDataKey({ workspaceId: credentialScope(reserved.envelope,workspaceId), provider: input.provider,
          encryptedDataKey: reserved.envelope.encryptedDataKey, keyVersion: reserved.envelope.keyVersion });
        let credentials;
        try { credentials = decryptCredentialPayload({ provider: input.provider, envelope: reserved.envelope, plaintextDataKey }); }
        finally { plaintextDataKey.fill(0); }
        providerCalled = true;
        stage = '성과 수집';
        const rows = await fetchReport({ provider: input.provider, input, credentials });
        stage = '성과 계산';
        const result = { provider: input.provider, since: input.since, until: input.until, rows, ...(rows.previousRows?{previousRows:rows.previousRows}:{}), ...(rows.keywordStats?{keywordStats:rows.keywordStats}:{}), ...(rows.searchTerms?{searchTerms:rows.searchTerms}:{}), summary: summarizeAdPerformance(rows), detail: analyzeDisplay(rows) };
        stage = '결과 저장';
        const finished = await repository.finishAdReportRun({ workspaceId, runId: reserved.runId, result, providerCalled });
        return { runId: reserved.runId, status: finished.status, reused: false, ...result };
      } catch (error) {
        const code = error instanceof ApiError ? error.code : "PROVIDER_UNAVAILABLE";
        await repository.finishAdReportRun({ workspaceId, runId: reserved.runId, errorCode: code, providerCalled });
        if (!(error instanceof ApiError)) {const name=['TypeError','ReferenceError','RangeError'].includes(error?.name)?error.name:'저장 또는 처리 오류';const code=Number.isInteger(error?.code)?' · 코드 '+error.code:'';throw new ApiError('PROVIDER_UNAVAILABLE',stage+' 단계 오류 · '+name+code,502);}
        throw error;
      }
    }
  };
}
