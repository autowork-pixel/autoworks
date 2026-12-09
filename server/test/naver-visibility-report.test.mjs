import test from 'node:test';
import assert from 'node:assert/strict';
import {naverVisibilityReport} from '../src/naver-visibility-report.mjs';
import {createSampleModel} from '../fixtures/report-sample.mjs';
test('검색어별로 영역별 점유와 실행 제안을 분리해 보여준다',()=>{
 const h=naverVisibilityReport([],{measurements:createSampleModel().visibility,isSample:true});
 assert.equal((h.match(/data-seo-key="/g)||[]).length,4);
 assert.match(h,/9 \/ 80칸/);
 for(const name of ['가격비교','플러스스토어','클립','인플루언서 탭','블로그'])assert.ok(h.includes(name));
 assert.match(h,/제품을 실제로 쓰는 짧은 영상/);
 assert.match(h,/관련 제품을 다루는 인플루언서/);
 assert.match(h,/제품과 직접 관련된 검색어부터/);
 assert.equal((h.match(/id="seo-detail-\d+" hidden/g)||[]).length,3);
});
test('블로그·웹 API만 있으면 첫 화면 영역 점유를 만들지 않는다',()=>{
 const h=naverVisibilityReport([{keyword:'우리 제품',web:{rank:2,url:'https://example.com/p',title:'제품 정보'},blog:null}]);
 assert.match(h,/2위/);assert.match(h,/이 원본에 포함되지 않아 점유율을 만들지 않습니다/);
 assert.ok(!h.includes('class="seo-areas"'));assert.match(h,/사용법을 설명/);
});
test('검색어·제목을 이스케이프하고 비밀이 있는 원본 URL은 링크로 만들지 않는다',()=>{
 const h=naverVisibilityReport([{keyword:'<img src=x>',web:{rank:1,url:'https://example.com/?access_token=private',title:'<script>bad</script>'}}]);
 assert.ok(!h.includes('<img src=x>'));assert.ok(!h.includes('access_token=private'));assert.ok(h.includes('&lt;script&gt;'));
});

test('점유 막대와 칸 지도는 광고 미확인을 자연 노출로 바꾸지 않고 중복을 제외한다',()=>{
 const slots=[{id:'1',surface:'클립',owned:true,ad:false,brand:'우리 브랜드'},{id:'2',surface:'클립',owned:true,ad:true,brand:'우리 브랜드'},{id:'3',surface:'클립',owned:true,brand:'우리 브랜드'},{id:'4',surface:'블로그',owned:false,ad:false,brand:'경쟁 <브랜드>'}];
 const h=naverVisibilityReport([],{measurements:[{keyword:'제품',slots:[...slots,slots[0]],monthlyVolume:5000,fitness:90,fitnessReason:'제품형 일치'}]});
 assert.match(h,/자연 노출 1칸, 광고 1칸, 광고 여부 미확인 1칸, 총 4칸/);
 assert.match(h,/width:25%/);assert.match(h,/경쟁 &lt;브랜드&gt;/);assert.match(h,/data-seo-jump="0"/);
 assert.match(h,/검색어별 첫 화면 점유/);assert.match(h,/이 검색어에서 함께 보이는 브랜드/);assert.match(h,/어떤 검색어부터 보강할까요/);
 assert.ok(!h.includes('경쟁 <브랜드>'));
});
