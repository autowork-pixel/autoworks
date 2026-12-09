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
