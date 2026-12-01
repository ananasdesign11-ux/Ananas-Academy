(function(){
 'use strict';
 if(window.__aaChatGlobalSignoutCleanupV8)return;
 window.__aaChatGlobalSignoutCleanupV8=true;
 function hideEl(el){
   if(!el)return;
   el.classList.remove('active','open','is-zoomed','is-opening');
   el.setAttribute?.('aria-hidden','true');
   ['display','position','inset','z-index','visibility','opacity','pointer-events'].forEach(p=>el.style.removeProperty(p));
 }
 function cleanup(){
   document.body.classList.add('aa-chat-signing-out');
   document.body.classList.remove('aa-chat-profile-over-lightbox','aa-chat-lightbox-open','aa-chat-image-modal-open','aa-profile-open');
   document.querySelectorAll('#chatImageLightbox,#aaRebuiltProfilePage,#platformImageViewer,#platformGalleryViewer,.gallery-viewer.active,.platform-image-viewer.active,.file-viewer-overlay.active,.ananas-modal-overlay.active,.custom-alert-modal.active,.edit-modal.active,.auth-popup.active').forEach(hideEl);
   try{window.closeChatImageLightbox?.();}catch(_){}
   try{window.closePlatformImageViewer?.();}catch(_){}
   try{window.closePlatformGalleryViewer?.();}catch(_){}
   try{if(window.profileState){window.profileState.uid=null;window.profileState.isSelf=false;window.profileState.source=null;window.profileState.returnPoint=null;window.profileState.busy=false;}}catch(_){}
   window.__aaViewedProfileUid='';
 }
 function finishCleanup(){cleanup();requestAnimationFrame(cleanup);setTimeout(cleanup,0);}
 window.__aaCleanupAllUiForSignOut=finishCleanup;
 const currentSignOut=auth?.signOut?.bind(auth);
 if(currentSignOut&&!auth.signOut.__aaChatSignOutV8){
   const wrapped=async function(){
     finishCleanup();
     try{window.mobileNavigate?.('courses');}catch(_){}
     try{document.querySelectorAll('.nav-btn,.auth-btn').forEach(x=>x.classList.remove('active'));}catch(_){}
     try{document.querySelector('#coursesNavBtn')?.classList.add('active');}catch(_){}
     try{return await currentSignOut();}
     finally{finishCleanup();try{activeCourseId=null;activeLessonId=null;}catch(_){};try{window.mobileNavigate?.('courses');}catch(_){} }
   };
   wrapped.__aaChatSignOutV8=true;
   wrapped.__original=currentSignOut;
   auth.signOut=wrapped;
 }
 document.addEventListener('click',e=>{const btn=e.target?.closest?.('#aaProfileLogout');if(btn)setTimeout(finishCleanup,0);},true);
})();
