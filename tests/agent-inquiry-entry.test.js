import test from 'node:test';
import assert from 'node:assert/strict';
import {openAgentInquiry} from '../public/agent-inquiry.js';
import {resolveReportTab} from '../public/report-onboarding.js';
function page(main=true){const calls=[];const nodes={authMessage:{textContent:''},memberView:{scrollIntoView:()=>calls.push('scroll')},agentGoal:{focus:()=>calls.push('focus')},[main?'loginButton':'login']:{click:()=>calls.push('login')}};return {calls,nodes,root:{getElementById:id=>nodes[id]},openTab:tab=>calls.push(tab)};}
test('제작 문의 진입은 메인과 이전 진입점에서 로그인 안내를 연다',()=>{for(const main of [true,false]){const p=page(main);openAgentInquiry({user:null,...p});assert.deepEqual(p.calls,['login']);assert.match(p.nodes.authMessage.textContent,/로그인 후 문의 작성 화면/);}});
test('로그인한 고객은 브랜드 등록 없이 문의 폼으로 이동하고 입력에 초점이 간다',()=>{const p=page();openAgentInquiry({user:{uid:'test'},...p});assert.deepEqual(p.calls,['agent','scroll','focus']);assert.equal(resolveReportTab('agent',null),'agent');});
