import { adCreativeKey } from "./ad-report-scope.mjs";
import { aggregateMetrics, divide } from './report-intelligence.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = value => value == null ? '미집계' : Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 1 });

export function actionCards(rows, { limit = 3, navigate = false } = {}) {
  return '<div class="action-cards">' + rows.slice(0, limit).map(row => '<article class="action-card"><span class="action-area">' + esc(row.area) + '</span><h4>' + esc(row.target) + '</h4><p class="action-problem">' + esc(row.problem) + '</p><dl><dt>숫자로 확인한 근거</dt><dd>' + esc(row.evidence) + '</dd><dt>이번 주 해볼 일</dt><dd>' + esc(row.action) + '</dd><dt>다음 주 확인</dt><dd>' + esc(row.check) + '</dd></dl>' + (navigate ? '<button data-jump="' + esc(row.section) + '">상세 분석 보기</button>' : '') + '</article>').join('') + '</div>';
}

// This is field coverage, never a performance score or a claim of collection completeness.
export function metricCoverage(rows) {
  const metrics = aggregateMetrics(rows);
  const labels = { cost: '광고비', impressions: '노출', clicks: '클릭', conversions: '구매·전환', revenue: '매출' };
  return '<details class="block data-coverage"><summary>원본 지표 확보 상태 · ' + rows.length + '행</summary><p>각 지표가 기록된 행 수입니다. 집계 기간 전체의 수집 완료율이나 성과 점수가 아닙니다.</p><div class="coverage-grid">' + Object.entries(labels).map(([key, label]) => {
    const field = metrics.coverage[key];
    const ratio = field.total ? Math.round(field.observed / field.total * 100) : 0;
    return '<div><b>' + label + '</b><strong>' + field.observed + ' / ' + field.total + '행</strong><meter min="0" max="100" value="' + ratio + '" aria-label="' + label + ' 원본 행 확보율">' + ratio + '%</meter><span>' + (field.complete ? '모든 행에 기록' : field.observed ? '일부 행 미집계' : '원본 없음') + '</span></div>';
  }).join('') + '</div></details>';
}

function sourceLink(value,label){try{const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||[...url.searchParams.keys()].some(key=>/access.?token|secret|api.?key|authorization/i.test(key)))return '';return '<a href="'+esc(url.href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';}catch{return '';}}
function creativeImage(value,label){try{const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||!/(^|\.)(fbcdn\.net|fbsbx\.com)$/.test(url.hostname)||[...url.searchParams.keys()].some(key=>/access.?token|secret|api.?key|authorization/i.test(key)))return '';return '<img src="'+esc(url.href)+'" alt="'+esc(label)+' 소재 미리보기" loading="lazy" referrerpolicy="no-referrer">';}catch{return '';}}
export function creativeExplorer(rows, recommendations, namespace = '') {
  const key=index=>esc((namespace ? namespace.replace(/[^a-zA-Z0-9_-]/g,'')+'-' : '')+index);
  const groups = new Map();
  for (const row of rows) {
    const key = adCreativeKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  if (!groups.size) return '';
  const creatives = [...groups.values()];
  const names = items => items[0].adName || items[0].adId || '미분류 소재';
  const labels = creatives.map((items, index) => {
    const m = aggregateMetrics(items);
    return '<button data-creative="' + key(index) + '" aria-controls="creative-detail-' + key(index) + '" aria-pressed="' + (index === 0) + '"><span class="creative-symbol" aria-hidden="true">' + (creativeImage(items[0].thumbnailUrl,names(items))||'<span class="creative-placeholder" aria-hidden="true">▶<small>소재 '+(index+1)+'</small></span>') + '</span><strong>' + esc(names(items)) + '</strong><span>' + esc(items[0].campaignName || '캠페인 미분류') + '</span><small>구매 ' + number(m.conversions) + ' · ROAS ' + number(m.roas) + (m.roas == null ? '' : '%') + '</small></button>';
  }).join('');
  const details = creatives.map((items, index) => {
    const first = items[0], m = aggregateMetrics(items);
    const videoComplete = items.every(row => Number.isFinite(row.videoStarts) && Number.isFinite(row.video3sViews) && row.videoStarts>=0 && row.video3sViews>=0 && row.video3sViews<=row.videoStarts);
    const retention = videoComplete ? divide(items.reduce((n,r)=>n+r.video3sViews,0), items.reduce((n,r)=>n+r.videoStarts,0), 100) : null;
    const currency = first.currency || '통화 미확인';
    const dates = items.map(row=>row.date).filter(Boolean).sort();
    const sourceKey = adCreativeKey(first);
    const advice = recommendations.filter(row=>row.sourceKey===sourceKey && row.section==='display');
    const windowValue=key=>items.every(row=>Number.isFinite(row[key]))?items.reduce((sum,row)=>sum+row[key],0):null;
    const attribution=items.some(row=>row.clickAttributedPurchases!=null||row.viewAttributedPurchases!=null)?'<h4>전환 기여 창별 원본</h4><p class="meta">7일 클릭: 구매 '+number(windowValue('clickAttributedPurchases'))+' · 매출 '+number(windowValue('clickAttributedRevenue'))+' '+esc(currency)+' / 1일 조회: 구매 '+number(windowValue('viewAttributedPurchases'))+' · 매출 '+number(windowValue('viewAttributedRevenue'))+' '+esc(currency)+'. 보고된 창별 값이며, 합해서 전체 구매·매출을 만들지 않습니다.</p>':'';
    const origin='<div class="creative-origin">'+creativeImage(first.thumbnailUrl,names(items))+sourceLink(first.previewUrl,'원본 게시물')+sourceLink(first.landingUrl,'랜딩 페이지')+'</div><p class="meta">조회 시점 상태 '+esc(first.status||'미제공')+' · 설정 시작 '+esc(first.scheduledStart||'미제공')+' · 설정 종료 '+esc(first.scheduledEnd||'미제공')+'</p>';
    return '<article class="creative-detail block" id="creative-detail-' + key(index) + '" tabindex="-1"><p class="action-area">' + esc(first.platform || '매체 미확인') + ' · ' + esc(first.attributionWindow || '기여기간 미확인') + '</p><h4>' + esc(names(items)) + '</h4>'+origin+attribution+'<p>' + esc(first.campaignName || '캠페인 미분류') + ' · ' + esc(first.adGroupName || '광고세트 미분류') + '</p><div class="creative-stats">' + [['광고비',number(m.cost)+' '+esc(currency)],['구매·전환',number(m.conversions)],['구매당 비용',number(m.cpa)+(m.cpa==null?'':' '+esc(currency))],['광고비 대비 매출',number(m.roas)+(m.roas==null?'':'%')],['클릭률',number(m.ctr)+(m.ctr==null?'':'%')],['3초 시청률',number(retention)+(retention==null?'':'%')]].map(([label,value])=>'<div><span>'+label+'</span><strong>'+value+'</strong></div>').join('')+'</div><p class="meta">관찰일 '+esc(dates.length ? dates[0]+' – '+dates.at(-1) : '미기록')+' · 원본 '+items.length+'행</p>'+(advice.length?actionCards(advice):'<div class="interpret"><div><b>추가 확인이 필요해요</b><p>현재 규칙에서 구체적인 수정안을 뒷받침할 근거가 부족합니다. 캠페인 목표와 전환 추적을 함께 확인하세요.</p></div></div>')+'<p class="meta">소재 원본과 설정은 확보된 항목만 표시합니다. 이미지·링크는 시간이 지나면 만료될 수 있으며, 설정 일정은 관찰 기간의 실제 집행일과 다릅니다.</p></article>';
  }).join('');
  return '<h3>소재를 선택해 자세히 보기</h3><p>같은 이름이어도 매체·계정·캠페인·집계 기준이 다르면 따로 표시합니다.</p><div class="creative-explorer"><div class="creative-list" aria-label="광고 소재 목록">'+labels+'</div><div>'+details+'</div></div>';
}

export const PRESENTATION_STYLE = `
:root{--accent:#e44e6d;--ink:#202d3d;--muted:#526375}body{color:var(--ink);background:#f5f6f9}main{max-width:1650px;padding:36px 40px 36px 276px}.report-header{border:0;padding-bottom:8px}.report-header h1{font-size:30px}.report-tabs{position:fixed;inset:0 auto 0 0;width:236px;display:flex;flex-direction:column;gap:8px;padding:32px 18px;border-right:1px solid #e4e7ee;background:white;overflow-y:auto;z-index:5}.sidebar-brand{font-size:25px;letter-spacing:-1px;margin:0 12px 34px;color:#253448}.sidebar-brand small{display:block;font-size:13px;font-weight:500;letter-spacing:1px;color:#667487;margin-top:6px}.report-tabs button{border:0;text-align:left;padding:13px 15px;border-radius:9px;color:#526375}.report-tabs button[aria-selected=true]{color:#aa294a;background:#fff0f4;border-left:3px solid var(--accent)}.report-tabs button small{display:block;font-size:13px;font-weight:400;margin-top:3px}.report-panel{border:0;background:transparent;padding:12px 0}.report-panel>h2{font-size:28px}.summary-hero{background:white;border:1px solid #e6e9f0;border-radius:16px;padding:32px}.summary-hero h2{color:#253448}.summary-hero>span{color:#ab2f4d}.kpis>div{background:white;border-radius:13px;box-shadow:0 3px 10px #23334a04}.kpis span,.kpis small{font-size:14px;color:#526375}.block{border-color:#e6e9f0;border-radius:13px;padding:24px}.action-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:16px;margin:18px 0}.action-card{background:white;border:1px solid #e6e9f0;border-top:3px solid var(--accent);border-radius:12px;padding:22px;min-width:0}.action-card h4{font-size:20px;margin:9px 0}.action-area{font-size:14px;color:#ad2f4f;font-weight:700}.action-problem{color:#293d51;font-weight:650}.action-card dl{margin:16px 0}.action-card dt{font-size:14px;color:#546579;font-weight:650;margin-top:16px}.action-card dd{margin:5px 0;font-size:16px;overflow-wrap:anywhere}.action-card button{margin-top:12px}.coverage-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:18px;padding-top:16px}.coverage-grid b,.coverage-grid span,.coverage-grid strong{display:block;font-size:14px}.coverage-grid strong{font-size:19px;margin:6px 0}.coverage-grid meter{width:100%;accent-color:#337d65}.coverage-grid span{color:#526375}.creative-explorer{display:grid;grid-template-columns:minmax(230px,.8fr) minmax(0,1.4fr);gap:24px;align-items:start}.creative-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-height:760px;overflow:auto;padding:3px}.creative-list button{text-align:left;padding:15px;white-space:normal}.creative-list button[aria-pressed=true]{border:2px solid #d64264;background:#fff8fa}.creative-list strong,.creative-list span,.creative-list small{display:block;overflow-wrap:anywhere}.creative-list small{font-size:14px;color:#526375;margin-top:10px}.creative-symbol{background:#edf1f7;border-radius:7px;min-height:70px;display:grid!important;place-items:center;color:#526375;font-size:14px;margin-bottom:12px}.creative-placeholder{font-size:26px;color:#39876d;text-align:center}.creative-placeholder small{font-size:12px;margin:4px 0 0}.creative-detail{margin:0;scroll-margin-top:18px}.creative-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;padding:18px 0}.creative-stats span{display:block;font-size:14px;color:#526375}.creative-stats strong{font-size:21px;overflow-wrap:anywhere}.meta{font-size:14px;color:#596b7d}.report-tabs button:focus-visible{outline:3px solid #de7691}.interpret p{font-size:16px}.interpret>div{background:#eef5f2}.interpret>div+div{background:#fff2f5}.interpret>div+div b{color:#a83250}
@media(max-width:1050px){main{padding:28px 24px 28px 234px}.report-tabs{width:210px}.creative-explorer{grid-template-columns:1fr}.creative-list{grid-template-columns:repeat(3,minmax(0,1fr));max-height:320px}}
@media(max-width:760px){main{padding:20px 16px}.report-tabs{position:sticky;inset:auto;top:0;width:auto;flex-direction:row;padding:10px 0;background:#f5f6f9;border:0;overflow:auto}.sidebar-brand{display:none}.report-tabs button{flex:none;padding:10px 13px}.report-tabs button small{display:none}.creative-list{grid-template-columns:repeat(2,minmax(0,1fr))}.creative-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.summary-hero{padding:24px}.block{padding:20px}.report-header h1{font-size:25px}}
@media print{main{padding:0}.report-tabs,.action-card button,.creative-list{display:none!important}.creative-detail[hidden]{display:block!important}.creative-explorer{display:block}.creative-detail{margin:16px 0}.action-cards{display:block}.action-card{break-inside:avoid;margin-bottom:14px}}
`;

