(() => {
  const root = document.querySelector("#publicView.landing-v2");
  const demo = root?.querySelector("[data-demo-root]");
  if (!demo) return;

  const tabs = [...demo.querySelectorAll("[data-demo-tab]")];
  const panels = [...demo.querySelectorAll("[data-demo-panel]")];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = 0;
  let timer = null;
  let inView = false;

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
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
  }

  function sync() {
    stop();
    const paused = !inView || document.hidden || root.hidden;
    demo.classList.toggle("is-paused", paused);
    root.classList.toggle("motion-paused", document.hidden || root.hidden);
    if (!paused) timer = setInterval(() => show((selected + 1) % tabs.length), 6000);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      show(index);
      sync();
    });
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
        : (selected + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      show(index);
      tabs[index].focus();
      sync();
    });
  });

  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    sync();
  }, { threshold: .2 }).observe(demo);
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
