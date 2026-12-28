// Public examples only. Production reports continue to use collected customer data.
import {createSampleModel} from './report-sample.mjs';
import {analysisWindow} from '../src/analysis-period.mjs';
export const PREVIEW_END='2026-12-07';
const dateOffset=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
export function createPublicPreview(periodDays=7){
 const model=createSampleModel(),window=analysisWindow(periodDays,new Date(),PREVIEW_END);
 model.analysisWindow=window;model.period=window.since+' ~ '+window.until;model.generatedAt='2026-12-08';
 const mentionPlatforms=['Instagram','YouTube','X','Threads','Blog'],weeklyCounts=[12,4,2,3,18];
 const mentionRows=Array.from({length:periodDays},(_,day)=>mentionPlatforms.flatMap((platform,index)=>{
  const count=Math.floor(weeklyCounts[index]/7)+(day%7<weeklyCounts[index]%7?1:0);
  return Array.from({length:count},(_,post)=>({platform,publishedAt:dateOffset(PREVIEW_END,-day)+'T09:00:00+09:00',title:'우리 브랜드 '+['사용 후기','제품 질문','관리 방법'][post%3]+' · 가상 게시물',url:null}));
 })).flat();
 model.mentions={brand:model.brand,periodDays,since:window.startAt,until:window.endAt,rows:mentionRows,counts:Object.fromEntries(mentionPlatforms.map(p=>[p,mentionRows.filter(row=>row.platform===p).length])),sources:Object.fromEntries(mentionPlatforms.map(p=>[p,'수집됨']))};
 model.searchDaily=model.searchDaily.map(row=>({...row,date:dateOffset(row.date,8)}));
 const expand=(current,previous)=>{
  const original=[...previous,...current];
  const history=Array.from({length:60},(_,i)=>dateOffset(PREVIEW_END,i-59)).flatMap(date=>{
   const exact=original.filter(row=>row.date===date);if(exact.length)return exact;
   const template=dateOffset(PREVIEW_END,-((Date.parse(PREVIEW_END)-Date.parse(date))/86400000%7));
   const factor=0.76+((Date.parse(date)/86400000)%9)*0.025;
   return current.filter(row=>row.date===template).map(row=>Object.fromEntries(Object.entries({...row,date}).map(([key,value])=>[key,['cost','revenue','impressions','clicks','conversions','purchases','videoStarts','video3sViews'].includes(key)&&typeof value==='number'?Math.round(value*factor):value])));
  });
  return [history.filter(row=>row.date>=window.since&&row.date<=window.until),history.filter(row=>row.date>=window.previousSince&&row.date<=window.previousUntil)];
 };
 [model.displayRows,model.previousDisplayRows]=expand(model.displayRows,model.previousDisplayRows);
 const shiftSearch=rows=>rows.map(row=>({...row,date:dateOffset(row.date,8),since:dateOffset(row.since,8),until:dateOffset(row.until,8)}));
 [model.searchRows,model.previousSearchRows]=expand(shiftSearch(model.searchRows),shiftSearch(model.previousSearchRows));
 for(const row of [...model.searchRows,...model.previousSearchRows]){row.since=row.date;row.until=row.date;}
 // The fixture's 3-second values are synthetic; explicitly supply video starts.
 for(const row of [...model.displayRows,...model.previousDisplayRows])if(row.video3sViews!=null&&!row.videoStarts)row.videoStarts=Math.max(row.video3sViews,Math.round(row.impressions*0.72));
 model.visibility=[];
 model.visibilitySearchRows=[[3,12],[8,5],[null,null]].map(([web,blog],i)=>{
  const keyword='연관키워드 '+(i+1),result=(rank,label)=>({rank,title:rank?'우리 브랜드 '+label:null,url:rank?'https://example.com/brand/'+label:null,results:Array.from({length:15},(_,j)=>({rank:j+1,owned:j+1===rank,title:j+1===rank?'우리 브랜드 '+label+' 안내':keyword+' '+label+' 참고 글 '+(j+1),url:'https://example.com/preview/'+i+'/'+label+'/'+(j+1),description:'화면 설명을 위한 가상 검색 결과입니다.'}))});
  return {keyword,query:keyword,capturedAt:'2026-12-08T09:00:00+09:00',web:result(web,'제품'),blog:result(blog,'사용법')};
 });
 model.candidates=['YouTube','Instagram','X'].flatMap((platform,p)=>Array.from({length:10},(_,i)=>{
  const index=p*10+i,name=['살림 실험실','매일 써보는 생활','사용법 노트'][p]+' '+(i+1),followers=i<5?[285000,198000,154000,123000,100000][i]:[82000,64000,48000,31000,18000][i-5];
  const recentPosts=Array.from({length:Math.min(periodDays,10)},(_,j)=>({title:['욕실 청소 전후 비교','생활용품 관리 루틴','제품 추천과 실제 사용법'][j%3],caption:'청소와 생활용품 관리 방법을 직접 보여드려요. '+(j%4===0?'#광고':'직접 써본 사용 후기'),date:dateOffset(PREVIEW_END,-j),views:Math.round((followers*(0.32+(index%4)*0.12))*(0.85+j*.07)),likes:Math.round(followers*.018),comments:28+j*7+index,shares:16+j,isShort:true}));
  const handle='aw_demo_'+String(index+1).padStart(2,'0'),base=platform==='YouTube'?'https://www.youtube.com/@':platform==='Instagram'?'https://www.instagram.com/':'https://x.com/';
  return {platform,handle,channelTitle:name,channelUrl:base+handle,subscriberCount:followers,description:'청소·생활용품 관리와 제품 추천을 직접 써보고 소개해요.'+(i%2===0?' 문의: creator'+(index+1)+'@example.com':''),recentPosts,commentSamples:[{text:'어떤 순서로 사용하나요?'},{text:'욕실에서 써도 되나요?'},{text:'제품을 어디에서 구매하나요?'}],capturedAt:'2026-12-08T09:00:00+09:00',exampleOnly:true};
 }));
 model.candidateSources=['YouTube','Instagram','X'].map(platform=>({platform,count:10}));
 model.candidateSearchPlan={periodDays,keywords:['생활용품 관리','청소'],queries:['욕실 청소 전후','생활용품 관리 루틴','제품 사용법']};
 model.adLibraryRows=[];
 model.referencesContent=Array.from({length:6},(_,i)=>({platform:i%2?'Instagram':'YouTube',title:['욕실 청소 전후, 같은 각도로 비교해봤어요','매일 쓰는 생활용품 3가지 사용 순서','청소가 번거로웠던 이유와 바꾼 방법'][i%3],description:'청소와 생활용품 사용법을 전후 비교와 순서로 설명하는 가상 콘텐츠 예시입니다.',publishedAt:dateOffset(PREVIEW_END,-i),capturedAt:'2026-12-08T09:00:00+09:00',views:[284000,168000,326000,98000,214000,74000][i],likes:4200+i*730,comments:160+i*30,channelTitle:'카테고리 콘텐츠 예시 '+(i+1),sourceUrl:'https://example.com/content/'+(i+1),exampleOnly:true})).filter(row=>row.publishedAt>=window.since);
 return model;
}
