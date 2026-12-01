(function(){
  'use strict';
  const wrapper=document.getElementById('lessonVideoWrapper');
  if(!wrapper || wrapper.dataset.authoritativeTouchV12==='1') return;
  wrapper.dataset.authoritativeTouchV12='1';

  const isTouchSurface=()=>{
    try{return window.matchMedia('(pointer:coarse),(hover:none)').matches || (navigator.maxTouchPoints||0)>0;}
    catch(_){return (navigator.maxTouchPoints||0)>0;}
  };
  const isLessonPage=()=>{
    try{return typeof currentCoursePage==='undefined' || currentCoursePage==='lessonPlayer';}
    catch(_){return true;}
  };
  const isPlaying=()=>{
    try{ const n=Number(window.v12GetPlaybackState?.()); if(Number.isFinite(n)) return n===1; }catch(_){ }
    try{ return typeof lessonPlayerType!=='undefined' && lessonPlayerType==='html5' && !!window.lessonHtmlVideo ? !window.lessonHtmlVideo.paused : false; }catch(_){return false;}
  };
  const clearHide=()=>{
    try{
      if(typeof lessonControlsHideTimer!=='undefined' && lessonControlsHideTimer){
        clearTimeout(lessonControlsHideTimer); lessonControlsHideTimer=null;
      }
    }catch(_){ }
  };
  const show=()=>{
    clearHide();
    wrapper.classList.remove('lesson-controls-hidden');
    wrapper.classList.add('lesson-touch-controls-visible');
    try{window.updateLessonCenterButton?.();}catch(_){ }
    // Paused: stay visible. Playing: use the existing normal auto-hide timing.
    if(isPlaying()){
      try{
        lessonControlsHideTimer=setTimeout(()=>{
          if(isLessonPage() && isPlaying()){
            wrapper.classList.add('lesson-controls-hidden');
            wrapper.classList.remove('lesson-touch-controls-visible');
          }
          lessonControlsHideTimer=null;
        },2800);
      }catch(_){ }
    }
  };
  const hide=()=>{
    clearHide();
    wrapper.classList.add('lesson-controls-hidden');
    wrapper.classList.remove('lesson-touch-controls-visible');
    try{window.updateLessonCenterButton?.();}catch(_){ }
  };
  const isBackground=(target)=>{
    return !!target && !target.closest?.('.lesson-platform-controls,.lesson-video-center-play,button,input,.settings-dropdown,.lesson-seek-feedback,.lesson-player-brand,.lesson-resume-indicator');
  };

  // One authoritative touch gesture. Decide from the state at the START of the tap
  // so other pointer handlers cannot make the controls appear/disappear before release
  // and accidentally invert the requested result.
  let touchToggleActive=false;
  let touchStartedHidden=false;
  let touchStartX=0, touchStartY=0;

  document.addEventListener('pointerdown',function(e){
    if(!isTouchSurface() || e.pointerType!=='touch' || !isLessonPage()) return;
    if(e.target.closest?.('#lessonVideoWrapper')!==wrapper || !isBackground(e.target)) return;
    touchToggleActive=true;
    touchStartedHidden=wrapper.classList.contains('lesson-controls-hidden');
    touchStartX=Number(e.clientX)||0;
    touchStartY=Number(e.clientY)||0;
  },true);

  document.addEventListener('pointerup',function(e){
    if(!touchToggleActive || !isTouchSurface() || e.pointerType!=='touch' || !isLessonPage()) return;
    if(e.target.closest?.('#lessonVideoWrapper')!==wrapper || !isBackground(e.target)){
      touchToggleActive=false;
      return;
    }
    const dx=(Number(e.clientX)||0)-touchStartX;
    const dy=(Number(e.clientY)||0)-touchStartY;
    touchToggleActive=false;
    // Keep swipe/seek gestures out of the visibility toggle.
    if(Math.hypot(dx,dy)>18)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    wrapper.dataset.suppressTouchClickUntil=String(Date.now()+700);
    if(touchStartedHidden) show();
    else hide();
  },true);

  document.addEventListener('pointercancel',function(e){
    if(e.pointerType==='touch')touchToggleActive=false;
  },true);

  document.addEventListener('click',function(e){
    if(!isTouchSurface()) return;
    const until=Number(wrapper.dataset.suppressTouchClickUntil||0);
    if(!until || Date.now()>until) return;
    if(e.target.closest?.('#lessonVideoWrapper')!==wrapper || !isBackground(e.target)) return;
    delete wrapper.dataset.suppressTouchClickUntil;
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);

  // Playback state changes: paused keeps the current visibility; playing may auto-hide.
  const syncPlaybackVisibility=()=>{
    if(!isTouchSurface() || !isLessonPage()) return;
    if(!isPlaying()){
      clearHide();
      // Do not forcibly reveal: user may have intentionally hidden the UI while paused.
      return;
    }
    if(!wrapper.classList.contains('lesson-controls-hidden')){
      clearHide();
      try{
        lessonControlsHideTimer=setTimeout(()=>{
          if(isLessonPage() && isPlaying()){
            wrapper.classList.add('lesson-controls-hidden');
            wrapper.classList.remove('lesson-touch-controls-visible');
          }
          lessonControlsHideTimer=null;
        },2800);
      }catch(_){ }
    }
  };
  ['play','playing','pause','ended'].forEach(type=>wrapper.addEventListener(type,syncPlaybackVisibility,true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearHide();});
})();
