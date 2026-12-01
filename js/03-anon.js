(function(){
  'use strict';

  // ------------------------------------------------------------
  // 1) Persist course route/progress in the user's account, not localStorage.
  // ------------------------------------------------------------
  let __courseStateTimer=null;
  let __courseStateWriting=false;
  let __courseStateQueued=false;
  function __stateRef(courseId){
    if(!window.db || !window.currentUser || !courseId) return null;
    return db.collection('users').doc(currentUser.uid).collection('courseState').doc(courseId);
  }
  function __buildCourseState(){
    const state={
      courseId: activeCourseId || null,
      page: currentCoursePage || 'dashboard',
      lessonId: activeLessonId || null,
      quizId: window.activeQuizId || null,
      assignmentId: window.activeAssignmentDetailId || null,
      questionIndex: Number(window.currentQuestionIndex || 0),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    try{
      if(window.lessonPlayer && activeLessonId){
        const time=Number(window.lessonPlayer.getCurrentTime?.()||0);
        if(Number.isFinite(time) && time>=0) state.lessonTime=time;
      }
    }catch(e){}
    return state;
  }
  window.persistCourseState=function(){
    if(!currentUser || !activeCourseId || !window.db) return Promise.resolve();
    const payload=__buildCourseState();
    if(__courseStateWriting){ __courseStateQueued=true; return Promise.resolve(); }
    __courseStateWriting=true;
    const write=__stateRef(activeCourseId).set(payload,{merge:true}).then(()=>{
      return db.collection('users').doc(currentUser.uid).collection('courseState').doc('last').set(payload,{merge:true});
    });
    return write.catch(e=>console.warn('تعذر حفظ تقدم الدورة:',e)).finally(()=>{
      __courseStateWriting=false;
      if(__courseStateQueued){__courseStateQueued=false; clearTimeout(__courseStateTimer); __courseStateTimer=setTimeout(()=>window.persistCourseState(),700);}
    });
  };
  window.saveLessonPositionBeforeLeaving=function(){
    try{
      if(!currentUser || !activeCourseId || !activeLessonId) return;
      window.persistCourseState();
    }catch(e){}
  };
  setInterval(()=>{ if(currentUser && activeCourseId && activeLessonId && window.lessonPlayer) window.persistCourseState(); },10000);

  // ------------------------------------------------------------
  // 2) If a code is deleted, its previous subscriber loses access;
  //    the deleted code can never be used to regain access.
  // ------------------------------------------------------------
  const __oldDeleteEnrollmentCode=window.deleteEnrollmentCode;
  window.deleteEnrollmentCode=async function(codeId){
    if(!isAdmin || !activeCourseId) return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
    showCustomConfirm('حذف الكود','هل أنت متأكد من حذف هذا الكود؟ سيُمنع صاحب الحساب المرتبط به من دخول الدورة حتى يستخدم كودًا جديدًا.',async()=>{
      try{
        const ref=db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId);
        const snap=await ref.get();
        if(!snap.exists) return showCustomAlert('خطأ','الكود غير موجود.');
        const data=snap.data()||{};
        const users=Array.isArray(data.usedBy)?data.usedBy:[];
        const batch=db.batch();
        for(const uid of users){
          const er=db.collection('users').doc(String(uid)).collection('enrolledCourses').doc(activeCourseId);
          batch.set(er,{codeDeleted:true,accessBlocked:true,accessBlockReason:'تم حذف كود الاشتراك المرتبط بهذا الحساب. يجب استخدام كود جديد.',accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
        }
        await batch.commit();
        await ref.delete();
        const row=document.querySelector(`[data-code-row="${CSS.escape(String(codeId))}"]`); if(row) row.remove();
        showCustomAlert('تم الحذف','تم حذف الكود ومنع الحساب المرتبط به من دخول الدورة حتى يستخدم كودًا جديدًا.');
      }catch(e){showCustomAlert('خطأ','تعذر حذف الكود: '+e.message);}
    });
  };


  // ------------------------------------------------------------
  // 4) Deleted-code / blocked-code access guard.
  // ------------------------------------------------------------
  const __oldOpenCourse=window.openCourse;
  window.openCourse=async function(courseId){
    if(currentUser && !isAdmin){
      try{
        const er=await db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId).get();
        if(er.exists){
          const en=er.data()||{};
          if(en.codeDeleted===true || en.accessBlocked===true){
            return showCustomAlert('لا يمكن الدخول',en.accessBlockReason||'اشتراكك في هذه الدورة موقوف حاليًا.');
          }
          if(en.codeId){
            const cs=await db.collection('courses').doc(courseId).collection('codes').doc(en.codeId).get();
            if(!cs.exists){
              await er.set({codeDeleted:true,accessBlocked:true,accessBlockReason:'تم حذف كود الاشتراك المرتبط بهذا الحساب. يجب استخدام كود جديد.',accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
              return showCustomAlert('لا يمكن الدخول','تم حذف كود الاشتراك المرتبط بهذا الحساب. يجب استخدام كود جديد للاشتراك مرة أخرى.');
            }
          }
        }
      }catch(e){console.warn('access guard',e);}
    }
    return __oldOpenCourse.apply(this,arguments);
  };

  // ------------------------------------------------------------
  // 5) Terms preview: use the exact course that opened the code modal,
  //    and cache the loaded terms for the preview so it never says
  //    "تعذر التحميل" just because the active course view changed.
  // ------------------------------------------------------------
  window.__enrollmentTermsCache=window.__enrollmentTermsCache||{};
  window.openEnrollmentTermsPreview=async function(){
    const modal=document.getElementById('enrollTermsPreviewModal');
    const list=document.getElementById('enrollTermsPreviewList');
    if(!modal||!list)return;
    const courseId=window.pendingEnrollmentCourseId||activeCourseId||currentCourseId;
    if(!courseId){list.innerHTML='<div style="color:var(--text-muted);">تعذر تحديد الدورة.</div>';modal.classList.add('active');return;}
    try{
      let terms=window.__enrollmentTermsCache[courseId];
      if(!Array.isArray(terms)){
        const snap=await db.collection('courses').doc(courseId).get();
        terms=(snap.exists&&Array.isArray(snap.data()?.termsAndConditions))?snap.data().termsAndConditions:[];
        window.__enrollmentTermsCache[courseId]=terms;
      }
      list.innerHTML=terms.length?terms.map((x,i)=>`<div style="padding:8px 0;border-bottom:1px solid var(--border);"><strong>${i+1}.</strong> ${String(x).replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]))}</div>`).join(''):'<div style="color:var(--text-muted);">لا توجد شروط وأحكام مضافة حاليًا.</div>';
      modal.classList.add('active');
    }catch(e){
      console.error(e);
      list.innerHTML='<div style="color:var(--text-muted);">لا توجد شروط وأحكام مضافة حاليًا.</div>';
      modal.classList.add('active');
    }
  };




})();
