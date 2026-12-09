const esc = value => String(value || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function mediaUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && !url.port && ![...url.searchParams.keys()].some(key => /access.?token|api.?key|secret|authorization/i.test(key)) && /(^|\.)(fbcdn\.net|fbsbx\.com)$/.test(url.hostname) ? esc(url.href) : ""; }
  catch { return ""; }
}
export function adLibraryReport(rows = [], videos = []) {
  const videoCount = rows.filter(row => row.media?.some(media => media.type === "video")).length;
  const images = rows.filter(row => row.media?.some(media => media.type === "image") && !row.media?.some(media => media.type === "video")).length;
  const active = rows.filter(row => row.active === true).length;
  const overview = rows.length ? `<div class="kpis"><div><span>확인한 공개 광고</span><strong>${rows.length}개</strong></div><div><span>영상 형식</span><strong>${videoCount}개</strong></div><div><span>이미지 형식</span><strong>${images}개</strong></div><div><span>집행 중으로 표시</span><strong>${active}개</strong></div></div>` : "";
  const safeVideoLink = value => { try { const url = new URL(value); return url.protocol === "https:" && ["youtube.com","www.youtube.com","youtu.be","instagram.com","www.instagram.com"].includes(url.hostname) ? `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">원본 보기 ↗</a>` : ""; } catch { return ""; } };
  const videoRows = videos.filter(row => ["YouTube","Instagram"].includes(row.platform)).sort((a,b) => (b.views||0)-(a.views||0)).slice(0,10);
  return '<h2>수정 아이디어를 찾을 공개 광고 표본</h2><p>Meta 광고 라이브러리의 공개 소재를 비교합니다. 영상의 첫 3초·자막·실제 사용 장면은 원본 영상을 열어 직접 확인한 뒤 기획에 반영하세요. 공개 광고만으로 조회수·매출·ROAS를 알 수는 없습니다.</p>' + overview + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:20px">' + rows.map(row => {
    const media = row.media?.[0] || {}, image = mediaUrl(media.imageUrl), video = mediaUrl(media.videoUrl);
    const visual = video ? `<video controls preload="none" playsinline ${image ? `poster="${image}"` : ""} src="${video}" style="width:100%;max-height:360px"></video>` : image ? `<img loading="lazy" referrerpolicy="no-referrer" src="${image}" alt="${esc(row.advertiser)} 광고" style="width:100%;max-height:360px;object-fit:contain">` : '<p>이미지·영상은 원본 광고에서 확인하세요.</p>';
    const link = /^\d{1,40}$/.test(row.adId || "") ? `<a href="https://www.facebook.com/ads/library/?id=${row.adId}" target="_blank" rel="noopener noreferrer">원본 광고 보기 ↗</a>` : "";
    const format = media.type === "video" || video ? "영상" : media.type === "image" || image ? "이미지" : "형식 미확인";
    return `<article class="block">${visual}<h3>${esc(row.advertiser)}</h3><p><b>${format}</b> · ${esc(row.platforms?.join(" · ") || "게재 위치 미제공")}</p><strong>${esc(row.title)}</strong><p style="white-space:pre-wrap">${esc(row.body)}</p><p>${esc(row.startDate?.slice(0,10) || "시작일 미제공")} · ${esc(row.active === true ? "집행 중" : row.active === false ? "집행 종료" : "상태 미제공")}</p>${link}</article>`;
  }).join("") + '</div>' + (!rows.length ? '<p>선택한 결과에 광고 소재 원본이 없습니다. 공개 광고 표본을 먼저 수집해주세요.</p>' : '') + (videoRows.length ? '<h3>YouTube·Instagram 공개 영상</h3><div class="table-wrap"><table><thead><tr><th>플랫폼</th><th>영상</th><th>조회수</th><th>적용 아이디어</th><th>원본</th></tr></thead><tbody>'+videoRows.map(row=>`<tr><td>${esc(row.platform)}</td><td>${esc(row.title)}</td><td>${Number(row.views).toLocaleString("ko-KR")}</td><td>${esc(row.idea||"형식 검토 필요")}</td><td>${safeVideoLink(row.sourceUrl)}</td></tr>`).join("")+'</tbody></table></div>' : '<p class="meta">조회수 기준으로 비교할 YouTube·Instagram 공개 영상 원본이 없습니다.</p>') + '<p class="meta">첫 3초 후킹·자막·사용 장면의 구성 평가는 영상 원본을 확인한 뒤 기록합니다. 수집되지 않은 정보는 추정하지 않습니다.</p>';
}
