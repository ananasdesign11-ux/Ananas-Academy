(function(){
  'use strict';
  const wrapper=document.getElementById('lessonVideoWrapper');
  if(!wrapper||window.__aaFinalHold2xOverlayBound)return;
  window.__aaFinalHold2xOverlayBound=true;

  const ready=()=>{try{return currentCoursePage==='lessonPlayer'&&!!lessonPlayerReady&&!!lessonPlayer;}catch(_){return false;}};
  const getRate=()=>{try{
    if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo)return Number(lessonHtmlVideo.playbackRate)||1;
    const n=Number(lessonPlayer?.getPlaybackRate?.());
    return Number.isFinite(n)&&n>0?n:1;
  }catch(_){return 1;}};
  const setRate=async r=>{try{
    const n=Number(r)||1;
    if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo){lessonHtmlVideo.playbackRate=n;return;}
    if(typeof lessonPlayer?.setPlaybackRate==='function')await lessonPlayer.setPlaybackRate(n);
  }catch(e){console.warn('hold2x overlay rate',e);}};
  const playing=()=>{try{
    if(typeof v12GetPlaybackState==='function'&&typeof LESSON_MEDIA_STATE!=='undefined')return v12GetPlaybackState()===LESSON_MEDIA_STATE.PLAYING;
    if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo)return !lessonHtmlVideo.paused;
    return true;
  }catch(_){return true;}};
  const ensureIndicator=()=>{
    let el=wrapper.querySelector('.aa-hold2x-indicator');
    if(!el){
      el=document.createElement('div');
      el.className='aa-hold2x-indicator';
      el.setAttribute('aria-hidden','true');
      el.innerHTML='<i class="fas fa-gauge-high" aria-hidden="true"></i><span>الفيديو مسرّع ×2</span>';
      wrapper.appendChild(el);
    }
    return el;
  };
  const activate=()=>{wrapper.classList.add('aa-hold2x-active');ensureIndicator();};
  const deactivate=()=>{wrapper.classList.remove('aa-hold2x-active');};

  let pointerId=null,timer=null,holding=false,restore=1,source='';
  const excluded=t=>!!t?.closest?.('.lesson-platform-controls,.lesson-video-center-play,button,input,.settings-dropdown,.lesson-seek-feedback,.lesson-player-brand,.lesson-resume-indicator');
  const clear=()=>{if(timer){clearTimeout(timer);timer=null;}};
  const release=async ev=>{
    if(pointerId===null)return;
    if(ev?.pointerId!=null&&ev.pointerId!==pointerId)return;
    const was=holding;
    clear();pointerId=null;holding=false;
    if(was){
      await setRate(restore||1);
      deactivate();
      wrapper.dataset.suppressNextTapClick='1';
      setTimeout(()=>delete wrapper.dataset.suppressNextTapClick,450);
    }
  };

  wrapper.addEventListener('pointerdown',e=>{
    if(!ready()||excluded(e.target))return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    pointerId=e.pointerId;restore=getRate();source=e.pointerType||'pointer';holding=false;clear();
    try{wrapper.setPointerCapture?.(pointerId);}catch(_){ }
    timer=setTimeout(async()=>{
      timer=null;
      if(pointerId===null||!ready()||!playing())return;
      holding=true;source=e.pointerType||'pointer';
      activate();
      await setRate(2);
    },450);
  },true);
  wrapper.addEventListener('pointerup',release,true);
  wrapper.addEventListener('pointercancel',release,true);
  wrapper.addEventListener('lostpointercapture',e=>{if(pointerId!==null)release(e);},true);

  wrapper.addEventListener('click',e=>{
    if(wrapper.dataset.suppressNextTapClick==='1'){delete wrapper.dataset.suppressNextTapClick;e.preventDefault();e.stopImmediatePropagation();}
  },true);
})();
