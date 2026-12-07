export function customerReportDocument(html, { web = false } = {}) {
  const document = new DOMParser().parseFromString(String(html || ""), "text/html");
  document.querySelectorAll("footer,[data-report-diagnostics]").forEach(node => node.remove());
  if (web) {
    document.title = document.title.replace("통합 분석 보고서", "분석 결과");
    const heading = document.querySelector(".report-header h1"), eyebrow = document.querySelector(".report-header span"), selection = document.querySelector(".selection > summary");
    if (heading) heading.textContent = heading.textContent.replace("통합 분석 보고서", "분석 결과");
    if (eyebrow) eyebrow.textContent = "AUTOWORKS · BRAND ANALYSIS";
    if (selection) selection.textContent = "분석 항목 선택";
    document.querySelectorAll("h3").forEach(node => { if (node.textContent === "이번 보고서의 데이터 범위") node.closest(".block")?.remove(); });
  }
  // Creatives can load only from Meta's media CDNs; customer reports keep an opaque sandbox origin.
  const csp = document.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https://*.fbcdn.net https://*.fbsbx.com; media-src https://*.fbcdn.net https://*.fbsbx.com;";
  document.head.prepend(csp);
  const motion = document.createElement("style");
  motion.textContent = `@media screen and (prefers-reduced-motion: no-preference){
    .report-panel:not([hidden]){animation:report-enter .5s ease-out both}
    .report-panel:not([hidden]) .summary-hero,.report-panel:not([hidden]) .kpis>div,.report-panel:not([hidden]) .block{animation:report-enter .55s ease-out both}
    .report-panel:not([hidden]) .kpis>div:nth-child(2),.report-panel:not([hidden]) .block:nth-of-type(2){animation-delay:.1s}
    .report-panel:not([hidden]) .kpis>div:nth-child(3),.report-panel:not([hidden]) .block:nth-of-type(3){animation-delay:.18s}
    .report-panel:not([hidden]) .bars b{transform-origin:left;animation:report-bar .7s .15s ease-out both}
    @keyframes report-enter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
    @keyframes report-bar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  }`;
  document.head.append(motion);
  const print = document.createElement("script");
  print.textContent = 'window.addEventListener("message",event=>{if(event.source===parent&&event.data?.type==="AUTOWORKS_PRINT")window.print();});';
  document.body.append(print);
  return "<!doctype html>" + document.documentElement.outerHTML;
}
