(function(){
'use strict';
const q=(id)=>document.getElementById(id);
const num=(v)=>{const n=Number(v);return Number.isFinite(n)?n:0;};
const esc2=(window.escapeHtml||((v)=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))));

/*
 * مصدر الحقيقة للإحصائيات:
 * - الحصص: completion ledger + الحصة موجودة حاليًا في courses/{course}/lessons.
 * - الاختبارات: completion ledger + الاختبار موجود حاليًا في courses/{course}/quizzes.
 * - الأعمال: submissions موجودة حاليًا داخل assignments الحالية، بالإضافة إلى portfolioWorks الحالية.
 * - XP: لا نقرأ userStats.xp الإجمالي نهائيًا؛ نحسب فقط من العناصر الحالية التي ما زال لها وجود.
 */
async function authoritativeLiveProfile(uid){
  const out={xp:0,lessons:[],quizzes:[],assignmentWorks:[],portfolio:[],courses:[],availableQuizzes:0};
  const emptySnap={docs:[],empty:true};
  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
  const isLiveDoc=d=>d && d.data?.().deleted!==true;

  /* Initial top-level reads stay parallel. */
  const [coursesSnap,completedLessons,completedQuizzes,completedAssignments,enrolled,portfolioSnap]=await Promise.all([
    db.collection('courses').get().catch(()=>emptySnap),
    db.collection('users').doc(uid).collection('completedLessons').get().catch(()=>emptySnap),
    db.collection('userStats').doc(uid).collection('completedQuizzes').get().catch(()=>emptySnap),
    db.collection('userStats').doc(uid).collection('completedAssignments').get().catch(()=>emptySnap),
    db.collection('users').doc(uid).collection('enrolledCourses').get().catch(()=>emptySnap),
    db.collection('users').doc(uid).collection('portfolioWorks').get().catch(()=>emptySnap)
  ]);

  const liveCourseDocs=coursesSnap.docs.filter(isLiveDoc);
  const courseMap=new Map(liveCourseDocs.map(d=>[d.id,d]));
  const completedLessonMap=new Map(completedLessons.docs.map(d=>[d.id,{id:d.id,...(d.data()||{})}]));
  const completedQuizMap=new Map(completedQuizzes.docs.map(d=>[d.id,{id:d.id,...(d.data()||{})}]));
  const completedAssignmentMap=new Map(completedAssignments.docs.map(d=>[d.id,{id:d.id,...(d.data()||{})}]));
  const enrolledCourseIds=new Set((enrolled.docs||[]).filter(d=>{const e=d.data?.()||{};return e.enrollmentActive!==false&&e.active!==false;}).map(d=>String(d.id)));

  /* Fan out every course's lessons/quizzes/assignments in parallel instead of waiting
     for each course before starting the next one. This removes the N-course waterfall. */
  const coursePayloads=await Promise.all(liveCourseDocs.map(async courseDoc=>{
    const [lessonSnap,quizSnap,assignmentSnap]=await Promise.all([
      window.__aaGetCourseCollectionSnapshot?.(courseDoc.id,'lessons') || courseDoc.ref.collection('lessons').get().catch(()=>emptySnap),
      window.__aaGetCourseCollectionSnapshot?.(courseDoc.id,'quizzes') || courseDoc.ref.collection('quizzes').get().catch(()=>emptySnap),
      window.__aaGetCourseCollectionSnapshot?.(courseDoc.id,'assignments') || courseDoc.ref.collection('assignments').get().catch(()=>emptySnap)
    ]);
    return {courseDoc,lessonSnap:lessonSnap||emptySnap,quizSnap:quizSnap||emptySnap,assignmentSnap:assignmentSnap||emptySnap};
  }));

  for(const payload of coursePayloads){
    const {courseDoc,lessonSnap,quizSnap,assignmentSnap}=payload;
    const course={id:courseDoc.id,...(courseDoc.data()||{})};
    const courseTitle=course.titleAr||course.title||'دورة';
    const liveLessonDocs=lessonSnap.docs.filter(isLiveDoc);
    const liveQuizDocs=quizSnap.docs.filter(isLiveDoc);
    const liveAssignmentDocs=assignmentSnap.docs.filter(isLiveDoc);
    out.availableQuizzes+=liveQuizDocs.length;
    const lessonMap=new Map(liveLessonDocs.map(d=>[d.id,d]));
    const quizMap=new Map(liveQuizDocs.map(d=>[d.id,d]));

    for(const [lessonId,completion] of completedLessonMap){
      const doc=lessonMap.get(lessonId); if(!doc)continue;
      const lesson={id:doc.id,...(doc.data()||{})};
      const earned=completion.xpEarned!==undefined?num(completion.xpEarned):num(lesson.xpReward);
      out.lessons.push({id:lessonId,courseId:course.id,courseTitle,title:lesson.titleAr||lesson.title||'حصة',completedAt:completion.completedAt||completion.completed_at,xpEarned:earned});
      out.xp+=earned;
    }

    for(const [quizId,completion] of completedQuizMap){
      if(!enrolledCourseIds.has(String(course.id))) continue;
      const doc=quizMap.get(quizId); if(!doc)continue;
      const quiz={id:doc.id,...(doc.data()||{})};
      const calculated=Array.isArray(quiz.questions)?quiz.questions.reduce((sum,q)=>sum+num(q?.xpReward),0):num(quiz.xpReward);
      const earned=completion.xpEarned!==undefined?num(completion.xpEarned):calculated;
      out.quizzes.push({id:quizId,courseId:course.id,courseTitle,title:quiz.titleAr||quiz.title||'اختبار',passedAt:completion.passedAt||completion.completedAt||completion.completed_at,score:num(completion.score),xpEarned:earned});
      out.xp+=earned;
    }

    for(const assignmentDoc of liveAssignmentDocs){
      const a=assignmentDoc.data()||{};
      const submissions=(Array.isArray(a.submissions)?a.submissions:[]).filter(s=>s&&s.deleted!==true&&s.userId===uid);
      let awarded=false;
      for(let i=0;i<submissions.length;i++){
        const sub=submissions[i];
        const images=Array.isArray(sub.images)&&sub.images.length?sub.images.filter(Boolean):(sub.imageUrl?[sub.imageUrl]:Array.isArray(sub.imageUrls)?sub.imageUrls.filter(Boolean):[]);
        const workId=String(sub.workId||sub.id||`legacy_${assignmentDoc.id}_${i}`);
        out.assignmentWorks.push({id:workId,workId,assignmentId:assignmentDoc.id,courseId:course.id,title:a.titleAr||a.title||'واجب',assignmentTitle:a.titleAr||a.title||'واجب',courseTitle,approved:!!sub.approved,xpGranted:!!sub.xpGranted,images,uploadedAt:sub.uploadedAt,userId:uid,userName:sub.userName||'',userPhoto:sub.userPhoto||''});
        if(!awarded&&sub.approved&&sub.xpGranted){
          if(!completedAssignmentMap.has(assignmentDoc.id))out.xp+=num(a.xpReward);
          awarded=true;
        }
      }
      const ledger=completedAssignmentMap.get(assignmentDoc.id);
      if(ledger){
        const ledgerXp=ledger.xpEarned!==undefined?num(ledger.xpEarned):num(a.xpReward);
        if(ledgerXp>0)out.xp+=ledgerXp;
      }
    }
  }

  out.portfolio=portfolioSnap.docs.map(d=>({id:d.id,...(d.data()||{})})).filter(x=>x.deleted!==true);

  /* Active subscriptions: perform code checks in parallel per enrollment. */
  const activeCourseRows=[];
  const isAdminSelf=!!(isAdmin&&currentUser?.uid&&String(currentUser.uid)===String(uid));
  if(isAdminSelf){
    for(const courseDoc of liveCourseDocs){
      const c=courseDoc.data()||{};
      activeCourseRows.push({id:courseDoc.id,titleAr:c.titleAr||c.title||'دورة',title:c.titleAr||c.title||'دورة',isAdminEnrollment:true,enrolledAt:null,codeEndAt:null});
    }
  }else{
    const enrollmentResults=await Promise.all(enrolled.docs.map(async d=>{
      const e=d.data()||{};
      if(e.enrollmentActive===false||e.active===false)return null;
      const courseDoc=courseMap.get(d.id); if(!courseDoc)return null;
      let codeId=String(e.codeId||'');
      if(!codeId&&e.codeUsed){
        const legacy=await courseDoc.ref.collection('codes').where('code','==',String(e.codeUsed)).limit(1).get().catch(()=>null);
        if(legacy&&!legacy.empty)codeId=legacy.docs[0].id; else return null;
      }
      let codeEndAt=null;
      if(codeId){
        const codeSnap=await courseDoc.ref.collection('codes').doc(codeId).get().catch(()=>null);
        if(!codeSnap?.exists)return null;
        const c=codeSnap.data()||{},now=Date.now();
        const endDate=c.endTime?.toDate?c.endTime.toDate():(c.endTime?new Date(c.endTime):null);
        const end=Number.isFinite(endDate?.getTime?.())?endDate.getTime():0;
        const until=c.suspendedUntil?.toDate?c.suspendedUntil.toDate().getTime():new Date(c.suspendedUntil||0).getTime();
        if(end>0)codeEndAt=endDate;
        if(end>0&&end<=now)return null;
        if(c.disabled===true)return null;
        if(c.suspendedUntil && Number.isFinite(until) && until>now)return null;
        if(c.suspendedUntil && Number.isFinite(until) && until<=now){}
      }
      const courseData=courseDoc.data()||{};
      return {id:d.id,...e,titleAr:courseData.titleAr||courseData.title||'دورة',title:courseData.titleAr||courseData.title||'دورة',codeEndAt};
    }));
    enrollmentResults.filter(Boolean).forEach(row=>activeCourseRows.push(row));
  }
  out.courses=activeCourseRows;
  return out;
}

window.__authoritativeLiveProfile=authoritativeLiveProfile;

/* Assignment work identity: always read the CURRENT users/{uid} profile, not stale submission name/photo. */
window.__refreshAssignmentSubmitterButtons=async function(root){
  const scope=root||document;
  const buttons=[...scope.querySelectorAll('.assignment-submitter[data-profile-uid]')];
  const ids=[...new Set(buttons.map(b=>b.dataset.profileUid).filter(Boolean))];
  if(!ids.length)return;
  const cache=window.__assignmentSubmitterLiveCache=window.__assignmentSubmitterLiveCache||{};
  await Promise.all(ids.map(async uid=>{
    if(cache[uid])return;
    try{
      const s=await db.collection('users').doc(uid).get();
      const p=s.exists?(s.data()||{}):{};
      cache[uid]={name:p.displayName||p.name||'مستخدم',photo:p.photoURL||p.photoUrl||p.photo||''};
    }catch(e){cache[uid]={name:'مستخدم',photo:''};}
  }));
  buttons.forEach(btn=>{
    const p=cache[btn.dataset.profileUid]||{};
    const avatar=btn.querySelector('.assignment-submitter-avatar');
    const name=btn.querySelector('.assignment-submitter-name');
    if(name)name.textContent=p.name||'مستخدم';
    if(avatar)avatar.innerHTML=p.photo?`<img src="${esc2(p.photo)}" alt="">`:'<i class="fas fa-user"></i>';
    btn.title=`فتح ملف ${p.name||'المستخدم'}`;
    btn.setAttribute('aria-label',`فتح ملف ${p.name||'المستخدم'}`);
  });
};

/* Every work's name + photo is an actual profile button, and its return point is the exact assignment page. */
document.addEventListener('click',async function(e){
  const btn=e.target.closest?.('.assignment-submitter[data-profile-uid]');
  if(!btn)return;
  const uid=btn.dataset.profileUid;
  if(!uid)return;
  e.preventDefault();e.stopImmediatePropagation();
  const assignmentRoot=btn.closest('.assignment-work-card');
  const assignmentDetail=document.getElementById('courseAssignmentDetailPage');
  const courseId=window.activeCourseId||activeCourseId||assignmentRoot?.closest('[data-course-id]')?.dataset.courseId||null;
  const assignmentId=window.activeAssignmentDetailId||assignmentDetail?.dataset.assignmentId||null;
  const returnPoint={type:'assignment-detail',courseId,assignmentId};
  if(typeof window.aaOpenProfile==='function') await window.aaOpenProfile(uid,{kind:'assignment-submitter',returnPoint});
  else window.viewProfileByUserId?.(uid);
},true);

/* When the assignment page is rendered, hydrate the live account identity immediately. */
const oldRefresh=window.refreshAssignmentDetail;
if(typeof oldRefresh==='function' && !window.__liveAssignmentRefreshPatched){
  window.__liveAssignmentRefreshPatched=true;
  window.refreshAssignmentDetail=async function(courseId,assignmentId){
    const result=await oldRefresh(courseId,assignmentId);
    await window.__refreshAssignmentSubmitterButtons(document.getElementById('assignmentDetailContent'));
    return result;
  };
}

})();
