(function(){
  'use strict';
  const boot=()=>{
    /* Keep only the one useful lesson reminder, while leaving completion/cheat logic intact. */
    const status=document.getElementById('lessonCompletionStatus');
    if(status && !status.dataset.ananasUiBound){
      status.dataset.ananasUiBound='1';
    }

    /* Repaint the custom video progress independently of the 120ms persistence loop. */
    let raf=0;
    const paintProgress=()=>{
      const fill=document.getElementById('lessonProgressBarFill');
      const thumb=document.getElementById('lessonProgressBarThumb');
      const wrap=document.getElementById('lessonProgressBarWrap');
      try{ window.updateLessonControls?.(); }catch(e){}
      if(fill){
        const width=parseFloat(getComputedStyle(fill).width)||0;
        const track=wrap?.getBoundingClientRect().width||0;
        const pct=track>0?Math.max(0,Math.min(100,(width/track)*100)):null;
        if(pct!==null && thumb) thumb.style.left=pct.toFixed(3)+'%';
        if(pct!==null && wrap) wrap.setAttribute('aria-valuenow',String(Math.round(pct)));
      }
      raf=requestAnimationFrame(paintProgress);
    };
    if(!window.__ananasProgressRAF){window.__ananasProgressRAF=true;raf=requestAnimationFrame(paintProgress);}

    /* Make the reminder appear exactly when a lesson is opened, without extra notes. */
    const originalOpenLessonPlayer=window.openLessonPlayer;
    if(typeof originalOpenLessonPlayer==='function'&&!window.__ananasLessonOpenWrapped){
      window.openLessonPlayer=async function(){
        const result=await originalOpenLessonPlayer.apply(this,arguments);
        setTimeout(()=>{
          const el=document.getElementById('lessonCompletionStatus');
          if(el && !el.classList.contains('completed') && !el.classList.contains('lesson-warning')){
            el.style.display='block';
            el.innerHTML='<i class="fas fa-circle-play"></i> أكمل الحصة حتى 100% للحصول على نقاط XP.';
          }
        },80);
        return result;
      };
      window.__ananasLessonOpenWrapped=true;
    }

    /* If the original status renderer is called later, keep its pending message concise. */
    const originalRenderStatus=window.renderLessonCompletionStatus;
    if(typeof originalRenderStatus==='function'&&!window.__ananasStatusWrapped){
      window.renderLessonCompletionStatus=async function(courseId,lessonId){
        const result=await originalRenderStatus.apply(this,arguments);
        const el=document.getElementById('lessonCompletionStatus');
        if(el && !el.classList.contains('completed') && !el.classList.contains('lesson-warning')){
          el.style.display='block';
          el.innerHTML='<i class="fas fa-circle-play"></i> أكمل الحصة حتى 100% للحصول على نقاط XP.';
        }
        return result;
      };
      window.__ananasStatusWrapped=true;
    }

    /* Prevent the progress bar from ever getting stuck after play/pause/seek events. */
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')window.updateLessonControls?.();},{passive:true});
    window.addEventListener('resize',()=>window.updateLessonControls?.(),{passive:true});
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
