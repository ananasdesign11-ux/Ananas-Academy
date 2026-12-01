(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const fsField=()=>firebase.firestore.FieldValue.serverTimestamp();
  const toDate=v=>{try{return v?.toDate?v.toDate():(v?new Date(v):null)}catch(_){return null}};
  const uidOf=v=>String(typeof v==='string'?v:(v?.uid||'')).trim();

  async function refreshMainCourseButtons(){
    try{
      if(typeof refreshUserEnrollmentMap==='function') await refreshUserEnrollmentMap(true);
      else if(currentUser?.uid){
        const snap=await db.collection('users').doc(currentUser.uid).collection('enrolledCourses').get();
        const map={}; snap.forEach(d=>map[d.id]=d.data()||{}); window.userEnrollmentMap=map;
      }
      if(typeof updateCourseActionButtons==='function') updateCourseActionButtons();
      else if(typeof renderCourses==='function') await renderCourses();
    }catch(e){console.warn('refresh main course buttons',e)}
  }

  async function deactivateEnrollmentPreservingData(courseId,uid,codeId,codeData,reason){
    if(!courseId||!uid) return false;
    const ref=db.collection('users').doc(String(uid)).collection('enrolledCourses').doc(courseId);
    try{
      const snap=await ref.get();
      if(!snap.exists) return false;
      const e=snap.data()||{};
      const linked=!codeId || String(e.codeId||'')===String(codeId) || String(e.codeUsed||'')===String(codeData?.code||'');
      if(!linked) return false;
      // Keep the enrollment document and all progress/history. Only subscription/access state changes.
      await ref.set({
        enrollmentActive:false,
        previousCodeId:e.codeId||codeId||null,
        previousCode:e.codeUsed||codeData?.code||null,
        subscriptionEndedAt:firebase.firestore.FieldValue.serverTimestamp(),
        previousSubscriptionEndReason:reason||'انتهى/حُذف كود الاشتراك.',
        accessBlocked:false,
        accessBlockReason:null,
        blockedUntil:null,
        blockReason:null,
        codeDeleted:reason==='deleted',
        codeId:null,
        codeUsed:null,
        accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()
      },{merge:true});
      return true;
    }catch(err){console.warn('deactivate enrollment preserving data',uid,courseId,err);return false;}
  }
  window.__aaDeactivateEnrollmentPreservingData=deactivateEnrollmentPreservingData;

  async function deactivateEnrollmentsForCode(courseId,codeId,codeData,reason){
    if(!courseId||!codeId) return [];
    const uids=[];
    for(const x of (Array.isArray(codeData?.usedBy)?codeData.usedBy:[])){
      const uid=uidOf(x); if(uid) uids.push(uid);
    }
    const unique=[...new Set(uids)];
    for(const uid of unique) await deactivateEnrollmentPreservingData(courseId,uid,codeId,codeData,reason);
    await refreshMainCourseButtons();
    return unique;
  }
  window.__aaRemoveEnrollmentForCode=deactivateEnrollmentsForCode;

  async function ejectWithEnrollmentRemoval(courseId,codeId,codeData,message,reason){
    try{await deactivateEnrollmentsForCode(courseId,codeId,codeData,reason||'expired')}catch(_){ }
    if(typeof window.aaEjectFromCourse==='function') window.aaEjectFromCourse(message);
    else {
      const oldCourse=window.activeCourseId;
      try{window.activeCourseId=null}catch(_){ }
      try{window.mobileNavigate?.('courses')}catch(_){ }
      try{await refreshMainCourseButtons()}catch(_){ }
      if(oldCourse && message) showCustomAlert?.('تم إنهاء الدخول',message);
    }
  }
  window.__aaEjectAndRemoveEnrollment=ejectWithEnrollmentRemoval;

  /*
   * Replace the final access watcher with one authoritative watcher.
   * Suspension only ejects the user while keeping the enrollment record.
   * Deletion/expiry removes the enrollment record completely, so the card
   * immediately changes back to "الاشتراك في الدورة".
   */
  window.watchCourseAccess=async function(courseId){
    if(!currentUser||!courseId||isAdmin) return;
    try{window.__aaExpiryUnsub?.()}catch(_){ }
    try{window.__aaExpiryCodeUnsub?.()}catch(_){ }
    window.__aaExpiryTimers?.forEach?.(t=>clearTimeout(t));
    window.__aaExpiryTimers=[];

    const er=db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId);
    window.__aaExpiryUnsub=er.onSnapshot(async snap=>{
      if(!snap.exists){
        if(String(window.activeCourseId||'')===String(courseId)) window.aaEjectFromCourse?.('لم يعد لديك اشتراك فعال في هذه الدورة.');
        await refreshMainCourseButtons();
        return;
      }
      const e=snap.data()||{};
      if(e.enrollmentActive===false){ await refreshMainCourseButtons(); return; }
      const codeId=String(e.codeId||'');
      if(!codeId){ return; }
      const cr=db.collection('courses').doc(courseId).collection('codes').doc(codeId);
      try{window.__aaExpiryCodeUnsub?.()}catch(_){ }
      window.__aaExpiryTimers?.forEach?.(t=>clearTimeout(t)); window.__aaExpiryTimers=[];
      window.__aaExpiryCodeUnsub=cr.onSnapshot(async cs=>{
        if(!cs.exists){
          await ejectWithEnrollmentRemoval(courseId,codeId,{usedBy:[currentUser.uid]},'تم حذف كود الاشتراك، وعاد الدخول إلى الدورة إلى الاشتراك من جديد.','deleted');
          return;
        }
        const c=cs.data()||{},now=Date.now();
        const end=toDate(c.endTime),until=toDate(c.suspendedUntil);

        // Code expiry -> DELETE enrollment + eject + card becomes Subscribe.
        if(end && !isNaN(end.getTime())){
          const ms=end.getTime()-now;
          if(ms<=0){
            await ejectWithEnrollmentRemoval(courseId,codeId,c,'انتهى كود الاشتراك، وتم إخراجك من الدورة. يمكنك الاشتراك من جديد باستخدام كود صالح.','expired');
            return;
          }
          window.__aaExpiryTimers.push(setTimeout(()=>window.watchCourseAccess?.(courseId),ms+80));
        }

        // Code suspension -> keep enrollment, but eject while blocked.
        if(c.disabled && (!until || until.getTime()>now)){
          if(String(window.activeCourseId||'')===String(courseId)) window.aaEjectFromCourse?.(
            until?
              `تم إيقاف كود الاشتراك، وتم إخراجك من الدورة حتى ${until.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}.`:
              'تم إيقاف كود الاشتراك، وتم إخراجك من الدورة.'
          );
          return;
        }
        if(c.disabled && until && until.getTime()<=now){
          await cr.update({disabled:false,suspendedUntil:null,suspensionReason:null,suspensionMode:null,suspensionUpdatedAt:fsField()}).catch(()=>{});
        }

        const block=(Array.isArray(c.blockedUsers)?c.blockedUsers:[]).find(x=>uidOf(x)===String(currentUser.uid));
        if(block){
          const bu=toDate(block.suspendedUntil);
          if(!bu || bu.getTime()>now){
            if(String(window.activeCourseId||'')===String(courseId)) window.aaEjectFromCourse?.('تم إيقاف دخولك إلى هذه الدورة.');
            return;
          }
        }
      });
    });
  };

  /* Force the watcher after every course open without overriding the page UI. */
  const originalOpenCourseContent=window.openCourseContent;
  if(typeof originalOpenCourseContent==='function'&&!originalOpenCourseContent.__aaLifecycleWrapped){
    const wrapped=async function(courseId){
      const result=await originalOpenCourseContent.apply(this,arguments);
      if(window.activeCourseId===courseId && currentUser&&!isAdmin){
        try{window.watchCourseAccess(courseId)}catch(_){ }
      }
      return result;
    };
    wrapped.__aaLifecycleWrapped=true;
    wrapped.__original=originalOpenCourseContent;
    window.openCourseContent=wrapped;
  }

  /* Rebind course-card state immediately after a lifecycle change. */
  const originalEject=window.aaEjectFromCourse;
  if(typeof originalEject==='function'&&!originalEject.__aaLifecycleUiWrapped){
    const wrapped=async function(message){
      const courseWasOpen=window.activeCourseId;
      const r=originalEject.apply(this,arguments);
      try{
        if(courseWasOpen) delete (window.userEnrollmentMap||{})[courseWasOpen];
      }catch(_){ }
      await refreshMainCourseButtons();
      return r;
    };
    wrapped.__aaLifecycleUiWrapped=true;
    wrapped.__original=originalEject;
    window.aaEjectFromCourse=wrapped;
  }

  /*
   * Delete code: remove the related enrollment records, then delete the code.
   * This is intentionally the last definition so older delete wrappers cannot
   * leave accessBlocked/codeDeleted records behind.
   */
  async function prepareDeleteCodeConfirmAccountV12(codeData){
    const card=document.getElementById('customConfirmAccountCardV12');
    if(!card)return;
    const avatar=document.getElementById('customConfirmAccountAvatarV12');
    const nameEl=document.getElementById('customConfirmAccountNameV12');
    const emailEl=document.getElementById('customConfirmAccountEmailV12');
    const info=Array.isArray(codeData?.usedByInfo)?codeData.usedByInfo[0]:null;
    const uid=String(info?.uid||codeData?.usedBy?.[0]||'');
    let name=String(info?.name||'لا يوجد حساب مرتبط');
    let email=String(info?.email||'لا يوجد بريد إلكتروني');
    let photo='';
    if(uid){
      try{
        const snap=await db.collection('users').doc(uid).get();
        if(snap.exists){
          const p=snap.data()||{};
          name=String(p.displayName||p.name||name);
          email=String(p.email||email);
          photo=String(p.photoURL||p.photoUrl||p.photo||'');
        }
      }catch(e){console.warn('تعذر تحميل بيانات حساب تأكيد حذف الكود:',e)}
    }
    nameEl.textContent=name;
    emailEl.textContent=email;
    avatar.innerHTML='';
    if(photo){
      const img=document.createElement('img');
      img.src=photo;img.alt=name;
      avatar.appendChild(img);
    }else{
      avatar.textContent=uid?(name.slice(0,1)||'م'):'i';
    }
    card.classList.add('active');
  }

  function clearDeleteCodeConfirmAccountV12(){
    const card=document.getElementById('customConfirmAccountCardV12');
    if(card)card.classList.remove('active');
  }

  window.deleteEnrollmentCode=async function(codeId){
    if(!isAdmin||!activeCourseId)return showCustomAlert?.('غير مسموح','هذه العملية للمشرف فقط.');
    const courseId=activeCourseId;
    try{
      const preRef=db.collection('courses').doc(courseId).collection('codes').doc(codeId);
      const preSnap=await preRef.get();
      if(!preSnap.exists)return showCustomAlert?.('خطأ','الكود غير موجود.');
      const preData=preSnap.data()||{};
      await prepareDeleteCodeConfirmAccountV12(preData);
    }catch(e){
      console.warn('تعذر تجهيز بيانات حساب حذف الكود:',e);
    }
    showCustomConfirm('حذف الكود','سيتم حذف الكود وإخراج كل حساب استخدمه من الدورة. بعد الحذف سيصبح الدخول للدورة اشتراكًا من جديد. هل أنت متأكد؟',async()=>{
      clearDeleteCodeConfirmAccountV12();
      try{
        const ref=db.collection('courses').doc(courseId).collection('codes').doc(codeId);
        const snap=await ref.get();
        if(!snap.exists)return showCustomAlert?.('خطأ','الكود غير موجود.');
        const codeData=snap.data()||{};
        await archiveCode(courseId,codeData,'deleted');
        await deactivateEnrollmentsForCode(courseId,codeId,codeData,'deleted');
        await ref.delete();
        if(String(window.activeCourseId||'')===String(courseId) && !isAdmin) window.aaEjectFromCourse?.('تم حذف كود الاشتراك.');
        await refreshMainCourseButtons();
        await window.loadCodesForCourse?.(courseId);
        showCustomAlert?.('تم الحذف','تم حذف الكود وإخراج الحسابات المرتبطة به من الدورة. أصبحت الدورة تتطلب اشتراكًا جديدًا.');
      }catch(e){console.error('delete code lifecycle',e);showCustomAlert?.('خطأ','تعذر حذف الكود: '+e.message)}
    });
  };

  /*
   * A small repair pass: if an enrollment still points to a code that no
   * longer exists, remove that enrollment. This fixes old/deleted-code data
   * created before the lifecycle patch.
   */
  async function repairCurrentUserDeletedCode(courseId){
    if(!currentUser||!courseId||isAdmin)return;
    try{
      const er=db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId);
      const es=await er.get(); if(!es.exists)return;
      const e=es.data()||{}; if(!e.codeId)return;
      const cs=await db.collection('courses').doc(courseId).collection('codes').doc(e.codeId).get();
      if(!cs.exists){
        await deactivateEnrollmentPreservingData(courseId,currentUser.uid,e.codeId,e,'deleted');
        await refreshMainCourseButtons();
      }
    }catch(_){ }
  }
  window.__aaRepairCurrentUserDeletedCode=repairCurrentUserDeletedCode;

  document.addEventListener('visibilitychange',()=>{
    if(document.hidden||!window.activeCourseId||!currentUser||isAdmin)return;
    repairCurrentUserDeletedCode(window.activeCourseId).finally(()=>window.watchCourseAccess?.(window.activeCourseId));
  });
})();


/* ===== FINAL LESSON VIDEO LIFECYCLE CONTROLLER =====
   One authoritative path for stopping/saving the lesson video when leaving it. */
(function(){
  if(window.__ananasVideoLifecycleController) return;
  window.__ananasVideoLifecycleController=true;

  const pauseAndSave = (reason, destroy=false) => {
    try{
      if(currentCoursePage!=='lessonPlayer' || !activeCourseId || !activeLessonId || !lessonPlayer) return false;
      window.captureLessonResumePosition?.(reason);
      try{ if(typeof lessonPlayer.pauseVideo==='function') lessonPlayer.pauseVideo(); else lessonPlayer.pause?.(); }catch(e){}
      try{ const p=window.saveLessonProgressNow?.(); if(p?.catch) p.catch(()=>{}); }catch(e){}
      try{ const p=window.persistCourseState?.(); if(p?.catch) p.catch(()=>{}); }catch(e){}
      if(destroy) try{destroyLessonVideo();}catch(e){}
      return true;
    }catch(e){ return false; }
  };
  window.__ananasPauseAndSaveLesson=pauseAndSave;

  const oldSwitchFinal=window.switchCoursePage;
  if(typeof oldSwitchFinal==='function' && !oldSwitchFinal.__ananasVideoLifecycleWrapped){
    const wrapped=function(page){
      if(currentCoursePage==='lessonPlayer' && page!=='lessonPlayer'){
        const internal=['quizzes','assignments','files','chat'].includes(page);
        pauseAndSave(`switch:${page}`,!internal);
      }
      return oldSwitchFinal.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    wrapped.__original=oldSwitchFinal;
    window.switchCoursePage=wrapped;
  }

  const originalLessonRouteWrapper=window.switchCoursePage;
  if(typeof originalLessonRouteWrapper==='function'&&!originalLessonRouteWrapper.__ananasVideoResumeHook){
    const wrappedLessonRoute=function(page){
      const result=originalLessonRouteWrapper.apply(this,arguments);
      if(page==='lessonPlayer') setTimeout(()=>window.__ananasResumeCurrentLesson?.(),0);
      return result;
    };
    wrappedLessonRoute.__ananasVideoResumeHook=true;
    wrappedLessonRoute.__original=originalLessonRouteWrapper;
    window.switchCoursePage=wrappedLessonRoute;
  }

  const oldOpenQuizFinal=window.openQuiz;
  if(typeof oldOpenQuizFinal==='function' && !oldOpenQuizFinal.__ananasVideoLifecycleWrapped){
    const wrapped=async function(courseId,quizId,fromLesson=false){
      if(currentCoursePage==='lessonPlayer'){
        window.__quizOpenedFromLesson={courseId:courseId,lessonId:activeLessonId,quizId:quizId,position:Number(lessonPlayer?.getCurrentTime?.()||0)};
        pauseAndSave('open-quiz',false);
      }
      return oldOpenQuizFinal.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    wrapped.__original=oldOpenQuizFinal;
    window.openQuiz=wrapped;
  }

  const oldOpenAssignmentFinal=window.openAssignmentDetail;
  if(typeof oldOpenAssignmentFinal==='function' && !oldOpenAssignmentFinal.__ananasVideoLifecycleWrapped){
    const wrapped=async function(courseId,assignmentId,fromLesson=false){
      if(currentCoursePage==='lessonPlayer'){
        window.__assignmentOpenedFromLesson={courseId:courseId,lessonId:activeLessonId,assignmentId:assignmentId,position:Number(lessonPlayer?.getCurrentTime?.()||0)};
        window.__lessonReturnContext={courseId:courseId,lessonId:activeLessonId};
        pauseAndSave('open-assignment',false);
      }
      return oldOpenAssignmentFinal.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    wrapped.__original=oldOpenAssignmentFinal;
    window.openAssignmentDetail=wrapped;
  }

  const oldOpenFileFinal=window.openCourseFileViewer;
  if(typeof oldOpenFileFinal==='function' && !oldOpenFileFinal.__ananasVideoLifecycleWrapped){
    const wrapped=function(file){
      if(currentCoursePage==='lessonPlayer'){
        window.__lessonReturnContext={courseId:activeCourseId,lessonId:activeLessonId};
        pauseAndSave('open-file',false);
      }
      return oldOpenFileFinal.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    wrapped.__original=oldOpenFileFinal;
    window.openCourseFileViewer=wrapped;
    window.openFileViewer=wrapped;
  }

  const oldMobileNavigate=window.mobileNavigate;
  if(typeof oldMobileNavigate==='function' && !oldMobileNavigate.__ananasVideoLifecycleWrapped){
    const wrapped=function(page){
      if(currentCoursePage==='lessonPlayer' && page!=='learning') pauseAndSave(`mobile:${page}`,page!=='quizzes'&&page!=='assignments'&&page!=='chat');
      return oldMobileNavigate.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    wrapped.__original=oldMobileNavigate;
    window.mobileNavigate=wrapped;
  }

  const oldProfileOpen=window.aaOpenProfile;
  if(typeof oldProfileOpen==='function' && !oldProfileOpen.__ananasVideoLifecycleWrapped){
    const wrapped=async function(){
      if(currentCoursePage==='lessonPlayer') pauseAndSave('open-profile',true);
      return oldProfileOpen.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    wrapped.__original=oldProfileOpen;
    window.aaOpenProfile=wrapped;
  }

  const oldSignOut=window.signOutUser;
  if(typeof oldSignOut==='function' && !oldSignOut.__ananasVideoLifecycleWrapped){
    const wrapped=async function(){
      pauseAndSave('sign-out',true);
      return oldSignOut.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    wrapped.__original=oldSignOut;
    window.signOutUser=wrapped;
  }

  if(auth?.signOut && !auth.signOut.__ananasVideoLifecycleWrapped){
    const oldAuthSignOut=auth.signOut.bind(auth);
    const wrapped=async function(){
      pauseAndSave('auth-sign-out',true);
      return oldAuthSignOut.apply(this,arguments);
    };
    wrapped.__ananasVideoLifecycleWrapped=true;
    auth.signOut=wrapped;
  }

  // Final authoritative lesson-player back button: stop first, then open lessons immediately.
  document.addEventListener('click',async function(e){
    const btn=e.target?.closest?.('#backToLessonsBtn');
    if(!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if(typeof e.stopImmediatePropagation==='function') e.stopImmediatePropagation();
    try{
      // Force media stop for every supported player before changing the page.
      try{
        if(typeof lessonPlayer?.pauseVideo==='function') await Promise.resolve(lessonPlayer.pauseVideo());
        else if(typeof lessonPlayer?.pause==='function') await Promise.resolve(lessonPlayer.pause());
      }catch(_){}
      try{window.captureLessonResumePosition?.('back-to-lessons');}catch(_){}
      try{const save=window.saveLessonProgressNow?.();if(save?.catch)save.catch(()=>{});}catch(_){}
      try{const persist=window.persistCourseState?.();if(persist?.catch)persist.catch(()=>{});}catch(_){}
    }finally{
      try{window.__lessonResumeAutoplay=false;}catch(_){}
      try{window.__lesson2xHoldActive=false;}catch(_){}
      try{destroyLessonVideo();}catch(_){}
      const playerPage=document.getElementById('courseLessonPlayerPage');
      const lessonsPage=document.getElementById('courseLessonsPage');
      const detail=document.getElementById('courseDetailView');
      if(playerPage){playerPage.classList.remove('active');playerPage.style.display='none';}
      if(lessonsPage){lessonsPage.classList.add('active');lessonsPage.style.display='block';}
      if(detail){detail.style.display='block';}
      currentCoursePage='learning';
      try{window.activeLessonId=null;}catch(_){}
      if(activeCourseId) Promise.resolve(loadLessonsForCourse(activeCourseId)).catch(()=>{});
    }
  },true);

  // Direct buttons that do not pass through switchCoursePage/openQuiz/openAssignment.
  document.addEventListener('click',function(e){
    if(currentCoursePage!=='lessonPlayer') return;
    const target=e.target?.closest?.('#openFullChatBtn,#backToLessonsBtn,#coursesNavBtn,.logo,.mobile-bottom-nav .mobile-nav-item,#lessonPlayerList .lesson-player-item');
    if(!target) return;
    if(target.closest('#lessonVideoWrapper')) return;
    pauseAndSave(`click:${target.id||target.dataset?.page||target.className||'navigation'}`,target.matches('#coursesNavBtn,.logo,.mobile-bottom-nav .mobile-nav-item'));
  },true);

  // Browser/tab/page lifecycle: always capture synchronously before the page disappears.
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='hidden') pauseAndSave('visibility-hidden',false);
    else if(document.visibilityState==='visible'&&currentCoursePage==='lessonPlayer'&&window.__lessonResumeAutoplay){
      setTimeout(()=>window.__ananasResumeCurrentLesson?.(),80);
    }
  },true);
  window.addEventListener('pagehide',function(){ pauseAndSave('pagehide',true); },{capture:true});
  window.addEventListener('beforeunload',function(){
    try{window.captureLessonResumePosition?.('beforeunload');}catch(e){}
  },{capture:true});

  // When we explicitly return to the lesson, resume the saved position immediately.
  const resumeCurrentLesson=()=>{
    if(currentCoursePage!=='lessonPlayer'||!lessonPlayer||!lessonPlayerReady||!activeCourseId||!activeLessonId) return;
    let saved=Number(window.__lessonResumePosition||0);
    try{const uid=currentUser?.uid||'guest';const raw=localStorage.getItem(`ananas.lessonResume.${uid}.${activeCourseId}.${activeLessonId}`);if(raw){const d=JSON.parse(raw)||{};saved=Math.max(saved,Number(d.position||0));}}catch(e){}
    if(saved>0.5){try{lessonPlayer.seekTo(saved,true);}catch(e){try{lessonPlayer.seekTo(saved);}catch(_){} }window.__lessonResumePosition=saved;}
    if(window.__lessonResumeAutoplay){
      window.__lessonResumeAutoplay=false;
      try{const p=typeof lessonPlayer.playVideo==='function'?lessonPlayer.playVideo():lessonPlayer.play?.();if(p?.catch)p.catch(()=>{});}catch(e){}
    }
    updateLessonControls?.();
  };
  window.__ananasResumeCurrentLesson=resumeCurrentLesson;
})();
