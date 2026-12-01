(function(){
  'use strict';
  if(window.__aaFinalDesktopControlsV15)return;
  window.__aaFinalDesktopControlsV15=true;

  const desktop=()=>{
    try{return window.matchMedia('(min-width:769px) and (hover:hover) and (pointer:fine)').matches;}
    catch(_){return window.innerWidth>768;}
  };
  const get=id=>document.getElementById(id);
  const currentState=()=>{
    try{return window.v12GetPlaybackState?.() ?? (lessonPlayer?.getPlayerState?.() ?? 2);}catch(_){return 2;}
  };
  const isReady=()=>!!(typeof lessonPlayerReady!=='undefined' && lessonPlayerReady && lessonPlayer);
  const muteNow=()=>{
    if(!isReady())return;
    try{
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){
        lessonHtmlVideo.muted=!lessonHtmlVideo.muted;
        const b=get('lessonMuteBtn');if(b)b.innerHTML=lessonHtmlVideo.muted?'<i class="fas fa-volume-mute"></i>':'<i class="fas fa-volume-up"></i>';
      }else{
        const muted=!!lessonPlayer.isMuted?.();
        if(muted)lessonPlayer.unMute?.(); else lessonPlayer.mute?.();
        const b=get('lessonMuteBtn');if(b)b.innerHTML=muted?'<i class="fas fa-volume-up"></i>':'<i class="fas fa-volume-mute"></i>';
      }
      window.showLessonControls?.(2200);
    }catch(e){console.warn('desktop mute failed',e);}
  };
  const setVolumeNow=v=>{
    if(!isReady())return;
    const n=Math.max(0,Math.min(100,Number(v)||0));
    try{
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){lessonHtmlVideo.muted=false;lessonHtmlVideo.volume=n/100;}
      else{lessonPlayer.unMute?.();lessonPlayer.setVolume?.(n);}
      const b=get('lessonMuteBtn');if(b)b.innerHTML=n===0?'<i class="fas fa-volume-mute"></i>':'<i class="fas fa-volume-up"></i>';
    }catch(e){console.warn('desktop volume failed',e);}
  };
  const seek=seconds=>{
    if(!isReady())return;
    try{window.__allowedLessonSeekUntil=Date.now()+1200;window.seekLessonBy?.(Number(seconds)||0);window.showLessonControls?.(2200);}catch(e){console.warn('desktop seek failed',e);}
  };
  document.addEventListener('pointerdown',e=>{
    if(!desktop())return;
    const t=e.target?.closest?.('#lessonMuteBtn,#lessonVolumeSlider,#lessonSeekBackBtn,#lessonSeekForwardBtn');
    if(!t)return;
    if(t.id==='lessonVolumeSlider')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(t.id==='lessonMuteBtn')return muteNow();
    if(t.id==='lessonSeekBackBtn')return seek(-10);
    if(t.id==='lessonSeekForwardBtn')return seek(10);
  },true);

  document.addEventListener('click',e=>{
    if(!desktop())return;
    const t=e.target?.closest?.('#lessonMuteBtn,#lessonSeekBackBtn,#lessonSeekForwardBtn');
    if(t){e.preventDefault();e.stopImmediatePropagation();return;}
  },true);

  document.addEventListener('input',e=>{
    if(!desktop()||e.target?.id!=='lessonVolumeSlider')return;
    e.stopImmediatePropagation();setVolumeNow(e.target.value);
  },true);

})();
