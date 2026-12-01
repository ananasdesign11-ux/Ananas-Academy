(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  /* Dark/light logo must follow theme even when another script changes the theme. */
  window.syncAnanasLogo=function(){const img=$('siteLogo');if(!img)return;img.src=document.body.classList.contains('light-mode')?'https://i.postimg.cc/q7Frnj7k/image.png':'https://i.postimg.cc/WbmsKG5y/image.png';};
  window.syncAnanasLogo();
  const theme=$('themeToggle'); if(theme&&!theme.dataset.unifiedLogoBound){theme.dataset.unifiedLogoBound='1';theme.addEventListener('click',()=>setTimeout(syncAnanasLogo,0),true);}

  /* Restore/keep assignment work editor trigger in every assignment card. */
  window.ensureAssignmentEditButtons=function(root=document){
    root.querySelectorAll?.('.assignment-work-card').forEach(card=>{
      const actions=card.querySelector('.work-card-actions'); if(!actions)return;
      const workId=card.dataset.workId, assignmentId=card.closest?.('[data-assignment-id]')?.dataset.assignmentId;
      const courseId=window.activeCourseId||'';
      const uid=card.dataset.userId;
      if(!isAdmin && uid!==window.currentUser?.uid)return;
      if(actions.querySelector('[data-unified-edit-work]'))return;
      const btn=document.createElement('button');btn.type='button';btn.dataset.unifiedEditWork='1';btn.innerHTML='<i class="fas fa-pen"></i> تعديل';
      btn.onclick=()=>{if(typeof window.editAssignmentWork==='function'&&courseId&&assignmentId&&workId)window.editAssignmentWork(courseId,assignmentId,workId);};
      if(workId && assignmentId) actions.appendChild(btn);
    });
  };

  /* Profile navigation buttons: courses and future pages preserve the same routing model. */
  window.openProfilePageAndNavigate=function(page){
    $('userProfilePage')?.classList.remove('active');
    document.querySelectorAll('.nav-btn,.auth-btn').forEach(x=>x.classList.remove('active'));
    if(page==='courses'){window.mobileNavigate?.('courses');return;}
    if(window.switchCoursePage && window.activeCourseId){window.switchCoursePage(page);return;}
  };
  document.addEventListener('click',e=>{
    const target=e.target.closest?.('[data-profile-page-link]'); if(!target)return;
    const page=target.getAttribute('data-profile-page-link');if(!page)return;
    e.preventDefault();window.openProfilePageAndNavigate(page);
  },true);

  /* Direct work upload from own profile, without adding a new subsystem. */
  window.openProfileWorkUpload=function(){
    if(!window.currentUser){window.triggerAuth?.();return;}
    if(!window.activeCourseId){window.mobileNavigate?.('courses');return;}
    if(typeof window.openAssignmentDetail==='function'){
      const message='لإضافة عمل، افتح الواجب المطلوب من صفحة الواجبات ثم استخدم زر إضافة صور العمل.';
      window.showCustomAlert?.('إضافة عمل',message);
    }
  };

  /* Keep profile page from visually conflicting with fixed navigation bars. */
  const profilePage=$('userProfilePage');
  if(profilePage) profilePage.style.setProperty('top','var(--nav-height-desktop)','important');

  /* Re-run the unified styling after dynamically rendered content. */
  const mo=new MutationObserver(m=>{if(m.some(x=>x.addedNodes?.length))window.ensureAssignmentEditButtons(document);});
  mo.observe(document.body,{childList:true,subtree:true});
  window.ensureAssignmentEditButtons(document);
})();
