import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { connectionGuides } from '../public/ad-connection-guides.js';
import { connectionProviders } from '../public/ad-connections.js';

test('captured guides cover the exact credential labels required by their provider',()=>{
  for(const [id,guide] of Object.entries(connectionGuides)){
    const provider=connectionProviders.find(item=>item.id===id);
    assert.ok(provider,id);
    const targets=guide.steps.flatMap(step=>step.mapping||[]).map(([,target])=>target);
    assert.deepEqual(targets,provider.fields.map(([,label])=>label));
    for(const step of guide.steps){
      for(const name of [step.image,step.extraImage].filter(Boolean))assert.ok(existsSync(new URL(`../public/connection-guide-${name}.png`,import.meta.url)),name);
      if(step.keyCapture)for(const name of ['naver-key-labels','naver-license-copy','naver-secret-copy'])assert.ok(existsSync(new URL(`../public/connection-guide-${name}.png`,import.meta.url)),name);
      if(step.link)assert.equal(new URL(step.link).protocol,'https:');
    }
  }
});
test('guides distinguish blocked access and saved credentials from verified access',()=>{
  const meta=JSON.stringify(connectionGuides['meta-ads']);
  const naver=JSON.stringify(connectionGuides['naver-searchad']);
  assert.match(meta,/ads_read/);
  assert.match(meta,/권한 검증 완료를 의미하지 않습니다/);
  assert.match(meta,/Employee/);
  assert.match(meta,/마케팅 API로 광고 만들기 및 관리/);
  assert.match(meta,/성과 보기/);
  assert.match(meta,/토큰은 캡처하거나 채팅·문의에 보내지 마세요/);
  assert.match(naver,/계정 책임자/);
  assert.match(naver,/실제 고객 ID·키 값은 캡처에서 제외/);
  assert.match(naver,/주소창의 광고 계정 번호/);
});
