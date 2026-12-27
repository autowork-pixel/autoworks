import {analysisPeriod,analysisWindow} from './analysis-period.mjs';
import { ApiError } from "./domain.mjs";

const euCountries = new Set(["DE", "FR", "IT", "ES", "NL", "BE", "IE", "AT", "SE", "DK", "FI", "PL", "PT", "GR", "CZ"]);
export function normalizeAdLibraryInput(body) {
  if (!body || !/^[A-Za-z0-9_-]{1,128}$/.test(body.projectId || "") || !/^[A-Za-z0-9_-]{16,128}$/.test(body.idempotencyKey || "") ||
    typeof body.keyword !== "string" || !body.keyword.trim() || body.keyword.trim().length > 80 || /[\u0000-\u001f\u007f]/.test(body.keyword) ||
    !["apify", "meta"].includes(body.source) || !["all", "image", "video"].includes(body.mediaType) ||
    !Number.isInteger(body.limit) || body.limit < 1 || body.limit > 50 || !/^[A-Z]{2}$/.test(body.country || "")) throw new ApiError("INVALID_INPUT", "광고 소재 검색 조건을 확인해주세요.");
  if (body.source === "meta" && !euCountries.has(body.country)) throw new ApiError("INVALID_INPUT", "공식 API의 일반 상업 광고는 EU 노출 국가를 선택해주세요. 국내 광고는 Apify 탐색을 이용하세요.");
  return { periodDays:analysisPeriod(body.periodDays??7), projectId: body.projectId, idempotencyKey: body.idempotencyKey, keyword: body.keyword.trim(), country: body.country,
    mediaType: body.mediaType, limit: body.limit, source: body.source, kind: "ad-library", provider: body.source === "meta" ? "meta-adlibrary" : "apify" };
}

function safeUrl(value, media = false) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (media && !/(^|\.)(fbcdn\.net|fbsbx\.com)$/.test(url.hostname)) return null;
    if ([...url.searchParams.keys()].some(key => /access.?token|api.?key|secret|authorization/i.test(key))) return null;
    return url.href;
  } catch { return null; }
}
const text = (value, max = 4000) => typeof value === "string" ? value.slice(0, max) : "";
export function mapAdLibraryRows(payload, { source, capturedAt, limit }) {
  const input = source === "meta" ? payload?.data : payload;
  if (!Array.isArray(input)) throw new ApiError("PROVIDER_INVALID_RESPONSE", "광고 소재 응답 형식을 확인할 수 없습니다.", 502);
  const seen = new Set(), rows = [];
  for (const item of input) {
    const id = String(item.adArchiveId || item.adArchiveID || item.ad_archive_id || item.id || "");
    if (!/^\d{1,40}$/.test(id) || seen.has(id)) continue;
    const snapshot = item.snapshot || {};
    const cards = [...[snapshot.cards, snapshot.images, snapshot.videos].flatMap(value => Array.isArray(value) ? value : []), snapshot].filter(x => x && typeof x === "object");
    const media = cards.map(card => {
      const videoUrl = safeUrl(card.videoHdUrl || card.video_hd_url || card.videoSdUrl || card.video_sd_url, true);
      const imageUrl = safeUrl(card.videoPreviewImageUrl || card.video_preview_image_url || card.originalImageUrl || card.original_image_url || card.resizedImageUrl || card.resized_image_url, true);
      return { type: videoUrl ? "video" : "image", imageUrl, videoUrl };
    }).filter(row => row.videoUrl || row.imageUrl).slice(0, 10);
    const body = snapshot.body?.text || snapshot.body || item.ad_creative_bodies?.join("\n") || cards[0]?.body || "";
    const start = item.startDateFormatted || item.ad_delivery_start_time || null;
    const stop = item.endDateFormatted || item.ad_delivery_stop_time || null;
    rows.push({ adId: id, advertiser: text(snapshot.pageName || item.pageName || item.page_name || "광고주 미제공", 200), body: text(body),
      title: text(cards[0]?.title || item.ad_creative_link_titles?.join(" · "), 500), media,
      snapshotUrl: `https://www.facebook.com/ads/library/?id=${id}`, landingUrl: safeUrl(snapshot.linkUrl || snapshot.link_url || cards[0]?.linkUrl),
      startDate: typeof start === "string" ? start.slice(0, 40) : null, endDate: typeof stop === "string" ? stop.slice(0, 40) : null,
      active: typeof item.isActive === "boolean" ? item.isActive : typeof item.is_active === "boolean" ? item.is_active : null,
      platforms: [item.publisherPlatform, item.publisher_platforms].find(Array.isArray)?.filter(v => typeof v === "string").slice(0, 8) || [], source, capturedAt });
    seen.add(id);
    if (rows.length === limit) break;
  }
  return rows;
}

export async function fetchAdLibrary({ input, credentials, fetchImpl = fetch, now = () => new Date() }) {
  let url, options;
  if (input.source === "meta") {
    url = new URL("https://graph.facebook.com/v27.0/ads_archive");
    for (const [key, value] of Object.entries({ search_terms: input.keyword, ad_reached_countries: JSON.stringify([input.country]), ad_type: "ALL", ad_active_status: "ALL", media_type: input.mediaType.toUpperCase(), limit: input.limit,
      fields: "id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_delivery_start_time,ad_delivery_stop_time,publisher_platforms" })) url.searchParams.set(key, String(value));
    options = { headers: { authorization: `Bearer ${credentials.accessToken}` } };
  } else {
    const search = new URL("https://www.facebook.com/ads/library/");
    for (const [key, value] of Object.entries({ active_status: "active", ad_type: "all", country: input.country, media_type: input.mediaType, q: input.keyword, search_type: "keyword_unordered" })) search.searchParams.set(key, value);
    url = "https://api.apify.com/v2/acts/apify~facebook-ads-scraper/run-sync-get-dataset-items?timeout=120&memory=1024&maxTotalChargeUsd=0.5";
    options = { method: "POST", headers: { authorization: `Bearer ${credentials.token}`, "content-type": "application/json" },
      body: JSON.stringify({ startUrls: [{ url: search.href }], resultsLimit: input.limit, isDetailsPerAd: false, includeAboutPage: false, enrichWithEcommerceData: false }) };
  }
  let response;
  try { response = await fetchImpl(url, { ...options, redirect: "error", signal: AbortSignal.timeout(input.source === "meta" ? 20000 : 130000) }); }
  catch { throw new ApiError("PROVIDER_UNAVAILABLE", "광고 소재 수집을 완료하지 못했습니다. 잠시 후 실행 이력을 확인해주세요.", 503); }
  if (!response.ok) throw new ApiError(response.status === 429 ? "PROVIDER_RATE_LIMIT" : [400,401,403].includes(response.status) ? "PROVIDER_AUTH_FAILED" : "PROVIDER_UNAVAILABLE", "광고 라이브러리 접근 권한·잔액과 제공 범위를 확인해주세요.", 502);
  let payload;
  try { payload = await response.json(); } catch { throw new ApiError("PROVIDER_INVALID_RESPONSE", "광고 소재 응답을 읽지 못했습니다.", 502); }
  const capturedAt = now().toISOString(),window=analysisWindow(input.periodDays??7,new Date(capturedAt));
  return { source: input.source, country: input.country, query: input.keyword, capturedAt, periodDays:window.periodDays,since:window.since,until:window.until,rows: mapAdLibraryRows(payload, { source: input.source, capturedAt, limit: input.limit }).filter(row=>{const start=Date.parse(row.startDate||''),end=Date.parse(row.endDate||'');return Number.isFinite(start)&&start<=Date.parse(window.endAt)&&(row.active===true||Number.isFinite(end)&&end>=Date.parse(window.startAt));}) };
}
