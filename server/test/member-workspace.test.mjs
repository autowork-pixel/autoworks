import test from 'node:test';
import assert from 'node:assert/strict';
import {analysisGroups,analysisChoices,latestAnalysisSources} from '../../public/analysis-plan.js';
import {connectionProviders,operatorProviders} from '../../public/ad-connections.js';
import {memberReportSection,currentMemberReports} from '../../public/member-report-tools.js';
import {REPORT_SECTION_ORDER} from '../src/report-takeaways.mjs';

test('회원 분석 선택의 여섯 묶음이 서버 보고서 순서 및 모든 실행 항목과 일치한다',()=>{
  assert.deepEqual(analysisGroups.map(g=>g.id),REPORT_SECTION_ORDER.filter(id=>id!=='agent'));
  for(const choice of analysisChoices)assert.ok(analysisGroups.some(group=>group.id===(choice.section||choice.id)),choice.id);
  assert.equal(new Set(analysisChoices.map(c=>c.id)).size,analysisChoices.length);
});
test('실행 API는 고객 광고 계정과 운영자 공통 연결로 나뉜다',()=>{
  const providers=new Set([...connectionProviders,...operatorProviders].map(p=>p.id));providers.add('naver-keywords');
  for(const choice of analysisChoices)for(const provider of choice.providers)assert.ok(providers.has(provider),`${choice.id}: ${provider}`);
  assert.ok(providers.has('openai'),'소재 AI 연결');assert.deepEqual(connectionProviders.map(p=>p.id),['meta-ads','naver-searchad','google-ads']);
});
test('저장 이력은 광고 공급자와 영상 분석 종류에 따라 올바른 탭을 연다',()=>{
  assert.equal(memberReportSection({tool:'weekly-ad',provider:'meta-ads'}),'display');
  assert.equal(memberReportSection({tool:'ad-performance',provider:'naver-searchad'}),'search');
  assert.equal(memberReportSection({tool:'content-pack',creativeVideoAnalysis:{mode:'new'}}),'creative');
  assert.equal(memberReportSection({tool:'influencer-candidate'}),'influencers');
  const legacy=['account-authenticity','collab-post','ai-blog','content-pack','__proto__'].map(tool=>({tool}));
  assert.deepEqual(currentMemberReports(legacy),[]);
});
test('소재 트렌드 묶음 선택은 저장된 광고 원본과 YouTube 참고 영상을 모두 포함한다',()=>{
  const reports=[{id:'ad',projectId:'p',status:'ready',tool:'ad-library',query:'브랜드'},{id:'yt',projectId:'p',status:'ready',tool:'content-reference',query:'브랜드'}];
  assert.deepEqual(latestAnalysisSources(reports,'p',['creative']),['ad','yt']);
});
