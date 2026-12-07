import test from "node:test";
import assert from "node:assert/strict";
import {collectBrandMentions,normalizeBrandMentionInput} from "../src/brand-mentions.mjs";
import {brandMentionReport} from "../src/brand-mention-report.mjs";

test("브랜드 언급은 최근 7일의 원본 링크만 세고 실패 채널을 0건으로 꾸미지 않는다",async()=>{
  const input=normalizeBrandMentionInput({projectId:"brand1",brand:"우리브랜드",idempotencyKey:"1234567890abcdef"});
  const fetchImpl=async url=>{
    if(String(url).includes("youtube"))return{ok:true,json:async()=>({items:[
      {id:{videoId:"12345678901"},snippet:{title:"우리브랜드 후기",publishedAt:"2026-12-06T12:00:00Z"}},
      {id:{videoId:"12345678902"},snippet:{title:"우리브랜드 지난달 후기",publishedAt:"2026-11-01T12:00:00Z"}}]})};
    return{ok:false,status:503};
  };
  const result=await collectBrandMentions({brand:input.brand,credentials:{youtube:{apiKey:"secret"},apify:{token:"secret"}},fetchImpl,now:()=>new Date("2026-12-07T12:00:00Z")});
  assert.equal(result.counts.YouTube,1);
  assert.equal(result.counts.Instagram,null);
  assert.equal(result.counts.Blog,null);
  assert.equal(result.rows[0].url,"https://www.youtube.com/watch?v=12345678901");
  const html=brandMentionReport(result);
  assert.match(html,/미집계/);
  assert.match(html,/원본 보기/);
  assert.doesNotMatch(html,/secret/);
});

test("보고서 링크와 제목은 HTML 실행을 허용하지 않는다",()=>{
  const html=brandMentionReport({brand:"<script>",counts:{YouTube:1},sources:{YouTube:"수집됨"},rows:[{platform:"YouTube",url:"javascript:alert(1)",title:"<img src=x onerror=alert(1)>",publishedAt:"2026-12-07"}]});
  assert.doesNotMatch(html,/<script>|<img src=x|href="javascript:/);
});
