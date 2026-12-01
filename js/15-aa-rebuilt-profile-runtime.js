(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=window.escapeHtml||((v)=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])));
const fmt=v=>{try{const d=v?.toDate?v.toDate():(v?new Date(v):null);return d&&!isNaN(d)?d.toLocaleDateString('ar-SA',{year:'numeric',month:'long',day:'numeric'}):'—'}catch(_){return '—'}};
const hideLegacy=()=>['userProfilePage','ananasV10ProfilePage','ananasPrivateProfileOverlay','ananasCanonicalProfilePage'].forEach(id=>{const e=$(id);if(e){e.classList.remove('active');e.style.setProperty('display','none','important')}});
let profileState={uid:null,isSelf:false,source:null,returnPoint:null,busy:false};
window.profileState=profileState;

function profileReturnPoint(){
 const cid=window.activeCourseId||activeCourseId||null;
 const p={type:'courses',courseId:cid,assignmentId:window.activeAssignmentDetailId||null,lessonId:window.activeLessonId||null};
 const ad=$('courseAssignmentDetailPage'),chat=$('courseChatPage'),lessons=$('courseLessonsPage'),quizzes=$('courseQuizzesPage'),assignments=$('courseAssignmentsPage'),learning=$('courseLearningView'),dashboard=$('courseDashboard'),overview=$('courseOverviewContainer');
 if(ad?.classList.contains('active')){p.type='assignment-detail';p.assignmentId=window.activeAssignmentDetailId||ad.dataset.assignmentId||p.assignmentId;return p;}
 if(chat?.classList.contains('active')||chat?.style.display!=='none'&&chat?.offsetParent!==null){p.type='chat';return p;}
 if(quizzes?.classList.contains('active')||quizzes?.style.display!=='none'&&quizzes?.offsetParent!==null){p.type='quizzes';return p;}
 if(assignments?.classList.contains('active')||assignments?.style.display!=='none'&&assignments?.offsetParent!==null){p.type='assignments';return p;}
 if(lessons?.classList.contains('active')){p.type='lessons';return p;}
 if(learning?.classList.contains('active')||learning?.style.display!=='none'&&learning?.offsetParent!==null){p.type='learning';p.lessonId=window.activeLessonId||p.lessonId;return p;}
 if(dashboard?.style.display!=='none'&&dashboard?.offsetParent!==null){p.type='dashboard';return p;}
 if(overview?.style.display!=='none'&&overview?.offsetParent!==null){p.type='overview';return p;}
 return p;
}
window.profileReturnPoint=profileReturnPoint;
function ensureProfilePage(){
 hideLegacy();let page=$('aaRebuiltProfilePage');if(page){const b=$('aaProfileLogout');if(b){b.disabled=false;b.removeAttribute('aria-busy');}return page;}
 page=document.createElement('div');page.id='aaRebuiltProfilePage';
 page.innerHTML=`<div class="aa-profile-shell">
 <div class="aa-profile-hero">
  <div class="aa-profile-avatar" id="aaProfileAvatar">م</div>
  <div class="aa-profile-head-copy"><h1 id="aaProfileName">مستخدم</h1><p id="aaProfileEmail">—</p><span id="aaProfileBadge" class="aa-profile-badge"></span></div>
  <div class="aa-profile-actions"><button id="aaProfileBack" type="button" class="aa-profile-btn"><i class="fas fa-arrow-right"></i><span>العودة</span></button><button id="aaProfileEdit" type="button" class="aa-profile-btn primary"><i class="fas fa-user-pen"></i><span>تعديل الملف</span></button><button id="aaProfileAddWork" type="button" class="aa-profile-btn primary"><i class="fas fa-plus"></i><span>إضافة عمل</span></button><button id="aaProfileLogout" type="button" class="aa-profile-btn danger"><i class="fas fa-right-from-bracket"></i><span>تسجيل الخروج</span></button></div>
 </div>
 <div class="aa-profile-stats"><div class="aa-profile-stat"><b id="aaProfileXP">—</b><span>نقاط الخبرة</span></div><div class="aa-profile-stat"><b id="aaProfileLessons">—</b><span>حصص مكتملة</span></div><div class="aa-profile-stat"><b id="aaProfileQuizzes">—</b><span>اختبارات مكتملة</span></div><div class="aa-profile-stat"><b id="aaProfileWorks">—</b><span>أعمال منشورة</span></div></div>
 <div class="aa-profile-grid">
  <section class="aa-profile-panel"><h2>البيانات الشخصية</h2><div id="aaProfileData" class="aa-profile-list"></div></section>
  <section class="aa-profile-panel"><h2>الدورات المشتركة</h2><div id="aaProfileCourses" class="aa-profile-list"></div></section>
  <section class="aa-profile-panel"><h2>إنجازات الحصص</h2><div id="aaProfileLessonList" class="aa-profile-list"></div></section>
  <section class="aa-profile-panel"><h2>نتائج الاختبارات</h2><div id="aaProfileQuizList" class="aa-profile-list"></div></section>
  <section class="aa-profile-panel full"><h2>سجل النشاط</h2><div id="aaProfileActivity" class="aa-profile-list"></div></section>
  <section class="aa-profile-panel full"><div class="aa-profile-section-head"><div><h2>معرض الأعمال</h2><p>الأعمال الشخصية وأعمال الواجبات المنشورة.</p></div></div><div id="aaProfileGallery" class="aa-profile-gallery"></div></section>
  <section class="aa-profile-panel full" id="aaProfileDirectoryPanel"><div class="aa-profile-section-head"><div><h2>الحسابات والطلاب</h2><p>هذه القائمة للمشرف فقط.</p></div><span id="aaProfileDirectoryCount"></span></div><div id="aaProfileDirectory" class="aa-profile-directory"></div></section>
 </div></div>`;
 document.body.appendChild(page);
 $('aaProfileBack').onclick=profileBack;
 $('aaProfileEdit').onclick=e=>{e.preventDefault();};
 $('aaProfileAddWork').onclick=()=>openPortfolioFromCourses();
 $('aaProfileLogout').onclick=async e=>{
  e?.preventDefault();
  e?.stopPropagation?.();
  if(!currentUser||!auth?.signOut)return;
  let aaLogoutBusy=false;
  if(aaLogoutBusy)return;
  aaLogoutBusy=true;
  try{
    // إغلاق الواجهة فورًا قبل انتظار استجابة Firebase.
    document.querySelectorAll('#aaRebuiltProfilePage,#ananasV10ProfilePage,#ananasPrivateProfileOverlay,#ananasCanonicalProfilePage,#userProfilePage').forEach(el=>{el.classList.remove('active');el.style.removeProperty('display');});
    window.__aaViewedProfileUid='';
    if(window.profileState){window.profileState.uid=null;window.profileState.isSelf=false;window.profileState.source=null;window.profileState.returnPoint=null;window.profileState.busy=false;}
    try{window.mobileNavigate?.('courses');}catch(_){}
    document.querySelectorAll('.nav-btn,.auth-btn').forEach(x=>x.classList.remove('active'));
    document.querySelector('#coursesNavBtn')?.classList.add('active');
    await auth.signOut();
    aaLogoutBusy=false;
  }catch(err){
    console.error('profile logout',err);
    showCustomAlert?.('خطأ','تعذر تسجيل الخروج حاليًا.');
    aaLogoutBusy=false;
    const b=$('aaProfileLogout');if(b)b.disabled=false;
  }
};
 return page;
}
function hideProfile(){
 const p=$('aaRebuiltProfilePage');
 if(p){
   p.classList.remove('active');
   p.style.removeProperty('display');
   p.style.removeProperty('position');
   p.style.removeProperty('inset');
   p.style.removeProperty('z-index');
   p.style.removeProperty('padding');
 }
 document.body.classList.remove('aa-profile-open');
 document.body.classList.remove('aa-chat-profile-over-lightbox');
}
function restorePoint(point){hideLegacy();hideProfile();if(!point||point.type==='courses'||!point.courseId){window.mobileNavigate?.('courses');$('coursesNavBtn')?.classList.add('active');return;}window.activeCourseId=point.courseId;try{if(point.type==='assignment-detail'&&point.assignmentId){window.openAssignmentDetail?.(point.courseId,point.assignmentId);return;}if(point.type==='chat'){window.switchCoursePage?.('chat');return;}if(point.type==='quizzes'){window.switchCoursePage?.('quizzes');return;}if(point.type==='assignments'){window.switchCoursePage?.('assignments');return;}if(point.type==='lessons'){window.switchCoursePage?.('learning');return;}if(point.type==='learning'){window.switchCoursePage?.('learning');if(point.lessonId&&window.openLessonPlayer)setTimeout(()=>window.openLessonPlayer(point.courseId,point.lessonId),80);return;}if(point.type==='dashboard'){window.switchCoursePage?.('dashboard');return;}window.switchCoursePage?.('overview');}catch(e){console.warn('profile restore',e);window.mobileNavigate?.('courses');}}
async function profileBack(){
 const state=window.profileState||profileState;
 if(state.busy)return;
 window.profileState={...state,busy:true};
 try{
   if(state.source?.kind==='chat-lightbox'){
     hideProfile();
     const viewer=$('chatImageLightbox');
     if(viewer){
       viewer.classList.add('active');
       viewer.classList.remove('is-opening');
       viewer.setAttribute('aria-hidden','false');
     }
     document.body.classList.add('aa-chat-lightbox-open');
     return;
   }
   if(state.source?.kind==='admin-directory'){
     window.profileState={uid:currentUser.uid,isSelf:true,source:{kind:'self'},returnPoint:null,busy:false};
     await window.__renderAuthoritativeProfile?.(currentUser.uid,true);
     return;
   }
   restorePoint(state.returnPoint);
 }finally{
   window.profileState={...(window.profileState||state),busy:false};
 }
}
function ensurePortfolioModal(){let m=$('aaCoursePortfolioModal');if(m)return m;m=document.createElement('div');m.id='aaCoursePortfolioModal';m.innerHTML=`<div class="aa-portfolio-modal-card"><div class="aa-portfolio-modal-head"><div class="aa-portfolio-modal-icon"><i class="fas fa-images"></i></div><div><h3>إضافة عمل إلى معرضي</h3><p>سيظهر العمل في ملفك الشخصي ومعرض أعمالك.</p></div><button type="button" class="aa-portfolio-close" id="aaPortfolioClose"><i class="fas fa-xmark"></i></button></div><div class="aa-portfolio-form"><label class="aa-portfolio-field"><span>عنوان العمل</span><input id="aaPortfolioTitle" type="text" placeholder="مثال: تصميم هوية بصرية"></label><label class="aa-portfolio-field"><span>نوع العمل</span><input id="aaPortfolioType" type="text" placeholder="مثال: شعار، واجهة، هوية"></label><label class="aa-portfolio-field full"><span>وصف العمل</span><textarea id="aaPortfolioDescription" placeholder="اكتب وصفًا مختصرًا عن العمل"></textarea></label><div class="aa-portfolio-field full"><span>صور العمل</span><label class="aa-portfolio-drop" for="aaPortfolioFiles"><i class="fas fa-cloud-arrow-up"></i><strong>اختر صور العمل</strong><span>يمكنك اختيار صورة أو عدة صور</span><div class="aa-portfolio-files" id="aaPortfolioFilesNames">لم يتم اختيار صور بعد</div></label><input id="aaPortfolioFiles" type="file" accept="image/*" multiple hidden></div></div><div id="aaPortfolioStatus" class="aa-portfolio-status"></div><div class="aa-portfolio-actions"><button type="button" class="aa-portfolio-cancel" id="aaPortfolioCancel">إلغاء</button><button type="button" class="aa-portfolio-save" id="aaPortfolioSave"><i class="fas fa-check"></i> إضافة إلى المعرض</button></div></div>`;document.body.appendChild(m);$('aaPortfolioClose').onclick=closePortfolioModal;$('aaPortfolioCancel').onclick=closePortfolioModal;$('aaPortfolioFiles').onchange=()=>{$('aaPortfolioFilesNames').textContent=[...($('aaPortfolioFiles').files||[])].map(f=>f.name).join(' • ')||'لم يتم اختيار صور بعد'};$('aaPortfolioSave').onclick=savePortfolioModal;m.addEventListener('click',e=>{if(e.target===m)closePortfolioModal()});return m;}
function closePortfolioModal(){const m=$('aaCoursePortfolioModal');if(m)m.classList.remove('active');}
function openPortfolioFromCourses(){if(!currentUser)return triggerAuth?.();hideLegacy();hideProfile();window.mobileNavigate?.('courses');$('coursesNavBtn')?.classList.add('active');const m=ensurePortfolioModal();['aaPortfolioTitle','aaPortfolioType','aaPortfolioDescription'].forEach(id=>$(id).value='');$('aaPortfolioFiles').value='';$('aaPortfolioFilesNames').textContent='لم يتم اختيار صور بعد';$('aaPortfolioStatus').textContent='';$('aaPortfolioSave').disabled=false;m.classList.add('active');}
async function savePortfolioModal(){if(!currentUser)return triggerAuth?.();const title=$('aaPortfolioTitle').value.trim(),type=$('aaPortfolioType').value.trim(),description=$('aaPortfolioDescription').value.trim(),files=[...($('aaPortfolioFiles').files||[])],btn=$('aaPortfolioSave');if(!title)return showCustomAlert?.('تنبيه','اكتب عنوان العمل.');if(!type)return showCustomAlert?.('تنبيه','اكتب نوع العمل.');if(!files.length)return showCustomAlert?.('تنبيه','أضف صورة واحدة على الأقل.');btn.disabled=true;$('aaPortfolioStatus').textContent='جاري رفع الصور...';try{const urls=[];for(const f of files){const u=await uploadImage(f);if(!u)throw Error('upload');urls.push(u);}await db.collection('users').doc(currentUser.uid).collection('portfolioWorks').add({title,type,description,images:urls,createdAt:firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),deleted:false});closePortfolioModal();showCustomAlert?.('تمت الإضافة','تمت إضافة العمل إلى معرضك الشخصي.');}catch(e){console.error('portfolio save',e);$('aaPortfolioStatus').textContent='تعذر إضافة العمل.';showCustomAlert?.('خطأ','تعذر إضافة العمل إلى المعرض.')}finally{btn.disabled=false}}

window.openProfileWorkUpload=openPortfolioFromCourses;window.openPortfolioFromCourses=openPortfolioFromCourses;
window.__ensureRebuiltProfilePage=ensureProfilePage;
hideLegacy();
})();
