(function(){
  'use strict';
  if(window.__ananasAuthoritativeAssignmentsRoute)return;
  window.__ananasAuthoritativeAssignmentsRoute=true;
  const $=id=>document.getElementById(id);
  function forceAssignmentsShell(courseId){
    const detail=$('courseDetailView'), overview=$('courseOverviewContainer'), dash=$('courseDashboard'),
          lessons=$('courseLessonsPage'), player=$('courseLessonPlayerPage'), quizzes=$('courseQuizzesPage'),
          assignments=$('courseAssignmentsPage'), chat=$('courseChatPage'), files=$('courseFilesPage'), learning=$('courseLearningView');
    if(!detail||!assignments)return;
    if(!courseId && typeof activeCourseId!=='undefined') courseId=activeCourseId;
    if(!courseId)return;
    detail.style.display='flex';
    if(overview)overview.style.display='none';
    if(dash)dash.style.display='none';
    if(lessons)lessons.classList.remove('active');
    if(player)player.classList.remove('active');
    if(quizzes)quizzes.style.display='none';
    if(chat)chat.style.display='none';
    if(files){files.style.display='none';files.classList.remove('active');}
    if(learning)learning.classList.remove('active');
    assignments.classList.add('active');
    assignments.style.display='block';
    assignments.style.visibility='visible';
    assignments.style.opacity='1';
    assignments.style.zIndex='30';
    window.currentCoursePage='assignments';
  }
  const originalSwitch=window.switchCoursePage;
  if(typeof originalSwitch==='function'&&!originalSwitch.__ananasAssignmentsAuthoritative){
    const wrapped=function(page){
      if(page!=='assignments')return originalSwitch.apply(this,arguments);
      const cid=window.activeCourseId||activeCourseId;
      if(!cid)return originalSwitch.apply(this,arguments);
      try{if(currentCoursePage==='lessonPlayer')window.pauseLessonForInternalNavigation?.('open-assignments');}catch(_){}
      forceAssignmentsShell(cid);
      const r=window.loadAssignmentsPage?.(cid);
      if(r&&typeof r.catch==='function')r.catch(e=>console.warn('authoritative assignments load',e));
      setTimeout(()=>forceAssignmentsShell(cid),0);
      setTimeout(()=>forceAssignmentsShell(cid),120);
      return r;
    };
    wrapped.__ananasAssignmentsAuthoritative=true;
    wrapped.__original=originalSwitch;
    window.switchCoursePage=wrapped;
  }
  document.addEventListener('click',e=>{
    const btn=e.target?.closest?.('#courseDashboard .dashboard-btn');
    if(!btn)return;
    const raw=btn.getAttribute('onclick')||'';
    if(!/switchCoursePage\([\"']assignments[\"']\)/.test(raw))return;
    const cid=window.activeCourseId||activeCourseId;
    if(!cid)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    forceAssignmentsShell(cid);
    window.loadAssignmentsPage?.(cid);
  },true);
})();
