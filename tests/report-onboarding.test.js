import test from 'node:test';
import assert from 'node:assert/strict';
import {isBrandSetupComplete,resolveReportTab} from '../public/report-onboarding.js';
const profile={brandName:'브랜드',website:'https://brand.example',industry:'뷰티'};

test('브랜드 등록이 끝나지 않아도 구독과 문의·탈퇴 메뉴에는 접근할 수 있다',()=>{
  for(const value of [null,{},profile])for(const tab of ['subscription','support'])assert.equal(resolveReportTab(tab,value),'subscription');
});
test('신규·불완전 등록은 다른 탭 요청보다 브랜드 설정을 우선한다',()=>{
  for(const value of [null,{}, {...profile,brandName:' '},{...profile,website:'javascript:alert(1)'},{...profile,industry:''}]){
    assert.equal(isBrandSetupComplete(value),false);
    for(const requested of ['overview','archive','connections','assets'])assert.equal(resolveReportTab(requested,value),'brand');
  }
});
test('저장된 필수 정보가 있으면 경쟁사와 SNS 없이도 요청한 탭을 연다',()=>{
  assert.equal(isBrandSetupComplete(profile),true);
  assert.equal(resolveReportTab('overview',profile),'overview');
  assert.equal(resolveReportTab('archive',profile),'archive');
});
