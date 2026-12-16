import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeNaverConsoleCsv,renderConsoleSearchReport,parseConsoleCsv} from '../src/naver-console-report.mjs';
import {normalizeWeeklyAdReport} from '../src/weekly-ad-report.mjs';
const csv='"검색어 보고서(2026.12.09.~2026.12.15.),1736180"\n검색어,검색 유형,일별,노출수,클릭수,총비용,총 전환수,총 전환매출액(원),구매완료 전환수,구매완료 전환매출액(원)\n헤어픽서,일치,2026.12.09.,100,14,18221,2,65000,1,25400\n헤어픽서,일치,2026.12.10.,20,0,0,1,33000,0,0\n다른 검색어,일치,2026.12.09.,10,1,500,0,0,0,0\n';
test('console source retains total and purchase conversions and includes zero-spend conversion days',()=>{
 const source=normalizeNaverConsoleCsv(csv),html=renderConsoleSearchReport(source);assert.equal(source.accountId,'1736180');assert.equal(source.rows[0].purchaseConversions,1);assert.equal(source.rows[2].conversions,0);assert.match(html,/3건/);assert.match(html,/98,000원/);assert.match(html,/537\.8%/);assert.match(html,/25,400원/);assert.doesNotMatch(html,/미집계건/);
});
test('CSV parser retains literal leading quotes; HTML escapes source content',()=>{
 assert.deepEqual(parseConsoleCsv('"""사브",1\n'),[['"사브','1']]);assert.match(renderConsoleSearchReport(normalizeNaverConsoleCsv(csv.replaceAll('헤어픽서','<script>'))),/&lt;script&gt;/);
});
test('server derives imported analysis from CSV rather than trusting submitted totals',()=>{
 const result=normalizeWeeklyAdReport({projectId:'p',idempotencyKey:'request-00000000001',sourceName:'search.csv',consoleCsv:csv,analysis:{total:{cost:999}}});assert.equal(result.analysis.total.cost,18721);assert.equal(result.analysis.total.conv,3);assert.equal(result.naverConsole.kind,'search-term');assert.throws(()=>normalizeWeeklyAdReport({projectId:'p',idempotencyKey:'request-00000000001',sourceName:'../search.csv',consoleCsv:csv}));assert.throws(()=>normalizeNaverConsoleCsv(csv.replace('총 전환수','not-conversions')));
});