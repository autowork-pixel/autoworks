(() => {
 document.addEventListener('click',event=>{
  const card=event.target.closest('[data-sync-creative]');
  if(card){const root=card.closest('.sync-creative-explorer');for(const button of root.querySelectorAll('[data-sync-creative]')){const active=button===card;button.setAttribute('aria-pressed',String(active));document.getElementById(button.getAttribute('aria-controls')).hidden=!active;}}
  const period=event.target.closest('[data-preview-period]');
  if(period&&location.pathname.includes('reports-sample')){const tab=document.querySelector('[data-tab][aria-selected="true"]');if(tab)period.hash='tab-'+tab.dataset.tab;}
 });
})();
