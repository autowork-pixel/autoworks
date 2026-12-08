// Select existing, owner-loaded snapshots only. Never trigger an additional provider call.
export function previousAdSources(reports,currentIds,projectId) {
  const selected=new Set(currentIds),output=[];
  for(const id of currentIds) {
    const current=reports.find(row=>row.id===id);
    if(!current||!['weekly-ad','ad-performance'].includes(current.tool)||current.provider==='naver-searchad')continue;
    const start=Date.parse(current.since),end=Date.parse(current.until);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)continue;
    const length=end-start+86400000,priorEnd=start-86400000,priorStart=start-length;
    const prior=reports.find(row=>row.projectId===projectId&&row.status==='ready'&&!selected.has(row.id)&&row.provider===current.provider&&['weekly-ad','ad-performance'].includes(row.tool)&&Date.parse(row.since)===priorStart&&Date.parse(row.until)===priorEnd);
    if(prior&&!output.includes(prior.id)&&currentIds.length+output.length<12)output.push(prior.id);
  }
  return output;
}
