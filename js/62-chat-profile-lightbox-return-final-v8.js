(function(){
  'use strict';
  if(window.__aaChatProfileLightboxReturnFinalV8)return;
  window.__aaChatProfileLightboxReturnFinalV8=true;
  document.addEventListener('click',function(e){
    const back=e.target?.closest?.('#aaProfileBack');
    const state=window.profileState;
    if(!back||state?.source?.kind!=='chat-lightbox')return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const page=document.getElementById('aaRebuiltProfilePage');
    if(page){
      page.classList.remove('active');
      ['display','position','inset','z-index','padding'].forEach(p=>page.style.removeProperty(p));
    }
    document.body.classList.remove('aa-profile-open','aa-chat-profile-over-lightbox');
    const viewer=document.getElementById('chatImageLightbox');
    if(viewer){
      viewer.classList.add('active');
      viewer.classList.remove('is-opening');
      viewer.setAttribute('aria-hidden','false');
    }
    document.body.classList.add('aa-chat-lightbox-open');
    if(window.profileState)window.profileState={...window.profileState,busy:false};
  },true);
})();
