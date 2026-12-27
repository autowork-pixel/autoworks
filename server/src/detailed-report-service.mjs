import {analysisPeriod,analysisWindow} from './analysis-period.mjs';
import {scopeReportPeriod} from './report-period.mjs';
import {scopedBrandMentions} from './brand-mention-relevance.mjs';
import {isBrandAccount} from './market-discovery.mjs';
import {normalizeSearchRow} from './search-ad-analysis.mjs';
import { adCreativeKey } from './ad-report-scope.mjs';
import { importedDisplayRow } from "./display-upload.mjs";
import {explicitKeywordScope,inKeywordScope} from "./report-keyword-policy.mjs";
import { ApiError } from "./domain.mjs";
import { renderDetailedReport } from "./report-html.mjs";
const sections = new Set(["display","search","seo","influencers","trends","mentions","adtrends","creative"]);
const identifier = /^[A-Za-z0-9_-]{1,128}$/;
export function normalizeDetailedReportRequest(body) {
  if (!body || !identifier.test(body.projectId || "") || !Array.isArray(body.reportIds) || !body.reportIds.length || body.reportIds.length > 120 || !body.reportIds.every(id=>identifier.test(id)) || !Array.isArray(body.sections) || !body.sections.length || !body.sections.every(section=>sections.has(section))) throw new ApiError("INVALID_INPUT","프로젝트와 분석 결과, 표시할 탭을 확인해주세요.");
  const comparisonReportIds=body.comparisonReportIds??[];
  if(!Array.isArray(comparisonReportIds)||comparisonReportIds.some(id=>!identifier.test(id))||new Set([...body.reportIds,...comparisonReportIds]).size!==new Set(body.reportIds).size+comparisonReportIds.length||body.reportIds.length+comparisonReportIds.length>120)throw new ApiError("INVALID_INPUT","현재와 이전 비교 결과는 중복 없이 총 120개까지 선택해주세요.");
  const targetCpa=body.targetCpa;
  if(targetCpa!=null&&(typeof targetCpa!=="number"||!Number.isFinite(targetCpa)||targetCpa<=0||targetCpa>1e10))throw new ApiError("INVALID_INPUT","목표 구매당 비용을 확인해주세요.");
  const target = body.targetRoas;
  if (target != null && (typeof target !== "number" || !Number.isFinite(target) || target <= 0 || target > 100000)) throw new ApiError("INVALID_INPUT","목표 ROAS는 0 초과 100,000 이하의 숫자로 입력해주세요.");
  const periodDays=analysisPeriod(body.periodDays??7);if(body.until)analysisWindow(periodDays,new Date(),body.until);
  return {periodDays,...(body.until?{until:body.until}:{}),...(comparisonReportIds.length?{comparisonReportIds}:{}),...(targetCpa!=null?{targetCpa}:{}),...(target != null ? {targetRoas:target} : {}),projectId:body.projectId,reportIds:[...new Set(body.reportIds)],sections:[...new Set(body.sections)]};
}
export function createDetailedReportService({repository,contextStore,renderReport=renderDetailedReport,now=()=>new Date()}) {
  return {async render({workspaceId,uid,input}) {
    let loaded=await repository.loadDetailedReportSources({workspaceId,uid,...input,reportIds:[...(input.reportIds||[]),...(input.comparisonReportIds||[])]});
    // Authorize and validate every original before reading its server-only context.
    const snapshot=await contextStore?.get({workspaceId,input});
    if(snapshot){
      const comparisons=input.comparisonReportIds||snapshot.comparisonReportIds||[];
      if(!input.comparisonReportIds&&comparisons.length)loaded=await repository.loadDetailedReportSources({workspaceId,uid,...input,reportIds:[...input.reportIds,...comparisons]});
      input={...snapshot.policy,...input,...(comparisons.length?{comparisonReportIds:comparisons}:{})};
      loaded={...loaded,profile:snapshot.profile};
    }
    const {project,profile}=loaded;
    const reports=input.comparisonReportIds?.length?loaded.reports.slice(0,input.reportIds.length):loaded.reports;
    const comparisonReports=input.comparisonReportIds?.length?loaded.reports.slice(input.reportIds.length):[];
    if(comparisonReports.some(report=>!report.adPerformance?.rows&&!(report.analysis?.rawRows&&!report.adImport)))throw new ApiError("INVALID_INPUT","이전 기간 비교에는 광고 성과 또는 검색광고 원본 결과를 선택해주세요.");
    const scoped=profile?.keywordPolicy==="explicit" && String(project.brandName).replace(/\s+/g,"").toLowerCase()===String(profile.brandName).replace(/\s+/g,"").toLowerCase();
    const scope=scoped?explicitKeywordScope(profile):null;
    const model={isSample:false,brand:project.brandName,brandAccountNames:profile?.brandName===project.brandName?[project.brandName,...(profile.competitors||[]).map(row=>row.name).filter(Boolean)]:[project.brandName],keywords:scoped?profile.subKeywords:project.keywords||[],period:"선택한 저장 결과별 집계 기간",generatedAt:now().toISOString(),selected:input.sections,
      displayPolicy: {...(input.targetRoas != null ? {targetRoas:input.targetRoas} : {}),...(input.targetCpa!=null?{targetCpa:input.targetCpa,targetCpaCurrency:"KRW"}:{})},previousDisplayRows:comparisonReports.filter(r=>r.provider!=="naver-searchad"&&r.adPerformance?.rows).flatMap(r=>r.adPerformance.rows),previousSearchRows:comparisonReports.flatMap(r=>r.provider==="naver-searchad"?(r.adPerformance?.rows||[]).map(row=>normalizeSearchRow(row,{...r,brand:project.brandName,granularity:"campaign",conversionEventType:"전체 전환 · 구매 전용 아님"})):!r.adImport?(r.analysis?.rawRows||[]).map(row=>normalizeSearchRow(row,{...r,brand:project.brandName})):[]),displayRows:[],creativeVideoAnalyses:[],searchPolicy:{...(input.targetRoas!=null?{targetRoas:input.targetRoas}:{}),...(input.targetCpa!=null?{targetCpa:input.targetCpa}:{})},searchRows:[],searchKeywordSuggestions:[],visibility:[],visibilitySearchRows:[],candidates:[],searchDaily:[],activity:[],mentions:null,referencesContent:[],adLibraryRows:[],searchMonthly:[],sourceSnapshots:[],availability:Object.fromEntries([...sections].map(key=>[key,false]))};
    // The request chooses explicit snapshots. Never mix two runs of the same source.
    const seen=new Set();
    for(const report of reports) {
      const sourceKey=report.tool+"|"+(report.provider||"")+(report.tool==="influencer-candidate"?"|"+(report.searchPlan?.platform||report.rows?.[0]?.platform||"YouTube"):"")+(report.creativeVideoAnalysis?"|"+report.creativeVideoAnalysis.sourceKey:"")+(report.adImport?"|"+(report.platformName||""):"")+(["ad-library","content-reference"].includes(report.tool)?"|"+report.query+"|"+report.country:"");
      if(seen.has(sourceKey)) throw new ApiError("INVALID_INPUT","같은 분석·매체의 결과는 한 번에 한 개씩 선택해주세요.");
      seen.add(sourceKey);
      model.sourceSnapshots.push({sourceReportId:report.sourceReportId||null,tool:report.tool||"분석 결과",provider:report.provider||"",records:report.adPerformance?.rows?.length??report.analysis?.rawRows?.length??report.surfaceMeasurements?.length??report.rows?.length??report.searchDaily?.length??0});
      if(Array.isArray(report.keywordSuggestions))model.searchKeywordSuggestions.push(...report.keywordSuggestions);
      if(report.creativeVideoAnalysis)model.creativeVideoAnalyses.push(report.creativeVideoAnalysis);
      if(report.adPerformance?.rows) {
        if(report.provider==='naver-searchad'&&!comparisonReports.length&&report.adPerformance.previousRows?.length)model.previousSearchRows.push(...report.adPerformance.previousRows.map(row=>normalizeSearchRow(row,{provider:report.provider,brand:project.brandName,granularity:'campaign',conversionEventType:'전체 전환 · 구매 전용 아님'})));
        if(report.provider==="naver-searchad") {model.searchRows.push(...report.adPerformance.rows.map(row=>normalizeSearchRow(row,{...report,brand:project.brandName,granularity:"campaign",conversionEventType:"전체 전환 · 구매 전용 아님"})));model.searchTermRows??=[];model.searchTermCoverage??=[];model.searchTermRows.push(...(report.adPerformance.searchTerms?.rows||[]).map(row=>normalizeSearchRow(row,{...report,brand:project.brandName})));model.searchTermCoverage.push(...(report.adPerformance.searchTerms?.coverage||[]));model.availability.search=true;}
        else {model.displayRows.push(...report.adPerformance.rows.map(row=>({since:report.since,until:report.until,...row})));model.availability.display=true;}
      }
      if(report.provider==='naver-searchad'&&report.adPerformance?.keywordStats){
        const source=report.adPerformance.keywordStats;model.naverAutoSources??=[];
        model.naverAutoSources.push({...source,rows:source.rows.map(row=>({...row,brand:project.brandName})),previousRows:(source.previousRows||[]).map(row=>({...row,brand:project.brandName}))});
        const shopping=(report.adPerformance.searchTerms?.rows||[]).filter(row=>row.adType==='SHOPPING');
        if(shopping.length)model.naverAutoSources.push({kind:'search-term',source:'api',adType:'SHOPPING',since:report.since,until:report.until,accountId:source.accountId,rows:shopping.map(row=>({...row,brand:project.brandName}))});
      }
      if(report.tool==="ad-library"&&Array.isArray(report.rows)&&inKeywordScope(report.query,scope)){model.adLibraryRows.push(...report.rows.map(row=>({...row,query:report.query,country:report.country,capturedAt:row.capturedAt||report.capturedAt})));model.availability.adtrends=true;}
      if(report.tool==="brand-mentions"&&Array.isArray(report.rows)){model.mentions=scopedBrandMentions({brand:report.query,since:report.since,until:report.until,sources:report.sources,counts:report.counts,rows:report.rows,uncertainRows:report.uncertainRows||[]},profile?.brandName===project.brandName?profile:{brandName:project.brandName});model.availability.mentions=true;}
      if(report.naverConsole&&report.analysis?.rawRows?.length){model.naverConsoleSources??=[];model.naverConsoleSources.push({...report.naverConsole,rows:report.analysis.rawRows.map(row=>({...row,brand:project.brandName}))});model.availability.search=true;}
      else if(report.analysis?.rawRows?.length) {if(report.adImport){model.displayRows.push(...report.analysis.rawRows.map(importedDisplayRow));model.availability.display=true;}else{model.searchRows.push(...report.analysis.rawRows.map(row=>normalizeSearchRow(row,{...report,brand:project.brandName})));model.availability.search=true;}}
      if(report.surfaceMeasurements?.length) {model.visibility.push(...report.surfaceMeasurements.map(row=>({...row,capturedAt:row.capturedAt||report.capturedAt})));model.availability.seo=true;}
      if(report.tool==="naver-visibility"&&Array.isArray(report.rows)) {
        const rows=report.rows.filter(row=>inKeywordScope(row.keyword,scope)).map(row=>({...row,capturedAt:row.capturedAt||report.capturedAt}));
        model.visibilitySearchRows.push(...rows);if(rows.length)model.availability.seo=true;
      }
      if(report.tool==="influencer-candidate"&&Array.isArray(report.rows)) {model.candidates.push(...report.rows.filter(row=>!isBrandAccount(row,model)).map(row=>({...row,capturedAt:row.capturedAt||report.capturedAt})));(model.candidateSources??=[]).push({platform:report.searchPlan?.platform||report.rows[0]?.platform||'플랫폼 미기록',count:report.rows.length,warnings:report.warnings||[],searchPlan:report.searchPlan||null});model.candidateSearchPlan=report.searchPlan||null;model.candidateRecommendationHistory=report.recommendationHistory||null;model.availability.influencers=true;}
      if(report.tool==="content-reference"&&report.rows?.length) {
        model.referencesContent.push(...report.rows.filter(row=>(row.viewCount??0)>=50000).map(row=>({capturedAt:row.capturedAt||report.capturedAt||null,platform:row.platform||"YouTube",videoId:row.videoId||null,publishedAt:row.publishedAt||null,channelTitle:row.channelTitle||null,thumbnailUrl:row.thumbnailUrl||null,title:row.title||row.videoTitle||"제목 미제공",sourceUrl:row.sourceUrl||row.videoUrl||null,days:Number.isFinite(Date.parse(row.capturedAt||report.capturedAt)-Date.parse(row.publishedAt))?Math.floor((Date.parse(row.capturedAt||report.capturedAt)-Date.parse(row.publishedAt))/86400000):"미확인",views:row.viewCount??null,likes:row.likeCount??null,comments:row.commentCount??null,reaction:"공개 지표 확인",reason:"선택한 저장 결과",idea:"브랜드 적용 방향 검토 필요"})));model.availability.references=true;model.availability.adtrends=true;
      }
      if(report.tool==="brand-search"&&Array.isArray(report.rows)) {
        for(const item of report.rows) {
          if(!inKeywordScope(item.keyword,scope))continue;
          model.searchMonthly.push({keyword:item.keyword,pc:item.pc,mobile:item.mobile,total:item.total});
          for(const day of item.daily||[]) {
            const observed=day.observed===true || (day.observed!==false && day.ratio>0);
            model.searchDaily.push({brand:item.keyword,date:day.date,value:observed?day.total:null,basis:"월간량 배분 추정",unit:"추정 검색 건",source:"저장된 키워드도구·데이터랩 추정",calibrationAt:item.recordedAt});
          }
        }
        model.availability.trends=model.searchMonthly.length>0;
      }
      if(report.searchDaily?.length) {model.searchDaily.push(...report.searchDaily.filter(row=>inKeywordScope(row.brand,scope)));model.availability.trends=true;}
    }
    if(model.naverAutoSources)model.naverConsoleSources=model.naverAutoSources;
    if(scoped) for(const keyword of [profile.brandName,...(profile.competitors||[]).map(row=>row.name),...profile.subKeywords]) {
      if(!model.searchMonthly.some(row=>inKeywordScope(row.keyword,new Set([String(keyword).normalize("NFKC").replace(/\s+/g,"").toLowerCase()])))) model.searchMonthly.push({keyword,pc:null,mobile:null,total:null});
    }
    for(const report of comparisonReports)model.sourceSnapshots.push({sourceReportId:report.sourceReportId||null,tool:'이전 기간 비교 원본',provider:report.provider,records:report.adPerformance?.rows?.length??report.analysis?.rawRows?.length??0});
    for(const analysis of model.creativeVideoAnalyses)if(!model.displayRows.some(row=>adCreativeKey(row)===analysis.sourceKey))model.displayRows.push(...(analysis.sourceRows||[]));
    if(model.searchRows.length>10000||model.displayRows.length>10000||model.previousDisplayRows.length>10000||model.previousSearchRows.length>10000)throw new ApiError("INVALID_INPUT","상세 분석 행이 너무 많습니다. 분석 결과 선택을 줄여주세요.");
    model.availability.display=model.availability.display||model.displayRows.length>0;
    model.availability.trends=model.availability.trends||Boolean(model.mentions);
    model.availability.creative=model.availability.adtrends||model.adLibraryRows.length>0||model.referencesContent.length>0||model.creativeVideoAnalyses.length>0;

    const latest=reports.flatMap(report=>[report.until?.slice(0,10),report.capturedAt?.slice(0,10),...(report.adPerformance?.rows||report.analysis?.rawRows||report.searchDaily||report.creativeVideoAnalysis?.sourceRows||[]).map(row=>row.date||row.until)]).filter(Boolean).sort().at(-1);
    scopeReportPeriod(model,input.periodDays??7,input.until||latest);
    const html=renderReport(model);
    if(!snapshot)await contextStore?.capture({workspaceId,uid,input,profile,now:now()});
    return html;
  }};
}

