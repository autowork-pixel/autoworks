// Keep authentication restoration and workspace loading behind one stable surface.
(() => {
  const root = document.documentElement;
  let settled = null;
  window.autoworksSessionView = {
    begin() { root.dataset.sessionPending = 'true'; },
    finish(signedIn) {
      const changed = settled !== null && settled !== signedIn;
      if (changed) {
        if (!signedIn) history.replaceState(null, '', location.pathname + location.search);
        const behavior = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        window.scrollTo({top: 0, left: 0, behavior: 'instant'});
        root.style.scrollBehavior = behavior;
      }
      settled = signedIn;
      delete root.dataset.sessionPending;
    }
  };
  if (['localhost','127.0.0.1','autoworks-c9a6a.web.app','autoworks-c9a6a.firebaseapp.com','autoworks.kr','www.autoworks.kr'].includes(location.hostname)) window.autoworksSessionView.begin();
  document.addEventListener('click', event => {if(event.target.closest('#sessionRetry'))location.reload();});
})();
