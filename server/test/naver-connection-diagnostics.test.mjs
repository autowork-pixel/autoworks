import test from 'node:test';import assert from 'node:assert/strict';import {fetchAdReport} from '../src/ad-report-client.mjs';
test('Naver failures identify only the stored customer ID without leaking encrypted connection secrets',async()=>{
 await assert.rejects(()=>fetchAdReport({provider:'naver-searchad',input:{since:'2026-12-09',until:'2026-12-15'},credentials:{customerId:'1736180',apiKey:'private-api-key',secretKey:'private-secret-key'},fetchImpl:async()=>({ok:false,status:403,json:async()=>({message:'private-api-key private-secret-key'})})}),error=>{
 assert.match(error.message,/고객 ID: 1736180/);assert.match(error.message,/HTTP 403/);assert.ok(!error.message.includes('private-api-key'));assert.ok(!error.message.includes('private-secret-key'));return true;});
});
