import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STARTER_PLAN as plan, FREE_SEARCH_PLAN as free } from '../server/src/plan-catalog.mjs';

const html=readFileSync('public/pricing.html','utf8');
const cards=[...html.matchAll(/<article\b[^>]*data-plan-id="([^"]+)"[^>]*>/g)];
assert.equal(cards.length,1,'Public pricing must offer exactly one paid membership.');
assert.equal(cards[0][1],plan.planId);
for(const [attribute,value] of [['monthly-price',plan.priceKrw],['run-limit',plan.runLimit],['keyword-limit',plan.keywordLookupLimit]]) {
  assert.match(cards[0][0],new RegExp(`data-${attribute}="${value}"`),'Public allowances must match the server catalog.');
}
assert.match(html,new RegExp(`<strong>${plan.priceKrw.toLocaleString('ko-KR')}</strong>`),'Visible price must match checkout.');
assert.ok(html.includes(`월 ${free.runLimit}회, 키워드 조회 ${free.keywordLookupLimit}개`),'Keep free allowances in the FAQ.');
assert.ok(!html.includes('class="pricing-oti"'),'The removed free-analysis promotional block must not return.');
assert.ok(!/스탠다드|프리미엄|data-plan-id="(?:standard|premium)"/.test(html),'Do not advertise deferred paid tiers.');
assert.ok(html.includes('부가세 포함') && html.includes('공개 콘텐츠 수집용 API 비용은 멤버십에 포함'));
assert.equal(readFileSync('public/PretendardVariable.woff2').subarray(0,4).toString(),'wOF2','Serve a real font, not a download error page.');
assert.ok(readFileSync('public/typography.css','utf8').includes('SIL OPEN FONT LICENSE Version 1.1'),'Distribute the font with its license.');
for(const name of readdirSync('public').filter(x=>x.endsWith('.html'))) {
  assert.ok(readFileSync(`public/${name}`,'utf8').includes('./typography.css'),`${name} must load the shared font.`);
}
console.log('단일 공개 요금제의 금액·한도·결제 설정 일치 및 사이트 공통 폰트 확인');

