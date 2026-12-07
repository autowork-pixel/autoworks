import test from "node:test";
import assert from "node:assert/strict";
import {brandMentionLink,collectBrandMentions,normalizeBrandMentionInput} from "../src/brand-mentions.mjs";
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

test("초 단위 SNS 게시일과 날짜 문자열을 처리하고 추적 URL 중복을 제거한다",async()=>{
  const stamp=new Date("2026-12-06T18:00:00Z").getTime();
  const calls=[];
  const result=await collectBrandMentions({brand:"우리 브랜드",credentials:{apify:{token:"private"}},now:()=>new Date("2026-12-07T12:00:00Z"),onProviderCall:name=>calls.push(name),fetchImpl:async url=>({ok:true,json:async()=>String(url).includes("threads-scraper")?[
    {url:"https://www.threads.net/@brand/post/abc?utm_source=x",text:"우리브랜드 후기",timestamp:stamp/1000},
    {url:"https://www.threads.com/@brand/post/abc",text:"우리 브랜드 후기",date:new Date(stamp).toISOString()},
    {url:"https://www.threads.com/@brand",text:"우리 브랜드 계정",timestamp:stamp/1000},
    {url:"https://www.threads.com/@brand/post/old",text:"우리 브랜드",timestamp:stamp/1000-10*86400}
  ]:[]})});
  assert.equal(result.counts.Threads,1);
  assert.equal(result.rows[0].publishedAt,"2026-12-06T18:00:00.000Z");
  assert.equal(result.rows[0].url,"https://www.threads.com/@brand/post/abc");
  assert.deepEqual(calls,["apify","apify","apify"]);
  assert.match(brandMentionReport(result),/2026-12-07/);
});

test("본문에서 브랜드를 찾되 비정상 공급자 응답은 0건으로 표시하지 않는다",async()=>{
  const result=await collectBrandMentions({brand:"사브와",credentials:{youtube:{apiKey:"private-key"},apify:{token:"private-token"}},now:()=>new Date("2026-12-07T12:00:00Z"),fetchImpl:async(url,options)=>{
    if(String(url).includes("youtube")){
      assert.ok(!String(url).includes("private-key"));
      assert.equal(options.headers["X-Goog-Api-Key"],"private-key");
      return{ok:true,json:async()=>({items:[{id:{videoId:"12345678901"},snippet:{title:"사용 후기",description:"사브와 제품",publishedAt:"2026-12-06T12:00:00Z"}}]})};
    }
    return{ok:true,json:async()=>String(url).includes("threads-scraper")?{unexpected:[]}:[{error:"scraping_failed"}]};
  }});
  assert.equal(result.counts.YouTube,1);
  for(const platform of ["Instagram","Threads","X"]){assert.equal(result.counts[platform],null);assert.equal(result.sources[platform],"수집 실패");}
});

test("원본 링크에서 인증값·비정상 포트와 프로필 주소를 거부한다",()=>{
  assert.equal(brandMentionLink("https://user:password@x.com/user/status/123","X"),null);
  assert.equal(brandMentionLink("https://x.com:8080/user/status/123","X"),null);
  assert.equal(brandMentionLink("https://x.com/user","X"),null);
  assert.equal(brandMentionLink("https://youtu.be/12345678901?secret=private","YouTube"),"https://www.youtube.com/watch?v=12345678901");
  assert.equal(brandMentionLink("https://m.blog.naver.com/PostView.naver?blogId=brand&logNo=123&secret=private","Blog"),"https://blog.naver.com/brand/123");
});
