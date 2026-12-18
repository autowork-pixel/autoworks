export function publicNavigation(source){
  return source.match(/<!-- public-navigation:start -->([\s\S]*?)<!-- public-navigation:end -->/)[1]
    .replace(/href="#sample" data-demo-target="([^"]+)"/g,(_,tab)=>`href="./index.html?demo=${tab}#sample" data-demo-target="${tab}"`)
    .replaceAll('href="#reportPreviewTitle"','href="./index.html#reportPreviewTitle"');
}
export function publicHeader(navigation){
  return `<header class="aw-site-header"><a class="aw-brand" href="./index.html" aria-label="오토웍스 메인으로"><img class="aw-oti-logo" src="./oti-guide-v1.png" alt="" width="48" height="48">오토웍스</a>${navigation}<div class="aw-site-account"><a class="aw-site-signup" href="./index.html#login">회원가입</a><a class="aw-site-login" href="./index.html#login">로그인</a></div></header>`;
}
