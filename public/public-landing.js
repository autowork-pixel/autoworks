(() => {
  const root = document.querySelector("#publicView.landing-v2");
  const demo = root?.querySelector("[data-demo-root]");
  if (!demo) return;

  const tabs = [...demo.querySelectorAll("[data-demo-tab]")];
  const panels = [...demo.querySelectorAll("[data-demo-panel]")];
  const pause = demo.querySelector("[data-demo-pause]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = 0;
  let timer = null;
  let userPaused = reduce.matches;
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
    const paused = userPaused || !inView || document.hidden || root.hidden;
    demo.classList.toggle("is-paused", paused);
    root.classList.toggle("motion-paused", userPaused || document.hidden || root.hidden);
    pause.setAttribute("aria-pressed", String(userPaused));
    pause.textContent = userPaused ? "자동 전환 시작하기" : "자동 전환 멈추기";
    if (!paused) timer = setInterval(() => show((selected + 1) % tabs.length), 6000);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      show(index);
      userPaused = true;
      sync();
    });
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
        : (selected + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      show(index);
      tabs[index].focus();
      userPaused = true;
      sync();
    });
  });

  pause.addEventListener("click", () => { userPaused = !userPaused; sync(); });
  document.addEventListener("visibilitychange", sync);
  reduce.addEventListener("change", event => { userPaused = event.matches; sync(); });
  new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    sync();
  }, { threshold: .2 }).observe(demo);
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  show(0);
  sync();

  // Public navigation points to the service overview; signed-in navigation stays unchanged.
  for (const button of document.querySelectorAll("#switcher,[data-tools]")) {
    button.addEventListener("click", event => {
      if (root.hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      root.querySelector("#services").scrollIntoView({ behavior: reduce.matches ? "instant" : "smooth" });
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
