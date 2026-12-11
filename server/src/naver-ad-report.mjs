import { ApiError } from "./domain.mjs";
import { createSearchAdSignature } from "./naver-searchad.mjs";
import { normalizeAdPerformanceRows } from "./ad-performance.mjs";

export function naverAdHeaders(credentials, pathname, timestamp = Date.now()) {
  const value = String(timestamp);
  return { "content-type": "application/json; charset=UTF-8", "x-timestamp": value, "x-api-key": credentials.apiKey,
    "x-customer": credentials.customerId, "x-signature": createSearchAdSignature({ timestamp: value, method: "GET", path: pathname, secretKey: credentials.secretKey }) };
}

export function mapNaverCampaignStats(payload, context) {
  if (!Array.isArray(payload?.data)) throw new ApiError("PROVIDER_INVALID_RESPONSE", "네이버 캠페인 성과 형식을 확인할 수 없습니다.", 502);
  return normalizeAdPerformanceRows(payload.data.map(row => {
    const date = String(row.dateStart || row.date || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < context.since || date > context.until) throw new ApiError("PROVIDER_INVALID_RESPONSE", "네이버 일별 집계 기간을 확인할 수 없습니다.", 502);
    return { platform: "naver-searchad", accountId: context.accountId, campaignId: context.campaignId, campaignName: context.campaignName,...(context.campaignType?{campaignType:context.campaignType}:{}),
      date, currency: "KRW", impressions: row.impCnt, clicks: row.clkCnt, cost: row.salesAmt, conversions: row.ccnt,
      revenue: null, attributionWindow: "네이버 전체 전환 · 구매 전용 아님 / 매출 미수집" };
  }));
}
