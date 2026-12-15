import assert from 'node:assert/strict';
import test from 'node:test';
import {encryptCredentialPayload,decryptCredentialPayload} from '../src/credential-crypto.mjs';
import {fetchAdReport} from '../src/ad-report-client.mjs';

const modern={clientId:'own-client',clientSecret:'own-secret',refreshToken:'own-refresh',customerId:'123-456-7890'};
const roundTrip=credentials=>{const key=Buffer.alloc(32,2);const envelope=encryptCredentialPayload({provider:'google-ads',credentials,plaintextDataKey:key,encryptedDataKey:'wrapped',keyVersion:'v1'});return decryptCredentialPayload({provider:'google-ads',envelope,plaintextDataKey:key});};
test('Cloud-managed Google Ads credentials save without developer token or manager ID',()=>{
  assert.deepEqual(roundTrip(modern),{developerToken:'',...modern,loginCustomerId:''});
  for(const field of Object.keys(modern))assert.throws(()=>roundTrip({...modern,[field]:''}),error=>error.code==='INVALID_INPUT');
});
test('previously stored developer token envelopes remain readable',()=>{
  assert.equal(roundTrip({...modern,developerToken:'legacy-value'}).developerToken,'legacy-value');
});
test('Cloud-managed direct customer report refreshes OAuth and omits retired/unused headers',async()=>{
  const calls=[];
  const rows=await fetchAdReport({provider:'google-ads',credentials:roundTrip(modern),input:{since:'2026-12-01',until:'2026-12-07'},fetchImpl:async(url,options)=>{
    calls.push({url:String(url),options});
    return {ok:true,status:200,json:async()=>calls.length===1?{access_token:'temporary-access'}:[{results:[{customer:{id:'1234567890',currencyCode:'KRW'},campaign:{id:'1'},metrics:{impressions:'5',clicks:'1',costMicros:'1000000'}}]}]};
  }});
  assert.equal(calls[0].options.body.get('refresh_token'),'own-refresh');
  assert.equal(calls[1].options.headers.authorization,'Bearer temporary-access');
  assert.equal(Object.hasOwn(calls[1].options.headers,'developer-token'),false);
  assert.equal(Object.hasOwn(calls[1].options.headers,'login-customer-id'),false);
  assert.match(calls[1].url,/v26\/customers\/1234567890\/googleAds:searchStream$/);
  assert.equal(rows[0].cost,1);
});
