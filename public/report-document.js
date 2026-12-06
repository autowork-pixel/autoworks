export function customerReportDocument(html) {
  const document = new DOMParser().parseFromString(String(html || ""), "text/html");
  document.querySelectorAll("footer,[data-report-diagnostics]").forEach(node => node.remove());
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
