(function(){
  'use strict';
  function markMobileScrollHosts(){
    if(window.innerWidth>768)return;
    const ids=[
      'coursesPage','courseDetailView','courseOverviewContainer','courseDashboard','courseLessonsPage',
      'courseLessonPlayerPage','courseQuizzesPage','courseAssignmentsPage','courseAssignmentDetailPage',
      'courseFilesPage','courseChatPage','fullChatPage','courseLearningView','aaRebuiltProfilePage',
      'ananasCanonicalProfilePage','ananasV10ProfilePage','userProfilePage','quizOverlay'
    ];
    ids.forEach(id=>{
      const el=document.getElementById(id);
      if(!el)return;
      if(el.offsetParent!==null || el.getBoundingClientRect().width>0){
        el.classList.add('aa-mobile-scroll-host');
      }
    });
    document.querySelectorAll('.edit-modal,.auth-popup,.custom-alert-modal,.gallery-viewer,.platform-image-viewer,.file-viewer-overlay,.profile-self-modal').forEach(el=>{
      if(el)el.classList.add('aa-mobile-scroll-host');
    });
  }
  window.addEventListener('resize',markMobileScrollHosts,{passive:true});
  window.addEventListener('orientationchange',()=>setTimeout(markMobileScrollHosts,120),{passive:true});
  document.addEventListener('DOMContentLoaded',markMobileScrollHosts,{once:true});
  setTimeout(markMobileScrollHosts,150);
  setTimeout(markMobileScrollHosts,500);
})();
