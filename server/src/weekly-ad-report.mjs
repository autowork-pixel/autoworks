import {normalizeSearchRow} from './search-ad-analysis.mjs';
import {aggregateMetrics} from './report-intelligence.mjs';
import { createHash } from "node:crypto";
import { ApiError } from "./domain.mjs";
import { normalizeDisplayUpload } from "./display-upload.mjs";
import {normalizeNaverConsoleCsv} from './naver-console-report.mjs';

const identifier = /^[A-Za-z0-9_-]{1,128}$/;
const metrics = ["impr", "click", "cost", "conv", "revenue"];

function label(value, name, maximum) {
  if (typeof value !== "string" || !value.trim() || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new ApiError("INVALID_INPUT", `${name} 형식이 올바르지 않습니다.`);
  }
  return value.trim();
}
function metric(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1e15) {
    throw new ApiError("INVALID_INPUT", `${name} 수치가 올바르지 않습니다.`);
  }
  return value;
}
function summary(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError("INVALID_INPUT", `${name}이 올바르지 않습니다.`);
  const result = Object.fromEntries(metrics.map(key => [key, metric(value[key], `${name}.${key}`)]));
  result.ctr = result.impr > 0 ? result.click / result.impr * 100 : 0;
  result.cpc = result.click > 0 ? result.cost / result.click : 0;
  result.cvr = result.click > 0 ? result.conv / result.click * 100 : 0;
  result.roas = result.cost > 0 ? result.revenue / result.cost * 100 : 0;
  return result;
}
function entries(value, name, maximum, raw=false) {
  if (!Array.isArray(value) || value.length > maximum) throw new ApiError("INVALID_INPUT", `${name} 개수가 올바르지 않습니다.`);
  return value.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new ApiError("INVALID_INPUT", `${name}[${index}] 형식이 올바르지 않습니다.`);
    if(raw){
      for(const key of ['campaign','group','keyword','name','date','since','until','platform','accountId','currency','attributionWindow','conversionEventType','adType','bidType','device','sku','product','placement','brand','campaignId','adGroupId','granularity'])if(item[key]!=null&&item[key]!=='')label(String(item[key]),key,key==='keyword'||key==='name'?80:160);
      for(const key of [...metrics,'impressions','clicks','conversions','rev'])if(item[key]!=null)metric(item[key],key);
      const r=normalizeSearchRow(item);if(r.cost==null||r.clicks==null||r.impressions==null)throw new ApiError('INVALID_INPUT','원본의 비용·노출·클릭을 확인해주세요.');
      return {...r,name:r.keyword||r.campaign,impr:r.impressions,click:r.clicks,conv:r.conversions};
    }
    return ({
    name: label(item.keyword || item.name || item.campaign, `${name}[${index}]`, 80),
    campaign: item.campaign ? label(item.campaign, "campaign", 80) : "",
    ...summary(item, `${name}[${index}]`)
    });
  });
}

export function normalizeWeeklyAdReport(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError("INVALID_INPUT", "요청 본문이 올바르지 않습니다.");
  const projectId = label(body.projectId, "projectId", 128);
  const idempotencyKey = label(body.idempotencyKey, "idempotencyKey", 128);
  if (!identifier.test(projectId) || !identifier.test(idempotencyKey) || idempotencyKey.length < 16) {
    throw new ApiError("INVALID_INPUT", "프로젝트 또는 요청 식별자가 올바르지 않습니다.");
  }
  const sourceName = label(body.sourceName, "sourceName", 120);
  if(body.consoleCsv!=null){
    if(typeof body.consoleCsv!=='string'||Buffer.byteLength(body.consoleCsv,'utf8')>2*1024*1024||!sourceName.endsWith('.csv')||/[/\\]/.test(sourceName))throw new ApiError('INVALID_INPUT','네이버 원본 CSV 파일을 확인해주세요.');
    const source=normalizeNaverConsoleCsv(body.consoleCsv),m=aggregateMetrics(source.rows);
    return{projectId,idempotencyKey,sourceName,sheet:source.kind==='search-term'?'검색어 보고서':'키워드 보고서',naverConsole:{since:source.since,until:source.until,accountId:source.accountId,kind:source.kind},analysis:{rowCount:source.rows.length,rawRows:source.rows,total:{impr:m.impressions,click:m.clicks,cost:m.cost,conv:m.conversions,revenue:m.revenue,roas:m.roas},campaigns:[],waste:[],winners:[]}};
  }
  if (!/\.xlsx$/i.test(sourceName) || /[/\\]/.test(sourceName)) throw new ApiError("INVALID_INPUT", "Excel 파일 이름이 올바르지 않습니다.");
  const sheet = label(body.sheet, "sheet", 80);
  const analysis = body.analysis;
  if (!analysis || !Number.isInteger(analysis.rowCount) || analysis.rowCount < 1 || analysis.rowCount > 10000) {
    throw new ApiError("INVALID_INPUT", "분석 행 수가 올바르지 않습니다.");
  }
  if(body.adPlatform)return {projectId,idempotencyKey,sourceName,sheet,...normalizeDisplayUpload(body)};
  const rawRows = analysis.rawRows ? entries(analysis.rawRows, "rawRows", 10000,true) : null;
  if (rawRows && rawRows.length !== analysis.rowCount) throw new ApiError("INVALID_INPUT","원본 행 수와 분석 행 수가 다릅니다.");
  const recompute = rows => {const m=aggregateMetrics(rows.map(normalizeSearchRow));return {impr:m.coverage.impressions.complete?m.impressions:null,click:m.coverage.clicks.complete?m.clicks:null,cost:m.coverage.cost.complete?m.cost:null,conv:m.coverage.conversions.complete?m.conversions:null,revenue:m.coverage.revenue.complete?m.revenue:null,ctr:m.ctr,cpc:m.cpc,cvr:m.cvr,roas:m.roas};};
  const groups = new Map();
  for (const row of rawRows || []) {
    const campaign=row.campaign || "미분류";
    if (!groups.has(campaign)) groups.set(campaign, []);
    groups.get(campaign).push(row);
  }
  return {
    projectId, idempotencyKey, sourceName, sheet,
    analysis: { rowCount: analysis.rowCount, total: rawRows ? recompute(rawRows) : summary(analysis.total, "total"),
      campaigns: rawRows ? [...groups].map(([name,rows])=>({name,campaign:name,...recompute(rows)})).sort((a,b)=>b.cost-a.cost).slice(0,20) : entries(analysis.campaigns, "campaigns", 20),
      waste: entries(analysis.waste, "waste", 30,Boolean(rawRows)),
      winners: entries(analysis.winners, "winners", 20,Boolean(rawRows)), ...(rawRows ? { rawRows } : {}) }
  };
}

export function weeklyAdReportDigest(input) {
  return createHash("sha256").update(JSON.stringify({
    projectId: input.projectId, sourceName: input.sourceName, sheet: input.sheet, analysis: input.analysis, ...(input.adPlatform?{adPlatform:input.adPlatform,platformName:input.platformName}:{})
  })).digest("hex");
}