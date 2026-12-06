const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function link(value,title) {
  try { const url=new URL(value);if(url.protocol!=="https:"&&url.protocol!=="http:")return esc(title);return `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>`; }
  catch{return esc(title);}
}
export function naverVisibilityReport(rows) {
  return '<h2>네이버 검색에서 공식 사이트가 보이나요?</h2><p>저장된 블로그·웹문서 검색 API 결과를 확인합니다. 통합검색 첫 화면의 광고·쇼핑 영역 점유율과는 다른 지표입니다.</p><div class="table-wrap"><table><thead><tr><th>등록 키워드</th><th>실제 검색식</th><th>공식 웹문서</th><th>공식 도메인 포함 블로그</th><th>수집 시점</th></tr></thead><tbody>'+rows.map(row=>`<tr><td>${esc(row.keyword)}</td><td>${esc(row.query)}</td><td>${row.web?.rank!=null?link(row.web.url,`${row.web.rank}위 · ${row.web.title||"공식 사이트"}`):"미확인"}</td><td>${row.blog?.rank!=null?link(row.blog.url,`${row.blog.rank}위 · ${row.blog.title||"블로그"}`):"미확인"}</td><td>${esc(row.capturedAt||"미기록")}</td></tr>`).join("")+'</tbody></table></div><div class="interpret"><div><b>이 숫자의 의미</b><p>브랜드가 포함된 검색식에서 공식 도메인이 확인됐는지 보여줍니다. 미확인은 브랜드 언급 콘텐츠가 없다는 뜻이 아닙니다.</p></div><div><b>다음에 확인할 것</b><p>등록한 SKU의 공식 페이지와 사용 정보를 점검하고, 같은 검색식과 조건으로 다음 결과와 비교하세요.</p></div></div>';
}
