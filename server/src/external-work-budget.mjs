import {ApiError} from './domain.mjs';
// Work units bound provider fan-out; they are not a claim about dollar charges.
export async function prepareExternalWork({transaction,workspace,period,digest,units,plan,now=new Date()}){
  const cache=workspace.collection('externalRequests').doc(digest),budget=workspace.collection('externalBudgets').doc(period);
  const [cached,total]=await Promise.all([transaction.get(cache),transaction.get(budget)]);
  const prior=cached.exists?cached.data():null,age=now.getTime()-Number(prior?.at||0);
  if(prior&&age>=0&&age<86400000){
    const run=await transaction.get(workspace.collection('runs').doc(prior.runId));
    if(run.exists&&run.data().status==='succeeded')return {reused:true,runId:prior.runId,status:'succeeded'};
    if(run.exists&&run.data().status==='running'&&age<10*60000)throw new ApiError('COLLECTION_IN_PROGRESS','같은 조건의 분석이 진행 중입니다. 완료 후 저장된 결과를 확인해주세요.',409);
  }
  const used=total.exists?total.data().units:0,limit=plan.runLimit*2;
  if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(limit)||limit<0)throw new ApiError('USAGE_STATE_INVALID','외부 작업 한도를 확인할 수 없습니다.',503);
  if(used+units>limit)throw new ApiError('EXTERNAL_WORK_LIMIT','이번 달 외부 수집·AI 작업 한도에 도달했습니다. 저장된 결과는 계속 열 수 있습니다.',429);
  return {reused:false,commit(runId){
    transaction.set(budget,{units:used+units,limit,updatedAt:now});
    transaction.set(cache,{runId,at:now.getTime(),units});
  }};
}
