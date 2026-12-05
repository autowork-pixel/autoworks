// Run from a trusted server/CI identity; no browser can grant itself an admin claim.
import {initializeApp,applicationDefault} from '../server/node_modules/firebase-admin/lib/app/index.js';
import {getAuth} from '../server/node_modules/firebase-admin/lib/auth/index.js';
import {getFirestore,FieldValue} from '../server/node_modules/firebase-admin/lib/firestore/index.js';
const uid=process.env.REPORT_ADMIN_UID;
if(!/^naver:[A-Za-z0-9_-]{43}$/.test(uid||''))throw new Error('An exact Naver Firebase UID is required.');
const app=initializeApp({credential:applicationDefault(),projectId:'autoworks-c9a6a'}),auth=getAuth(app),db=getFirestore(app);
const [user,identity]=await Promise.all([auth.getUser(uid),db.doc('users/'+uid).get()]);
if(user.disabled||!identity.exists||identity.data().provider!=='naver')throw new Error('Target is not a verified active Naver identity.');
await auth.setCustomUserClaims(uid,{...user.customClaims,admin:true});
await db.collection('adminRoleAudit').add({action:'admin.granted',targetUid:uid,source:'github-operations',createdAt:FieldValue.serverTimestamp()});
console.log('Verified Naver account admin claim saved. Sign in again to refresh.');
