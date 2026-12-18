function initReportMotion(root=document){
 const reduce=matchMedia("(prefers-reduced-motion: reduce)");
 const targets=[...root.querySelectorAll(".rv-highlight,.rv-detail,.rv-action-grid article,.report-panel .block,.report-panel .kpis>div,.report-panel .summary-hero")];
 const reveal=el=>{el.classList.add("report-motion-visible");};
 if(reduce.matches||!("IntersectionObserver" in window)){targets.forEach(reveal);return;}
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){reveal(entry.target);observer.unobserve(entry.target)}}),{threshold:.12});
 targets.forEach((el,i)=>{el.classList.add("report-motion-ready");el.style.setProperty("--motion-delay",Math.min(i%4*70,210)+"ms");observer.observe(el)});
 root.querySelectorAll(".rv-trend polyline,.line-chart polyline").forEach(line=>{line.setAttribute("pathLength","1");line.classList.add("report-draw-line")});
 root.querySelectorAll("[data-format]").forEach(button=>button.addEventListener("click",()=>{const scope=button.closest(".rv-visual");scope.querySelectorAll("[data-format]").forEach(item=>item.setAttribute("aria-pressed",String(item===button)));scope.querySelector("[data-format-description]").textContent=["첫 장면에서 어떤 문제나 결과를 보여주는지 원본 영상과 함께 확인해요.","누가, 언제, 어떻게 사용하는지 실제 사용 장면의 흐름을 살펴봐요.","비교 기준과 후기의 근거를 살펴보고 우리 제품에 맞게 기획해요."][Number(button.dataset.format)]}));
 root.querySelectorAll(".rv-highlight a").forEach(link=>link.addEventListener("click",event=>{const target=root.querySelector(link.getAttribute("href"));if(target){event.preventDefault();target.scrollIntoView({behavior:"smooth",block:"start"});target.classList.remove("report-focus");requestAnimationFrame(()=>target.classList.add("report-focus"));}}));
 const ensureVisible=()=>targets.forEach(reveal);
 reduce.addEventListener("change",event=>{if(event.matches){ensureVisible();observer.disconnect();}});
 window.addEventListener("beforeprint",ensureVisible);
 window.addEventListener("pagehide",()=>observer.disconnect());
 window.addEventListener("pageshow",event=>{if(event.persisted&&!reduce.matches)targets.filter(el=>!el.classList.contains("report-motion-visible")).forEach(el=>observer.observe(el));});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>initReportMotion());else initReportMotion();
