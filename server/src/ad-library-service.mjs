import { credentialScope } from "./operator-credentials.mjs";
import { ApiError } from "./domain.mjs";
import { decryptCredentialPayload } from "./credential-crypto.mjs";
import { fetchAdLibrary } from "./ad-library.mjs";

export function createAdLibraryService({ repository, keyManager, collect = fetchAdLibrary }) {
  return { async run({ workspaceId, uid, input }) {
    const reserved = await repository.reserveAdReportRun({ workspaceId, uid, input });
    if (reserved.reused) return reserved;
    let providerCalled = false;
    try {
      const key = await keyManager.decryptDataKey({ workspaceId: credentialScope(reserved.envelope,workspaceId), provider: input.provider, encryptedDataKey: reserved.envelope.encryptedDataKey, keyVersion: reserved.envelope.keyVersion });
      let credentials;
      try { credentials = decryptCredentialPayload({ provider: input.provider, envelope: reserved.envelope, plaintextDataKey: key }); }
      finally { key.fill(0); }
      providerCalled = true;
      const result = await collect({ input, credentials });
      const finished = await repository.finishAdReportRun({ workspaceId, runId: reserved.runId, result: { ...result, provider: input.provider }, providerCalled });
      return { ...result, runId: reserved.runId, status: finished.status, reused: false };
    } catch (error) {
      await repository.finishAdReportRun({ workspaceId, runId: reserved.runId, errorCode: error instanceof ApiError ? error.code : "PROVIDER_UNAVAILABLE", providerCalled });
      throw error;
    }
  }};
}
