import fs from 'node:fs';
const uid=process.env.REPORT_ADMIN_UID,image=process.env.REPORT_ADMIN_IMAGE,name='aw-report-admin-'+process.env.GITHUB_RUN_ID;
if(!/^naver:[A-Za-z0-9_-]{43}$/.test(uid||'')||!/^aw-report-admin-\d+$/.test(name)||!image||!image.includes('.pkg.dev/'))throw new Error('Invalid trusted job configuration');
const source=fs.readFileSync(new URL('./set-report-admin.mjs',import.meta.url),'utf8')
  .replace('../server/node_modules/firebase-admin/lib/app/index.js','firebase-admin/app')
  .replace('../server/node_modules/firebase-admin/lib/firestore/index.js','firebase-admin/firestore');
// Execute with the application's existing datastore identity. No IAM grants or credentials are created.
const job={apiVersion:'run.googleapis.com/v1',kind:'Job',metadata:{name,namespace:'823085494995'},spec:{template:{spec:{taskCount:1,parallelism:1,template:{spec:{maxRetries:0,timeoutSeconds:'120',serviceAccountName:'autoworks-api-runtime@autoworks-c9a6a.iam.gserviceaccount.com',containers:[{image,command:['node'],args:['--input-type=module','-e',source],env:[{name:'REPORT_ADMIN_UID',value:uid}],resources:{limits:{cpu:'1',memory:'256Mi'}}}]}}}}}};
fs.writeFileSync(process.env.RUNNER_TEMP+'/report-admin-job.json',JSON.stringify(job));
