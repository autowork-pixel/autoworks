import {createHash} from 'node:crypto';
import {ApiError} from './domain.mjs';
export function reportContextKey(input){return createHash('sha256').update(JSON.stringify([input.projectId,[...input.reportIds].sort(),...(input.periodDays?[input.periodDays,input.until||null]:[])])).digest('hex');}
export function reportContext({input,profile,now=new Date()}){
  const fields=['brandName','website','industry','keywordPolicy','subKeywords','competitors','snsInstagram','snsYoutube','snsThreads'];
  const saved=Object.fromEntries(fields.filter(key=>profile?.[key]!==undefined).map(key=>[key,profile[key]]));
  return {version:1,rendererVersion:'2026-12-18',capturedAt:now.toISOString(),projectId:input.projectId,reportIds:[...input.reportIds],comparisonReportIds:input.comparisonReportIds||[],profile:saved,policy:Object.fromEntries(['targetRoas','targetCpa','periodDays','until'].filter(key=>input[key]!=null).map(key=>[key,input[key]]))};
}
export function createReportContextStore({database}){
  const reference=({workspaceId,input})=>database.doc(`workspaces/${workspaceId}/reportContexts/${reportContextKey(input)}`);
  return {
    async get(args){const doc=await reference(args).get();if(doc.exists)return doc.data();if(args.input.periodDays){const {periodDays,until,...legacy}=args.input;const previous=await reference({...args,input:legacy}).get();if(previous.exists)return previous.data();}return null;},
    async capture({workspaceId,uid,input,profile,now}){
      const ref=reference({workspaceId,input}),owner=database.doc(`workspaces/${workspaceId}`),value=reportContext({input,profile,now});
      return database.runTransaction(async tx=>{
        const [workspace,existing]=await Promise.all([tx.get(owner),tx.get(ref)]);
        if(!workspace.exists||workspace.data().ownerUid!==uid)throw new ApiError('AUTH_REQUIRED','보고서 설정의 소유권을 확인해주세요.',403);
        if(!existing.exists)tx.set(ref,value);
      });
    }
  };
}
