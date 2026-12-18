import {createSampleModel} from '../server/fixtures/report-sample.mjs';
import {searchAdAnalysis,searchAdTakeaway} from '../server/src/search-ad-analysis.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=v=>v==null?'미집계':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
const won=v=>number(v)+'원',percent=v=>number(v)+'%';
export function searchAdsPreviewData(){
 const model=createSampleModel(),scope=searchAdAnalysis(model)[0];
 const rows=['전환 없는 검색어','입찰 하향 검토','소규모 확대 검토'].map(decision=>scope.keywords.find(row=>row.decision===decision));
 if(rows.some(row=>!row))throw Error('검색광고 보고서의 대표 판단 예시를 확인해주세요.');
 const priority=scope.keywords.filter(row=>row.issues.length&&row.decision!=='소규모 확대 검토').slice(0,2);
 return {scope,rows,priority,takeaway:searchAdTakeaway(model)};
}
const kpis=scope=>'<div class="home-sa-kpis">'+[['광고비',won(scope.metrics.cost)],['전환 매출',won(scope.metrics.revenue)],['ROAS',percent(scope.metrics.roas)],['전환',number(scope.metrics.conversions)+'건'],['전환당 비용',won(scope.metrics.cpa)]].map(([label,value])=>'<article><small>'+label+'</small><strong>'+value+'</strong></article>').join('')+'</div>';
const badge=row=>'<span class="home-sa-state '+(row.decision==='소규모 확대 검토'?'good':'watch')+'">'+esc(row.decision)+'</span>';
const actions=rows=>'<div class="home-sa-actions">'+rows.slice(0,2).map(row=>'<article>'+badge(row)+'<h4>'+esc(row.keyword)+'</h4><p>'+esc(row.action)+'</p><small>광고비 '+won(row.metrics.cost)+' · 전환 '+number(row.metrics.conversions)+'건 · ROAS '+percent(row.metrics.roas)+'</small></article>').join('')+'</div>';
export function renderSearchAdsDemo(){
 const {scope,priority,takeaway}=searchAdsPreviewData();
 return '<section role="tabpanel" id="demo-searchads" aria-labelledby="demo-tab-searchads" class="demo-panel" data-demo-panel="searchads" data-summary-for="preview-searchads" hidden><div class="demo-panel-top"><div><p>SEARCH ADS INSIGHT</p><h3>'+esc(takeaway.target?'‘'+takeaway.target+'’ 검색어부터 점검하세요.':takeaway.problem)+'</h3></div><span class="demo-pill blue">03 검색광고</span></div>'+kpis(scope)+'<h4 class="home-sa-label">이번 주, 여기부터 바꿔보세요</h4>'+actions(priority)+'<a class="demo-detail-link" href="#preview-searchads">캠페인·검색어별 판단 예시 보기 <span aria-hidden="true">↓</span></a></section>';
}
export function renderSearchAdsPreview(){
 const {scope,rows,priority}=searchAdsPreviewData();
 const table=(headers,body)=>'<div class="home-sa-scroll" tabindex="0"><table><thead><tr>'+headers.map(label=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
 const campaigns=table(['캠페인 · 유형','광고비','전환 · ROAS','전주 대비','판단 · 다음 행동'],scope.campaigns.map(row=>{
  const change=row.previous?.roas==null?'비교 불가':(row.metrics.roas-row.previous.roas>=0?'+':'')+number(row.metrics.roas-row.previous.roas)+'%p';
  return '<tr><td><strong>'+esc(row.campaign)+'</strong><small>'+esc(row.adType+' · '+row.intent)+'</small></td><td>'+won(row.metrics.cost)+'</td><td>'+number(row.metrics.conversions)+'건<small>ROAS '+percent(row.metrics.roas)+'</small></td><td>'+change+'</td><td><span class="home-sa-state '+(row.weak?'watch':'')+'">'+esc(row.decision)+'</span><p>'+esc(row.action)+'</p></td></tr>';
 }).join(''));
 const keywords=table(['검색어 · 캠페인','광고비 · 클릭','전환 · 비용','ROAS · 비교 평균','지금 할 일'],rows.map(row=>'<tr data-home-search-status="'+(row.decision==='소규모 확대 검토'?'expand':'review')+'"><td><strong>'+esc(row.keyword)+'</strong><small>'+esc(row.campaign)+'</small></td><td>'+won(row.metrics.cost)+'<small>클릭 '+number(row.metrics.clicks)+'회</small></td><td>'+number(row.metrics.conversions)+'건<small>전환당 '+(row.metrics.cpa==null?'산출 불가':won(row.metrics.cpa))+'</small></td><td>'+percent(row.metrics.roas)+'<small>평균 '+percent(row.baseline?.roas)+'</small></td><td>'+badge(row)+'<p>'+esc(row.action)+'</p></td></tr>').join(''));
 return '<section class="rv-detail rv-detail-wide home-search-report" id="preview-searchads"><div class="rv-detail-heading"><span class="rv-number">03</span><div><p>검색광고 · 성과에서 다음 행동까지</p><h3>캠페인 효율을 비교하고,<br>검색어마다 바꿀 일을 정해드려요.</h3></div></div>'+kpis(scope)+'<h4>이번 주, 여기부터 바꿔보세요</h4>'+actions(priority)+'<h4>어느 캠페인의 효율이 달라졌나요?</h4>'+campaigns+'<h4>검색어별로 무엇을 조정할까요?</h4><div class="home-sa-filters" aria-label="검색어 판단 예시"><button type="button" data-home-search-filter="all" aria-pressed="true">전체 3</button><button type="button" data-home-search-filter="review" aria-pressed="false">점검할 검색어</button><button type="button" data-home-search-filter="expand" aria-pressed="false">확대 검토</button></div>'+keywords+'<div class="home-sa-footer"><p>브랜드 검색어와 일반 검색어는 같은 광고유형·검색 의도의 평균으로 나눠 비교해요. 전체 보고서에서는 기기·상품·지면별 차이와 추가로 시험할 검색어도 확인할 수 있어요.</p><a href="./reports-sample.html#tab-search">검색광고 전체 보고서 보기 ↗</a></div></section>';
}
