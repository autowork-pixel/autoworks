(() => {
  const root = document.querySelector("#publicView.landing-v2");
  const demo = root?.querySelector("[data-demo-root]");
  if (!demo) return;

  const tabs = [...demo.querySelectorAll("[data-demo-tab]")];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));
  const pauseButton = demo.querySelector("[data-demo-pause]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = 0;
  let timer = null;
  let inView = false;
  let manualPause = false;

  function stop() {
    clearInterval(timer);
    timer = null;
  }

  function show(index) {
    selected = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    panels.forEach((panel, i) => { if (panel) panel.hidden = i !== index; });
  }

  function sync() {
    stop();
    const paused = !inView || document.hidden || root.hidden;
    demo.classList.toggle("is-paused", paused);
    root.classList.toggle("motion-paused", document.hidden || root.hidden);
    const autoPaused = manualPause || reduce.matches;
    demo.classList.toggle("demo-auto-paused", autoPaused);
    if (pauseButton) {
      pauseButton.setAttribute("aria-pressed", String(autoPaused));
      pauseButton.textContent = autoPaused ? "자동 넘김 시작" : "자동 넘김 멈춤";
      pauseButton.disabled = reduce.matches;
    }
    if (!paused && !autoPaused) timer = setInterval(() => show((selected + 1) % tabs.length), 6000);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      manualPause = true;
      show(index);
      sync();
    });
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      manualPause = true;
      const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
        : (selected + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      show(index);
      tabs[index].focus();
      sync();
    });
  });

  pauseButton?.addEventListener("click", () => { manualPause = !manualPause; sync(); });
  reduce.addEventListener("change", sync);

  document.addEventListener("visibilitychange", sync);
  if ("IntersectionObserver" in window) new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    sync();
  }, { threshold: .05 }).observe(demo);
  else inView = true;
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  show(0);
  sync();

  // Public navigation opens the interactive demo; signed-in navigation stays unchanged.
  for (const button of document.querySelectorAll("#switcher,[data-tools]")) {
    button.addEventListener("click", event => {
      if (root.hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      root.querySelector("#sample").scrollIntoView({ behavior: reduce.matches ? "instant" : "smooth" });
      document.getElementById("drawer")?.classList.remove("open");
    }, true);
  }
  for (const link of document.querySelectorAll('a[href="#subscriptionCard"],a[href="#accountData"],a[href="#paymentCard"]')) {
    link.addEventListener("click", event => {
      if (root.hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      document.getElementById("drawer")?.classList.remove("open");
      root.querySelector("[data-start]").click();
    }, true);
  }
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", sync);
})();

document.querySelectorAll('.home-search-report').forEach(section=>{
  section.querySelectorAll('[data-home-search-filter]').forEach(button=>button.addEventListener('click',()=>{
    section.querySelectorAll('[data-home-search-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    section.querySelectorAll('[data-home-search-status]').forEach(row=>{row.hidden=button.dataset.homeSearchFilter!=='all'&&row.dataset.homeSearchStatus!==button.dataset.homeSearchFilter;});
  }));
});
