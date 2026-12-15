(() => {
  const nav = document.querySelector('.public-categories');
  if (!nav) return;
  const menu = nav.querySelector('details');
  for (const link of nav.querySelectorAll(':scope > a')) {
    if(!new URL(link.href).hash && new URL(link.href).pathname === location.pathname) link.setAttribute('aria-current','page');
  }
  const root = document.getElementById('publicView');
  if (root) {
    const sync = () => { nav.hidden = root.hidden; if(root.hidden) menu.open = false;for(const link of nav.querySelectorAll('a:not([data-demo-target])')){if(!link.dataset.publicHref)link.dataset.publicHref=link.getAttribute("href");link.href=root.hidden&&new URL(link.dataset.publicHref,location.href).hash?"./reports-sample.html":link.dataset.publicHref;} };
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['hidden'] });
    sync();
  }
  document.addEventListener('keydown', event => {
    if(event.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
  document.addEventListener('click', event => { if(!menu.contains(event.target)) menu.open = false; });
  nav.addEventListener('click', event => {
    const link = event.target.closest('a');
    if(!link) return;
    const target = new URL(link.href);
    if(root?.hidden&&link.dataset.demoTarget){event.preventDefault();location.href="./reports-sample.html#tab-"+({search:"trends",ads:"display",content:"seo",creative:"creative",influencer:"influencers",searchads:"search"}[link.dataset.demoTarget]||"trends");}
    if(target.pathname === location.pathname && link.dataset.demoTarget && root && !root.hidden) {
      event.preventDefault();
      document.getElementById(`demo-tab-${link.dataset.demoTarget}`)?.click();
      document.getElementById('sample')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
    menu.open = false;
  });
  // Cross-page category links open their corresponding demo, without changing member navigation.
  const demoTarget = new URLSearchParams(location.search).get('demo');
  if(root && !root.hidden && ['search','ads','content','creative','trend','influencer','searchads'].includes(demoTarget)) document.getElementById(`demo-tab-${demoTarget==='trend'?'creative':demoTarget}`)?.click();
})();
