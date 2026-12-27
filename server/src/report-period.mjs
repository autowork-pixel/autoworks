import {analysisWindow,inWindow} from './analysis-period.mjs';
const dateIn=(value,w)=>typeof value==='string'&&value.slice(0,10)>=w.since&&value.slice(0,10)<=w.until;
export function scopeReportPeriod(model,periodDays=7,until){
 const window=analysisWindow(periodDays,new Date(model.generatedAt),until);model.analysisWindow=window;
 model.period=`최근 ${periodDays}일 · ${window.since} ~ ${window.until} · 한국 시간`;
 const combined={...window,since:window.previousSince,startAt:window.previousSince+'T00:00:00+09:00'};
 model.searchDaily=(model.searchDaily||[]).filter(row=>dateIn(row.date,combined));
 // Aggregate ad rows cannot be prorated into a different period.
 const adFits=(row,w)=>row.date?dateIn(row.date,w):row.since===w.since&&row.until===w.until;
 for(const field of ['displayRows','searchRows','searchTermRows'])model[field]=(model[field]||[]).filter(row=>adFits(row,window));
 const previous={...window,since:window.previousSince,until:window.previousUntil};
 for(const field of ['previousDisplayRows','previousSearchRows'])model[field]=(model[field]||[]).filter(row=>adFits(row,previous));
 for(const source of model.naverConsoleSources||[]){source.rows=(source.rows||[]).filter(row=>adFits({...source,...row},window));source.previousRows=(source.previousRows||[]).filter(row=>adFits({...source,...row},previous));}
 model.naverConsoleSources=(model.naverConsoleSources||[]).filter(source=>source.rows.length);
 model.referencesContent=(model.referencesContent||[]).filter(row=>inWindow(row.publishedAt,window));
 const nextDay=new Date(window.until+'T00:00:00Z');nextDay.setUTCDate(nextDay.getUTCDate()+1);
 const snapshotFits=row=>typeof row.capturedAt==='string'&&row.capturedAt.slice(0,10)>=window.since&&row.capturedAt.slice(0,10)<=nextDay.toISOString().slice(0,10);
 model.adLibraryRows=(model.adLibraryRows||[]).filter(snapshotFits);
 model.visibilitySearchRows=(model.visibilitySearchRows||[]).filter(snapshotFits);
 model.visibility=(model.visibility||[]).filter(snapshotFits);
 model.candidates=(model.candidates||[]).filter(snapshotFits).map(row=>({...row,recentPosts:(row.recentPosts||[]).filter(post=>inWindow(post.date||post.publishedAt,window))}));
 if(model.mentions){const rows=(model.mentions.rows||[]).filter(row=>inWindow(row.publishedAt,window));const covered=model.mentions.since<=window.startAt&&model.mentions.until>=window.endAt;model.mentions={...model.mentions,periodDays,since:window.startAt,until:window.endAt,rows,counts:Object.fromEntries(Object.keys(model.mentions.counts||{}).map(platform=>[platform,covered&&model.mentions.counts[platform]!=null?rows.filter(row=>row.platform===platform).length:null]))};}
 model.activity=(model.activity||[]).filter(row=>dateIn(row.date||row.week,window));
 return model;
}
export function periodSearchSummary(model,brand=model.brand){
 const w=model.analysisWindow;if(!w)return null;
 const rows=(model.searchDaily||[]).filter(row=>row.brand===brand),sum=(since,until)=>{const items=rows.filter(row=>row.date>=since&&row.date<=until);return items.length===w.periodDays&&new Set(items.map(row=>row.date)).size===w.periodDays&&items.every(row=>Number.isFinite(row.value))?items.reduce((n,row)=>n+row.value,0):null;};
 return {current:sum(w.since,w.until),previous:sum(w.previousSince,w.previousUntil),...w};
}
