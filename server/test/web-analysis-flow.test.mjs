import assert from "node:assert/strict";
import test from "node:test";
import { buildAnalysisJob, latestAnalysisSources, analysisProject } from "../../public/analysis-plan.js";
import { normalizeBrandSearchInput } from "../src/domain.mjs";
import { normalizeAdReportInput } from "../src/ad-report.mjs";
import { normalizeAdLibraryInput } from "../src/ad-library.mjs";
import { normalizeNaverVisibilityInput } from "../src/naver-search-visibility.mjs";
import { normalizeInfluencerCandidateInput } from "../src/influencer-candidate.mjs";
import { normalizeAuthenticityInput } from "../src/account-authenticity.mjs";
import { normalizeContentReferenceInput } from "../src/content-reference.mjs";
import { createDetailedReportService } from "../src/detailed-report-service.mjs";
const profile={brandName:"사브와",website:"https://savwaprofessional.com/",industry:"헤어",subKeywords:["사브와엘릭서"],competitors:[{name:"다슈"}],snsInstagram:"https://www.instagram.com/savwapro/"};
const options={profile,projectId:"project-a",keyword:"사브와엘릭서",since:"2026-12-01",until:"2026-12-05",idempotencyKey:"web-analysis-request-001"};
test("웹 분석 버튼의 모든 수집 요청은 기존 서버 입력 검증을 통과한다",()=>{
  for(const [id,normalize] of [["trends",normalizeBrandSearchInput],["meta",normalizeAdReportInput],["google",normalizeAdReportInput],["naver",normalizeAdReportInput],["adtrends",normalizeAdLibraryInput],["seo",normalizeNaverVisibilityInput],["influencers",normalizeInfluencerCandidateInput],["authenticity",normalizeAuthenticityInput],["references",normalizeContentReferenceInput]]){
    const job=buildAnalysisJob(id,options);assert.doesNotThrow(()=>normalize(job.body),id);
  }
  assert.deepEqual(normalizeBrandSearchInput(buildAnalysisJob("trends",options).body).keywords,["사브와","다슈","사브와엘릭서"]);
  assert.throws(()=>buildAnalysisJob("adtrends",{...options,keyword:"헤어스프레이"}));
});
test("브랜드에 해당하는 프로젝트만 자동 선택한다",()=>{
  assert.equal(analysisProject([{id:"other",brandName:"다른 브랜드"},{id:"own",brandName:"사브와"}],profile).id,"own");
  assert.equal(analysisProject([{id:"other",brandName:"다른 브랜드"}],profile),undefined);
});
test("저장된 결과 보기는 프로젝트·완료 상태·매체별 최신 원본을 분리한다",()=>{
  const row={tool:"weekly-ad",provider:"meta-ads",projectId:"project-a",status:"ready"};
  const reports=[{...row,id:"old",capturedAt:"2026-12-01"},{...row,id:"new",capturedAt:"2026-12-05"},{...row,id:"other-project",projectId:"other",capturedAt:"2026-12-06"},{...row,id:"failed",status:"failed",capturedAt:"2026-12-06"},{...row,id:"google",provider:"google-ads",capturedAt:"2026-12-04"}];
  assert.deepEqual(latestAnalysisSources(reports,"project-a",["display"]),["new","google"]);
  assert.deepEqual(latestAnalysisSources(reports,"project-a",["trends"]),[]);
});
test("실제 네이버 검색 API 결과는 슬롯 점유율로 바꾸지 않고 웹에 표시한다",async()=>{
  const service=createDetailedReportService({repository:{loadDetailedReportSources:async()=>({project:{brandName:profile.brandName},profile:{...profile,keywordPolicy:"explicit"},reports:[{tool:"naver-visibility",capturedAt:"2026-12-06",rows:[{keyword:"사브와엘릭서",query:"사브와 사브와엘릭서",web:{rank:1,title:"공식 제품",url:profile.website},blog:{rank:null}}]}]})}});
  const html=await service.render({input:{sections:["seo"]}});
  assert.match(html,/네이버 검색에서 공식 사이트가 보이나요/);assert.match(html,/사브와엘릭서/);assert.match(html,/1위 · 공식 제품/);assert.doesNotMatch(html,/<strong>100%|종합 점유<\/span><strong>100/);
});
