(function(){
'use strict';
const $id=id=>document.getElementById(id);
const esc=(window.escapeHtml||((v)=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))));
const dateAr=v=>{try{const d=v?.toDate?v.toDate():new Date(v||0);return d&&!isNaN(d)?d.toLocaleDateString('ar-SA',{year:'numeric',month:'long',day:'numeric'}):'—';}catch(_){return '—';}};
const rowList=(items,empty)=>items.length?items.join(''):`<div class="aa-profile-empty">${esc(empty)}</div>`;

async function renderAuthoritativeProfile(uid,isSelf){
  const page=$id('aaRebuiltProfilePage')||window.__ensureRebuiltProfilePage?.();if(!page||!uid)return;
  const requested=String(uid),previous=String(window.profileState?.uid||'');
  const keepVisible=page.classList.contains('active')&&previous===requested;
  window.__aaShowProfileDataSkeleton?.();
  if(!keepVisible){page.classList.add('active');document.body.classList.add('aa-profile-open');}
  try{
    const [userSnap,live]=await Promise.all([
      db.collection('users').doc(uid).get(),
      window.__authoritativeLiveProfile(uid)
    ]);
    if(!userSnap.exists){showCustomAlert?.('غير متاح','الحساب غير موجود.');return;}
    const u=userSnap.data()||{};
    const name=u.displayName||u.name||u.fullName||(isSelf?currentUser?.displayName:'')||'مستخدم';
    const photo=u.photoURL||u.photoUrl||u.photo||u.avatarUrl||(isSelf?currentUser?.photoURL:'')||'';
    const email=u.email||(isSelf?currentUser?.email:'')||'—';
    const phone=u.phone||u.phoneNumber||u.whatsapp||'غير مضاف';
    const gender=u.gender??u.sex??'';
    const isPublic=u.profilePublic!==undefined?u.profilePublic:(u.isPublic!==undefined?u.isPublic:true);
    const privateProfile=isPublic===false&&!isSelf&&!isAdmin;

    /* Build the complete final DOM state in memory first, then reveal it once. */
    const avatarHtml=photo?`<img src="${esc(photo)}" alt="">`:esc(name.slice(0,1));
    const dataHtml=`<div class="aa-profile-row"><strong>الاسم</strong><span>${esc(name)}</span></div>`+
      `<div class="aa-profile-row"><strong>البريد الإلكتروني</strong><span>${esc(privateProfile?'حساب خاص':email)}</span></div>`+
      (!privateProfile?`<div class="aa-profile-row"><strong>رقم الهاتف</strong><span>${esc(phone)}</span></div><div class="aa-profile-row"><strong>الجنس</strong><span>${esc(gender==='female'?'أنثى':gender==='male'?'ذكر':'غير محدد')}</span></div><div class="aa-profile-row"><strong>الحالة</strong><span>${isPublic===false?'خاص':'عام'}</span></div><div class="aa-profile-row"><strong>تاريخ التسجيل</strong><span>${esc(dateAr(u.createdAt||u.created_at||u.joinedAt))}</span></div>`:'');

    let coursesHtml='',lessonsHtml='',quizzesHtml='',activityHtml='',galleryHtml='';
    if(privateProfile){
      const privateHtml='<div class="aa-profile-private"><i class="fas fa-lock"></i><strong>الحساب خاص</strong><span>صاحب الحساب أخفى تفاصيل ملفه.</span></div>';
      coursesHtml=lessonsHtml=quizzesHtml=activityHtml=galleryHtml=privateHtml;
    }else{
      coursesHtml=rowList(live.courses.map(c=>{
        const courseName=esc(c.titleAr||c.title||'دورة');
        if(c.isAdminEnrollment){
          return `<div class="aa-profile-row"><div><strong>${courseName}</strong><small>متاحة للمشرف — لا يوجد تاريخ بداية أو نهاية للاشتراك</small></div><i class="fas fa-user-shield" style="color:#6c5ce7"></i></div>`;
        }
        const start=esc(dateAr(c.enrolledAt));
        const end=c.codeEndAt?esc(dateAr(c.codeEndAt)):'بدون تاريخ نهاية';
        return `<div class="aa-profile-row"><div><strong>${courseName}</strong><small>تاريخ الاشتراك: ${start} · نهاية الكود: ${end}</small></div><i class="fas fa-circle-check" style="color:#22c55e"></i></div>`;
      }),'لا توجد دورات مشتركة حاليًا.');
      lessonsHtml=rowList(live.lessons.slice().sort((a,b)=>new Date(b.completedAt||0)-new Date(a.completedAt||0)).map(x=>`<div class="aa-profile-row"><div><strong>${esc(x.title)}</strong><small>${esc(x.courseTitle)} · +${Number(x.xpEarned||0)} XP · ${esc(dateAr(x.completedAt))}</small></div></div>`),'لا توجد حصص مكتملة حاليًا.');
      quizzesHtml=rowList(live.quizzes.slice().sort((a,b)=>new Date(b.passedAt||0)-new Date(a.passedAt||0)).map(x=>`<div class="aa-profile-row"><div><strong>${esc(x.title)}</strong><small>${Number(x.score||0)}% · +${Number(x.xpEarned||0)} XP · ${esc(dateAr(x.passedAt))}</small></div></div>`),'لا توجد اختبارات مكتملة حاليًا.');
      const activities=[...live.lessons.map(x=>({t:`أكمل الحصة: ${x.title}`,d:x.completedAt})),...live.quizzes.map(x=>({t:`أكمل الاختبار: ${x.title}`,d:x.passedAt})),...live.assignmentWorks.map(x=>({t:`رفع عملًا في: ${x.assignmentTitle}`,d:x.uploadedAt})),...live.portfolio.map(x=>({t:`أضاف عملًا للمعرض: ${x.title||'عمل'}`,d:x.createdAt||x.uploadedAt}))].sort((a,b)=>new Date(b.d?.toDate?b.d.toDate():b.d||0)-new Date(a.d?.toDate?a.d.toDate():a.d||0));
      activityHtml=rowList(activities.slice(0,100).map(x=>`<div class="aa-profile-row"><strong>${esc(x.t)}</strong><small>${esc(dateAr(x.d))}</small></div>`),'لا يوجد نشاط حالي.');
      const cards=[...live.portfolio.map(x=>({kind:'portfolio',...x})),...live.assignmentWorks.filter(x=>x.approved).map(x=>({kind:'assignment',...x}))];
      galleryHtml=rowList(cards.map(x=>{const imgs=Array.isArray(x.images)?x.images.filter(Boolean):(x.imageUrl?[x.imageUrl]:[]),img=imgs[0]||'';if(x.kind==='assignment')return `<article class="aa-profile-work"><div class="aa-profile-cover">${img?`<img src="${esc(img)}" alt="">`:'<i class="fas fa-images"></i>'}</div><div class="aa-profile-work-body"><strong>${esc(x.assignmentTitle||x.title||'واجب')}</strong><small>${esc(x.courseTitle||'')}<br>${x.approved?'✅ معتمد':'⏳ قيد المراجعة'}${imgs.length>1?` · ${imgs.length} صور`:''}</small><button type="button" class="aa-profile-view-work" data-course="${esc(x.courseId||'')}" data-assignment="${esc(x.assignmentId||'')}" data-work="${esc(x.workId||x.id||'')}"><i class="fas fa-eye"></i> عرض العمل</button></div></article>`;return `<article class="aa-profile-work"><div class="aa-profile-cover">${img?`<img src="${esc(img)}" alt="">`:'<i class="fas fa-images"></i>'}</div><div class="aa-profile-work-body"><strong>${esc(x.title||'عمل')}</strong><small>${esc(x.type||'عمل شخصي')}${x.description?`<br>${esc(x.description)}`:''}${imgs.length>1?`<br>${imgs.length} صور`:''}</small></div></article>`;}),'لا توجد أعمال منشورة حاليًا.');
    }

    $id('aaProfileAvatar').innerHTML=avatarHtml;
    $id('aaProfileName').textContent=name;
    $id('aaProfileEmail').textContent=privateProfile?'حساب خاص':email;
    const profileBadge=$id('aaProfileBadge');if(profileBadge){const profileIsPrivate=isPublic===false;profileBadge.className='aa-profile-badge '+(profileIsPrivate?'is-private':'is-public');profileBadge.innerHTML=profileIsPrivate?'<i class="fas fa-lock"></i> حساب خاص':'<i class="fas fa-eye"></i> حساب عام';}
    $id('aaProfileEdit').style.display=isSelf?'inline-flex':'none';
    $id('aaProfileAddWork').style.display=isSelf?'inline-flex':'none';
    $id('aaProfileLogout').style.display=isSelf?'inline-flex':'none';
    if(isSelf){$id('aaProfileLogout').disabled=false;$id('aaProfileLogout').removeAttribute('aria-busy');}
    $id('aaProfileXP').textContent=privateProfile?'—':Number(live.xp||0).toLocaleString('ar-SA');
    $id('aaProfileLessons').textContent=privateProfile?'—':live.lessons.length;
    $id('aaProfileQuizzes').textContent=privateProfile?'—':live.quizzes.length;
    $id('aaProfileWorks').textContent=privateProfile?'—':live.portfolio.length+live.assignmentWorks.filter(x=>x.approved).length;
    $id('aaProfileData').innerHTML=dataHtml;
    $id('aaProfileCourses').innerHTML=coursesHtml;
    $id('aaProfileLessonList').innerHTML=lessonsHtml;
    $id('aaProfileQuizList').innerHTML=quizzesHtml;
    $id('aaProfileActivity').innerHTML=activityHtml;
    $id('aaProfileGallery').innerHTML=galleryHtml;
    $id('aaProfileGallery').querySelectorAll('.aa-profile-view-work').forEach(btn=>btn.onclick=()=>window.openAssignmentWorkViewer?.(btn.dataset.course,btn.dataset.assignment,btn.dataset.work));

    window.profileState={...(window.profileState||{}),uid:requested,isSelf,source:window.profileState?.source||{kind:isSelf?'self':'public'},returnPoint:window.profileState?.returnPoint||null,busy:false};
    page.classList.add('active');document.body.classList.add('aa-profile-open');
    if(isSelf&&typeof window.__refreshAssignmentSubmitterButtons==='function')window.__refreshAssignmentSubmitterButtons(document).catch(()=>{});
    window.__aaHideProfileDataSkeleton?.();
    if(isAdmin&&typeof window.loadDirectory==='function')setTimeout(()=>window.loadDirectory().catch?.(()=>{}),0);
  }catch(err){
    console.error('authoritative profile render',err);
    /* Do not overwrite the page with stale/partial values. */
    window.__aaHideProfileDataSkeleton?.();
    if(!keepVisible){
      $id('aaProfileData').innerHTML='<div class="aa-profile-empty">تعذر تحميل البيانات حاليًا.</div>';
      page.classList.add('active');document.body.classList.add('aa-profile-open');
    }
    showCustomAlert?.('خطأ','تعذر تحميل بيانات الملف الشخصي بالكامل.');
  }
}

window.aaOpenProfile=async function(uid,opts={}){
  if(!currentUser||!uid){triggerAuth?.();return;}
  const isSelf=String(uid)===String(currentUser.uid);
  if(isAdmin && !isSelf) window.__aaViewedProfileUid=String(uid);
  const kind=opts.kind||(isSelf?'self':'link');
  const returnPoint=kind==='admin-directory'?null:(opts.returnPoint??window.profileReturnPoint?.()??null);
  window.profileState={uid:String(uid),isSelf,source:{kind},returnPoint,busy:false};
  window.__ensureRebuiltProfilePage?.();
  return window.__authoritativeProfileRender(String(uid),isSelf);
};
window.__authoritativeProfileRender=renderAuthoritativeProfile;
window.__renderAuthoritativeProfile=renderAuthoritativeProfile;
window.openUserProfilePage=()=>currentUser&&window.aaOpenProfile(currentUser.uid,{kind:'self'});
window.openPublicProfileFinal=(uid)=>uid&&window.aaOpenProfile(uid,{kind:uid===currentUser?.uid?'self':'public',returnPoint:typeof window.profileReturnPoint==='function'?window.profileReturnPoint():null});
window.viewProfileByUserId=window.openPublicProfileFinal;
window.openStudentProfile=window.openPublicProfileFinal;
window.openAnanasV10Profile=window.openPublicProfileFinal;
window.openChatProfileV13=(uid)=>window.aaOpenProfile(uid,{kind:'chat',returnPoint:typeof window.profileReturnPoint==='function'?window.profileReturnPoint():null});
window.openChatProfileV12=window.openChatProfileV13;

const account=$id('authToggleBtn');
if(account){account.addEventListener('click',e=>{if(!currentUser)return;e.preventDefault();e.stopImmediatePropagation();window.aaOpenProfile(currentUser.uid,{kind:'self'});},true);}
})();
