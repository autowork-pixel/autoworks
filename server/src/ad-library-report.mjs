const esc = value => String(value || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function mediaUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && !url.port && ![...url.searchParams.keys()].some(key => /access.?token|api.?key|secret|authorization/i.test(key)) && /(^|\.)(fbcdn\.net|fbsbx\.com)$/.test(url.hostname) ? esc(url.href) : ""; }
  catch { return ""; }
}
export function adLibraryReport(rows = []) {
  return '<h2>브랜드·SKU별 광고 소재 트렌드</h2><p>공개 광고의 이미지·영상·문구를 비교합니다. 소재 수와 집행 기간은 광고 매출이나 ROAS를 의미하지 않습니다.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:20px">' + rows.map(row => {
    const media = row.media?.[0] || {}, image = mediaUrl(media.imageUrl), video = mediaUrl(media.videoUrl);
    const visual = video ? `<video controls preload="none" playsinline ${image ? `poster="${image}"` : ""} src="${video}" style="width:100%;max-height:360px"></video>` : image ? `<img loading="lazy" referrerpolicy="no-referrer" src="${image}" alt="${esc(row.advertiser)} 광고" style="width:100%;max-height:360px;object-fit:contain">` : '<p>이미지·영상은 원본 광고에서 확인하세요.</p>';
    const link = /^\d{1,40}$/.test(row.adId || "") ? `<a href="https://www.facebook.com/ads/library/?id=${row.adId}" target="_blank" rel="noopener noreferrer">원본 광고 보기 ↗</a>` : "";
    return `<article class="block">${visual}<h3>${esc(row.advertiser)}</h3><strong>${esc(row.title)}</strong><p style="white-space:pre-wrap">${esc(row.body)}</p><p>${esc(row.startDate?.slice(0,10) || "시작일 미제공")} · ${esc(row.active === true ? "집행 중" : row.active === false ? "집행 종료" : "상태 미제공")}</p>${link}</article>`;
  }).join("") + '</div>' + (!rows.length ? '<p>선택한 결과에 광고 소재 원본이 없습니다. 광고 소재 트렌드에서 먼저 수집해주세요.</p>' : "");
}
