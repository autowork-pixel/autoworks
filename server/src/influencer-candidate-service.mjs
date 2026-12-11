import { rankCandidates } from "./report-intelligence.mjs";
import { ApiError } from "./domain.mjs";
import { decryptCredentialPayload } from "./credential-crypto.mjs";
import { searchInfluencerCandidates } from "./influencer-candidate.mjs";

export function createInfluencerCandidateService({ repository, keyManager, search = searchInfluencerCandidates }) {
  return { async run({ workspaceId, uid, input }) {
    const reserved = await repository.reserveInfluencerCandidateRun({ workspaceId, uid, input });
    if (reserved.reused) return reserved;
    let providerCalled = false;
    try {
      const provider=input.platform&&input.platform!=="YouTube"?"apify":"youtube";
      const plaintextDataKey = await keyManager.decryptDataKey({ workspaceId, provider, encryptedDataKey: reserved.envelope.encryptedDataKey, keyVersion: reserved.envelope.keyVersion });
      let credentials;
      try { credentials = decryptCredentialPayload({ provider, envelope: reserved.envelope, plaintextDataKey }); }
      finally { plaintextDataKey.fill(0); }
      providerCalled = true;
      const result = await search({ input, apiKey: credentials.apiKey, apifyToken:credentials.token });
      const candidates = result.rows.map(row=>({ ...row, platform:row.platform || "YouTube", channelUrl:row.channelUrl || (row.channelId ? "https://www.youtube.com/channel/"+encodeURIComponent(row.channelId) : null) }));
      const identified = candidates.filter(row=>row.channelUrl);
      const unidentified = candidates.filter(row=>!row.channelUrl).map(row=>({...row, selectionReason:"계정 식별 정보가 없어 수집원을 확인해야 합니다.",collectionStatus:"식별 정보 보완 필요"}));
      result.rows = [...rankCandidates(identified, input), ...unidentified];
      const finished = await repository.finishInfluencerCandidateRun({ workspaceId, runId: reserved.runId, result, providerCalled });
      return { runId: reserved.runId, status: finished.status, reused: false, ...result };
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "PROVIDER_UNAVAILABLE";
      await repository.finishInfluencerCandidateRun({ workspaceId, runId: reserved.runId, errorCode: code, providerCalled });
      throw error;
    }
  } };
}
