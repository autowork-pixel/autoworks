import test from 'node:test';
import assert from 'node:assert/strict';
import {brandAssetOptions,assetFacts,creativeAssetMode} from '../public/brand-assets.js';
test('자료실 선택은 현재 브랜드와 이전 버전 원본만 포함한다',()=>{
 const current={path:'a',name:'a.png',brandName:'A'},legacy={path:'b',name:'b.mp4'},other={path:'c',name:'c.png',brandName:'B'};
 assert.deepEqual(brandAssetOptions([current,legacy,other,{name:'missing'}],'A'),[current,legacy]);
 assert.equal(assetFacts({product:'제품 A',note:'사용법 강조'}),'제품명: 제품 A\n브랜드 사용 가이드: 사용법 강조');
});
test('성과·자료실 원본의 유무로 개선과 신규 추천 경로를 구분한다',()=>{
 assert.equal(creativeAssetMode(),'new');assert.equal(creativeAssetMode({asset:{path:'a'}}),'asset');
 assert.equal(creativeAssetMode({hasPerformance:true,asset:{path:'a'}}),'improve');
});
