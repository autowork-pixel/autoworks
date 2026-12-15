// Trusted operations only. Does not grant access to other customers or call payment APIs.
export async function grantMasterTest({database:db,uid,plan,now=new Date(),serverTimestamp}) {
 if(!/^naver:[A-Za-z0-9_-]{43}$/.test(uid||''))throw new Error('Exact Naver UID required');
 if(plan?.planId!=='premium'||![plan.runLimit,plan.keywordLookupLimit,plan.projectLimit].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error('Invalid test entitlement catalog');
 const matches=await db.collection('workspaces').where('ownerUid','==',uid).limit(2).get();
 if(matches.docs.length!==1)throw new Error('Expected exactly one owned workspace');
 const workspace=matches.docs[0].ref,user=db.doc('users/'+uid),subscription=workspace.collection('subscriptions').doc('current'),renewal=workspace.collection('billingRenewals').doc('current'),marker=db.doc('masterTestAccounts/'+uid),audit=workspace.collection('auditLogs').doc();
 return db.runTransaction(async tx=>{
  const [identity,owner,current,schedule,grant]=await Promise.all([user,workspace,subscription,renewal,marker].map(r=>tx.get(r)));
  if(!identity.exists||identity.data().provider!=='naver'||!owner.exists||owner.data().ownerUid!==uid)throw new Error('Verified Naver ownership required');
  const before=current.exists?current.data():{},job=schedule.exists?schedule.data():{},end=new Date('2099-12-31T00:00:00Z');
  const date=v=>v?.toDate?v.toDate():new Date(v||0);
  if(before.autoRenew===true||date(job.lockUntil)>now)throw new Error('Active billing must be reviewed before granting test access');
  const limits={projectLimit:plan.projectLimit,runLimit:plan.runLimit,keywordLookupLimit:plan.keywordLookupLimit};
  if(grant.exists&&grant.data().enabled===true&&before.status==='active'&&before.planId===plan.planId&&before.planLabel==='마스터 테스트'&&date(before.periodEnd).getTime()===end.getTime()&&Object.entries(limits).every(([k,v])=>before[k]===v))return{workspaceId:workspace.id,reused:true,...limits};
  const stamp=serverTimestamp();
  tx.set(subscription,{planId:plan.planId,planLabel:'마스터 테스트',status:'active',periodStart:now,periodEnd:end,graceEnd:null,autoRenew:false,...limits,updatedAt:stamp});
  tx.set(renewal,{status:'canceled',nextRenewalAt:null,lockToken:null,lockUntil:null,updatedAt:stamp},{merge:true});
  tx.set(marker,{enabled:true,uid,workspaceId:workspace.id,planId:plan.planId,billingEnabled:false,source:'user-requested-master-test',...limits,updatedAt:stamp},{merge:true});
  tx.set(audit,{action:'master_test.granted',actorUid:uid,actorRole:'owner-requested-operations',targetType:'subscription',targetId:'current',reason:'Owner requested all-feature testing without billing',beforeSummary:{planId:before.planId||null,status:before.status||null,autoRenew:before.autoRenew===true},afterSummary:{planId:plan.planId,planLabel:'마스터 테스트',status:'active',autoRenew:false,...limits},createdAt:stamp});
  return{workspaceId:workspace.id,reused:false,...limits};
 });
}
