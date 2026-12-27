import {prepareExternalWork} from './external-work-budget.mjs';
import {parseReportProfile} from './report-keyword-policy.mjs';
import { providerCredentialRef } from "./operator-credentials.mjs";
import {ApiError,privateIdempotencyId} from "./domain.mjs";
import {assertAutomationAllowed} from "./automation-control-policy.mjs";
import {assertUsableSubscription} from "./subscription-policy.mjs";
import {PAID_PLANS} from "./plan-catalog.mjs";
import {reserveUsageCapacity} from "./usage-policy.mjs";
import {brandMentionDigest} from "./brand-mentions.mjs";

const period=(now=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit"}).format(now).slice(0,7);
export function createBrandMentionRepository({database,serverTimestamp,now=()=>new Date()}){
  return {
    async reserve({workspaceId,uid,input}){
      const workspace=database.doc(`workspaces/${workspaceId}`),project=workspace.collection("projects").doc(input.projectId),subscription=workspace.collection("subscriptions").doc("current"),access=workspace.collection("serverControls").doc("access"),control=database.doc("systemControls/automation"),usage=workspace.collection("usage").doc(period(now())),request=workspace.collection("runRequests").doc(privateIdempotencyId(uid,input.idempotencyKey));
      const providerNames=["youtube","apify","naver-api-hub","naver-search"],providers=providerNames.map(name=>providerCredentialRef(database,workspace,name));
      return database.runTransaction(async tx=>{
        const [owner,projectDoc,planDoc,accessDoc,controlDoc,usageDoc,requestDoc,...providerDocs]=await Promise.all([workspace,project,subscription,access,control,usage,request,...providers].map(ref=>tx.get(ref)));
        assertAutomationAllowed(controlDoc.exists?controlDoc.data():null);
        if(!owner.exists||owner.data().ownerUid!==uid)throw new ApiError("AUTH_REQUIRED","워크스페이스 권한을 확인할 수 없습니다.",403);
        if(!projectDoc.exists)throw new ApiError("INVALID_INPUT","프로젝트를 찾을 수 없습니다.",404);
        if(accessDoc.exists&&accessDoc.data().blocked===true)throw new ApiError("AUTH_REQUIRED","현재 실행할 수 없는 계정입니다.",403);
        const active=assertUsableSubscription(planDoc.exists?planDoc.data():null,{now:now()}),plan=PAID_PLANS[active.planId];if(!plan)throw new ApiError("SUBSCRIPTION_REQUIRED","브랜드 언급 분석은 유료 구독에서 사용할 수 있습니다.",403);
        if(String(projectDoc.data().brandName||"").trim()!==input.brand)throw new ApiError("INVALID_INPUT","등록된 프로젝트의 브랜드명을 입력해주세요.",400);
        const digest=brandMentionDigest(input);if(requestDoc.exists){const previous=requestDoc.data();if(previous.requestDigest!==digest)throw new ApiError("INVALID_INPUT","같은 요청 식별자를 다른 조건에 사용할 수 없습니다.",409);return{runId:previous.runId,status:previous.status,reused:true}}
        const envelopes=Object.fromEntries(providerNames.map((name,index)=>[name,providerDocs[index].exists&&providerDocs[index].data().status==="active"&&providerDocs[index].data().ciphertext?providerDocs[index].data():null]));
        if(!envelopes.youtube&&!envelopes.apify&&!envelopes["naver-api-hub"]&&!envelopes["naver-search"])throw new ApiError("PROVIDER_CREDENTIAL_REQUIRED","오토웍스 공통 데이터 연결이 준비되지 않았습니다. 운영자에게 문의해주세요.",409);
        const profile=parseReportProfile(await tx.get(workspace.collection("reportProfiles").doc("current")));
        const external=await prepareExternalWork({transaction:tx,workspace,period:usage.id,digest,units:5,plan,now:now()});if(external.reused)return external;
        const capacity=reserveUsageCapacity({plan,usage:usageDoc.data()||{},requestedKeywords:0,allowZeroKeywords:true}),run=workspace.collection("runs").doc(),reservation=workspace.collection("usageReservations").doc(run.id),timestamp=serverTimestamp();
        external.commit(run.id);tx.set(run,{projectId:input.projectId,tool:"brand-mentions",toolLabel:"브랜드 언급 콘텐츠",status:"running",inputSummary:{brand:input.brand,periodDays:input.periodDays??7},usagePeriod:usage.id,requestDocumentId:request.id,createdAt:timestamp,startedAt:timestamp});
        tx.set(reservation,{runId:run.id,status:"reserved",runs:1,keywordLookups:0,usagePeriod:usage.id,createdAt:timestamp});
        tx.set(usage,{runsReserved:capacity.nextRunsReserved,updatedAt:timestamp},{merge:true});
        tx.set(request,{runId:run.id,status:"running",requestDigest:digest,createdAt:timestamp});
        return{runId:run.id,status:"running",reused:false,envelopes,profile};
      });
    },
    async finish({workspaceId,runId,result,errorCode,providerCalls={}}){
      const workspace=database.doc(`workspaces/${workspaceId}`),run=workspace.collection("runs").doc(runId),reservation=workspace.collection("usageReservations").doc(runId);
      return database.runTransaction(async tx=>{
        const [runDoc,reservationDoc]=await Promise.all([tx.get(run),tx.get(reservation)]);if(!runDoc.exists||!reservationDoc.exists||runDoc.data().tool!=="brand-mentions")throw new ApiError("INVALID_INPUT","실행을 찾을 수 없습니다.",404);
        if(runDoc.data().status!=="running"||reservationDoc.data().status!=="reserved")return{status:runDoc.data().status,reused:true};
        const usage=workspace.collection("usage").doc(reservationDoc.data().usagePeriod),usageDoc=await tx.get(usage),current=usageDoc.data()||{},reserved=Number(current.runsReserved||0);if(!Number.isSafeInteger(reserved)||reserved<1)throw new ApiError("USAGE_STATE_INVALID","사용량 상태를 확인할 수 없습니다.",503);
        const succeeded=Boolean(result),timestamp=serverTimestamp();if(succeeded)tx.set(workspace.collection("reports").doc(runId),{runId,projectId:runDoc.data().projectId,tool:"brand-mentions",status:"ready",title:"브랜드 언급 콘텐츠",query:result.brand,periodDays:result.periodDays??7,summary:`최근 ${result.periodDays??7}일 확인 게시물 ${result.rows.length}건`,since:result.since,until:result.until,capturedAt:result.capturedAt,sources:result.sources,counts:result.counts,rows:result.rows,uncertainRows:result.uncertainRows||[],relevancePolicy:result.relevancePolicy||null,createdAt:timestamp});
        const measured=name=>Number.isSafeInteger(providerCalls[name])&&providerCalls[name]>=0?providerCalls[name]:0;
        const youtubeCalls=measured("youtube"),apifyCalls=measured("apify"),naverCalls=measured("naver-search");
        tx.set(usage,{runsReserved:reserved-1,runs:Number(current.runs||0)+1,succeeded:Number(current.succeeded||0)+Number(succeeded),failed:Number(current.failed||0)+Number(!succeeded),brandMentionRuns:Number(current.brandMentionRuns||0)+1,youtubeCalls:Number(current.youtubeCalls||0)+youtubeCalls,youtubeQuotaUnits:Number(current.youtubeQuotaUnits||0)+youtubeCalls*100,apifyCalls:Number(current.apifyCalls||0)+apifyCalls,naverSearchCalls:Number(current.naverSearchCalls||0)+naverCalls,updatedAt:timestamp},{merge:true});
        tx.set(reservation,{status:"committed",actualRuns:1,updatedAt:timestamp},{merge:true});
        tx.set(run,{status:succeeded?"succeeded":"failed",resultReportId:succeeded?runId:null,succeededItems:succeeded?result.rows.length:0,failedItems:succeeded?0:1,errorCode:succeeded?null:errorCode||"PROVIDER_UNAVAILABLE",completedAt:timestamp,updatedAt:timestamp},{merge:true});
        tx.set(workspace.collection("runRequests").doc(runDoc.data().requestDocumentId),{status:succeeded?"succeeded":"failed",updatedAt:timestamp},{merge:true});
        return{status:succeeded?"succeeded":"failed",reused:false};
      });
    }
  };
}
