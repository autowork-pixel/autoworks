import { ApiError } from "./domain.mjs";
import { renderDetailedReport } from "./report-html.mjs";
const sections = new Set(["display","search","seo","influencers","authenticity","trends","references","production"]);
const identifier = /^[A-Za-z0-9_-]{1,128}$/;
export function normalizeDetailedReportRequest(body) {
  if (!body || !identifier.test(body.projectId || "") || !Array.isArray(body.reportIds) || !body.reportIds.length || body.reportIds.length > 12 || !body.reportIds.every(id=>identifier.test(id)) || !Array.isArray(body.sections) || !body.sections.length || !body.sections.every(section=>sections.has(section))) throw new ApiError("INVALID_INPUT","프로젝트와 분석 결과, 표시할 탭을 확인해주세요.");
  return {projectId:body.projectId,reportIds:[...new Set(body.reportIds)],sections:[...new Set(body.sections)]};
}
export function createDetailedReportService({repository,now=()=>new Date()}) {
  return {async render({workspaceId,uid,input}) {
    const {project,reports}=await repository.loadDetailedReportSources({workspaceId,uid,...input});
    const model={isSample:false,brand:project.brandName,keywords:project.keywords||[],period:"선택한 저장 결과별 집계 기간",generatedAt:now().toISOString(),selected:input.sections,
      displayRows:[],searchRows:[],visibility:[],candidates:[],authenticity:[],searchDaily:[],activity:[],referencesContent:[],sourceSnapshots:[],availability:Object.fromEntries([...sections].map(key=>[key,false]))};
    // The request chooses explicit snapshots. Never mix two runs of the same source.
    const seen=new Set();
    for(const report of reports) {
      const sourceKey=report.tool+"|"+(report.provider||"");
      if(seen.has(sourceKey)) throw new ApiError("INVALID_INPUT","같은 분석·매체의 결과는 한 번에 한 개씩 선택해주세요.");
      seen.add(sourceKey);
      model.sourceSnapshots.push({tool:report.tool||"분석 결과",provider:report.provider||"",records:report.adPerformance?.rows?.length??report.analysis?.rawRows?.length??report.surfaceMeasurements?.length??report.rows?.length??report.searchDaily?.length??0});
      if(report.adPerformance?.rows) { model.displayRows.push(...report.adPerformance.rows);model.availability.display=true; }
      if(report.analysis?.rawRows?.length) {model.searchRows.push(...report.analysis.rawRows);model.availability.search=true;}
      if(report.surfaceMeasurements?.length) {model.visibility.push(...report.surfaceMeasurements);model.availability.seo=true;}
      if(report.tool==="influencer-candidate"&&report.rows?.length) {model.candidates.push(...report.rows);model.availability.influencers=true;}
      if(report.tool==="account-authenticity"&&report.result?.assessment) {
        const result=report.result;
        model.authenticity.push({name:result.accountUrl,platform:result.platform,followers:result.assessment.followers,medianViews:result.economics?.medianViews??null,
          assessment:result.assessment,economics:result.economics,advertising:{...result.advertising,pending:result.advertising.pending??0,unknown:result.advertising.unknown??0}});
        model.availability.authenticity=true;
      }
      if(report.tool==="content-reference"&&report.rows?.length) {
        model.referencesContent.push(...report.rows.map(row=>({platform:row.platform||"YouTube",title:row.title||row.videoTitle||"제목 미제공",days:"미확인",views:row.viewCount??null,reaction:"공개 지표 확인",reason:"선택한 저장 결과",idea:"브랜드 적용 방향 검토 필요"})));model.availability.references=true;
      }
      if(report.tool==="brand-search"&&Array.isArray(report.rows)) {
        for(const item of report.rows) {
          for(const day of item.daily||[]) {
            const observed=day.observed===true || (day.observed!==false && day.ratio>0);
            model.searchDaily.push({brand:item.keyword,date:day.date,value:observed?day.total:null,basis:"월간량 배분 추정",unit:"추정 검색 건",source:"저장된 키워드도구·데이터랩 추정",calibrationAt:item.recordedAt});
          }
        }
        model.availability.trends=model.searchDaily.length>0;
      }
      if(report.searchDaily?.length) {model.searchDaily.push(...report.searchDaily);model.availability.trends=true;}
    }
    if(model.searchRows.length>10000||model.displayRows.length>10000)throw new ApiError("INVALID_INPUT","상세 분석 행이 너무 많습니다. 분석 결과 선택을 줄여주세요.");
    return renderDetailedReport(model);
  }};
}
