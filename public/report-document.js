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
  const print = document.createElement("script");
  print.textContent = 'window.addEventListener("message",event=>{if(event.source===parent&&event.data?.type==="AUTOWORKS_PRINT")window.print();});';
  document.body.append(print);
  return "<!doctype html>" + document.documentElement.outerHTML;
}
