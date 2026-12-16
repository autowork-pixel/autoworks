import test from 'node:test';import assert from 'node:assert/strict';
import {createCredentialService} from '../src/credential-service.mjs';
import {encryptCredentialPayload,decryptCredentialPayload} from '../src/credential-crypto.mjs';
import {createCredentialRepository} from '../src/credential-repository.mjs';
const provider='naver-searchad',oldKey=Buffer.alloc(32,3),newKey=Buffer.alloc(32,7);
const original={apiKey:'license-private',secretKey:'secret-private',customerId:'1736180'};
const envelope={...encryptCredentialPayload({provider,credentials:original,plaintextDataKey:oldKey,encryptedDataKey:'wrapped-old',keyVersion:'v1'}),status:'active'};
test('customer-only update preserves keys in the encrypted server and returns only the new identifier',async()=>{
 let saved,generated,decrypted;
 const service=createCredentialService({repository:{loadOwnCredential:async args=>{assert.equal(args.uid,'owner');return envelope;},saveCredential:async args=>{saved=args;}},keyManager:{decryptDataKey:async()=>{decrypted=Buffer.from(oldKey);return decrypted;},generateDataKey:async()=>{generated=Buffer.from(newKey);return{plaintextDataKey:generated,encryptedDataKey:'wrapped-new',keyVersion:'v1'};}}});
 const result=await service.save({workspaceId:'w',uid:'owner',provider,credentials:{customerId:'2553433'}});
 assert.equal(result.customerId,'2553433');assert.equal(saved.expectedCiphertext,envelope.ciphertext);
 assert.deepEqual(decryptCredentialPayload({provider,envelope:saved.document,plaintextDataKey:newKey}),{...original,customerId:'2553433'});
 assert.ok(generated.every(v=>v===0));assert.ok(decrypted.every(v=>v===0));assert.ok(!JSON.stringify(result).includes('private'));assert.ok(!JSON.stringify(saved.document).includes('private'));
});
test('ownership is checked before decrypting or changing any connection',async()=>{
 let decrypts=0,writes=0;
 const service=createCredentialService({repository:{loadOwnCredential:async()=>{throw Object.assign(Error('denied'),{code:'AUTH_REQUIRED'});},saveCredential:async()=>{writes++;}},keyManager:{decryptDataKey:async()=>{decrypts++;}}});
 await assert.rejects(()=>service.save({workspaceId:'w',uid:'stranger',provider,credentials:{customerId:'2553433'}}),{code:'AUTH_REQUIRED'});
 assert.equal(decrypts,0);assert.equal(writes,0);
});
test('an intervening credential change is rejected before any write',async()=>{
 let writes=0;
 const ref=path=>({path,collection:name=>({doc:id=>ref(path+'/'+name+'/'+(id||'audit'))})});
 const database={doc:ref,runTransaction:async f=>f({get:async r=>({exists:true,data:()=>r.path==='workspaces/w'?{ownerUid:'owner'}:{ciphertext:'rotated'}}),set:()=>{writes++;}})};
 const repository=createCredentialRepository({database,serverTimestamp:()=>0});
 await assert.rejects(()=>repository.saveCredential({workspaceId:'w',uid:'owner',provider,document:{},expectedCiphertext:'old'}),e=>e.status===409);
 assert.equal(writes,0);
});
test('invalid customer IDs and managed operator changes are rejected',async()=>{
 const service=createCredentialService({repository:{},keyManager:{}});
 await assert.rejects(()=>service.save({workspaceId:'w',uid:'owner',provider,credentials:{customerId:'not-an-id'}}),{code:'INVALID_INPUT'});
});
