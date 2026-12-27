import { credentialScope } from "./operator-credentials.mjs";
import {ApiError} from "./domain.mjs";
import {decryptCredentialPayload} from "./credential-crypto.mjs";
import {collectBrandMentions} from "./brand-mentions.mjs";

export function createBrandMentionService({repository,keyManager,collect=collectBrandMentions}){
  return {async run({workspaceId,uid,input}){
    const reserved=await repository.reserve({workspaceId,uid,input});if(reserved.reused)return reserved;
    const providerCalls={youtube:0,apify:0,"naver-search":0};
    try{
      const credentials={};
      for(const [provider,envelope] of Object.entries(reserved.envelopes)){
        if(!envelope)continue;
        const key=await keyManager.decryptDataKey({workspaceId: credentialScope(envelope,workspaceId),provider,encryptedDataKey:envelope.encryptedDataKey,keyVersion:envelope.keyVersion});
        try{credentials[provider]=decryptCredentialPayload({provider,envelope,plaintextDataKey:key})}finally{key.fill(0)}
      }
      const result=await collect({brand:input.brand,periodDays:input.periodDays??7,profile:reserved.profile,credentials,onProviderCall:provider=>{if(Object.hasOwn(providerCalls,provider))providerCalls[provider]++;}});
      const finished=await repository.finish({workspaceId,runId:reserved.runId,result,providerCalls});
      return{runId:reserved.runId,status:finished.status,reused:false,...result};
    }catch(error){await repository.finish({workspaceId,runId:reserved.runId,errorCode:error instanceof ApiError?error.code:"PROVIDER_UNAVAILABLE",providerCalls});throw error}
  }};
}
