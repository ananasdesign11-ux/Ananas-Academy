(function(){
  'use strict';
  if(window.__aaGlobalImageLongpressProtection)return;
  window.__aaGlobalImageLongpressProtection=true;
  const isTouch=()=>{
    try{return window.matchMedia?.('(pointer:coarse)').matches===true || (navigator.maxTouchPoints||0)>0;}
    catch(_){return (navigator.maxTouchPoints||0)>0;}
  };
  const isImageTarget=e=>!!e?.target?.closest?.('img');
  document.addEventListener('contextmenu',e=>{
    if(isTouch() && isImageTarget(e)){e.preventDefault();e.stopPropagation();}
  },true);
  document.addEventListener('dragstart',e=>{
    if(isTouch() && isImageTarget(e)){e.preventDefault();e.stopPropagation();}
  },true);
})();
