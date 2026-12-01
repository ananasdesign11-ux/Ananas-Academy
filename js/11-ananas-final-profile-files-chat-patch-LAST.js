/* ANANAS ACADEMY — PROFILE / FILES / CHAT FINAL PATCH */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=window.escapeHtml||((v)=>String(v??'').replace(/[&<>"']/g,ch=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch])));
const fmtDate=v=>{try{const d=v?.toDate?v.toDate():(v?new Date(v):null);return d&&!isNaN(d)?d.toLocaleDateString('ar-SA',{year:'numeric',month:'long',day:'numeric'}):'—';}catch(e){return '—';}};
const fileSize=n=>{n=Number(n)||0;if(n<1024)return `${n} بايت`;if(n<1048576)return `${(n/1024).toFixed(1)} كيلوبايت`;return `${(n/1048576).toFixed(1)} ميجابايت`;};
const fileIcon=f=>{const t=String(f?.mime||'').toLowerCase(),n=String(f?.name||'').toLowerCase();if(t.includes('pdf')||n.endsWith('.pdf'))return 'fa-file-pdf';if(t.startsWith('image/')||/\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(n))return 'fa-file-image';if(t.includes('word')||/\.docx?$/i.test(n))return 'fa-file-word';if(t.includes('sheet')||/\.xlsx?$/i.test(n))return 'fa-file-excel';if(t.includes('presentation')||/\.pptx?$/i.test(n))return 'fa-file-powerpoint';if(t.includes('zip')||n.endsWith('.zip'))return 'fa-file-zipper';return 'fa-file-lines';};
const isImage=f=>String(f?.mime||'').toLowerCase().startsWith('image/')||/\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(f?.name||'');
const isPdf=f=>String(f?.mime||'').toLowerCase().includes('pdf')||/\.pdf$/i.test(f?.name||'');

/* ---------------- PROFILE DATA: LIVE ACTIVE CONTENT ONLY ---------------- */
async function getActiveCatalog(){
  const coursesSnap=await db.collection('courses').get();
  const lessons=new Map(), quizzes=new Map(), assignments=new Map(), courseMap=new Map();
  coursesSnap.forEach(c=>{const cd=c.data()||{};courseMap.set(c.id,{id:c.id,...cd});});
  for(const c of coursesSnap.docs){
    const base=courseMap.get(c.id);
    const [ls,qs,as]=await Promise.all([
      c.ref.collection('lessons').get(),
      c.ref.collection('quizzes').get(),
      c.ref.collection('assignments').get()
    ]);
    ls.forEach(d=>lessons.set(d.id,{id:d.id,courseId:c.id,courseTitle:base?.titleAr||'دورة',...d.data()}));
    qs.forEach(d=>quizzes.set(d.id,{id:d.id,courseId:c.id,courseTitle:base?.titleAr||'دورة',...d.data()}));
    as.forEach(d=>assignments.set(d.id,{id:d.id,courseId:c.id,courseTitle:base?.titleAr||'دورة',...d.data()}));
  }
  return {courses:[...courseMap.values()],lessons,quizzes,assignments};
}

async function getEffectiveProfileData(uid){
  const cat=await getActiveCatalog();
  const currentQuizCount=[...cat.quizzes.values()].filter(q=>q?.deleted!==true).length;
  const completedLessonsSnap=await db.collection('users').doc(uid).collection('completedLessons').get();
  const completedQuizzesSnap=await db.collection('userStats').doc(uid).collection('completedQuizzes').get();
  const completedAssignmentsSnap=await db.collection('userStats').doc(uid).collection('completedAssignments').get().catch(()=>({empty:true,docs:[]}));
  const enrolledSnap=await db.collection('users').doc(uid).collection('enrolledCourses').get().catch(()=>({docs:[]}));
  const enrolledCourseIds=new Set((enrolledSnap.docs||[]).filter(d=>{const e=d.data?.()||{};return e.enrollmentActive!==false&&e.active!==false;}).map(d=>String(d.id)));
  const activeLessons=[],activeQuizzes=[];
  let lessonXP=0, quizXP=0, assignmentXP=0;
  completedLessonsSnap.forEach(d=>{
    if(cat.lessons.has(d.id)){
      const x=cat.lessons.get(d.id), data=d.data()||{};
      activeLessons.push({...x,recordId:d.id,completedAt:data.completedAt,xpEarned:Number(data.xpEarned)||0});
      lessonXP+=Number(data.xpEarned)||0;
    }
  });
  completedQuizzesSnap.forEach(d=>{
    if(cat.quizzes.has(d.id)){
      const x=cat.quizzes.get(d.id), data=d.data()||{};
      /* A quiz only counts in the profile when its course is actually enrolled. */
      if(!enrolledCourseIds.has(String(x.courseId))) return;
      activeQuizzes.push({...x,recordId:d.id,score:Number(data.score)||0,passedAt:data.passedAt,xpEarned:Number(data.xpEarned)||0});
      quizXP+=Number(data.xpEarned)||0;
    }
  });
  const activeAssignmentIds=new Set();
  const assignmentWorks=[];
  for(const a of cat.assignments.values()){
    const subs=Array.isArray(a.submissions)?a.submissions:[];
    subs.forEach((sub,i)=>{
      if(sub?.userId!==uid || sub?.deleted===true) return;
      const images=Array.isArray(sub.images)&&sub.images.length?sub.images.filter(Boolean):(sub.imageUrl?[sub.imageUrl]:[]);
      assignmentWorks.push({assignmentId:a.id,courseId:a.courseId,assignmentTitle:a.titleAr||'واجب',courseTitle:a.courseTitle,approved:!!sub.approved,xpGranted:!!sub.xpGranted,images,userName:sub.userName||'طالب',uploadedAt:sub.uploadedAt,workId:typeof submissionWorkId==='function'?submissionWorkId(sub,i):(sub.workId||sub.id||`legacy_${a.id}_${i}`)});
      if(sub.approved && sub.xpGranted){activeAssignmentIds.add(a.id);assignmentXP+=Number(a.xpReward)||0;}
    });
  }
  /* Fallback for the explicit completedAssignments ledger, but only when its assignment still exists. */
  completedAssignmentsSnap.forEach(d=>{
    const x=d.data()||{};
    if(!cat.assignments.has(d.id) && !cat.assignments.has(x.assignmentId)) return;
    if(activeAssignmentIds.has(d.id)||activeAssignmentIds.has(x.assignmentId)) return;
    assignmentXP+=Number(x.xpEarned)||0;
  });
  return {cat,activeLessons,activeQuizzes,assignmentWorks,lessonXP,quizXP,assignmentXP,currentQuizCount,effectiveXP:lessonXP+quizXP+assignmentXP};
}

/* ---------------- FILE UPLOAD MODAL ---------------- */
function ensureFileUploadModal(){
  let m=$('ananasFileUploadModal');
  if(m)return m;
  m=document.createElement('div');m.id='ananasFileUploadModal';m.className='ananas-modal-overlay';
  m.innerHTML=`<div class="ananas-modal-card file-upload-modal-card">
    <button type="button" class="ananas-modal-close" id="ananasFileModalClose"><i class="fas fa-xmark"></i></button>
    <div class="ananas-modal-heading"><div class="ananas-modal-heading-icon"><i class="fas fa-cloud-arrow-up"></i></div><div><h3>رفع ملف جديد</h3><p>أضف ملفًا إلى مكتبة الدورة وحدد الحصة وصلاحية التحميل.</p></div></div>
    <div class="ananas-file-drop" id="ananasFileDrop"><input id="ananasUploadInput" type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"><div class="ananas-file-drop-icon"><i class="fas fa-paperclip"></i></div><strong id="ananasUploadPickText">اختر الملفات</strong><span>يمكنك رفع صورة أو PDF أو مستندات وملفات متعددة</span></div>
    <div class="ananas-form-grid">
      <label class="ananas-field"><span>اسم الملف / العنوان</span><input id="ananasUploadName" type="text" placeholder="اتركه فارغًا لاستخدام اسم الملف الأصلي"></label>
      <label class="ananas-field"><span>ربط الملف بحصة</span><select id="ananasUploadLesson"><option value="">ملف عام للدورة</option></select></label>
    </div>
    <label class="ananas-toggle-row"><span><strong>السماح للطلاب بتحميل الملف</strong><small>عند الإلغاء يستطيع الطالب عرض الملف فقط دون تحميله.</small></span><input id="ananasUploadAllowDownload" type="checkbox" checked><i></i></label>
    <div class="ananas-upload-status" id="ananasUploadStatus"></div>
    <div class="ananas-modal-actions"><button type="button" class="ananas-secondary-btn" id="ananasFileModalCancel">إلغاء</button><button type="button" class="ananas-primary-btn" id="ananasFileModalSubmit"><i class="fas fa-cloud-arrow-up"></i> رفع الملفات</button></div>
  </div>`;
  document.body.appendChild(m);
  $('ananasFileModalClose').onclick=()=>m.classList.remove('active');$('ananasFileModalCancel').onclick=()=>m.classList.remove('active');m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('active')});
  $('ananasUploadInput').addEventListener('change',()=>{$('ananasUploadPickText').textContent=$('ananasUploadInput').files?.length?`تم اختيار ${$('ananasUploadInput').files.length} ملف`:'اختر الملفات';});
  $('ananasFileModalSubmit').onclick=async()=>{
    if(!isAdmin||!activeCourseId)return;
    const input=$('ananasUploadInput'), files=[...(input.files||[])], lessonId=$('ananasUploadLesson').value||'', customName=$('ananasUploadName').value.trim(), allowDownload=$('ananasUploadAllowDownload').checked, status=$('ananasUploadStatus'), btn=$('ananasFileModalSubmit');
    if(!files.length)return showCustomAlert('تنبيه','اختر ملفًا واحدًا على الأقل.');
    btn.disabled=true;status.textContent=`جاري تجهيز ${files.length} ملف...`;
    try{
      let lessonTitle='';
      if(lessonId){const snap=await db.collection('courses').doc(activeCourseId).collection('lessons').doc(lessonId).get();lessonTitle=snap.exists?(snap.data()?.titleAr||'حصة'):'';}
      for(let i=0;i<files.length;i++){
        const file=files[i], url=await uploadImage(file);if(!url)throw Error('تعذر رفع الملف');
        await db.collection('courses').doc(activeCourseId).collection('files').add({name:customName||(file.name||'ملف'),url,mime:file.type||'',size:file.size||0,lessonId:lessonId||'',lessonTitle,allowDownload,uploadedAt:firebase.firestore.FieldValue.serverTimestamp(),uploadedBy:currentUser?.uid||'',deleted:false});
        status.textContent=`تم رفع ${i+1} من ${files.length}`;
      }
      input.value='';$('ananasUploadPickText').textContent='اختر الملفات';$('ananasUploadName').value='';
      m.classList.remove('active');await window.loadCourseFilesPage?.();if(activeLessonId)await window.renderLessonRelatedActions?.(activeCourseId,activeLessonId);
      showCustomAlert('تم الرفع','تمت إضافة الملفات إلى مكتبة الدورة بنجاح.');
    }catch(e){console.error(e);showCustomAlert('خطأ','تعذر رفع الملفات. تحقق من الاتصال والصلاحيات.');}
    finally{btn.disabled=false;}
  };
  return m;
}
window.openCourseFileUploadModal=async function(preselectedLessonId=''){
  if(!isAdmin||!activeCourseId)return;
  const m=ensureFileUploadModal(),sel=$('ananasUploadLesson');sel.innerHTML='<option value="">ملف عام للدورة</option>';
  try{const snap=await db.collection('courses').doc(activeCourseId).collection('lessons').orderBy('order','asc').get();snap.forEach(d=>{const o=document.createElement('option');o.value=d.id;o.textContent=d.data()?.titleAr||'حصة';if(String(d.id)===String(preselectedLessonId))o.selected=true;sel.appendChild(o);});}catch(e){}
  $('ananasUploadName').value='';$('ananasUploadInput').value='';$('ananasUploadAllowDownload').checked=true;$('ananasUploadPickText').textContent='اختر الملفات';$('ananasUploadStatus').textContent='';m.classList.add('active');
};

/* Replace old direct files uploader with a single professional modal trigger. */
function normalizeFilesPage(){
  const panel=$('courseFilesPage')?.querySelector('.course-files-upload-panel');
  if(panel && !panel.dataset.finalized){panel.dataset.finalized='1';panel.innerHTML=`<div class="files-page-upload-head"><div><div class="files-page-upload-icon"><i class="fas fa-cloud-arrow-up"></i></div><div><h3>إضافة ملف إلى مكتبة الدورة</h3><p>ارفع ملفًا واحدًا أو عدة ملفات، ثم اربط كل ملف بالحصة المناسبة وحدد صلاحية التحميل.</p></div></div><button type="button" class="ananas-primary-btn" id="courseFilesProfessionalUpload"><i class="fas fa-plus"></i> رفع ملف جديد</button></div>`;panel.querySelector('#courseFilesProfessionalUpload').onclick=()=>window.openCourseFileUploadModal('');}
  const oldInput=$('courseFilesPageInput');if(oldInput)oldInput.closest('.course-files-field')?.remove();
}
const oldLoadFiles=window.loadCourseFilesPage;
window.loadCourseFilesPage=async function(){normalizeFilesPage();return oldLoadFiles?.apply(this,arguments);};
normalizeFilesPage();

/* Filter deleted files + enforce allowDownload in cards. */
const oldGetFiles=window.getCourseFilesForProfile;
window.renderCurrentFilesGrid=function(files,box){
  const active=(files||[]).filter(f=>f&&!f.deleted);
  if(!box)return;
  if(!active.length){box.innerHTML='<div class="files-empty-state"><i class="fas fa-folder-open"></i><strong>لا توجد ملفات بعد</strong><span>ابدأ برفع أول ملف للدورة.</span></div>';return;}
  box.innerHTML=active.map(f=>{const canDownload=f.allowDownload!==false||isAdmin;return `<article class="course-file-card">
    <div class="course-file-icon"><i class="fas ${fileIcon(f)}"></i></div><div class="course-file-name">${esc(f.name||'ملف')}</div><div class="course-file-meta">${esc(f.lessonTitle?'مرتبط بـ: '+f.lessonTitle:'ملف عام للدورة')}<br>${esc(fileSize(f.size))}<br>${f.allowDownload===false?'المشاهدة فقط':'متاح للتحميل'}</div>
    <div class="course-file-actions"><button class="primary" type="button" onclick='openCourseFileViewer(${JSON.stringify(f)})'><i class="fas fa-eye"></i> عرض</button>${canDownload?`<a href="${esc(f.url||'#')}" target="_blank" rel="noopener" download><i class="fas fa-download"></i> تحميل</a>`:''}${isAdmin?`<button type="button" class="danger" onclick="deleteCourseFile('${esc(f.id)}')"><i class="fas fa-trash"></i> حذف</button>`:''}</div>
  </article>`}).join('');
};

const oldPopulate=window.populateFileLessonSelect;
window.populateFileLessonSelect=async function(){return oldPopulate?.apply(this,arguments);};

/* Lesson upload button opens modal, pre-linked to the current lesson. */
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ananas-file-upload-lesson]');if(b){e.preventDefault();window.openCourseFileUploadModal(b.dataset.ananasFileUploadLesson||activeLessonId||'');}},true);

/* ---------------- PROFILE / DIRECTORY ---------------- */
function ensureProfilePageFinal(){
  let page=$('userProfilePage');
  if(!page){page=document.createElement('div');page.id='userProfilePage';document.body.appendChild(page);}
  page.innerHTML=`<div class="profile-page-inner final-profile-inner">
    <div class="profile-hero final-profile-hero">
      <div class="profile-avatar" id="profilePageAvatar">م</div>
      <div class="profile-main-copy"><div class="profile-name" id="profilePageName">مستخدم</div><div class="profile-email" id="profilePageEmail">—</div><div class="profile-privacy-badge" id="profilePrivacyBadge"></div></div>
      <div class="profile-close-wrap"><button type="button" class="ananas-secondary-btn" id="profilePageClose"><i class="fas fa-arrow-right"></i><span>العودة</span></button></div>
    </div>
    <div class="profile-toolbar" id="profileSelfToolbar" style="display:none"><button type="button" class="ananas-primary-btn" id="profileEditBtn"><i class="fas fa-user-pen"></i> تعديل الملف الشخصي</button><button type="button" class="ananas-secondary-btn" id="profileBackToMembers"><i class="fas fa-users"></i> الحسابات والطلاب</button></div>
    <div class="profile-stat-grid final-profile-stats"><div class="profile-stat"><b id="profileXP">0</b><span>نقاط الخبرة المحتسبة</span></div><div class="profile-stat"><b id="profileLessons">0</b><span>حصص مكتملة</span></div><div class="profile-stat"><b id="profileQuizzes">0</b><span>اختبارات مكتملة</span></div><div class="profile-stat"><b id="profileAssignments">0</b><span>أعمال مرفوعة</span></div></div>
    <div class="profile-sections final-profile-sections">
      <section class="profile-panel"><h3>البيانات الشخصية</h3><div class="profile-list" id="profileDataList"></div></section>
      <section class="profile-panel"><h3>إنجازات الحصص</h3><div class="profile-list" id="profileLessonsList"></div></section>
      <section class="profile-panel"><h3>نتائج الاختبارات</h3><div class="profile-list" id="profileQuizzesList"></div></section>
      <section class="profile-panel"><h3>سجل النشاط</h3><div class="profile-list" id="profileActivityList"></div></section>
    </div>
    <section class="profile-work-section final-profile-work"><div class="profile-section-head"><div><h3>معرض الأعمال</h3><p>الأعمال التي رفعها صاحب الحساب في الواجبات.</p></div></div><div class="profile-work-grid" id="profileWorksGrid"><div class="profile-empty">جاري التحميل...</div></div></section>
    <section class="profile-directory-section" id="profileDirectorySection"><div class="profile-section-head"><div><h3 id="profileDirectoryTitle">الطلاب والحسابات</h3><p id="profileDirectoryHint">يمكنك فتح الملفات الشخصية المسموح بعرضها.</p></div><div class="directory-count" id="profileDirectoryCount"></div></div><div class="profile-directory-grid" id="profileDirectoryGrid"><div class="profile-empty">جاري تحميل الحسابات...</div></div></section>
  </div>`;
  $('profilePageClose').onclick=closeProfilePageFinal;
  $('profileEditBtn').onclick=()=>window.__aaOpenSelfEdit?.();
  $('profileBackToMembers').onclick=()=>{$('profileDirectorySection')?.scrollIntoView({behavior:'smooth',block:'start'});};
  return page;
}
function closeProfilePageFinal(){const p=$('userProfilePage');if(p)p.classList.remove('active');document.querySelector('#coursesNavBtn')?.classList.add('active');}
async function loadDirectoryFinal(){
  const grid=$('profileDirectoryGrid'),count=$('profileDirectoryCount');if(!grid||!currentUser)return;
  grid.innerHTML='<div class="profile-empty">جاري تحميل الحسابات...</div>';
  try{
    const snap=await db.collection('users').get();
    const list=snap.docs.map(d=>({id:d.id,...(d.data()||{})})).filter(u=>isAdmin||u.id===currentUser.uid||u.profilePublic!==false).sort((a,b)=>String(a.displayName||a.name||'').localeCompare(String(b.displayName||b.name||''),'ar'));
    if(count)count.textContent=`${list.length} حساب`;
    if(!list.length){grid.innerHTML='<div class="profile-empty">لا توجد حسابات متاحة.</div>';return;}
    grid.innerHTML=list.map(u=>{const n=u.displayName||u.name||'مستخدم';const photo=u.photoURL||u.photoUrl||u.photo||'';return `<button type="button" class="profile-directory-card" onclick="openPublicProfileFinal('${esc(u.id)}')"><div class="profile-directory-avatar">${photo?`<img src="${esc(photo)}" alt="">`:esc(n.slice(0,1))}</div><div class="profile-directory-copy"><strong>${esc(n)}</strong><span>${u.id===currentUser.uid?'حسابي':(u.profilePublic===false?'خاص':'ملف عام')}</span></div><i class="fas fa-chevron-left"></i></button>`;}).join('');
  }catch(e){console.error(e);grid.innerHTML='<div class="profile-empty">تعذر تحميل الحسابات.</div>';}
}
async function openPublicProfileFinal(uid){
  if(!uid)return;if(uid===currentUser?.uid)return window.openUserProfilePage?.();
  const snap=await db.collection('users').doc(uid).get();if(!snap.exists)return showCustomAlert('غير متاح','الحساب غير موجود.');
  const p=snap.data()||{};if(p.profilePublic===false&&!isAdmin)return showCustomAlert('الملف خاص','صاحب الحساب أخفى ملفه الشخصي.');
  const page=ensureProfilePageFinal(), name=p.displayName||p.name||'مستخدم', photo=p.photoURL||p.photoUrl||p.photo||'';
  $('profilePageName').textContent=name;$('profilePageEmail').textContent=isAdmin||p.showEmailPublic?`${p.email||'—'}`:'ملف طالب';$('profilePageAvatar').innerHTML=photo?`<img src="${esc(photo)}" alt="${esc(name)}">`:esc(name.slice(0,1));$('profilePrivacyBadge').textContent=p.profilePublic===false?'الملف خاص':'الملف عام';
  $('profileSelfToolbar').style.display='none';
  const fields=[['الاسم',name],['رقم الهاتف',isAdmin||p.showPhonePublic?p.phone||'غير مضاف':'مخفي'],['النوع',p.gender==='female'?'أنثى':p.gender==='male'?'ذكر':'غير محدد'],['تاريخ التسجيل',fmtDate(p.createdAt)]];
  $('profileDataList').innerHTML=fields.map(x=>`<div class="profile-list-item"><strong>${esc(x[0])}</strong><span>${esc(x[1])}</span></div>`).join('');
  page.classList.add('active');document.querySelector('#coursesNavBtn')?.classList.remove('active');
  await renderProfileForUidFinal(uid,false);
}
async function renderProfileForUidFinal(uid,isSelf){
  const data=await getEffectiveProfileData(uid);
  $('profileXP').textContent=data.effectiveXP.toLocaleString('ar-SA');$('profileLessons').textContent=data.activeLessons.length;$('profileQuizzes').textContent=data.activeQuizzes.length;$('profileAssignments').textContent=data.assignmentWorks.length;
  $('profileLessonsList').innerHTML=data.activeLessons.length?data.activeLessons.slice().sort((a,b)=>String(b.completedAt?.seconds||0)-String(a.completedAt?.seconds||0)).slice(0,40).map(x=>`<div class="profile-list-item"><strong>${esc(x.titleAr||'حصة')}</strong><small>${esc(x.courseTitle)} · +${Number(x.xpEarned)||0} XP</small></div>`).join(''):'<div class="profile-empty">لا توجد حصص مكتملة حاليًا.</div>';
  $('profileQuizzesList').innerHTML=data.activeQuizzes.length?data.activeQuizzes.slice().sort((a,b)=>String(b.passedAt?.seconds||0)-String(a.passedAt?.seconds||0)).slice(0,40).map(x=>`<div class="profile-list-item"><strong>${esc(x.titleAr||'اختبار')}</strong><small>${Number(x.score)||0}% · +${Number(x.xpEarned)||0} XP</small></div>`).join(''):'<div class="profile-empty">لا توجد اختبارات مكتملة حاليًا.</div>';
  const activity=[...data.activeLessons.map(x=>({t:`أكمل الحصة: ${x.titleAr||'حصة'}`,d:fmtDate(x.completedAt)})),...data.activeQuizzes.map(x=>({t:`أكمل الاختبار: ${x.titleAr||'اختبار'} بنسبة ${Number(x.score)||0}%`,d:fmtDate(x.passedAt)})),...data.assignmentWorks.map(x=>({t:`رفع عملًا في: ${x.assignmentTitle}`,d:fmtDate(x.uploadedAt)}))].slice(0,50);
  $('profileActivityList').innerHTML=activity.length?activity.map(x=>`<div class="profile-list-item"><strong>${esc(x.t)}</strong><small>${esc(x.d)}</small></div>`).join(''):'<div class="profile-empty">لا يوجد نشاط حالي.</div>';
  const grid=$('profileWorksGrid');
  if(!data.assignmentWorks.length){grid.innerHTML='<div class="profile-empty">لا توجد أعمال منشورة في المعرض.</div>';}
  else grid.innerHTML=data.assignmentWorks.filter(x=>x.images.length).map(x=>`<article class="profile-work-card"><div class="profile-work-cover"><img src="${esc(x.images[0])}" alt=""></div><div class="profile-work-body"><div class="profile-work-title">${esc(x.assignmentTitle)}</div><div class="profile-work-meta">${esc(x.courseTitle)}<br>${x.approved?'✅ معتمد':'⏳ قيد المراجعة'}${x.images.length>1?` · ${x.images.length} صور`:''}</div><div class="profile-work-actions"><button class="primary wide" type="button" onclick="openAssignmentWorkViewer('${esc(x.courseId)}','${esc(x.assignmentId)}','${esc(x.workId)}')"><i class="fas fa-images"></i> عرض المعرض</button></div></div></article>`).join('');
}
window.openUserProfilePage=async function(){
  if(!currentUser)return;
  const page=ensureProfilePageFinal(),p=currentUserProfile||{},name=p.displayName||currentUser.displayName||'مستخدم',photo=p.photoURL||p.photoUrl||p.photo||'';
  $('profilePageName').textContent=name;$('profilePageEmail').textContent=p.email||currentUser.email||'—';$('profilePageAvatar').innerHTML=photo?`<img src="${esc(photo)}" alt="${esc(name)}">`:esc(name.slice(0,1));$('profilePrivacyBadge').textContent=p.profilePublic===false?'الملف مخفي عن الطلاب':'الملف ظاهر للطلاب';$('profileSelfToolbar').style.display='flex';
  $('profileDataList').innerHTML=[['الاسم',name],['البريد الإلكتروني',p.email||currentUser.email||'غير متوفر'],['رقم الهاتف',p.phone||'غير مضاف'],['الحالة',p.profilePublic===false?'خاص':'عام'],['تاريخ التسجيل',fmtDate(p.createdAt)]].map(x=>`<div class="profile-list-item"><strong>${esc(x[0])}</strong><span>${esc(x[1])}</span></div>`).join('');
  page.classList.add('active');document.querySelector('#coursesNavBtn')?.classList.remove('active');await renderProfileForUidFinal(currentUser.uid,true);await loadDirectoryFinal();
};

/* Account click always opens the page. */
const account=$('authToggleBtn');if(account&&!account.dataset.finalProfileClick){account.dataset.finalProfileClick='1';account.addEventListener('click',e=>{if(!currentUser)return;e.preventDefault();e.stopImmediatePropagation();window.openUserProfilePage();},true);}

/* ---------------- CHAT LOCK: PREMIUM + IMMEDIATE OPEN ---------------- */
function ensureChatLockModalFinal(){
 const m=$('chatLockModal');if(!m)return; if(m.dataset.finalized)return;m.dataset.finalized='1';m.innerHTML=`<button type="button" class="ananas-modal-close" id="chatFinalClose"><i class="fas fa-xmark"></i></button><div class="ananas-modal-heading"><div class="ananas-modal-heading-icon"><i class="fas fa-lock"></i></div><div><h3>إعدادات قفل الدردشة</h3><p>حدد متى يبدأ القفل ومتى يفتح تلقائيًا، أو اترك الفتح يدويًا للمشرف.</p></div></div><div class="ananas-form-grid"><label class="ananas-field"><span>بداية القفل</span><input id="chatLockStartInput" type="datetime-local"></label><label class="ananas-field"><span>نهاية القفل</span><input id="chatLockEndInput" type="datetime-local"></label></div><label class="ananas-toggle-row"><span><strong>فتح الدردشة تلقائيًا عند نهاية القفل</strong><small>إلغاء التحديد يجعل الفتح يدويًا من زر «فتح الدردشة».</small></span><input id="chatLockAutoExpire" type="checkbox"><i></i></label><label class="ananas-field"><span>سبب القفل <small>(اختياري)</small></span><textarea id="chatLockReasonInput" rows="4" placeholder="مثال: صيانة مؤقتة للدردشة"></textarea></label><div class="ananas-chat-note"><i class="fas fa-circle-info"></i><span>المشرف يستطيع إرسال الرسائل حتى أثناء القفل.</span></div><div class="ananas-modal-actions"><button type="button" class="ananas-secondary-btn" id="chatFinalCancel">إلغاء</button><button type="button" class="ananas-primary-btn" id="chatFinalSave"><i class="fas fa-lock"></i> حفظ القفل</button></div>`;
 $('chatFinalClose').onclick=()=>m.classList.remove('active');$('chatFinalCancel').onclick=()=>m.classList.remove('active');
 $('chatFinalSave').onclick=async()=>{if(!isAdmin||!activeCourseId)return;const start=$('chatLockStartInput').value,end=$('chatLockEndInput').value,auto=$('chatLockAutoExpire').checked,reason=$('chatLockReasonInput').value.trim()||'تم قفل الدردشة من قبل المشرف.';const s=start?parseRiyadhDateTime(start):new Date(),e=auto&&end?parseRiyadhDateTime(end):null;if(!s||isNaN(s.getTime())||(auto&&(!e||isNaN(e.getTime())||e<=s)))return showCustomAlert('خطأ','تحقق من أوقات بداية ونهاية القفل.');try{await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set({locked:true,startAt:firebase.firestore.Timestamp.fromDate(s),endAt:e?firebase.firestore.Timestamp.fromDate(e):null,reason,autoExpire:auto,timezone:'Asia/Riyadh',updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});currentChatLock={locked:true,startAt:firebase.firestore.Timestamp.fromDate(s),endAt:e?firebase.firestore.Timestamp.fromDate(e):null,reason,autoExpire:auto};window.applyChatLockNow?.();m.classList.remove('active');showCustomAlert('تم الحفظ','تم إعداد قفل الدردشة.');}catch(err){console.error(err);showCustomAlert('خطأ','تعذر حفظ إعدادات قفل الدردشة.');}};
}
function openChatLockFinal(){if(!isAdmin||!activeCourseId)return;ensureChatLockModalFinal();const now=new Date(),p=n=>String(n).padStart(2,'0');$('chatLockStartInput').value=`${now.getFullYear()}-${p(now.getMonth()+1)}-${p(now.getDate())}T${p(now.getHours())}:${p(now.getMinutes())}`;$('chatLockEndInput').value='';$('chatLockAutoExpire').checked=false;$('chatLockReasonInput').value='';$('chatLockModal').classList.add('active');}
window.openChatLockDialog=openChatLockFinal;
const unlockButtons=[$('chatUnlockBtn')].filter(Boolean);unlockButtons.forEach(btn=>{if(!btn.dataset.finalUnlock){btn.dataset.finalUnlock='1';btn.addEventListener('click',async e=>{e.preventDefault();e.stopImmediatePropagation();if(!isAdmin||!activeCourseId)return;try{await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set({locked:false,startAt:null,endAt:null,reason:'',autoExpire:false,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});currentChatLock={locked:false,startAt:null,endAt:null,reason:'',autoExpire:false};window.applyChatLockNow?.();showCustomAlert('تم الفتح','الدردشة مفتوحة الآن ويمكن للطلاب المشاركة.');}catch(err){console.error(err);showCustomAlert('خطأ','تعذر فتح الدردشة.');}},true);}});
const lockButton=$('chatLockBtn');if(lockButton&&!lockButton.dataset.finalLock){lockButton.dataset.finalLock='1';lockButton.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();openChatLockFinal();},true);}

/* Live timer for scheduled chat start/end. */
if(!window.__chatScheduleTicker){window.__chatScheduleTicker=setInterval(async()=>{if(!activeCourseId)return;try{const snap=await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').get();if(!snap.exists)return;const d=snap.data()||{},now=Date.now(),s=d.startAt?.toDate?d.startAt.toDate().getTime():Number(d.startAt||0),e=d.endAt?.toDate?d.endAt.toDate().getTime():Number(d.endAt||0);let locked=!!d.locked;if(locked&&s&&now<s)locked=false;if(locked&&e&&now>=e&&d.autoExpire!==false){await snap.ref.set({locked:false,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});locked=false;}if(currentChatLock?.locked!==locked||currentChatLock?.startAt?.toMillis?.()!==d.startAt?.toMillis?.()||currentChatLock?.endAt?.toMillis?.()!==d.endAt?.toMillis?.()){currentChatLock={...d,locked};window.applyChatLockNow?.();}}catch(e){}},15000);}
ensureChatLockModalFinal();

})();



/* ---- FINAL CONSOLIDATION: file visibility/download rules + lesson file action ---- */
(function(){
'use strict';
const $=id=>document.getElementById(id), esc=window.escapeHtml||((v)=>String(v??''));
function fileAllowedForViewer(f){return !!f && !f.deleted;}
window.openCourseFileViewer=function(f){
  if(currentCoursePage==='lessonPlayer'){try{window.pauseLessonForInternalNavigation?.();}catch(_e){}}
  if(!fileAllowedForViewer(f))return showCustomAlert('غير متاح','هذا الملف لم يعد متاحًا.');
  let ov=$('fileViewerOverlay');
  if(!ov){ov=document.createElement('div');ov.id='fileViewerOverlay';ov.className='file-viewer-overlay';ov.innerHTML='<div class="file-viewer-box"><div class="file-viewer-head"><strong id="fileViewerTitle"></strong><div style="display:flex;gap:8px"><a id="fileViewerDownload" class="ananas-primary-btn" target="_blank" rel="noopener"><i class="fas fa-download"></i> تحميل</a><button id="fileViewerClose" type="button" class="ananas-secondary-btn">إغلاق</button></div></div><div id="fileViewerContent" class="file-viewer-content"></div></div>';document.body.appendChild(ov);$('fileViewerClose').onclick=()=>ov.classList.remove('active');ov.addEventListener('click',e=>{if(e.target===ov)ov.classList.remove('active')});}
  $('fileViewerTitle').textContent=f.name||'ملف';
  const canDownload=f.allowDownload!==false||isAdmin;
  const dl=$('fileViewerDownload');dl.style.display=canDownload?'inline-flex':'none';dl.href=f.url||'#';
  const c=$('fileViewerContent');
  const t=String(f.mime||'').toLowerCase(), n=String(f.name||'').toLowerCase();
  if(t.startsWith('image/')||/\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(n))c.innerHTML=`<img src="${esc(f.url)}" alt="${esc(f.name||'')}" style="max-width:100%;max-height:100%;object-fit:contain">`;
  else if(t.includes('pdf')||/\.pdf$/i.test(n))c.innerHTML=`<iframe src="${esc(f.url)}#toolbar=${canDownload?1:0}" style="width:100%;height:100%;border:0;background:#fff"></iframe>`;
  else c.innerHTML=`<div style="text-align:center;color:#fff;padding:40px"><i class="fas ${fileIcon(f)}" style="font-size:4rem"></i><h3>${esc(f.name||'ملف')}</h3><p style="opacity:.75">يمكنك فتح الملف من الرابط المتاح${canDownload?' وتحميله.':'.'}</p><a class="ananas-primary-btn" target="_blank" rel="noopener" href="${esc(f.url)}"><i class="fas fa-external-link-alt"></i> فتح الملف</a></div>`;
  ov.classList.add('active');
};
window.loadCourseFilesPage=async function(){
  const box=$('courseFilesPageGrid');if(!box||!activeCourseId)return;box.innerHTML='<div style="grid-column:1/-1;padding:50px;text-align:center;color:var(--text-muted)">جاري تحميل الملفات...</div>';
  try{
    const snap=await db.collection('courses').doc(activeCourseId).collection('files').get();
    const files=snap.docs.map(d=>({id:d.id,...(d.data()||{})})).filter(fileAllowedForViewer);
    if(!files.length){box.innerHTML='<div class="files-empty-state"><i class="fas fa-folder-open"></i><strong>لا توجد ملفات بعد</strong><span>ابدأ برفع أول ملف للدورة.</span></div>';return;}
    box.innerHTML=files.map(f=>{const canDownload=f.allowDownload!==false||isAdmin;return `<article class="course-file-card" data-file-id="${esc(f.id)}"><div class="course-file-icon"><i class="fas ${fileIcon(f)}"></i></div><div class="course-file-name">${esc(f.name||'ملف بدون اسم')}</div><div class="course-file-meta">${esc(f.lessonTitle?'مرتبط بـ: '+f.lessonTitle:'ملف عام للدورة')}<br>${esc(fileSize(f.size))}<br>${f.allowDownload===false?'المشاهدة فقط':'متاح للتحميل'}${f.uploadedAt?`<br>أضيف ${esc(fmtDate(f.uploadedAt))}`:''}</div><div class="course-file-actions"><button class="primary" type="button" onclick='openCourseFileViewer(${JSON.stringify(f)})'><i class="fas fa-eye"></i> عرض</button>${canDownload?`<a href="${esc(f.url||'#')}" target="_blank" rel="noopener" download><i class="fas fa-download"></i> تحميل</a>`:''}${isAdmin?`<button type="button" class="danger" onclick="deleteCourseFile('${esc(f.id)}')"><i class="fas fa-trash"></i> حذف</button>`:''}</div></article>`}).join('');
  }catch(e){console.error(e);box.innerHTML='<div class="files-empty-state"><i class="fas fa-triangle-exclamation"></i><strong>تعذر تحميل الملفات</strong></div>';}
};

/* Replace only the file-related action buttons beneath a lesson. */
const baseRender=window.renderLessonRelatedActions;
if(baseRender&&!window.__lessonFileActionFinal){window.__lessonFileActionFinal=true;window.renderLessonRelatedActions=async function(courseId,lessonId){await baseRender.apply(this,arguments);const area=$('lessonRelatedActions');if(!area)return;area.querySelectorAll('[data-ananas-file-action],.ananas-generated-file-action').forEach(x=>x.remove());try{const snap=await db.collection('courses').doc(courseId).collection('files').get();const files=snap.docs.map(d=>({id:d.id,...(d.data()||{})})).filter(x=>!x.deleted&&String(x.lessonId||'')===String(lessonId));const view=document.createElement('button');view.type='button';view.className='related-action ananas-generated-file-action';view.dataset.ananasFileAction='1';view.innerHTML=`<i class="fas fa-folder-open"></i> ملفات الحصة${files.length?` (${files.length})`:''}`;view.onclick=()=>{window.switchCoursePage?.('files');setTimeout(()=>{const box=$('courseFilesPageGrid');if(box){box.innerHTML='';const list=files; if(!list.length)box.innerHTML='<div class="files-empty-state"><i class="fas fa-folder-open"></i><strong>لا توجد ملفات مرتبطة بهذه الحصة</strong></div>';else box.innerHTML=list.map(f=>`<article class="course-file-card"><div class="course-file-icon"><i class="fas ${fileIcon(f)}"></i></div><div class="course-file-name">${esc(f.name||'ملف')}</div><div class="course-file-meta">مرتبط بـ: ${esc(f.lessonTitle||'الحصة')}<br>${esc(fileSize(f.size))}</div><div class="course-file-actions"><button class="primary" type="button" onclick='openCourseFileViewer(${JSON.stringify(f)})'><i class="fas fa-eye"></i> عرض</button>${f.allowDownload!==false||isAdmin?`<a href="${esc(f.url)}" target="_blank" rel="noopener" download><i class="fas fa-download"></i> تحميل</a>`:''}</div></article>`).join('');}},80);};area.appendChild(view);if(isAdmin){const up=document.createElement('button');up.type='button';up.className='related-action ananas-generated-file-action';up.dataset.ananasFileUploadLesson=lessonId;up.innerHTML='<i class="fas fa-cloud-arrow-up"></i> رفع ملف للحصة';area.appendChild(up);}}catch(e){console.warn(e);}};}

/* Include course file uploads in activity feeds, while still excluding deleted files. */
const oldGetEffective=window.getEffectiveProfileData;
if(typeof oldGetEffective==='function')window.getEffectiveProfileData=oldGetEffective;
})();



/* ---- FINAL UX / ACTIVITY ENRICHMENT ---- */
(function(){
'use strict';
const $=id=>document.getElementById(id), esc=window.escapeHtml||((v)=>String(v??''));
const oldOpenProfile=window.openUserProfilePage;
if(oldOpenProfile&&!window.__profileActivityEnriched){window.__profileActivityEnriched=true;window.openUserProfilePage=async function(){await oldOpenProfile.apply(this,arguments);if(!window.currentUser&&!currentUser)return;try{const uid=currentUser.uid;const cat=await getActiveCatalog();const acts=[];for(const [courseId,c] of cat.courses.entries?[]:[]){void courseId;void c;}for(const c of cat.courses){const fs=await db.collection('courses').doc(c.id).collection('files').where('uploadedBy','==',uid).get();fs.forEach(d=>{const f=d.data()||{};if(f.deleted===true)return;acts.push({t:`رفع ملف: ${f.name||'ملف'}`,d:fmtDate(f.uploadedAt)});});}const a=$('profileActivityList');if(a){const base=[...a.querySelectorAll('.profile-list-item')].map(x=>x.outerHTML);const fileItems=acts.slice(0,20).map(x=>`<div class="profile-list-item"><strong>${esc(x.t)}</strong><small>${esc(x.d)}</small></div>`);if(fileItems.length)a.innerHTML=fileItems.join('')+base.join('');}}catch(e){console.warn('profile activity enrichment',e);}};}
})();
