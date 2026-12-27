import { credentialScope } from "./operator-credentials.mjs";
import {excludeRecommended,recommendedAccounts} from './recommendation-history.mjs';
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
      const history=repository.loadInfluencerRecommendationHistory?await repository.loadInfluencerRecommendationHistory({workspaceId,uid,projectId:input.projectId,platform:input.platform||'YouTube'}):{windowDays:30,sourceReportCount:0,legacyReportCount:0,platformRunCount:0,accountKeys:[]};
      const sourceContext=repository.loadDetailedReportSources?await repository.loadDetailedReportSources({workspaceId,uid,projectId:input.projectId,reportIds:[]}):null;
      const brandAccountNames=sourceContext?.profile?.brandName===input.brand&&sourceContext?.project?.brandName===input.brand?[input.brand,...(sourceContext.profile.competitors||[]).map(row=>row.name).filter(Boolean)]:[input.brand];
      const provider=input.platform&&input.platform!=="YouTube"?"apify":"youtube";
      const plaintextDataKey = await keyManager.decryptDataKey({ workspaceId: credentialScope(reserved.envelope,workspaceId), provider, encryptedDataKey: reserved.envelope.encryptedDataKey, keyVersion: reserved.envelope.keyVersion });
      let credentials;
      try { credentials = decryptCredentialPayload({ provider, envelope: reserved.envelope, plaintextDataKey }); }
      finally { plaintextDataKey.fill(0); }
      providerCalled = true;
      const result = await search({ input:{...input,brandAccountNames,searchOffset:(input.searchOffset||0)+history.platformRunCount}, excludedAccountKeys:history.accountKeys, apiKey: credentials.apiKey, apifyToken:credentials.token });
      if(result.searchPlan?.discoveryBasis==='category-recent-performance')result.rows=result.rows.filter(row=>row.categoryPostCount>0&&row.collaborationDecision!=='제외 검토'&&/[가-힣]/.test([row.channelTitle,...(row.recentPosts||[]).map(p=>p.title||p.caption)].join(' ')));
      const candidates = result.rows.map(row=>({ ...row, platform:row.platform || "YouTube", channelUrl:row.channelUrl || (row.channelId ? "https://www.youtube.com/channel/"+encodeURIComponent(row.channelId) : null) }));
      const identified = candidates.filter(row=>row.channelUrl);
      const unidentified = candidates.filter(row=>!row.channelUrl).map(row=>({...row, selectionReason:"계정 식별 정보가 없어 수집원을 확인해야 합니다.",collectionStatus:"식별 정보 보완 필요"}));
      const filtered=excludeRecommended([...rankCandidates(identified,input),...unidentified],history.accountKeys);
      result.rows=filtered.rows.slice(0,10);
      result.recommendationHistory={windowDays:30,sourceReportCount:history.sourceReportCount,legacyReportCount:history.legacyReportCount,excludedCount:(result.historyExcludedCount||0)+filtered.excludedCount};
      result.recommendedAccounts=recommendedAccounts(result.rows);
      result.recommendedAccountIds=result.recommendedAccounts.map(r=>r.key);
      const finished = await repository.finishInfluencerCandidateRun({ workspaceId, runId: reserved.runId, result, providerCalled });
      return { runId: reserved.runId, status: finished.status, reused: false, ...result, ...(finished.rows?{rows:finished.rows,recommendedAccounts:finished.recommendedAccounts,recommendedAccountIds:finished.recommendedAccountIds,recommendationHistory:finished.recommendationHistory}:{}) };
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "PROVIDER_UNAVAILABLE";
      await repository.finishInfluencerCandidateRun({ workspaceId, runId: reserved.runId, errorCode: code, providerCalled });
      throw error;
    }
  } };
}
