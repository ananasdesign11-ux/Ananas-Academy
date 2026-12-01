(function(){
  'use strict';
  const wrapper=document.getElementById('lessonVideoWrapper');
  if(!wrapper || window.__aaFinalHold2xMediaProtection)return;
  window.__aaFinalHold2xMediaProtection=true;

  const isLessonReady=()=>{
    try{return typeof lessonPlayerReady!=='undefined' && lessonPlayerReady && !!lessonPlayer;}
    catch(_){return false;}
  };
  const getRate=()=>{
    try{
      if(typeof lessonPlayerType!=='undefined' && lessonPlayerType==='html5' && lessonHtmlVideo)
        return Number(lessonHtmlVideo.playbackRate)||1;
      const n=Number(lessonPlayer?.getPlaybackRate?.());
      return Number.isFinite(n)&&n>0?n:1;
    }catch(_){return 1;}
  };
  const setRate=async(rate)=>{
    try{
      const n=Number(rate)||1;
      if(typeof lessonPlayerType!=='undefined' && lessonPlayerType==='html5' && lessonHtmlVideo){
        lessonHtmlVideo.playbackRate=n;
        return;
      }
      if(typeof lessonPlayer?.setPlaybackRate==='function') await lessonPlayer.setPlaybackRate(n);
    }catch(e){console.warn('final hold 2x rate failed',e);}
  };

  /* Native long-press/context menus must not expose video save/copy actions. */
  ['contextmenu','dragstart'].forEach(type=>wrapper.addEventListener(type,e=>{
    e.preventDefault();
    e.stopPropagation();
  },true));

  /*
     Hold the desktop play/pause button:
     - normal press + release => toggle playback
     - long press => 2x only while held, then restore previous rate
     - long press never toggles playback on release
  */
  const playBtn=document.getElementById('lessonDesktopPlayBtn');
  if(playBtn && playBtn.dataset.finalHoldBound!=='1'){
    playBtn.dataset.finalHoldBound='1';
    let pid=null,timer=null,holding=false,restore=1;
    const clear=()=>{if(timer){clearTimeout(timer);timer=null;}};
    const finish=async(ev,cancelled=false)=>{
      if(pid===null || (ev?.pointerId!=null && ev.pointerId!==pid))return;
      const wasHolding=holding;
      pid=null;clear();holding=false;
      if(wasHolding){
        await setRate(restore||1);
        playBtn.dataset.suppressClick='1';
        setTimeout(()=>{delete playBtn.dataset.suppressClick;},500);
        return;
      }
      if(cancelled)return;
      /* Normal press toggles only on release, and the synthetic click is suppressed
         so older click listeners cannot toggle the player a second time. */
      playBtn.dataset.suppressClick='1';
      setTimeout(()=>{delete playBtn.dataset.suppressClick;},500);
      try{window.toggleLessonPlayback?.();}catch(_){ }
    };
    playBtn.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch' && !window.matchMedia?.('(hover:hover) and (pointer:fine)').matches)return;
      if(!isLessonReady())return;
      e.preventDefault();e.stopImmediatePropagation();
      pid=e.pointerId;restore=getRate();holding=false;clear();
      try{playBtn.setPointerCapture?.(pid);}catch(_){ }
      timer=setTimeout(async()=>{
        timer=null;
        if(pid===null)return;
        holding=true;
        await setRate(2);
      },420);
    },true);
    playBtn.addEventListener('pointerup',e=>{
      e.preventDefault();e.stopImmediatePropagation();finish(e,false);
    },true);
    playBtn.addEventListener('pointercancel',e=>{
      e.preventDefault();e.stopImmediatePropagation();finish(e,true);
    },true);
    playBtn.addEventListener('lostpointercapture',e=>{if(pid!==null)finish(e,true);},true);
    playBtn.addEventListener('click',e=>{
      if(playBtn.dataset.suppressClick==='1'){
        delete playBtn.dataset.suppressClick;
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
  }

  /* Keep the native video element from entering browser download/PII actions. */
  const protectVideo=()=>{
    const v=document.querySelector('#lessonVideoWrapper video');
    if(!v || v.dataset.finalProtected==='1')return;
    v.dataset.finalProtected='1';
    v.setAttribute('controlsList','nodownload noplaybackrate nofullscreen');
    v.setAttribute('disablePictureInPicture','');
    v.setAttribute('playsinline','');
    v.addEventListener('contextmenu',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
    v.addEventListener('dragstart',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
  };
  protectVideo();
  new MutationObserver(protectVideo).observe(wrapper,{subtree:true,childList:true});
})();
