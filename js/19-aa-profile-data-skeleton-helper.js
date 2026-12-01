(function(){
'use strict';
const $s=id=>document.getElementById(id);
function row(kind='normal'){
  if(kind==='data')return '<div class="aa-skeleton-row"><span class="aa-data-skeleton aa-skeleton-label"></span><span class="aa-data-skeleton aa-skeleton-value long"></span></div>';
  return '<div class="aa-skeleton-card"></div>';
}
window.__aaShowProfileDataSkeleton=function(){
  const page=$s('aaRebuiltProfilePage');if(!page)return;
  const statIds=['aaProfileXP','aaProfileLessons','aaProfileQuizzes','aaProfileWorks'];
  statIds.forEach(id=>{const el=$s(id);if(el){el.innerHTML='<span class="aa-data-skeleton aa-skeleton-stat"></span>';el.classList.add('aa-profile-skeleton-target');}});
  const avatar=$s('aaProfileAvatar');if(avatar){avatar.innerHTML='<span class="aa-data-skeleton-block" style="display:block;width:100%;height:100%;border-radius:inherit"></span>';}
  const name=$s('aaProfileName');if(name){name.innerHTML='<span class="aa-data-skeleton-block" style="display:block;width:min(230px,70%);height:22px;border-radius:999px"></span>';}
  const email=$s('aaProfileEmail');if(email){email.innerHTML='<span class="aa-data-skeleton-block" style="display:block;width:min(290px,82%);height:13px;border-radius:999px;margin-top:8px"></span>';}
  const data=$s('aaProfileData'),courses=$s('aaProfileCourses'),lessons=$s('aaProfileLessonList'),quizzes=$s('aaProfileQuizList'),activity=$s('aaProfileActivity'),gallery=$s('aaProfileGallery');
  if(data)data.innerHTML='<div class="aa-profile-skeleton-stack">'+row('data')+row('data')+row('data')+row('data')+row('data')+'</div>';
  if(courses)courses.innerHTML='<div class="aa-profile-skeleton-stack">'+row()+row()+row()+'</div>';
  if(lessons)lessons.innerHTML='<div class="aa-profile-skeleton-stack">'+row()+row()+row()+'</div>';
  if(quizzes)quizzes.innerHTML='<div class="aa-profile-skeleton-stack">'+row()+row()+row()+'</div>';
  if(activity)activity.innerHTML='<div class="aa-profile-skeleton-stack">'+row()+row()+row()+row()+'</div>';
  if(gallery)gallery.innerHTML='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">'+row('gallery')+row('gallery')+row('gallery')+'</div>';
  page.classList.add('aa-profile-data-loading');
};
window.__aaHideProfileDataSkeleton=function(){
  const page=$s('aaRebuiltProfilePage');if(page)page.classList.remove('aa-profile-data-loading');
};
})();
