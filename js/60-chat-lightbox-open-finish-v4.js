(function(){
  'use strict';
  if(window.__aaChatLightboxOpenFinishV4)return;
  window.__aaChatLightboxOpenFinishV4=true;
  const originalOpen=window.openChatImageLightbox;
  if(typeof originalOpen==='function'&&!originalOpen.__aaOpenFinishV4){
    const wrapped=async function(){
      const r=await originalOpen.apply(this,arguments);
      requestAnimationFrame(()=>{
        const viewer=document.getElementById('chatImageLightbox');
        if(viewer){setTimeout(()=>viewer.classList.remove('is-opening'),310);}
      });
      return r;
    };
    wrapped.__aaOpenFinishV4=true;
    wrapped.__original=originalOpen;
    window.openChatImageLightbox=wrapped;
  }
})();
