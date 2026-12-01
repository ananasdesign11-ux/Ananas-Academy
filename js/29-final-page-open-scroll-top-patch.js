(function(){
  'use strict';
  if(window.__aaPageOpenScrollTopPatch)return;
  window.__aaPageOpenScrollTopPatch=true;

  const selectors=[
    '#coursesPage','#courseDetailView','#courseOverviewContainer','#courseDashboard',
    '#courseLessonsPage','#courseLessonPlayerPage','#courseQuizzesPage','#courseAssignmentsPage',
    '#courseAssignmentDetailPage','#courseFilesPage','#courseChatPage','#fullChatPage',
    '#courseLearningView','#aaRebuiltProfilePage','#ananasCanonicalProfilePage',
    '#ananasV10ProfilePage','#userProfilePage','#profilePage','#quizOverlay',
    '.edit-modal.active','.auth-popup.active','.custom-alert-modal.active',
    '.gallery-viewer','.platform-image-viewer','.file-viewer-overlay'
  ];

  function resetOne(el){
    if(!el)return;
    try{el.scrollTop=0;el.scrollLeft=0;}catch(_){}
    try{el.querySelectorAll?.('[data-scroll-container],.aa-mobile-scroll-host,.sidebar-content,.course-main-area,.sidebar-content,.lessons-cards-grid,.lesson-player-list,.chat-messages-list,.profile-list,.aa-profile-directory').forEach(x=>{try{x.scrollTop=0;x.scrollLeft=0;}catch(_){}});}catch(_){}
  }

  function resetPageScroll(){
    try{window.scrollTo({top:0,left:0,behavior:'auto'});}catch(_){try{window.scrollTo(0,0);}catch(__){}}
    try{document.documentElement.scrollTop=0;document.body.scrollTop=0;}catch(_){}
    selectors.forEach(sel=>document.querySelectorAll(sel).forEach(resetOne));
    requestAnimationFrame(()=>{
      try{window.scrollTo({top:0,left:0,behavior:'auto'});}catch(_){}
      selectors.forEach(sel=>document.querySelectorAll(sel).forEach(resetOne));
    });
  }
  window.__aaResetPageScrollTop=resetPageScroll;

  function wrap(name,after){
    const original=window[name];
    if(typeof original!=='function'||original.__aaScrollTopWrapped)return;
    const wrapped=function(){
      resetPageScroll();
      const result=original.apply(this,arguments);
      if(result&&typeof result.then==='function')return result.finally(()=>after?.());
      after?.();
      return result;
    };
    wrapped.__aaScrollTopWrapped=true;
    wrapped.__original=original;
    window[name]=wrapped;
  }

  wrap('mobileNavigate');
  wrap('switchCoursePage');
  wrap('openQuiz');
  wrap('openAssignmentDetail');
  wrap('openCourseFileViewer');
  wrap('aaOpenProfile');
  wrap('openPublicProfileFinal');

  document.addEventListener('click',function(e){
    const target=e.target?.closest?.('[data-page],.nav-btn,.mobile-nav-item,.course-card,.dashboard-btn,.full-page-back-btn,.course-page-back-btn,#coursesNavBtn,#aaProfileBack,#acpBack');
    if(!target)return;
    setTimeout(resetPageScroll,0);
  },true);

  document.addEventListener('DOMContentLoaded',()=>setTimeout(resetPageScroll,0),{once:true});
})();
