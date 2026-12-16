import { ApiError } from "./domain.mjs";
import { encryptCredentialPayload, decryptCredentialPayload } from "./credential-crypto.mjs";
import { isSharedProvider } from './operator-credentials.mjs';

const supportedProviders = new Set(["naver-searchad", "naver-search", "naver-api-hub", "youtube", "apify", "openai", "meta-ads", "meta-adlibrary", "google-ads", "kakao-moment", "higgsfield"]);

const hintFields = Object.freeze({
  "meta-ads": "adAccountId",
  "google-ads": "customerId",
  "kakao-moment": "adAccountId"
});

function providerName(value) {
  if (!supportedProviders.has(value)) throw new ApiError("INVALID_INPUT", "지원하지 않는 API 연결입니다.");
  return value;
}

function keyHint(value) {
  const compact = String(value || "").trim();
  return compact.length <= 4 ? "••••" : `••••${compact.slice(-4)}`;
}

export function createCredentialService({ keyManager, repository, now = () => new Date(), operatorManaged = false }) {
  return {
    async save({ workspaceId, uid, provider, credentials }) {
      const selectedProvider = providerName(provider);
      if (!operatorManaged && isSharedProvider(selectedProvider)) throw new ApiError('INVALID_INPUT','오토웍스가 관리하는 연결입니다. 고객 API 키를 등록할 필요가 없습니다.',403);
      const accountOnly=selectedProvider==="naver-searchad"&&credentials&&typeof credentials==="object"&&Object.keys(credentials).length===1&&Object.hasOwn(credentials,"customerId");
      let expectedCiphertext;
      if(accountOnly){
        if(operatorManaged||!/^\d{1,20}$/.test(String(credentials.customerId||"")))throw new ApiError("INVALID_INPUT","검색광고 API 관리 화면의 CUSTOMER_ID를 입력해주세요.");
        const envelope=await repository.loadOwnCredential({workspaceId,uid,provider:selectedProvider});
        if(!envelope||envelope.status!=="active")throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED","기존 API 연결을 먼저 등록해주세요.",409);
        const dataKey=await keyManager.decryptDataKey({workspaceId,provider:selectedProvider,encryptedDataKey:envelope.encryptedDataKey,keyVersion:envelope.keyVersion});
        try{credentials={...decryptCredentialPayload({provider:selectedProvider,envelope,plaintextDataKey:dataKey}),customerId:String(credentials.customerId)};}
        finally{dataKey.fill(0);}
        expectedCiphertext=envelope.ciphertext;
      }
      const generated = await keyManager.generateDataKey({ workspaceId, provider: selectedProvider });
      if (!Buffer.isBuffer(generated?.plaintextDataKey)) throw new Error("Key manager did not return a plaintext data key");
      try {
        const envelope = encryptCredentialPayload({
          credentials, provider: selectedProvider,
          plaintextDataKey: generated.plaintextDataKey,
          encryptedDataKey: generated.encryptedDataKey,
          keyVersion: generated.keyVersion
        });
        const hintValue = credentials[hintFields[selectedProvider]] || credentials.apiKey || credentials.token || credentials.clientId;
        await repository.saveCredential({
          workspaceId,
          uid,
          provider: selectedProvider,
          ...(expectedCiphertext?{expectedCiphertext}:{}),
          document: { ...envelope, apiKeyHint: keyHint(hintValue), status: "active", updatedAt: now() }
        });
        return { provider: selectedProvider, status: "active", apiKeyHint: keyHint(hintValue),...(accountOnly?{customerId:credentials.customerId}: {}) };
      } finally {
        generated.plaintextDataKey.fill(0);
      }
    },

    async remove({ workspaceId, uid, provider }) {
      const selectedProvider = providerName(provider);
      if (!operatorManaged && isSharedProvider(selectedProvider)) throw new ApiError('INVALID_INPUT','오토웍스가 관리하는 연결입니다. 고객 화면에서 해제할 수 없습니다.',403);
      await repository.deleteCredential({ workspaceId, uid, provider: selectedProvider, deletedAt: now() });
      return { provider: selectedProvider, status: "disconnected" };
    },

    async status({ workspaceId, uid, provider }) {
      if (provider === 'naver-keywords') {
        const value = await repository.getCredentialStatus({workspaceId,uid,provider:'naver-searchad',publicKeywords:true});
        return {provider,status:value?.status==='active'?'active':'disconnected',managedBy:'autoworks'};
      }
      const selectedProvider = providerName(provider);
      const value = await repository.getCredentialStatus({ workspaceId, uid, provider: selectedProvider });
      if (!value) return { provider: selectedProvider, status: "disconnected", ...(!operatorManaged&&isSharedProvider(selectedProvider)?{managedBy:'autoworks'}:{}) };
      if (!operatorManaged && isSharedProvider(selectedProvider)) return {provider:selectedProvider,status:value.status==='active'?'active':'attention',managedBy:'autoworks'};
      return { provider: selectedProvider, status: value.status === "active" ? "active" : "attention", apiKeyHint: value.apiKeyHint || null, updatedAt: value.updatedAt || null };
    }
  };
}
