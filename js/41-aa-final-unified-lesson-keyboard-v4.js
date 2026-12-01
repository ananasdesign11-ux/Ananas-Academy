(function(){
  'use strict';
  if(window.__aaUnifiedLessonKeyboardV4)return;
  window.__aaUnifiedLessonKeyboardV4=true;

  const page=()=>document.getElementById('courseLessonPlayerPage');
  const wrapper=()=>document.getElementById('lessonVideoWrapper');
  const ready=()=>{
    try{
      const p=page();
      return !!p && p.classList.contains('active') && getComputedStyle(p).display!=='none' && !!lessonPlayer && !!lessonPlayerReady;
    }catch(_){return false;}
  };
  const state=()=>{
    try{
      if(typeof lessonPlayerType!=='undefined' && lessonPlayerType==='html5' && lessonHtmlVideo){
        if(lessonHtmlVideo.ended)return LESSON_MEDIA_STATE.ENDED;
        return lessonHtmlVideo.paused?LESSON_MEDIA_STATE.PAUSED:LESSON_MEDIA_STATE.PLAYING;
      }
      const s=lessonPlayer?.getPlayerState?.();
      if(s===LESSON_MEDIA_STATE.PLAYING || (window.YT&&s===YT.PlayerState.PLAYING))return LESSON_MEDIA_STATE.PLAYING;
      if(s===LESSON_MEDIA_STATE.ENDED || s===LESSON_MEDIA_STATE.PAUSED || (window.YT&&(s===YT.PlayerState.ENDED||s===YT.PlayerState.PAUSED)))return LESSON_MEDIA_STATE.PAUSED;
    }catch(_){ }
    return LESSON_MEDIA_STATE.PAUSED;
  };
  const getRate=()=>{
    try{
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo)return Number(lessonHtmlVideo.playbackRate)||1;
      const r=Number(lessonPlayer?.getPlaybackRate?.());
      return Number.isFinite(r)&&r>0?r:1;
    }catch(_){return 1;}
  };
  const setRate=async rate=>{
    try{
      const n=Number(rate)||1;
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){lessonHtmlVideo.playbackRate=n;return;}
      if(typeof lessonPlayer?.setPlaybackRate==='function')await lessonPlayer.setPlaybackRate(n);
    }catch(_){ }
  };
  const togglePlayback=()=>{
    if(!ready())return;
    try{
      const playing=state()===LESSON_MEDIA_STATE.PLAYING;
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){
        const r=playing?lessonHtmlVideo.pause():lessonHtmlVideo.play();
        if(r?.catch)r.catch(()=>{});
      }else{
        const r=playing?(lessonPlayer?.pauseVideo?.()??lessonPlayer?.pause?.()):(lessonPlayer?.playVideo?.()??lessonPlayer?.play?.());
        if(r?.catch)r.catch(()=>{});
      }
      setTimeout(()=>window.updateLessonCenterButton?.(),0);
    }catch(_){ }
  };
  const toggleMute=()=>{
    if(!ready())return;
    try{
      const btn=document.getElementById('lessonMuteBtn');
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){
        lessonHtmlVideo.muted=!lessonHtmlVideo.muted;
        if(btn)btn.innerHTML=lessonHtmlVideo.muted?'<i class="fas fa-volume-mute"></i>':'<i class="fas fa-volume-up"></i>';
      }else{
        const muted=!!lessonPlayer?.isMuted?.();
        const r=muted?lessonPlayer?.unMute?.():lessonPlayer?.mute?.();
        if(r?.catch)r.catch(()=>{});
        if(btn)btn.innerHTML=muted?'<i class="fas fa-volume-up"></i>':'<i class="fas fa-volume-mute"></i>';
      }
    }catch(_){ }
  };
  const changeVolume=delta=>{
    if(!ready())return;
    try{
      const current=Number(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo
        ? lessonHtmlVideo.volume*100
        : (lessonPlayer?.getVolume?.() ?? document.getElementById('lessonVolumeSlider')?.value ?? 0));
      const next=Math.max(0,Math.min(100,current+delta));
      const slider=document.getElementById('lessonVolumeSlider');
      if(slider)slider.value=String(next);
      if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){lessonHtmlVideo.muted=false;lessonHtmlVideo.volume=next/100;}
      else{lessonPlayer?.unMute?.();lessonPlayer?.setVolume?.(next);}
      const mb=document.getElementById('lessonMuteBtn');
      if(mb)mb.innerHTML=next===0?'<i class="fas fa-volume-mute"></i>':'<i class="fas fa-volume-up"></i>';
    }catch(_){ }
  };
  const seek=seconds=>{
    if(!ready())return;
    try{
      window.__allowedLessonSeekUntil=Date.now()+1200;
      if(typeof seekLessonBy==='function')seekLessonBy(seconds);
      else{
        const now=Number(lessonPlayer?.getCurrentTime?.()||0),dur=Number(lessonPlayer?.getDuration?.()||Infinity);
        const next=Math.max(0,Math.min(dur,now+Number(seconds)||0));
        lessonPlayer?.seekTo?.(next,true);
        window.updateLessonControls?.();
      }
    }catch(_){ }
  };
  const fullscreen=()=>{
    if(!ready())return;
    const btn=document.getElementById('lessonFullscreenBtn');
    if(btn){
      try{btn.click();return;}catch(_){ }
    }
    try{window.__aaLessonFullscreenOnlyInvoke?.();}catch(_){ }
  };
  const show2x=()=>{
    const w=wrapper();if(!w)return;
    w.classList.add('aa-hold2x-space-active','aa-hold2x-active');
    let i=w.querySelector('.aa-hold2x-indicator');
    if(!i){
      i=document.createElement('div');i.className='aa-hold2x-indicator';i.setAttribute('aria-hidden','true');
      i.innerHTML='<i class="fas fa-forward"></i><span>الفيديو مسرّع ×2</span>';w.appendChild(i);
    }
  };
  const hide2x=()=>wrapper()?.classList.remove('aa-hold2x-space-active','aa-hold2x-active');

  let spaceDown=false,hold2x=false,holdTimer=null,restoreRate=1;
  const clearTimer=()=>{if(holdTimer){clearTimeout(holdTimer);holdTimer=null;}};
  const finishSpace=async()=>{
    if(!spaceDown)return;
    spaceDown=false;clearTimer();
    if(hold2x){hold2x=false;await setRate(restoreRate);hide2x();return;}
    togglePlayback();
  };

  const onKeyDown=e=>{
    if(!ready())return;
    const code=String(e.code||'');
    const key=String(e.key||'');
    const lower=key.toLowerCase();
    const isSpace=code==='Space' || key===' ';
    const isF=code==='KeyF' || lower==='f';
    const isM=code==='KeyM' || lower==='m';
    const isLeft=code==='ArrowLeft';
    const isRight=code==='ArrowRight';
    const isUp=code==='ArrowUp';
    const isDown=code==='ArrowDown';
    if(!(isSpace||isF||isM||isLeft||isRight||isUp||isDown))return;

    // These shortcuts are deliberately global within the lesson player,
    // including when focus is on a range/select/input control.
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();

    if(isF){if(!e.repeat)fullscreen();return;}
    if(isM){if(!e.repeat)toggleMute();return;}
    if(isLeft){if(!e.repeat)seek(-10);return;}
    if(isRight){if(!e.repeat)seek(10);return;}
    if(isUp){if(!e.repeat)changeVolume(5);return;}
    if(isDown){if(!e.repeat)changeVolume(-5);return;}

    if(isSpace){
      if(e.repeat||spaceDown)return;
      spaceDown=true;hold2x=false;restoreRate=getRate();clearTimer();
      holdTimer=setTimeout(async()=>{
        holdTimer=null;
        if(!spaceDown || state()!==LESSON_MEDIA_STATE.PLAYING)return;
        hold2x=true;show2x();await setRate(2);
      },450);
    }
  };
  const onKeyUp=e=>{
    if(e.code!=='Space'&&e.key!==' ')return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    finishSpace();
  };
  const onBlur=()=>{finishSpace();};

  document.addEventListener('keydown',onKeyDown,true);
  document.addEventListener('keyup',onKeyUp,true);
  window.addEventListener('blur',onBlur,{passive:true});
  window.__aaUnifiedLessonKeyboardV4Cleanup=()=>{
    document.removeEventListener('keydown',onKeyDown,true);
    document.removeEventListener('keyup',onKeyUp,true);
    window.removeEventListener('blur',onBlur);
    clearTimer();
  };
})();
