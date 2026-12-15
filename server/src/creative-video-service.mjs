import { credentialScope } from "./operator-credentials.mjs";
import { ApiError } from './domain.mjs';
import { decryptCredentialPayload } from './credential-crypto.mjs';
import { creativeVideoContext, analyzeCreativeVideo } from './creative-video.mjs';
export function createCreativeVideoService({repository,keyManager,model,analyze=analyzeCreativeVideo}){
  return {async run({workspaceId,uid,input}){
    const v=input.creativeVideo;
    if(v.assetPath&&!v.assetPath.startsWith('report-assets/'+uid+'/'))throw new ApiError('AUTH_REQUIRED','본인 자료실의 파일만 분석할 수 있습니다.',403);
    const loaded=await repository.loadDetailedReportSources({workspaceId,uid,projectId:input.projectId,reportIds:[...(v.sourceReportId?[v.sourceReportId]:[]),...v.referenceReportIds]});
    const context=creativeVideoContext(input,loaded);
    const reserved=await repository.reserveContentPackRun({workspaceId,uid,input});
    if(reserved.reused)return reserved;
    let providerCalled=false;
    try{
      const key=await keyManager.decryptDataKey({workspaceId: credentialScope(reserved.envelope,workspaceId),provider:'openai',encryptedDataKey:reserved.envelope.encryptedDataKey,keyVersion:reserved.envelope.keyVersion});
      let credentials;try{credentials=decryptCredentialPayload({provider:'openai',envelope:reserved.envelope,plaintextDataKey:key});}finally{key.fill(0);}
      providerCalled=true;const result=await analyze({input,context,apiKey:credentials.apiKey,model});
      const finished=await repository.finishContentPackRun({workspaceId,runId:reserved.runId,result,providerCalled});
      return {runId:reserved.runId,status:finished.status,reused:false,...result};
    }catch(error){await repository.finishContentPackRun({workspaceId,runId:reserved.runId,errorCode:error instanceof ApiError?error.code:'PROVIDER_UNAVAILABLE',providerCalled});throw error;}
  }};
}
