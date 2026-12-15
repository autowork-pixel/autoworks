import fs from 'node:fs';
const uid=process.env.MASTER_TEST_UID,image=process.env.MASTER_TEST_IMAGE,name='aw-master-test-'+process.env.GITHUB_RUN_ID;
if(!/^naver:[A-Za-z0-9_-]{43}$/.test(uid||'')||!/^aw-master-test-\d+$/.test(name)||!image||!/^asia-northeast3-docker.pkg.dev\/autoworks-c9a6a\//.test(image))throw new Error('Invalid trusted job configuration');
const core=fs.readFileSync(new URL('./master-test-grant.mjs',import.meta.url),'utf8').replace('export async function','async function');
const source=`import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore,FieldValue} from 'firebase-admin/firestore';
import {PREMIUM_PLAN} from './src/plan-catalog.mjs';
const app=initializeApp({credential:applicationDefault(),projectId:'autoworks-c9a6a'});
const db=getFirestore(app);
`+core+`
const result=await grantMasterTest({database:db,uid:process.env.MASTER_TEST_UID,plan:PREMIUM_PLAN,serverTimestamp:()=>FieldValue.serverTimestamp()});
const saved=(await db.doc('workspaces/'+result.workspaceId+'/subscriptions/current').get()).data();
if(saved.status!=='active'||saved.autoRenew!==false||saved.planLabel!=='마스터 테스트')throw new Error('Grant verification failed');
console.log(JSON.stringify({masterTest:true,workspaceId:result.workspaceId,autoRenew:saved.autoRenew,runLimit:saved.runLimit,keywordLookupLimit:saved.keywordLookupLimit,projectLimit:saved.projectLimit,reused:result.reused}));
`;
const job={apiVersion:'run.googleapis.com/v1',kind:'Job',metadata:{name,namespace:'823085494995'},spec:{template:{spec:{taskCount:1,parallelism:1,template:{spec:{maxRetries:0,timeoutSeconds:'120',serviceAccountName:'autoworks-api-runtime@autoworks-c9a6a.iam.gserviceaccount.com',containers:[{image,command:['node'],args:['--input-type=module','-e',source],env:[{name:'MASTER_TEST_UID',value:uid}],resources:{limits:{cpu:'1',memory:'512Mi'}}}]}}}}}};
fs.writeFileSync(process.env.RUNNER_TEMP+'/master-test-job.json',JSON.stringify(job));
