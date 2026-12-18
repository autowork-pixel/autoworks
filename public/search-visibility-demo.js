export const visibilityExamples=[
 {key:'1',keyword:'연관키워드 1',web:3,blog:12,headline:'공식 페이지는 3위, 블로그는 12위에 있어요.',diagnosis:'웹문서에서 공식 제품 페이지를 3위에 확인했어요. 블로그에서 공식 도메인이 포함된 글은 12위에 있어요.',action:'제품 사용법과 실제 사용 과정을 설명하는 글을 보강하고, 같은 검색어로 블로그 순위를 다시 확인하세요.'},
 {key:'2',keyword:'연관키워드 2',web:8,blog:5,headline:'블로그는 5위지만, 공식 페이지는 8위에 있어요.',diagnosis:'블로그의 관련 글은 5위에 있지만, 웹문서의 공식 페이지는 8위에 있어요. 공식 제품 정보와 이 검색어의 연결을 보강할 여지가 있어요.',action:'공식 페이지의 제목·제품 설명에 이 검색어와 연결되는 사용 상황을 명확히 쓰고, 관련 글에서 공식 페이지로 안내하세요.'},
 {key:'3',keyword:'연관키워드 3',web:null,blog:null,headline:'이번 검색 결과에서는 우리 브랜드를 확인하지 못했어요.',diagnosis:'확인한 웹문서·블로그 표본에서 자사 페이지를 찾지 못했어요. 검색 전체에 노출되지 않는다는 뜻은 아니에요.',action:'제품과 관련 있는 검색어인지 먼저 확인하세요. 관련 있다면 해당 주제를 설명하는 공식 페이지와 사용법 콘텐츠부터 준비하세요.'}
];
const rank=value=>value===null?'미확인':value+'<small>위</small>';
function surface(label,value){return `<article class="sv-surface"><span>${label}</span><strong>${rank(value)}</strong><p>${value===null?'확인한 API 결과 안에서 자사 페이지 미확인':'자사 '+(label==='웹문서'?'공식 페이지':'공식 도메인 포함 글')+' 확인'}</p><div class="sv-ranks" aria-hidden="true">${Array.from({length:15},(_,i)=>`<i${i+1===value?' class="sv-marker"':''}></i>`).join('')}</div><div class="sv-scale"><span>앞 순위</span><span>뒤 순위</span></div></article>`}
export function visibilityDemoBody({heading='h3'}={}){
 return `<div class="search-visibility-demo" data-visibility-demo><div class="sv-heading"><p>SEARCH VISIBILITY</p><${heading} data-visibility-headline>${visibilityExamples[0].headline}</${heading}><span class="sv-badge">블로그 · 웹문서 API</span></div><div class="sv-keywords" role="group" aria-label="검색어별 노출 예시 선택">${visibilityExamples.map((row,i)=>`<button type="button" data-visibility-key="${row.key}" aria-pressed="${i===0}"><b>${row.keyword}</b><span>${row.web===null?'자사 결과 미확인':`웹문서 ${row.web}위 · 블로그 ${row.blog}위`}</span></button>`).join('')}</div>${visibilityExamples.map((row,i)=>`<div class="sv-detail" data-visibility-detail="${row.key}"${i?' hidden':''}><div class="sv-surfaces">${surface('웹문서',row.web)}${surface('블로그',row.blog)}</div><div class="sv-diagnosis"><b>이 검색어의 진단</b><p>${row.diagnosis}</p></div><div class="demo-insight sv-action"><span>먼저 이렇게 해보세요</span><p><b>${row.action}</b></p></div></div>`).join('')}<p class="sv-basis">검색 API 결과의 순위 예시입니다. 네이버 통합검색 첫 화면의 배치·점유율과는 다르며, 미확인은 확인 범위에서 찾지 못한 상태예요.</p></div>`;
}
export function visibilityDemoPanel(){return `<section class="demo-panel" id="demo-content" role="tabpanel" aria-labelledby="demo-tab-content" data-demo-panel="content" data-summary-for="preview-seo" hidden>${visibilityDemoBody()}<a class="demo-detail-link" href="#preview-seo">검색어별 노출과 보강할 일 자세히 보기 <span aria-hidden="true">↓</span></a></section>`}
export function mountVisibilityDemos(documentRoot){
 for(const root of documentRoot.querySelectorAll('[data-visibility-demo]')){
  for(const button of root.querySelectorAll('[data-visibility-key]'))button.addEventListener('click',()=>{
   const example=visibilityExamples.find(row=>row.key===button.dataset.visibilityKey);if(!example)return;
   root.querySelector('[data-visibility-headline]').textContent=example.headline;
   root.querySelectorAll('[data-visibility-key]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
   root.querySelectorAll('[data-visibility-detail]').forEach(item=>{item.hidden=item.dataset.visibilityDetail!==example.key});
  });
 }
}
if(typeof document!=='undefined')mountVisibilityDemos(document);
