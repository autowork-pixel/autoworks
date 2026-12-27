import {CANDIDATE_MIN_FOLLOWERS,CANDIDATE_MAX_FOLLOWERS} from './candidate-bands.mjs';
import {analysisPeriod} from './analysis-period.mjs';
import {collectCandidateBatch} from './candidate-discovery.mjs';
import { createHash } from "node:crypto";
import { ApiError } from "./domain.mjs";

function text(value, label, maximum) {
  if (typeof value !== "string" || !value.trim() || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) throw new ApiError("INVALID_INPUT", `${label} 값이 올바르지 않습니다.`);
  return value.trim();
}

export function normalizeInfluencerCandidateInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) || !/^[A-Za-z0-9_-]{1,128}$/.test(body.projectId || "") || !/^[A-Za-z0-9_-]{16,128}$/.test(body.idempotencyKey || "")) throw new ApiError("INVALID_INPUT", "인플루언서 후보 요청 정보가 올바르지 않습니다.");
  if (!Array.isArray(body.keywords) || body.keywords.length < 1 || body.keywords.length > 5) throw new ApiError("INVALID_INPUT", "키워드는 1~5개여야 합니다.");
  const keywords = [...new Set(body.keywords.map(value => text(value, "키워드", 80)))];
  if (!Number.isSafeInteger(body.subscriberMin) || !Number.isSafeInteger(body.subscriberMax) || body.subscriberMin < 0 || body.subscriberMax < body.subscriberMin || body.subscriberMax > 1_000_000_000) throw new ApiError("INVALID_INPUT", "구독자 범위가 올바르지 않습니다.");
  if (!Number.isInteger(body.candidateCount) || body.candidateCount < 5 || body.candidateCount > 25) throw new ApiError("INVALID_INPUT", "후보 수는 5~25여야 합니다.");
  const platform=body.platform||'YouTube';if(!['YouTube','Instagram','X'].includes(platform))throw new ApiError('INVALID_INPUT','지원하는 플랫폼을 선택해주세요.');
  const list=(value,label)=>{if(value===undefined)return [];if(!Array.isArray(value)||value.length>5)throw new ApiError('INVALID_INPUT',label+'는 최대 5개입니다.');return [...new Set(value.map(v=>text(v,label,80)))];};
  const contextKeywords=list(body.contextKeywords,'생활 장면 키워드'),excludeKeywords=list(body.excludeKeywords,'제외 키워드');
  const searchOffset=body.searchOffset??0;if(!Number.isSafeInteger(searchOffset)||searchOffset<0||searchOffset>10000)throw new ApiError('INVALID_INPUT','검색 순서를 확인해주세요.');
  return { periodDays:analysisPeriod(body.periodDays??7),platform,contextKeywords,excludeKeywords,searchOffset, projectId: body.projectId, brand: text(body.brand, "브랜드", 80), keywords, subscriberMin: CANDIDATE_MIN_FOLLOWERS, subscriberMax: CANDIDATE_MAX_FOLLOWERS, candidateCount: 10, idempotencyKey: body.idempotencyKey };
}

export function influencerCandidateDigest(input) {
  const { idempotencyKey, ...stable } = input;
  return createHash("sha256").update(JSON.stringify(stable)).digest("hex");
}

export async function searchInfluencerCandidates(options) {return collectCandidateBatch(options);}
