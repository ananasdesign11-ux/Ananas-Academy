(function(){
  'use strict';
  if(window.__aaAuthoritativeFullscreenOnlyV4)return;
  window.__aaAuthoritativeFullscreenOnlyV4=true;

  const isTouch=()=>{
    try{return window.matchMedia('(hover:none), (pointer:coarse)').matches || (navigator.maxTouchPoints||0)>0;}
    catch(_){return (navigator.maxTouchPoints||0)>0;}
  };

  const invoke=async()=>{
    try{
      const el=document.getElementById('lessonVideoWrapper');
      if(!el)return;
      const active=document.fullscreenElement||document.webkitFullscreenElement;
      if(active){
        if(document.exitFullscreen)await document.exitFullscreen();
        else if(document.webkitExitFullscreen)await document.webkitExitFullscreen();
        return;
      }

      // iPhone/iPad Safari exposes native fullscreen primarily on the HTML5 <video>.
      if(isTouch() && typeof lessonHtmlVideo!=='undefined' && lessonHtmlVideo?.webkitEnterFullscreen){
        try{lessonHtmlVideo.webkitEnterFullscreen();return;}catch(_){ }
      }

      // Preferred path: fullscreen the whole custom player when the browser supports it.
      const req=el.requestFullscreen?.bind(el)||el.webkitRequestFullscreen?.bind(el);
      if(req){
        const r=req();
        if(r?.then)await r;
        try{await applyLessonFullscreenOrientation?.();}catch(_){ }
        return;
      }

      // Vimeo can expose its own fullscreen API on touch browsers.
      if(typeof lessonVimeoInstance!=='undefined' && lessonVimeoInstance?.requestFullscreen){
        await Promise.resolve(lessonVimeoInstance.requestFullscreen());
        return;
      }

      // Final iframe fallback for YouTube/Vimeo embeds.
      const frame=el.querySelector('iframe');
      const frameReq=frame?.requestFullscreen?.bind(frame)||frame?.webkitRequestFullscreen?.bind(frame);
      if(frameReq){
        const r=frameReq();
        if(r?.then)await r;
        try{await applyLessonFullscreenOrientation?.();}catch(_){ }
        return;
      }

      // Some Safari builds expose only the native HTML5 video fallback.
      const nativeVideo=el.querySelector('video');
      if(nativeVideo?.webkitEnterFullscreen){nativeVideo.webkitEnterFullscreen();return;}
    }catch(err){console.warn('fullscreen v4 failed',err);}
  };
  window.__aaLessonFullscreenOnlyInvoke=invoke;

  const bind=()=>{
    const old=document.getElementById('lessonFullscreenBtn');
    if(!old||old.dataset.aaFsOnlyBoundV4==='1')return;
    const btn=old.cloneNode(true);
    btn.dataset.aaFsOnlyBoundV4='1';
    old.replaceWith(btn);

    let suppressClickUntil=0;
    btn.addEventListener('pointerup',e=>{
      if(e.pointerType!=='touch')return;
      suppressClickUntil=Date.now()+900;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      invoke();
    },true);
    btn.addEventListener('click',async e=>{
      if(Date.now()<suppressClickUntil){
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      await invoke();
    },true);
    btn.addEventListener('keydown',async e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        await invoke();
      }
    },true);
  };

  bind();
  document.addEventListener('DOMContentLoaded',bind,{once:true});
  new MutationObserver(bind).observe(document.body,{subtree:true,childList:true});
})();
