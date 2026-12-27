import {isBrandAccount} from '../src/market-discovery.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {searchContentReferences} from '../src/content-reference.mjs';
import {collectCandidateBatch} from '../src/candidate-discovery.mjs';
const input={brand:'사브와',category:'헤어스프레이',keywords:['헤어스프레이'],collectCount:5,periodDays: 30},now=()=>new Date('2026-12-16T00:00:00Z');
const video=(id,views,date)=>({id,snippet:{title:'헤어 스타일링 사용법',publishedAt:date,channelTitle:'헤어 채널'},statistics:{viewCount:String(views),likeCount:'100',commentCount:'10'}});
test('trends expand topics without extending dates while retaining 50k minimum and prioritizing recent results',async()=>{
 const searches=[];const data={'recent00001':video('recent00001',60000,'2026-12-10'),'micro000001':video('micro000001',2000,'2026-12-10'),'older000001':video('older000001',900000,'2026-11-01')};
 const result=await searchContentReferences({input,apiKey:'secret',now,fetchImpl:async raw=>{const url=new URL(raw);if(url.pathname.endsWith('/search')){searches.push(url);const expanded=Date.parse(url.searchParams.get('publishedAfter'))<Date.parse('2026-11-16');return{ok:true,json:async()=>({items:(expanded?['recent00001','older000001']:['recent00001','micro000001']).map(videoId=>({id:{videoId}}))})};}return{ok:true,json:async()=>({items:url.searchParams.get('id').split(',').map(id=>data[id])})};}});
 assert.deepEqual(result.rows.map(r=>r.videoId),['recent00001']);assert.equal(result.collectionPolicy.minimumViews,50000);assert.equal(result.collectionPolicy.expanded,false);assert.equal(searches.length,3);assert.ok(searches.every(u=>!u.searchParams.get('q').includes('사브와')));assert.ok(new Set(searches.map(u=>u.searchParams.get('q'))).size===3);
});
test('sufficient recent trend results stop collection before fallback',async()=>{
 let searches=0;const ids=Array.from({length:5},(_,i)=>'video00000'+i);
 const result=await searchContentReferences({input,apiKey:'secret',now,fetchImpl:async raw=>{const u=new URL(raw);if(u.pathname.endsWith('/search')){searches++;return{ok:true,json:async()=>({items:ids.map(videoId=>({id:{videoId}}))})};}return{ok:true,json:async()=>({items:ids.map(id=>video(id,80000,'2026-12-10'))})};}});
 assert.equal(searches,1);assert.equal(result.collectionPolicy.expanded,false);assert.equal(result.rows.length,5);
});
test('creator discovery merges three bounded searches before choosing ten distinct channels',async()=>{
 let searches=0,hydrated=0;
 const result=await collectCandidateBatch({input:{...input,platform:'YouTube',subscriberMin:1000,subscriberMax:1000000,searchOffset:0},apiKey:'secret',now,fetchImpl:async raw=>{
  const u=new URL(raw);let items=[];
  if(u.pathname.endsWith('/search')){const batch=searches++;assert.equal(u.searchParams.get('maxResults'),'50');items=Array.from({length:10},(_,i)=>({snippet:{channelId:'UC'+(batch*10+i)}}));}
  else if(u.pathname.endsWith('/channels')){const ids=u.searchParams.get('id').split(',');hydrated=ids.length;items=ids.map(id=>({id,snippet:{title:'헤어 창작자 '+id,description:'머리 손질'},statistics:{subscriberCount:Number(id.slice(2))<15?'20000':'200000'},contentDetails:{relatedPlaylists:{uploads:id}}}));}
  else if(u.pathname.endsWith('/playlistItems'))items=Array.from({length:3},(_,i)=>({contentDetails:{videoId:'video00000'+i}}));
  else if(u.pathname.endsWith('/videos'))items=u.searchParams.get('id').split(',').map(id=>({...video(id,2000,'2026-12-10'),contentDetails:{duration:'PT30S'}}));
  return{ok:true,json:async()=>({items})};
 }});
 assert.equal(searches,3);assert.equal(hydrated,30);assert.equal(result.rows.length,10);assert.equal(new Set(result.rows.map(r=>r.channelId)).size,10);assert.ok(result.rows.every(r=>r.collaborationDecision==='우선 검토'));assert.equal(result.searchPlan.executedQueries.length,3);
});

test('known brand channels are excluded without rejecting independent product reviewers',()=>{
 const context={brand:'사브와',brandAccountNames:['사브와','다슈']};
 assert.equal(isBrandAccount({channelTitle:'다슈DASHU'},context),true);
 assert.equal(isBrandAccount({channelTitle:'사브와 프로페셔널'},context),true);
 assert.equal(isBrandAccount({channelTitle:'다슈 리뷰 채널'},context),false);
 assert.equal(isBrandAccount({channelTitle:'남자 머리 손질',description:'다슈 협찬'},context),false);
});
