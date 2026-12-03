import assert from "node:assert/strict";
import test from "node:test";
import { buildPlainRecommendations } from "../src/report-recommendations.mjs";

test("확인된 3초 시청, 검색 구매, 검색 영역의 빈자리만 쉬운 행동으로 바꾼다", () => {
  const result = buildPlainRecommendations({
    displayRows:[{platform:"meta-ads",currency:"KRW",attributionWindow:"7d",accountId:"a",campaignId:"c",adGroupId:"g",adId:"ad",adName:"첫 영상",videoStarts:1000,video3sViews:200,impressions:2000,clicks:20,cost:10000}],
    searchRows:[{campaign:"일반 검색",group:"신규 고객",keyword:"가글 추천",impressions:1000,clicks:100,cost:50000,conversions:0,revenue:0}],
    searchPolicy:{targetCpa:10000},
    visibility:[{keyword:"가글 추천",monthlyVolume:2000,fitness:90,fitnessReason:"제품형 적합",slots:[1,2,3].map(id=>({id:String(id),surface:"인플루언서 블로그",owned:false,ad:false}))}]
  });
  assert.equal(result.length,3);
  assert.match(result[0].action,/첫 3초/);
  assert.match(result[1].action,/입찰가를 먼저 10%/);
  assert.match(result[2].action,/인플루언서 블로그 글/);
});

test("없는 3초 지표와 전환 누락은 성과 문제로 단정하지 않는다", () => {
  const result = buildPlainRecommendations({
    displayRows:[{platform:"meta-ads",adId:"ad",impressions:2000,clicks:10,cost:10000}],
    searchRows:[{campaign:"A",keyword:"가글",impressions:1000,clicks:100,cost:50000,conversions:null}],
    searchPolicy:{targetCpa:10000},visibility:[]
  });
  assert.deepEqual(result,[]);
});
