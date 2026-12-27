export function customerReportDocument(html, { web = false, printable = true } = {}) {
  const document = new DOMParser().parseFromString(String(html || ""), "text/html");
  document.querySelectorAll("footer,[data-report-diagnostics]").forEach(node => node.remove());
  if (web) {
    document.title = document.title.replace("통합 분석 보고서", "분석 결과");
    const heading = document.querySelector(".report-header h1"), eyebrow = document.querySelector(".report-header span"), selection = document.querySelector(".selection > legend");
    if (heading) heading.textContent = heading.textContent.replace("통합 분석 보고서", "분석 결과");
    if (eyebrow) eyebrow.textContent = "AUTOWORKS · BRAND ANALYSIS";
    if (selection) selection.textContent = "분석 항목 선택";
    document.querySelectorAll("h3").forEach(node => { if (node.textContent === "이번 보고서의 데이터 범위") node.closest(".block")?.remove(); });
  }
  // Creatives can load only from Meta's media CDNs; customer reports keep an opaque sandbox origin.
  const csp = document.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https://i.ytimg.com https://yt3.ggpht.com https://yt4.ggpht.com https://yt3.googleusercontent.com https://pbs.twimg.com https://*.cdninstagram.com https://*.fbcdn.net https://*.fbsbx.com; media-src https://*.fbcdn.net https://*.fbsbx.com;";
  document.head.prepend(csp);
  const motion = document.createElement("style");
  if (!printable) {
    const controls = document.createElement('style');
    controls.textContent = '#printReport{display:none!important}';
    document.head.append(controls);
  }
  motion.textContent = `@media screen and (prefers-reduced-motion: no-preference){
    .report-panel:not([hidden]){animation:report-enter .5s ease-out both}
    .report-panel:not([hidden]) .summary-hero,.report-panel:not([hidden]) .kpis>div,.report-panel:not([hidden]) .block{animation:report-enter .55s ease-out both}
    .report-panel:not([hidden]) .kpis>div:nth-child(2),.report-panel:not([hidden]) .block:nth-of-type(2){animation-delay:.1s}
    .report-panel:not([hidden]) .kpis>div:nth-child(3),.report-panel:not([hidden]) .block:nth-of-type(3){animation-delay:.18s}
    .report-panel:not([hidden]) .bars b{transform-origin:left;animation:report-bar .7s .15s ease-out both}
    @keyframes report-enter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
    @keyframes report-bar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  }`;
  motion.textContent += "\n/* Report movement starts when each section enters the viewport. */\n.report-motion-ready{opacity:1}\n@media screen and (prefers-reduced-motion:no-preference){\n.report-motion-ready:not(.report-motion-visible){opacity:0;transform:translateY(24px)}\n.report-motion-visible{animation:report-reveal .65s var(--motion-delay,0ms) cubic-bezier(.2,.7,.2,1) both}\n.report-motion-visible .rv-channel-bars b,.report-motion-visible .bars b{transform-origin:left;animation:report-fill .9s .18s both}\n.report-motion-visible .report-draw-line{stroke-dasharray:1;stroke-dashoffset:1;animation:report-draw 1.4s .2s ease-out forwards}\n.rv-highlight,.rv-creative,.rv-format-cards button{transition:transform .25s,box-shadow .25s}\n.rv-highlight:hover,.rv-creative:hover{transform:translateY(-5px);box-shadow:0 14px 30px #164b3c14}\n.report-focus{animation:report-focus 1s ease-out}\n@keyframes report-reveal{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}\n@keyframes report-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}\n@keyframes report-draw{to{stroke-dashoffset:0}}\n@keyframes report-focus{from{box-shadow:0 0 0 5px #55ba8e55}to{box-shadow:0 0 0 0 transparent}}\n}\n";
  document.head.append(motion);
  const movement = document.createElement("script");
  movement.textContent = "function initReportMotion(root=document){\n const reduce=matchMedia(\"(prefers-reduced-motion: reduce)\");\n const targets=[...root.querySelectorAll(\".rv-highlight,.rv-detail,.rv-action-grid article,.report-panel .block,.report-panel .kpis>div,.report-panel .summary-hero\")];\n const reveal=el=>{el.classList.add(\"report-motion-visible\");};\n if(reduce.matches||!(\"IntersectionObserver\" in window)){targets.forEach(reveal);return;}\n const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){reveal(entry.target);observer.unobserve(entry.target)}}),{threshold:.12});\n targets.forEach((el,i)=>{el.classList.add(\"report-motion-ready\");el.style.setProperty(\"--motion-delay\",Math.min(i%4*70,210)+\"ms\");observer.observe(el)});\n root.querySelectorAll(\".rv-trend polyline,.line-chart polyline\").forEach(line=>{line.setAttribute(\"pathLength\",\"1\");line.classList.add(\"report-draw-line\")});\n root.querySelectorAll(\"[data-format]\").forEach(button=>button.addEventListener(\"click\",()=>{const scope=button.closest(\".rv-visual\");scope.querySelectorAll(\"[data-format]\").forEach(item=>item.setAttribute(\"aria-pressed\",String(item===button)));scope.querySelector(\"[data-format-description]\").textContent=[\"첫 장면에서 어떤 문제나 결과를 보여주는지 원본 영상과 함께 확인해요.\",\"누가, 언제, 어떻게 사용하는지 실제 사용 장면의 흐름을 살펴봐요.\",\"비교 기준과 후기의 근거를 살펴보고 우리 제품에 맞게 기획해요.\"][Number(button.dataset.format)]}));\n root.querySelectorAll(\".rv-highlight a\").forEach(link=>link.addEventListener(\"click\",event=>{const target=root.querySelector(link.getAttribute(\"href\"));if(target){event.preventDefault();target.scrollIntoView({behavior:\"smooth\",block:\"start\"});target.classList.remove(\"report-focus\");requestAnimationFrame(()=>target.classList.add(\"report-focus\"));}}));\n const ensureVisible=()=>targets.forEach(reveal);\n reduce.addEventListener(\"change\",event=>{if(event.matches){ensureVisible();observer.disconnect();}});\n window.addEventListener(\"beforeprint\",ensureVisible);\n window.addEventListener(\"pagehide\",()=>observer.disconnect(),{once:true});\n}\nif(document.readyState===\"loading\")document.addEventListener(\"DOMContentLoaded\",()=>initReportMotion());else initReportMotion();";
  document.body.append(movement);
  const creativeAction=document.createElement('script');creativeAction.textContent='document.addEventListener("click",event=>{const button=event.target.closest("[data-open-creative]");if(button)parent.postMessage({type:"AUTOWORKS_OPEN_CREATIVE",sourceKey:button.dataset.openCreative},"*");});';document.body.append(creativeAction);
  const print = document.createElement("script");
  print.textContent = 'window.addEventListener("message",event=>{if(event.source===parent&&event.data?.type==="AUTOWORKS_PRINT")window.print();});';
  if (printable) document.body.append(print);
  return "<!doctype html>" + document.documentElement.outerHTML;
}
