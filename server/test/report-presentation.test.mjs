import test from 'node:test';
import assert from 'node:assert/strict';
import { creativeExplorer, metricCoverage } from '../src/report-presentation.mjs';
import { buildPlainRecommendations } from '../src/report-recommendations.mjs';

test('소재명이 같아도 다른 계정의 수정 제안을 붙이지 않는다', () => {
  const base = {platform:'meta-ads',currency:'KRW',attributionWindow:'7d',campaignId:'c',adGroupId:'g',adId:'ad',adName:'공통 이름',impressions:2000,clicks:30,cost:1000};
  const rows = [{...base,accountId:'a',videoStarts:1000,video3sViews:200},{...base,accountId:'b',videoStarts:1000,video3sViews:700}];
  const recommendations = buildPlainRecommendations({displayRows:rows});
  const html = creativeExplorer(rows,recommendations);
  const second = html.slice(html.indexOf('id="creative-detail-1"'));
  assert.match(html,/영상 시작 100회 중/);
  assert.doesNotMatch(second,/영상 시작 100회 중/);
  assert.match(second,/근거가 부족/);
});

test('확보 상태는 누락을 0으로 바꾸지 않고 원본 행 수를 표시한다', () => {
  const html = metricCoverage([{cost:0,revenue:0},{cost:100,revenue:null}]);
  assert.match(html,/광고비<\/b><strong>2 \/ 2행/);
  assert.match(html,/매출<\/b><strong>1 \/ 2행/);
  assert.match(html,/일부 행 미집계/);
  assert.match(metricCoverage([]),/원본 없음/);
  assert.doesNotMatch(creativeExplorer([],[]),/creative-detail/);
});

test('사용자 소재명과 추천 문구는 실행 가능한 HTML로 삽입되지 않는다', () => {
  const row={platform:'meta',adName:'<img src=x onerror=alert(1)>'};
  assert.doesNotMatch(creativeExplorer([row],[]),/<img src=x/);
  assert.match(creativeExplorer([row],[]),/&lt;img/);
});
