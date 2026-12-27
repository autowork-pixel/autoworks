export const ANALYSIS_PERIODS=[3,7,30];
export function analysisWindow(periodDays=7,now=new Date(),until){
 if(!ANALYSIS_PERIODS.includes(periodDays))throw Error('분석 기간은 최근 3일·7일·30일 중 선택해주세요.');
 const end=until?new Date(until+'T00:00:00Z'):new Date(new Date(now.getTime()+9*3600000).toISOString().slice(0,10)+'T00:00:00Z');
 if(!until)end.setUTCDate(end.getUTCDate()-1);
 if(!Number.isFinite(end.getTime())||(until&&end.toISOString().slice(0,10)!==until))throw Error('집계 종료일을 확인해주세요.');
 const start=new Date(end);start.setUTCDate(start.getUTCDate()-periodDays+1);
 return {periodDays,since:start.toISOString().slice(0,10),until:end.toISOString().slice(0,10)};
}
