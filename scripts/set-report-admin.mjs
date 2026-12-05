// Run from a trusted server/CI identity; no browser can grant itself an admin claim.
import {initializeApp,applicationDefault} from '../server/node_modules/firebase-admin/lib/app/index.js';
import {getFirestore,FieldValue} from '../server/node_modules/firebase-admin/lib/firestore/index.js';
const uid=process.env.REPORT_ADMIN_UID;
if(!/^naver:[A-Za-z0-9_-]{43}$/.test(uid||''))throw new Error('An exact Naver Firebase UID is required.');
const app=initializeApp({credential:applicationDefault(),projectId:'autoworks-c9a6a'}),db=getFirestore(app);
const identity=await db.doc('users/'+uid).get();
if(!identity.exists||identity.data().provider!=='naver')throw new Error('Target is not a verified Naver identity.');
const batch=db.batch();
batch.set(db.doc('systemAdmins/'+uid),{enabled:true,provider:'naver',source:'github-operations',updatedAt:FieldValue.serverTimestamp()});
batch.set(db.collection('adminRoleAudit').doc(),{action:'admin.granted',targetUid:uid,source:'github-operations',createdAt:FieldValue.serverTimestamp()});
await batch.commit();
console.log('Verified Naver account server admin role saved.');
