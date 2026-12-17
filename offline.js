(() => {
  'use strict';
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const button=document.getElementById('install');
  if(button){
    window.addEventListener('beforeinstallprompt',event=>{
      event.preventDefault();
      button.hidden=false;
      button.onclick=async()=>{button.hidden=true;await event.prompt();};
    });
    window.addEventListener('appinstalled',()=>{button.hidden=true;});
  }
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    .then(()=>navigator.serviceWorker.ready)
    .then(()=>document.documentElement.dataset.offlineReady='true')
    .catch(error=>console.warn('InSpace offline cache unavailable',error));
})();
