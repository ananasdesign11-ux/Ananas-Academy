(function(){
  'use strict';
  function goToDashboard(){
    const detail=document.getElementById('courseDetailView');
    const lessons=document.getElementById('courseLessonsPage');
    const dashboard=document.getElementById('courseDashboard');
    const player=document.getElementById('courseLessonPlayerPage');
    try{ window.__lessonResumeAutoplay=false; }catch(_){}
    try{ if(typeof lessonPlayer!=='undefined' && lessonPlayer){ if(typeof lessonPlayer.pauseVideo==='function') lessonPlayer.pauseVideo(); else if(typeof lessonPlayer.pause==='function') lessonPlayer.pause(); } }catch(_){}
    try{ window.captureLessonResumePosition?.('lessons-back'); }catch(_){}
    try{ window.saveLessonProgressNow?.(); }catch(_){}
    try{ window.persistCourseState?.(); }catch(_){}
    if(player){player.classList.remove('active');player.style.display='none';}
    if(lessons){lessons.classList.remove('active');lessons.style.display='none';}
    if(dashboard){dashboard.style.display='flex';}
    if(detail){detail.style.display='block';detail.style.visibility='visible';}
    try{ currentCoursePage='dashboard'; }catch(_){}
    try{ window.setMobileNavActive?.('dashboard'); }catch(_){}
    try{ window.persistCourseState?.(); }catch(_){}
  }
  document.addEventListener('click',function(e){
    const btn=e.target?.closest?.('#backToCourseDashboardFromLessonsBtn');
    if(!btn)return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.();
    goToDashboard();
  },true);
})();
