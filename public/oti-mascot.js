(() => {
  const root=document.querySelector("#publicView.landing-v2"), scene=root?.querySelector(".oti-world"), toggle=root?.querySelector("[data-oti-pause]");
  if(!scene)return;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  let paused=reduce.matches, greetingTimer;
  function sync(){root.classList.toggle("oti-motion-paused",paused||document.hidden||root.hidden);if(toggle){toggle.setAttribute("aria-pressed",String(paused));toggle.textContent=paused?"움직임 켜기":"움직임 멈추기";}}
  toggle?.addEventListener("click",()=>{paused=!paused;sync();});
  reduce.addEventListener("change",event=>{paused=event.matches;sync();});
  document.addEventListener("visibilitychange",sync);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:["hidden"]});
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle("is-outside",!entry.isIntersecting)),{threshold:.05});
  for(const actor of root.querySelectorAll(".oti-world,.oti-service-actor"))observer.observe(actor);
  const character=scene.querySelector("[data-oti-greet]"), speech=scene.querySelector("[data-oti-speech]");
  character.addEventListener("click",()=>{clearTimeout(greetingTimer);character.classList.remove("is-greeting");speech.textContent="우리 브랜드부터 알려주세요!";requestAnimationFrame(()=>{if(!paused&&!reduce.matches)character.classList.add("is-greeting");});greetingTimer=setTimeout(()=>{character.classList.remove("is-greeting");speech.textContent="반가워요! 저는 오티예요.";},2200);});
  window.addEventListener("pagehide",()=>clearTimeout(greetingTimer));
  window.addEventListener("pageshow",sync);
  sync();
})();
