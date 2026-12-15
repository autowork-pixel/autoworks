import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveRows,filterArchiveRows,mergeArchiveReports,readArchivePage,archiveSummary} from '../../public/member-archive-model.js';
test('구조화된 검색량 요약을 사람이 읽는 문장으로 표시하고 내부 객체를 출력하지 않는다',()=>{
 assert.equal(archiveSummary({summary:{succeededKeywords:3,failedKeywords:2,failures:[{code:'INTERNAL'}]}}),'키워드 3개 수집 · 미수집 2개');
 assert.equal(archiveSummary({summary:{succeededKeywords:4,failedKeywords:0}}),'키워드 4개 수집');
 assert.equal(archiveSummary({summary:{unknown:'internal'}}),'');
});
test('초기 검토 보고서만 목록에서 제외하며 다른 주간 보고서와 현재 분석은 유지한다',()=>{
 const rows=archiveRows([{id:'a',tool:'brand-search',createdAt:{seconds:20}},{id:'old',tool:'account-authenticity'}],[{id:'a',title:'브랜드 첫 통합 분석 보고서 · 2026.12.05',updatedAt:{seconds:30}},{id:'b',title:'다음 주간 보고서',updatedAt:{seconds:40}}]);
 assert.deepEqual(rows.map(row=>row.key),['weekly:b','report:a']);
});
test('새 결과 갱신은 이전에 추가로 읽은 이력을 유지하고 같은 ID만 교체한다',()=>{
 const rows=mergeArchiveReports([{id:'new',summary:'이전 값'},{id:'past'}],[{id:'new',summary:'갱신 값'},{id:'latest'}]);
 assert.equal(rows.length,3);assert.equal(rows[0].summary,'갱신 값');assert.ok(rows.some(row=>row.id==='past'));
});
test('분석 종류와 제목 검색을 동시에 적용하고 데이터는 변경하지 않는다',()=>{
 const rows=archiveRows([{id:'a',title:'브랜드 검색',tool:'brand-search'},{id:'b',title:'브랜드 광고',tool:'weekly-ad',provider:'naver-searchad'}]);
 assert.deepEqual(filterArchiveRows(rows,{category:'search',search:'브랜드'}).map(row=>row.id),['b']);assert.equal(rows.length,2);
});
test('첫 50개 이후에도 마지막 문서 커서로 이력을 이어 읽고 마지막 페이지에서 종료한다',async()=>{
 const doc=id=>({id,data:()=>({tool:'brand-search'})}),first={docs:Array.from({length:50},(_,i)=>doc('r'+i))};let query;
 const sdk={orderBy:(...v)=>['orderBy',...v],where:(...v)=>['where',...v],startAfter:cursor=>['startAfter',cursor],limit:n=>['limit',n],collection:(_db,...path)=>path,query:(...args)=>{query=args;return args;},getDocs:async()=>({docs:[doc('r50'),doc('r51')]})};
 const page=await readArchivePage({sdk,workspaceId:'owner',name:'reports',initial:first});
 assert.equal(page.done,false);assert.equal(page.cursor,first.docs[49]);
 const next=await readArchivePage({sdk,workspaceId:'owner',name:'reports',cursor:page.cursor});
 assert.deepEqual(query[0],['workspaces','owner','reports']);assert.equal(query.find(item=>item[0]==='startAfter')[1],first.docs[49]);
 assert.equal(mergeArchiveReports(page.rows,next.rows).length,52);assert.equal(next.done,true);
 await readArchivePage({sdk,workspaceId:'owner',name:'weeklyReports'});assert.ok(query.some(item=>item[0]==='where'&&item[1]==='status'&&item[3]==='published'));
});
