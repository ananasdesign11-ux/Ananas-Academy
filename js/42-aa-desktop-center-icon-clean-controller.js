(function(){
  'use strict';
  const wrapper=document.getElementById('lessonVideoWrapper');
  if(!wrapper||window.__aaDesktopCenterIconCleanV1)return;
  window.__aaDesktopCenterIconCleanV1=true;
  const isDesktop=()=>{try{return window.matchMedia('(min-width:769px) and (hover:hover) and (pointer:fine)').matches;}catch(_){return window.innerWidth>768;}};
  const getBtn=()=>document.getElementById('lessonCenterPlayBtn');
  const getState=()=>{
    try{
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){
        return lessonHtmlVideo.paused||lessonHtmlVideo.ended?'paused':'playing';
      }
      const state=lessonPlayer?.getPlayerState?.();
      if(typeof LESSON_MEDIA_STATE!=='undefined'){
        if(state===LESSON_MEDIA_STATE.PLAYING || (window.YT&&state===YT.PlayerState.PLAYING))return 'playing';
        if(state===LESSON_MEDIA_STATE.PAUSED || state===LESSON_MEDIA_STATE.ENDED || (window.YT&&(state===YT.PlayerState.PAUSED||state===YT.PlayerState.ENDED)))return 'paused';
      }
      if(window.lessonHtmlVideo)return window.lessonHtmlVideo.paused||window.lessonHtmlVideo.ended?'paused':'playing';
    }catch(_){ }
    return null;
  };
  let lastState=null,flashTimer=null;
  function paint(state){
    if(!isDesktop()||!state)return;
    const btn=getBtn(); if(!btn)return;
    // Explicit requested mapping: paused => pause, playing => play.
    btn.innerHTML=state==='paused'?'<i class="fas fa-pause"></i>':'<i class="fas fa-play"></i>';
    btn.setAttribute('aria-label',state==='paused'?'إيقاف الفيديو':'تشغيل الفيديو');
    btn.setAttribute('title',state==='paused'?'إيقاف الفيديو':'تشغيل الفيديو');
    wrapper.classList.remove('show-center-play','aa-desktop-center-icon-flash');
    void wrapper.offsetWidth;
    wrapper.classList.add('aa-desktop-center-icon-flash');
    clearTimeout(flashTimer);
    flashTimer=setTimeout(()=>wrapper.classList.remove('aa-desktop-center-icon-flash'),520);
  }
  function sync(force=false){
    if(!isDesktop())return;
    const state=getState();
    if(!state)return;
    if(force||state!==lastState){lastState=state;paint(state);}
  }
  function bindVideo(){
    const v=window.lessonHtmlVideo;
    if(!v||v.dataset.aaDesktopCenterIconCleanBound==='1')return;
    v.dataset.aaDesktopCenterIconCleanBound='1';
    ['play','pause','ended'].forEach(ev=>v.addEventListener(ev,()=>sync(true),{passive:true}));
  }
  const observer=setInterval(()=>{bindVideo();sync(false);},120);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync(true);},{passive:true});
  window.__aaDesktopCenterIconCleanCleanup=()=>{clearInterval(observer);clearTimeout(flashTimer);};
  bindVideo();
  sync(true);
})();
