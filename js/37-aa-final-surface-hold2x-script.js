(function(){
  'use strict';
  const wrapper=document.getElementById('lessonVideoWrapper');
  if(!wrapper||window.__aaFinalSurfaceHold2x)return;
  window.__aaFinalSurfaceHold2x=true;
  const ready=()=>{try{return currentCoursePage==='lessonPlayer'&&lessonPlayerReady&&!!lessonPlayer;}catch(_){return false;}};
  const getRate=()=>{try{if(lessonPlayerType==='html5'&&lessonHtmlVideo)return Number(lessonHtmlVideo.playbackRate)||1;const n=Number(lessonPlayer?.getPlaybackRate?.());return Number.isFinite(n)&&n>0?n:1;}catch(_){return 1;}};
  const setRate=async r=>{try{if(lessonPlayerType==='html5'&&lessonHtmlVideo){lessonHtmlVideo.playbackRate=Number(r)||1;return;}await lessonPlayer?.setPlaybackRate?.(Number(r)||1);}catch(err){console.warn('surface hold 2x failed:',err);}};
  let timer=null,pid=null,holding=false,restore=1;
  const clear=()=>{if(timer){clearTimeout(timer);timer=null;}};
  const surface=t=>!t?.closest?.('.lesson-platform-controls,.custom-video-controls,.lesson-video-center-play,button,input,.settings-dropdown');
  const finish=async e=>{if(pid===null)return;if(e?.pointerId!=null&&e.pointerId!==pid)return;const was=holding;clear();pid=null;holding=false;if(was){await setRate(restore||1);wrapper.dataset.suppressNextTapClick='1';setTimeout(()=>delete wrapper.dataset.suppressNextTapClick,500);}};
  wrapper.addEventListener('pointerdown',e=>{if(!ready()||!surface(e.target)||(e.pointerType==='mouse'&&e.button!==0))return;pid=e.pointerId;restore=getRate();holding=false;clear();try{wrapper.setPointerCapture?.(pid);}catch(_){};timer=setTimeout(async()=>{timer=null;if(pid===null)return;holding=true;await setRate(2);},420);},true);
  wrapper.addEventListener('pointerup',finish,true);wrapper.addEventListener('pointercancel',finish,true);wrapper.addEventListener('lostpointercapture',finish,true);
  wrapper.addEventListener('contextmenu',e=>{e.preventDefault();e.stopImmediatePropagation();},true);wrapper.addEventListener('dragstart',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
  wrapper.addEventListener('click',e=>{if(wrapper.dataset.suppressNextTapClick==='1'){delete wrapper.dataset.suppressNextTapClick;e.preventDefault();e.stopImmediatePropagation();}},true);
  const protect=()=>{const v=wrapper.querySelector('video');if(!v)return;v.setAttribute('controlsList','nodownload noplaybackrate nofullscreen');v.setAttribute('disablePictureInPicture','');v.setAttribute('playsinline','');};
  protect();new MutationObserver(protect).observe(wrapper,{subtree:true,childList:true});
})();
