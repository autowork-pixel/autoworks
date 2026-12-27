import {brandMentionLink} from "./brand-mentions.mjs";
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const platforms=["Instagram","YouTube","Blog","Threads","X"];
const names={Instagram:"인스타그램",YouTube:"유튜브",Blog:"네이버 블로그",Threads:"스레드",X:"X"};
const date=value=>{const parsed=new Date(value);return value&&Number.isFinite(parsed.getTime())?new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(parsed):"날짜 미기록";};
function link(row){const url=brandMentionLink(row.url,row.platform);return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">원본 보기 ↗</a>`:"링크 미확인";}
export function brandMentionReport(result){
  const rows=Array.isArray(result?.rows)?result.rows:[];
  const counts=result?.counts||{},sources=result?.sources||{};
  const uncertain=result?.uncertainRows||[];
  const review=uncertain.length?'<details class="block"><summary>브랜드 관련성 미확인 '+uncertain.length+'건 · 언급 합계 제외</summary><p>이름이 비슷한 다른 대상이거나 업종·제품 근거가 부족한 글입니다. 확정 언급으로 집계하지 않습니다.</p>'+uncertain.map(row=>'<p>'+esc(row.title)+' · '+link(row)+'</p>').join('')+'</details>':'';
  const known=platforms.filter(platform=>sources[platform]==="수집됨"&&counts[platform]!=null);
  const total=known.reduce((sum,platform)=>sum+counts[platform],0);
  return '<h2>최근 '+(result?.periodDays??7)+'일 우리 브랜드 언급 콘텐츠</h2><p>브랜드명 '+esc(result?.brand||"미확인")+' · '+date(result?.since)+' ~ '+date(result?.until)+' · 한국 시간 · 검색 결과에서 확인된 게시물만 집계합니다.</p><div class="kpis">'+platforms.map(platform=>'<div><span>'+names[platform]+'</span><strong>'+(counts[platform]==null?"미집계":esc(counts[platform])+"건")+'</strong><small>'+esc(sources[platform]||"미연결")+'</small></div>').join("")+'</div><div class="interpret"><div><b>이 숫자의 의미</b><p>'+known.length+'개 채널에서 게시물 '+total+'건을 확인했어요. 공개 검색 결과의 확인 건수이며 전체 시장 언급량이나 고유 작성자 수는 아니에요.</p></div><div><b>다음에 확인할 일</b><p>'+(known.length<platforms.length?'미집계 채널의 연결 상태를 확인하고, ':'')+'원본을 열어 제품 질문·구매 관심·고객 불편을 구분해 다음 콘텐츠에 반영하세요.</p></div></div><h3>확인된 게시물 목록</h3><div class="table-wrap"><table><thead><tr><th>채널</th><th>게시일 · 한국 시간</th><th>본문·제목</th><th>원본</th></tr></thead><tbody>'+rows.map(row=>'<tr><td>'+esc(names[row.platform]||row.platform)+'</td><td>'+date(row.publishedAt)+'</td><td>'+esc(row.title)+'</td><td>'+link(row)+'</td></tr>').join("")+'</tbody></table></div>'+(rows.length?"":"<p>수집된 범위에서 브랜드 언급 게시물을 확인하지 못했습니다.</p>")+review+'<p class="meta">네이버 블로그는 최신 검색 최대 100건, 유튜브는 최신 검색 최대 50건, 인스타그램은 브랜드 해시태그 1개에서 최대 50건, 스레드·X는 키워드 검색 최대 50건을 확인합니다. 인스타그램의 해시태그 없는 언급과 X 검색 색인에 없는 글은 포함되지 않을 수 있습니다. 네이버 블로그의 게시일은 날짜만 제공되어 한국 시간 자정으로 비교합니다. 미연결·수집 실패 채널은 0건으로 표시하지 않습니다.</p>';
}
