import {analyzeVisibility} from '../src/report-intelligence.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {naverVisibilityReport,diagnoseVisibilityKeyword} from '../src/naver-visibility-report.mjs';
import {createSampleModel} from '../fixtures/report-sample.mjs';
test('검색어별로 영역별 점유와 실행 제안을 분리해 보여준다',()=>{
 const h=naverVisibilityReport([],{measurements:createSampleModel().visibility,isSample:true});
 assert.equal((h.match(/data-seo-key="/g)||[]).length,3);
 assert.match(h,/9 \/ 60칸/);
 for(const name of ['가격비교','플러스스토어','클립','인플루언서 탭','블로그'])assert.ok(h.includes(name));
 assert.match(h,/제품을 실제로 쓰는 짧은 영상/);
 assert.match(h,/관련 제품을 다루는 인플루언서/);
 assert.match(h,/광고에 더 치우쳐/);
 assert.match(h,/쇼핑 영역에서는 자사 상품이 보이지/);
 assert.equal((h.match(/id="seo-detail-\d+" hidden/g)||[]).length,2);
});
test('블로그·웹 API만 있으면 첫 화면 영역 점유를 만들지 않는다',()=>{
 const h=naverVisibilityReport([{keyword:'우리 제품',web:{rank:2,url:'https://example.com/p',title:'제품 정보'},blog:null}]);
 assert.match(h,/2위/);assert.match(h,/미수집: 통합검색 영역별 위치 · 파워링크/);
 assert.ok(!h.includes('class="seo-areas"'));assert.match(h,/사용법을 설명/);
});
test('검색어·제목을 이스케이프하고 비밀이 있는 원본 URL은 링크로 만들지 않는다',()=>{
 const h=naverVisibilityReport([{keyword:'<img src=x>',web:{rank:1,url:'https://example.com/?access_token=private',title:'<script>bad</script>'}}]);
 assert.ok(!h.includes('<img src=x>'));assert.ok(!h.includes('access_token=private'));assert.ok(h.includes('&lt;script&gt;'));
});

test('칸 지도와 개별 진단은 광고 미확인을 자연 노출로 바꾸지 않고 중복을 제외한다',()=>{
 const slots=[{id:'1',surface:'클립',owned:true,ad:false,brand:'우리 브랜드'},{id:'2',surface:'클립',owned:true,ad:true,brand:'우리 브랜드'},{id:'3',surface:'클립',owned:true,brand:'우리 브랜드'},{id:'4',surface:'블로그',owned:false,ad:false,brand:'경쟁 <브랜드>'}];
 const h=naverVisibilityReport([],{measurements:[{keyword:'제품',slots:[...slots,slots[0]],monthlyVolume:5000,fitness:90,fitnessReason:'제품형 일치'}]});
 assert.match(h,/자연 노출 1칸, 광고 1칸, 광고 여부 미확인 1칸/);
 assert.match(h,/광고 여부를 확인하지 못한 1칸은 자연 노출로 해석하지/);assert.match(h,/경쟁 &lt;브랜드&gt;/);assert.ok(!h.includes('data-seo-jump'));
 assert.ok(!h.includes('검색어별 첫 화면 점유'));assert.ok(!h.includes('검색량 × 브랜드 적합성'));assert.match(h,/이 검색어에서 함께 보이는 브랜드/);assert.ok(!h.includes('어떤 검색어부터 보강할까요'));
 assert.ok(!h.includes('경쟁 <브랜드>'));
});


test('세 키워드는 노출 분포별로 진단하며 순서나 이름을 바꿔도 같은 원본 판단을 유지한다',()=>{
 const rows=analyzeVisibility(createSampleModel().visibility).rows;
 const plans=rows.map(diagnoseVisibilityKeyword);
 assert.equal(new Set(plans.map(p=>p.action)).size,3);
 assert.match(plans[0].meaning,/광고에 더 치우쳐/);
 assert.match(plans[1].meaning,/쇼핑 영역에서는 자사 상품이 보이지/);
 assert.match(plans[2].action,/가격비교·플러스스토어·인플루언서 탭·블로그는 유지/);
 for(const row of [...rows].reverse())assert.deepEqual(diagnoseVisibilityKeyword({...row,keyword:'다른 이름'}),diagnoseVisibilityKeyword(row));
});

test('노출 없음·관련성 부족·광고 미확인을 서로 구분하고 확인한 영역만 진단한다',()=>{
 const r=analyzeVisibility([{keyword:'k',fitness:95,fitnessReason:'제품형 일치',slots:[{id:'1',surface:'블로그',owned:false,ad:false}]}]).rows[0];
 assert.match(diagnoseVisibilityKeyword(r).meaning,/모든 영역에 자사 노출이 없어요/);
 assert.equal(diagnoseVisibilityKeyword(r).priority[0].surface,'블로그');
 assert.match(diagnoseVisibilityKeyword({...r,fitness:20}).action,/직접 관련된 검색어부터/);
 assert.match(diagnoseVisibilityKeyword({...r,totalSlots:0,slots:[],surfaces:[]}).action,/원본을 확보/);
 const h=naverVisibilityReport([],{measurements:createSampleModel().visibility});
 assert.ok(!h.includes('검색어별 첫 화면 점유'));assert.ok(!h.includes('검색량 × 브랜드 적합성'));
});


test('실제 API 결과 목록은 검색어별로 시각화하고 미보관 순위는 다른 브랜드로 꾸미지 않는다',()=>{
 const rows=[{keyword:'제품 A',web:{rank:2,title:'공식 A',url:'https://example.com',results:[{rank:1,title:'일반 A',url:'https://other.test',owned:false},{rank:2,title:'공식 A',url:'https://example.com',owned:true}]}},{keyword:'제품 B',web:{rank:6,title:'공식 B',url:'https://example.com/b'}}];
 const h=naverVisibilityReport(rows);
 assert.match(h,/id="seo-api-detail-1" hidden/);assert.match(h,/수집한 검색 결과 2개 펼치기/);assert.match(h,/실제 통합검색 화면 캡처가 아닙니다/);assert.match(h,/현재 네이버 검색 화면 열기/);assert.match(h,/기존 보관본에는 공식 결과의 순위만/);assert.doesNotMatch(h,/경쟁 브랜드 A|자사 2 \/ 6칸/);
});
