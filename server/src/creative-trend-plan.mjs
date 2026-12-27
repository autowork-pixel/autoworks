import {ApiError} from './domain.mjs';
import {normalizeAdLibraryInput} from './ad-library.mjs';
import {normalizeContentReferenceInput} from './content-reference.mjs';
export function creativeTrendPlan({project,profile,input}){
 if(!profile?.brandName||profile.brandName!==project.brandName||!profile.industry?.trim())throw new ApiError('INVALID_INPUT','브랜드 설정에 브랜드명·업종과 경쟁사를 저장해주세요.');
 const category=profile.industry.trim(),competitors=(profile.competitors||[]).map(r=>r.name).filter(Boolean).slice(0,5);
 const terms=[...new Set([profile.brandName,...competitors,category])];
 const jobs=terms.map((term,index)=>({path:'ad-library-runs',label:term+' · Meta 광고 라이브러리(Apify)',body:normalizeAdLibraryInput({projectId:input.projectId,idempotencyKey:input.idempotencyKey+'-ad'+index,keyword:term,periodDays:input.periodDays??7,country:'KR',source:'apify',mediaType:'all',limit:8})}));
 jobs.push({path:'content-reference-runs',label:category+' · 카테고리 인기 영상',body:normalizeContentReferenceInput({projectId:input.projectId,idempotencyKey:input.idempotencyKey+'-category',brand:profile.brandName,category,keywords:[category],target:category+' 제품에 관심 있는 고객',strengths:[],periodDays:input.periodDays??7,collectCount:10})});

 return {brand:profile.brandName,category,competitors,terms,periodDays:input.periodDays??7,jobs,maximumRuns:jobs.length,providers:['apify','youtube'],basis:'저장된 브랜드·경쟁사·업종. 카테고리 시장과 각 브랜드를 별도 검색하며 공개 광고는 국내 광고 라이브러리의 Apify 경로를 사용합니다.'};
}
export function createCreativeTrendPlanService({repository}){return {async plan({workspaceId,uid,input}){
 if(!input||!/^[A-Za-z0-9_-]{1,128}$/.test(input.projectId||'')||!/^[A-Za-z0-9_-]{16,100}$/.test(input.idempotencyKey||''))throw new ApiError('INVALID_INPUT','프로젝트를 확인해주세요.');
 const loaded=await repository.loadDetailedReportSources({workspaceId,uid,projectId:input.projectId,reportIds:[]});return creativeTrendPlan({...loaded,input});
}};}
