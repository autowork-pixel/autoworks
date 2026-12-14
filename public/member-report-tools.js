const sections = new Map([
  ['brand-search','trends'],['brand-mentions','trends'],['weekly-ad','display'],
  ['ad-performance','display'],['naver-visibility','seo'],['ad-library','creative'],
  ['content-reference','creative'],['influencer-candidate','influencers']
]);
export function memberReportSection(report){
  if(report?.creativeVideoAnalysis)return 'creative';
  const section=sections.get(report?.tool);
  return section==='display'&&report.provider==='naver-searchad'?'search':section||null;
}
export function currentMemberReports(reports){return reports.filter(report=>memberReportSection(report)!==null);}
