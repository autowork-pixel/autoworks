import { ApiError } from './domain.mjs';
import { createCredentialService } from './credential-service.mjs';
import { OPERATOR_SCOPE, OPERATOR_PROVIDERS } from './operator-credentials.mjs';
import { decryptCredentialPayload } from './credential-crypto.mjs';
export function createOperatorCredentialService({database,serverTimestamp,keyManager}) {
  const repository = {
    async saveCredential({provider,uid,document}) {
      const ref=database.doc(`operatorCredentials/${provider}`);
      await database.runTransaction(async tx=>{
        const before=await tx.get(ref);
        tx.set(ref,{...document,credentialScope:OPERATOR_SCOPE,updatedAt:serverTimestamp()});
        tx.set(database.collection('operatorCredentialAudits').doc(),{provider,actorUid:uid,action:before.exists?'rotated':'connected',createdAt:serverTimestamp()});
      });
    },
    async getCredentialStatus({provider}) {
      const value=await database.doc(`operatorCredentials/${provider}`).get();
      if(!value.exists)return null;
      const record=value.data();return {status:record.status,apiKeyHint:record.apiKeyHint,updatedAt:record.updatedAt};
    },
    async deleteCredential({provider,uid}) {
      await database.runTransaction(async tx=>{
        tx.delete(database.doc(`operatorCredentials/${provider}`));
        tx.set(database.collection('operatorCredentialAudits').doc(),{provider,actorUid:uid,action:'disconnected',createdAt:serverTimestamp()});
      });
    }
  };
  const service=createCredentialService({repository,keyManager,operatorManaged:true});
  function context(input) {
    if(!OPERATOR_PROVIDERS.includes(input.provider))throw new ApiError('INVALID_INPUT','지원하지 않는 공통 API입니다.');
    return {...input,workspaceId:OPERATOR_SCOPE};
  }
  return {
    status:input=>service.status(context(input)),save:input=>service.save(context(input)),remove:input=>service.remove(context(input)),
    async importOwn({uid}) {
      // Explicit administrator action. Never promote another customer's keys.
      const sources=await database.collection('workspaces').where('ownerUid','==',uid).limit(2).get();
      if(sources.size!==1)throw new ApiError('INVALID_INPUT','관리자 본인 워크스페이스가 한 개일 때만 이전할 수 있습니다. 아래에서 공통 API를 직접 등록해주세요.',409);
      const workspace=sources.docs[0], imported=[],skipped=[];
      for(const provider of OPERATOR_PROVIDERS){
        if((await repository.getCredentialStatus({provider}))?.status==='active'){skipped.push(provider);continue;}
        const source=await workspace.ref.collection('providerCredentials').doc(provider).get();
        if(!source.exists||source.data().status!=='active'){skipped.push(provider);continue;}
        const envelope=source.data();
        const key=await keyManager.decryptDataKey({workspaceId:workspace.id,provider,encryptedDataKey:envelope.encryptedDataKey,keyVersion:envelope.keyVersion});
        let credentials;try{credentials=decryptCredentialPayload({envelope,plaintextDataKey:key,provider});}finally{key.fill(0);}
        await service.save(context({uid,provider,credentials}));imported.push(provider);
      }
      return {imported,skipped};
    }
  };
}
