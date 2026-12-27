import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { parseSubKeywords, brandSearchScope } from "../../public/report-keywords.js";
import { assertBrandKeywordScope } from "../src/report-keyword-policy.mjs";
import { createDetailedReportService } from "../src/detailed-report-service.mjs";
import { normalizeAdLibraryInput, mapAdLibraryRows, fetchAdLibrary } from "../src/ad-library.mjs";
import { createAdLibraryService } from "../src/ad-library-service.mjs";
import { createHandler } from "../src/handler.mjs";
import { encryptCredentialPayload, decryptCredentialPayload } from "../src/credential-crypto.mjs";
import { fetchAdReport } from "../src/ad-report-client.mjs";
import { mapNaverCampaignStats } from "../src/naver-ad-report.mjs";

const profile = { keywordPolicy: "explicit", brandName: "사브와", competitors: [{ name: "다슈" }], subKeywords: ["사브와텍스처라이저", "사브와엘릭서", "사브와애니메이터"], keywords: ["헤어스프레이"] };
const input = { projectId: "project-a", idempotencyKey: "customer-request-001", keyword: "사브와", source: "apify", country: "KR", mediaType: "all", limit: 20 };

test("SKU는 입력한 목록만 보존하며 일반 키워드를 추천·추가하지 않는다", () => {
  assert.deepEqual(parseSubKeywords("사브와엘릭서, 사브와 엘릭서\n사브와텍스처라이저"), ["사브와엘릭서", "사브와텍스처라이저"]);
  assert.deepEqual(brandSearchScope(profile), ["사브와", "다슈", ...profile.subKeywords]);
  assert.throws(() => parseSubKeywords(Array.from({ length: 15 }, (_, i) => String(i))));
  assert.throws(() => assertBrandKeywordScope({ brand: "사브와", keywords: ["헤어스프레이"] }, profile), { code: "INVALID_INPUT" });
  assert.doesNotThrow(() => assertBrandKeywordScope({ brand: "사브와", keywords: ["다슈", "사브와 엘릭서"] }, profile));
});

test("기존 수집 원본의 임의 일반 키워드는 새 통합 보고서에서 제외한다", async () => {
  const service = createDetailedReportService({ repository: { loadDetailedReportSources: async () => ({
    profile, project: { brandName: "사브와", keywords: ["헤어스프레이"] },
    reports: [{ tool: "brand-search", rows: [{ keyword: "사브와", pc: 40, mobile: 140, total: 180 }, { keyword: "헤어스프레이", total: 14150 }, { keyword: "사브와엘릭서", pc: 10, mobile: 20, total: 30 }] }]
  }) } });
  const html = await service.render({ workspaceId: "w", uid: "u", input: { sections: ["trends"], reportIds: ["r"], projectId: "p" } });
  assert.match(html, /사브와엘릭서/);
  assert.match(html, /사브와텍스처라이저/);
  assert.doesNotMatch(html, /헤어스프레이|14,150|<footer[\s>]/);
  assert.match(html, /SKU 검색량 · 최근 7일/);
  assert.match(html, /선택 기간 합계/);assert.doesNotMatch(html,/주간 합계로 보는 긴 흐름/);
  assert.doesNotMatch(html, /최근 30일 검색량|다른 대상의 실행 제안 보기/);
});

test("국내 소재는 Apify로 제한하고 공식 API의 EU 범위를 검증한다", () => {
  assert.equal(normalizeAdLibraryInput(input).provider, "apify");
  assert.throws(() => normalizeAdLibraryInput({ ...input, source: "meta" }), { code: "INVALID_INPUT" });
  assert.equal(normalizeAdLibraryInput({ ...input, source: "meta", country: "DE" }).provider, "meta-adlibrary");
  assert.throws(() => normalizeAdLibraryInput({ ...input, limit: 1000 }), { code: "INVALID_INPUT" });
});

test("소재의 원본 링크에서 토큰을 제거하고 CDN·중복·비정상 응답을 통제한다", () => {
  const item = { adArchiveId: "123", publisherPlatform: "facebook", snapshot: { pageName: "브랜드", cards: [{ videoHdUrl: "https://video.fbcdn.net/a.mp4", originalImageUrl: "https://evil.example/image.jpg" }] }, ad_snapshot_url: "https://www.facebook.com/?access_token=private" };
  const rows = mapAdLibraryRows([item, item, { ...item, adArchiveId: "124", snapshot: { cards: "invalid" } }], { source: "apify", capturedAt: "2026-12-06", limit: 20 });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].media[0].videoUrl, "https://video.fbcdn.net/a.mp4");
  assert.equal(rows[0].media[0].imageUrl, null);
  assert.deepEqual(rows[0].platforms, []);
  assert.equal(rows[0].snapshotUrl, "https://www.facebook.com/ads/library/?id=123");
  assert.doesNotMatch(JSON.stringify(rows), /private|evil/);
  assert.throws(() => mapAdLibraryRows({}, { source: "apify", limit: 20 }), { code: "PROVIDER_INVALID_RESPONSE" });
});

test("광고 라이브러리 토큰은 헤더로만 전달하며 결과 없음도 저장 가능한 응답이다", async () => {
  let request;
  const result = await fetchAdLibrary({ input: normalizeAdLibraryInput(input), credentials: { token: "private-token" }, fetchImpl: async (url, options) => {
    request = { url: String(url), options }; return { ok: true, json: async () => [] };
  } });
  assert.equal(request.options.headers.authorization, "Bearer private-token");
  assert.doesNotMatch(request.url, /private-token/);
  assert.equal(JSON.parse(request.options.body).resultsLimit, 20);
  assert.deepEqual(result.rows, []);
});

test("광고 소재 수집은 암호화 키를 지우고 고객별 사용량에 한 번 정산한다", async () => {
  const key = Buffer.alloc(32, 5), decrypted = Buffer.from(key);
  const envelope = encryptCredentialPayload({ provider: "apify", credentials: { token: "private-token" }, plaintextDataKey: key, encryptedDataKey: "wrapped", keyVersion: "v1" });
  let finished;
  const service = createAdLibraryService({ repository: { reserveAdReportRun: async args => {
    assert.equal(args.uid, "owner"); return { runId: "r", envelope };
  }, finishAdReportRun: async args => { finished = args; return { status: "succeeded" }; } }, keyManager: { decryptDataKey: async () => decrypted }, collect: async args => {
    assert.equal(args.credentials.token, "private-token"); return { rows: [], source: "apify" };
  } });
  const result = await service.run({ workspaceId: "workspace-a", uid: "owner", input: normalizeAdLibraryInput(input) });
  assert.ok(decrypted.every(byte => byte === 0));
  assert.equal(finished.providerCalled, true);
  assert.equal(result.status, "succeeded");
  assert.doesNotMatch(JSON.stringify({ finished, result }), /private-token/);
});

test("신규 소재 API도 인증·국가 검증 뒤에만 수집 서비스를 호출한다", async () => {
  let calls = 0;
  const server = createServer(createHandler({ repository: {}, verifyIdToken: async () => ({ uid: "owner" }), adLibraryService: { run: async args => { calls++; assert.equal(args.workspaceId, "workspace-a"); return { rows: [] }; } } }));
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/workspaces/workspace-a/ad-library-runs`;
    const post = (body, auth = true) => fetch(url, { method: "POST", headers: { "content-type": "application/json", ...(auth ? { authorization: "Bearer token" } : {}) }, body: JSON.stringify(body) });
    assert.equal((await post(input, false)).status, 401);
    assert.equal((await post({ ...input, source: "meta" })).status, 400);
    assert.equal(calls, 0);
    assert.equal((await post(input)).status, 201);
    assert.equal(calls, 1);
  } finally { server.close(); await once(server, "close"); }
});

test("네이버 salesAmt는 광고비이고 ccnt는 전체 전환이며 매출을 만들지 않는다", async () => {
  const requests = [];
  const rows = await fetchAdReport({ provider: "naver-searchad", input: { since: "2026-12-01", until: "2026-12-05" }, credentials: { apiKey: "key", secretKey: "c2VjcmV0", customerId: "123" }, sleep: async () => {}, fetchImpl: async (url, options) => {
    requests.push({ url: String(url), options }); return { ok: true, json: async () => requests.length === 1 ? [{ nccCampaignId: "cmp-a", name: "검색" }] : { data: [{ dateStart: "2026-12-01", impCnt: 100, clkCnt: 5, salesAmt: 1000, ccnt: 2 }] } };
  } });
  assert.equal(rows[0].cost, 1000); assert.equal(rows[0].revenue, null); assert.equal(rows[0].conversions, 2);
  assert.match(rows[0].attributionWindow, /구매 전용 아님/);
  assert.equal(requests[1].options.headers["x-customer"], "123");
  assert.ok(requests[1].options.headers["x-signature"]);
  assert.doesNotMatch(requests[1].url, /c2VjcmV0/);
  assert.throws(() => mapNaverCampaignStats({ data: [{ dateStart: "2025-01-01" }] }, { since: "2026-12-01", until: "2026-12-05" }), { code: "PROVIDER_INVALID_RESPONSE" });
});

test("Google 광고 직접 계정은 MCC ID 없이도 암호화해 저장한다", () => {
  const key = Buffer.alloc(32, 6), credentials = { developerToken: "dev", clientId: "client", clientSecret: "secret", refreshToken: "refresh", customerId: "123" };
  const envelope = encryptCredentialPayload({ provider: "google-ads", credentials, plaintextDataKey: key, encryptedDataKey: "wrapped", keyVersion: "v1" });
  assert.deepEqual(decryptCredentialPayload({ provider: "google-ads", envelope, plaintextDataKey: key }), { ...credentials, loginCustomerId: "" });
});
