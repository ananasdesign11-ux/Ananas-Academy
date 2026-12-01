(function(){
  'use strict';
  const wrapper=document.getElementById('lessonVideoWrapper');
  if(!wrapper || window.__aaFinalHold2xSurfaceSpaceBound)return;
  window.__aaFinalHold2xSurfaceSpaceBound=true;

  const isReady=()=>{
    try{return !!(lessonPlayerReady&&lessonPlayer);}
    catch(_){return false;}
  };
  const getRate=()=>{
    try{
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo)
        return Number(lessonHtmlVideo.playbackRate)||1;
      const r=Number(lessonPlayer?.getPlaybackRate?.());
      return Number.isFinite(r)&&r>0?r:1;
    }catch(_){return 1;}
  };
  const setRate=async rate=>{
    try{
      const r=Math.max(.25,Math.min(4,Number(rate)||1));
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){lessonHtmlVideo.playbackRate=r;return;}
      if(typeof lessonPlayer?.setPlaybackRate==='function')await lessonPlayer.setPlaybackRate(r);
    }catch(e){console.warn('hold 2x surface rate failed',e);}
  };
  const isPlaying=()=>{
    try{return v12GetPlaybackState?.()===LESSON_MEDIA_STATE.PLAYING;}
    catch(_){return false;}
  };
  const isControlTarget=target=>!!target?.closest?.('.lesson-platform-controls,.lesson-video-center-play,button,input,.settings-dropdown,a');

  /* Long-press the actual video surface: 2x while held, restore on release. */
  let pointerId=null,holdTimer=null,holding=false,restoreRate=1,suppressNextTap=false;
  const clearTimer=()=>{if(holdTimer){clearTimeout(holdTimer);holdTimer=null;}};
  const finishSurfacePress=async ev=>{
    if(pointerId===null || (ev?.pointerId!=null&&ev.pointerId!==pointerId))return;
    const wasHolding=holding;
    pointerId=null;clearTimer();holding=false;
    if(wasHolding){
      await setRate(restoreRate||1);
      suppressNextTap=true;
      setTimeout(()=>{suppressNextTap=false;},650);
    }
  };
  wrapper.addEventListener('pointerdown',e=>{
    if(!isReady()||isControlTarget(e.target))return;
    if(e.pointerType==='mouse' && e.button!==0)return;
    pointerId=e.pointerId;restoreRate=getRate();holding=false;clearTimer();
    try{wrapper.setPointerCapture?.(pointerId);}catch(_){ }
    holdTimer=setTimeout(async()=>{
      holdTimer=null;
      if(pointerId===null||!isReady())return;
      holding=true;
      /* Only alter speed while media is actually playing. */
      if(isPlaying())await setRate(2);
    },450);
  },true);
  wrapper.addEventListener('pointerup',finishSurfacePress,true);
  wrapper.addEventListener('pointercancel',finishSurfacePress,true);
  wrapper.addEventListener('lostpointercapture',e=>{if(pointerId!==null)finishSurfacePress(e);},true);
  wrapper.addEventListener('click',e=>{
    if(suppressNextTap&&!isControlTarget(e.target)){
      suppressNextTap=false;e.preventDefault();e.stopImmediatePropagation();
    }
  },true);

  /* Best-effort media action protection: no native menu/download/PiP affordances. */
  const protect=()=>{
    const v=wrapper.querySelector('video');
    if(v&&!v.dataset.hold2xProtected){
      v.dataset.hold2xProtected='1';
      v.setAttribute('controlsList','nodownload noplaybackrate nofullscreen');
      v.setAttribute('disablePictureInPicture','');
      v.setAttribute('playsinline','');
      v.addEventListener('contextmenu',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
      v.addEventListener('dragstart',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
      v.addEventListener('selectstart',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
    }
  };
  protect();
  new MutationObserver(protect).observe(wrapper,{subtree:true,childList:true});
})();
