(function(){
  'use strict';
  const wrapper=document.getElementById('lessonVideoWrapper');
  if(!wrapper || window.__aaLessonLayoutV15Bound) return;
  window.__aaLessonLayoutV15Bound=true;

  function applyRatio(ratio){
    const n=Number(ratio);
    if(!Number.isFinite(n) || n<=0) return;
    wrapper.style.setProperty('--lesson-video-aspect', `${Math.max(.5,Math.min(3,n))}`);
  }

  function syncRatioFromMedia(){
    try{
      const v=wrapper.querySelector('video');
      if(v && v.videoWidth>0 && v.videoHeight>0){
        applyRatio(v.videoWidth/v.videoHeight);
        return;
      }
    }catch(_){ }
    try{
      if(typeof lessonMediaAspectRatio!=='undefined') applyRatio(lessonMediaAspectRatio);
    }catch(_){ }
  }

  wrapper.addEventListener('loadedmetadata',syncRatioFromMedia,true);
  wrapper.addEventListener('load',syncRatioFromMedia,true);
  const observer=new MutationObserver(()=>{
    syncRatioFromMedia();
    const v=wrapper.querySelector('video');
    if(v && v.dataset.aaRatioBound!=='1'){
      v.dataset.aaRatioBound='1';
      v.addEventListener('loadedmetadata',syncRatioFromMedia,{once:false});
    }
  });
  observer.observe(wrapper,{childList:true,subtree:true});
  syncRatioFromMedia();
})();
