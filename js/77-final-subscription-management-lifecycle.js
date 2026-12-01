(function(){
  'use strict';

  const $=id=>document.getElementById(id);
  const currentOpenCourseId=()=>String((typeof activeCourseId!=='undefined'&&activeCourseId) || window.activeCourseId || '');
  const toDate=v=>{
    try{
      if(!v) return null;
      const d=v?.toDate?v.toDate():new Date(v);
      return isNaN(d.getTime())?null:d;
    }catch(_){return null;}
  };
  const ts=d=>d?firebase.firestore.Timestamp.fromDate(d):null;
  const uidFrom=v=>String(typeof v==='string'?v:(v?.uid||'')).trim();
  const isSuspendedEnrollment=e=>{
    const until=toDate(e?.subscriptionSuspendedUntil);
    return e?.subscriptionSuspended===true && (!until || until.getTime()>Date.now());
  };
  const formatUntil=d=>d?d.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):'حتى يتم إلغاء الإيقاف يدويًا';
  const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function buildSuspensionMessage(e){
    const until=formatUntil(toDate(e?.subscriptionSuspendedUntil));
    const reason=String(e?.subscriptionSuspensionReason||e?.blockReason||e?.accessBlockReason||'').trim();
    return `اشتراكك في هذه الدورة موقوف حاليًا.\nينتهي الإيقاف: ${until}${reason?`\nالسبب: ${reason}`:''}`;
  }

  function buildDeletionMessage(e){
    const reason=String(e?.subscriptionDeletedReason||e?.previousSubscriptionEndReason||'').trim();
    return `تم حذف اشتراكك في هذه الدورة.${reason?`\nالسبب: ${reason}`:' '}`;
  }

  async function refreshCourseCards(){
    try{
      if(typeof refreshUserEnrollmentMap==='function') await refreshUserEnrollmentMap(true);
      if(typeof updateCourseActionButtons==='function') updateCourseActionButtons();
      else if(typeof renderCourses==='function') await renderCourses();
    }catch(e){console.warn('subscription card refresh',e);}
  }

  function stopAndCloseCourseUi(){
    try{ window.__ananasPauseAndSaveLesson?.('subscription-access-change',true); }catch(_){}
    try{ window.__accessUnsubs?.forEach?.(fn=>{try{fn()}catch(_){}}); }catch(_){}
    try{ window.__aaExpiryUnsub?.(); }catch(_){}
    try{ window.__aaExpiryCodeUnsub?.(); }catch(_){}
    try{ window.__aaExpiryTimers?.forEach?.(t=>clearTimeout(t)); }catch(_){}
    try{ window.__aaExpiryTimers=[]; }catch(_){}
    try{
      document.querySelectorAll(
        '.edit-modal.active,.auth-popup.active,.custom-alert-modal.active,'+
        '.gallery-viewer.active,.platform-image-viewer.active,.file-viewer-overlay.active,'+
        '.ananas-modal-overlay.active,#quizOverlay.active,#courseFileViewer.active,'+
        '#enrollTermsPreviewModal.active,#courseAccessSuspendModal.active,#manageCodesModal.active,'+
        '#codeDetailModalV12.active,#codeExpiryEditModalV12.active,#ananasQuizBuilderV2.active,'+
        '#chatLockModal.active,#ananasProfileEditor.active'
      ).forEach(el=>{
        if(el.id==='customAlertModal') return;
        el.classList.remove('active');
      });
    }catch(_){}
  }

  async function ejectNow(message){
    stopAndCloseCourseUi();
    try{
      if(typeof window.aaEjectFromCourse==='function'){
        window.aaEjectFromCourse(message);
        return;
      }
    }catch(_){}
    try{ activeCourseId=null; activeLessonId=null; activeQuizId=null; currentCoursePage='courses'; }catch(_){}
    try{ $('courseDetailView')?.style.setProperty('display','none'); }catch(_){}
    try{ $('coursesGridContainer')?.style.setProperty('display','grid'); }catch(_){}
    try{ $('coursesListPageHeader')?.classList.remove('course-list-header-hidden'); }catch(_){}
    try{ window.mobileNavigate?.('courses'); }catch(_){}
    try{ renderCourses?.(); }catch(_){}
    if(message) showCustomAlert?.('تم تحديث الاشتراك',message);
  }

  async function getEnrollment(courseId, uid){
    const ref=db.collection('users').doc(String(uid)).collection('enrolledCourses').doc(String(courseId));
    const snap=await ref.get();
    return {ref, exists:snap.exists, data:snap.exists?(snap.data()||{}):{}};
  }

  function ensureDeleteReasonField(){
    let field=$('subscriptionDeleteReasonWrap');
    if(field) return field;
    const msg=$('customConfirmMessage');
    if(!msg?.parentElement) return null;
    field=document.createElement('div');
    field.id='subscriptionDeleteReasonWrap';
    field.style.cssText='display:none;margin:0 0 16px;text-align:right;';
    field.innerHTML=
      '<label for="subscriptionDeleteReasonInput" style="display:block;margin-bottom:7px;font-weight:800;">سبب حذف الاشتراك</label>'+
      '<textarea id="subscriptionDeleteReasonInput" rows="4" maxlength="1000" placeholder="اكتب سبب حذف الاشتراك..." '+
      'style="width:100%;padding:11px 12px;border-radius:14px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-primary);font-family:inherit;resize:vertical;"></textarea>';
    msg.insertAdjacentElement('afterend',field);
    return field;
  }

  function hideDeleteReasonField(){
    const field=$('subscriptionDeleteReasonWrap');
    const input=$('subscriptionDeleteReasonInput');
    if(field) field.style.display='none';
    if(input) input.value='';
  }

  function showSubscriptionDeleteConfirm(title,message,onYes){
    const modal=$('customConfirmModal');
    const titleEl=$('customConfirmTitle');
    const msg=$('customConfirmMessage');
    const yesBtn=$('customConfirmYesBtn');
    const noBtn=$('customConfirmNoBtn');
    const field=ensureDeleteReasonField();
    if(!modal||!titleEl||!msg||!yesBtn||!noBtn) return;
    titleEl.textContent=title;
    msg.textContent=message;
    if(field) field.style.display='block';
    modal.classList.add('active');

    const oldYes=yesBtn.__aaSubscriptionHandler;
    const oldNo=noBtn.__aaSubscriptionHandler;
    if(oldYes) yesBtn.removeEventListener('click',oldYes);
    if(oldNo) noBtn.removeEventListener('click',oldNo);

    const cleanup=()=>{
      modal.classList.remove('active');
      hideDeleteReasonField();
      $('customConfirmAccountCardV12')?.classList.remove('active');
    };
    const yesHandler=async()=>{
      const reason=String($('subscriptionDeleteReasonInput')?.value||'').trim();
      cleanup();
      yesBtn.removeEventListener('click',yesHandler);
      noBtn.removeEventListener('click',noHandler);
      yesBtn.__aaSubscriptionHandler=null;
      noBtn.__aaSubscriptionHandler=null;
      try{ await onYes(reason); }catch(e){ console.error(e); }
    };
    const noHandler=()=>{
      cleanup();
      yesBtn.removeEventListener('click',yesHandler);
      noBtn.removeEventListener('click',noHandler);
      yesBtn.__aaSubscriptionHandler=null;
      noBtn.__aaSubscriptionHandler=null;
    };
    yesBtn.__aaSubscriptionHandler=yesHandler;
    noBtn.__aaSubscriptionHandler=noHandler;
    yesBtn.addEventListener('click',yesHandler);
    noBtn.addEventListener('click',noHandler);
  }

  async function resolveCodeAccount(courseId,codeId){
    const codeSnap=await db.collection('courses').doc(courseId).collection('codes').doc(codeId).get();
    if(!codeSnap.exists) throw new Error('الكود غير موجود.');
    const codeData=codeSnap.data()||{};
    const infos=Array.isArray(codeData.usedByInfo)?codeData.usedByInfo.filter(Boolean):[];
    const uids=Array.isArray(codeData.usedBy)?codeData.usedBy.map(uidFrom).filter(Boolean):[];
    const uid=String(infos[0]?.uid||uids[0]||'');
    if(!uid) throw new Error('لا يوجد حساب مرتبط بهذا الكود.');
    return {codeRef:codeSnap.ref,codeData,uid,info:infos[0]||{}};
  }

  window.toggleEnrollmentCode=async function(codeId){
    if(!isAdmin||!activeCourseId) return showCustomAlert?.('غير مسموح','هذه العملية للمشرف فقط.');
    const courseId=activeCourseId;
    try{
      const {uid,codeData}=await resolveCodeAccount(courseId,codeId);
      const {ref:enrollmentRef,exists,enrollment, data}=await (async()=>{
        const r=await getEnrollment(courseId,uid);
        return {ref:r.ref,exists:r.exists,enrollment:r.data,data:r.data};
      })();
      if(!exists || data.enrollmentActive===false) {
        return showCustomAlert?.('لا يوجد اشتراك','هذا الكود لا يملك اشتراكًا فعالًا لهذا الحساب.');
      }

      if(isSuspendedEnrollment(data)){
        await enrollmentRef.set({
          subscriptionSuspended:false,
          subscriptionSuspendedUntil:null,
          subscriptionSuspensionReason:null,
          subscriptionSuspensionMode:null,
          subscriptionSuspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),
          subscriptionSuspensionUpdatedBy:currentUser?.uid||null,
          accessBlocked:false,
          blockedUntil:null,
          blockReason:null,
          accessBlockReason:null,
          accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()
        },{merge:true});
        await refreshCourseCards();
        await window.__codeDetail?.(courseId,codeId);
        return showCustomAlert?.('تم إلغاء الإيقاف','تم إلغاء إيقاف الاشتراك وأصبح بإمكان الحساب الدخول للدورة مجددًا.');
      }

      const modal=$('courseAccessSuspendModal');
      const label=$('suspendCodeLabel');
      const users=$('courseAccessSuspendModal')?.querySelector('.code-suspend-users');
      const accountNote=$('globalCodeSuspendNote');
      const title=modal?.querySelector('h3');
      if(title) title.textContent='إيقاف الاشتراك';
      if(label) label.textContent=`اشتراك الحساب: ${String(codeData.code||codeId)}`;
      if(users) users.style.display='none';
      if(accountNote) accountNote.style.display='flex';
      $('courseSuspendDuration') && ($('courseSuspendDuration').value='1d');
      document.querySelectorAll('.suspend-duration-choice').forEach(b=>b.classList.toggle('active',b.dataset.duration==='1d'));
      if($('courseSuspendUntil')) $('courseSuspendUntil').value='';
      if($('courseSuspendReason')) $('courseSuspendReason').value='';
      if($('courseSuspendCustomWrap')) $('courseSuspendCustomWrap').style.display='none';
      await (async()=>{
        const info=Array.isArray(codeData.usedByInfo)?codeData.usedByInfo.find(x=>String(x?.uid)===String(uid)):null;
        let name=info?.name||'مستخدم';
        let email=info?.email||'لا يوجد بريد';
        let photo='';
        try{
          const us=await db.collection('users').doc(uid).get();
          if(us.exists){
            const u=us.data()||{};
            name=u.displayName||u.name||name;
            email=u.email||email;
            photo=u.photoURL||u.photoUrl||u.photo||'';
          }
        }catch(_){}
        const av=$('globalCodeSuspendAvatar'), ne=$('globalCodeSuspendName'), ee=$('globalCodeSuspendEmail');
        if(ne) ne.textContent=name;
        if(ee) ee.textContent=email;
        if(av) av.innerHTML=photo?`<img src="${escapeHtml(photo)}" alt="${escapeHtml(name)}">`:escapeHtml(name.slice(0,1)||'م');
      })();
      window.__aaSubscriptionSuspendTarget={courseId,codeId,uid};
      modal?.classList.add('active');
    }catch(e){
      showCustomAlert?.('خطأ',e.message||'تعذر تجهيز إيقاف الاشتراك.');
    }
  };

  // Replace every pre-existing listener on the suspension button.
  const suspendBtn=$('confirmCourseSuspendBtn');
  if(suspendBtn){
    const clone=suspendBtn.cloneNode(true);
    suspendBtn.replaceWith(clone);
    clone.onclick=async function(){
      if(!isAdmin||!window.__aaSubscriptionSuspendTarget)return;
      const {courseId,codeId,uid}=window.__aaSubscriptionSuspendTarget;
      const mode=$('courseSuspendDuration')?.value||'1d';
      const reason=String($('courseSuspendReason')?.value||'').trim();
      let until=null;
      if(mode==='custom'){
        const raw=$('courseSuspendUntil')?.value||'';
        const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
        if(!m)return showCustomAlert?.('تنبيه','حدد تاريخ ووقت صحيحين.');
        until=new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+03:00`);
        if(isNaN(until.getTime())||until.getTime()<=Date.now())return showCustomAlert?.('تنبيه','وقت الانتهاء يجب أن يكون في المستقبل.');
      }else if(mode!=='permanent'){
        const days=({'1d':1,'3d':3,'7d':7,'14d':14,'30d':30})[mode];
        if(!days)return showCustomAlert?.('تنبيه','اختر مدة صحيحة.');
        until=new Date(Date.now()+days*86400000);
      }
      const reasonText=reason||'تم إيقاف الاشتراك من قبل المشرف.';
      try{
        this.disabled=true;
        this.textContent='جاري إيقاف الاشتراك...';
        const ref=db.collection('users').doc(String(uid)).collection('enrolledCourses').doc(String(courseId));
        const current=await ref.get();
        if(!current.exists) throw new Error('الاشتراك غير موجود.');
        await ref.set({
          subscriptionSuspended:true,
          subscriptionSuspendedUntil:until?ts(until):null,
          subscriptionSuspensionReason:reason||null,
          subscriptionSuspensionMode:mode,
          subscriptionSuspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),
          subscriptionSuspensionUpdatedBy:currentUser?.uid||null,
          accessBlocked:true,
          blockedUntil:until?ts(until):null,
          blockReason:reasonText,
          accessBlockReason:reasonText,
          accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()
        },{merge:true});

        window.__aaSubscriptionSuspendTarget=null;
        $('courseAccessSuspendModal')?.classList.remove('active');
        await window.loadCodesForCourse?.(courseId);
        await window.__codeDetail?.(courseId,codeId);
        try{ await window.__aaRefreshSubscriptionDetail?.(courseId,codeId,uid); }catch(_){}
        await refreshCourseCards();
        showCustomAlert?.('تم إيقاف الاشتراك',
          until?`تم إيقاف الاشتراك حتى ${formatUntil(until)}.${reason?`\nالسبب: ${reason}`:''}`:
          `تم إيقاف الاشتراك حتى يتم إلغاؤه يدويًا.${reason?`\nالسبب: ${reason}`:''}`
        );
      }catch(e){
        showCustomAlert?.('خطأ','تعذر إيقاف الاشتراك: '+(e.message||e));
      }finally{
        this.disabled=false;
        this.textContent='إيقاف الاشتراك';
      }
    };
  }

  window.deleteEnrollmentCode=async function(codeId){
    if(!isAdmin||!activeCourseId)return showCustomAlert?.('غير مسموح','هذه العملية للمشرف فقط.');
    const courseId=activeCourseId;
    let resolved;
    try{
      resolved=await resolveCodeAccount(courseId,codeId);
    }catch(e){
      return showCustomAlert?.('خطأ',e.message||'تعذر العثور على الحساب.');
    }
    const {uid}=resolved;
    try{
      const {exists,data}=await getEnrollment(courseId,uid);
      if(!exists || data.enrollmentActive===false)
        return showCustomAlert?.('لا يوجد اشتراك','هذا الحساب لا يملك اشتراكًا فعالًا في هذه الدورة.');
    }catch(e){
      return showCustomAlert?.('خطأ','تعذر قراءة الاشتراك.');
    }

    showSubscriptionDeleteConfirm(
      'حذف الاشتراك والكود',
      'سيتم حذف اشتراك الحساب من هذه الدورة وحذف كود الاشتراك نفسه نهائيًا. لن يظهر الكود في أي قائمة ولن يمكن استخدامه مرة أخرى. هل أنت متأكد؟',
      async reason=>{
        const latestRef=db.collection('courses').doc(courseId).collection('codes').doc(codeId);
        const latestSnap=await latestRef.get();
        if(!latestSnap.exists)throw new Error('الكود غير موجود.');
        const latest=latestSnap.data()||{};

        // Archive first so the normalized code can never be recreated or reused.
        await archiveCode(courseId,latest,'deleted');

        // Disable every enrollment tied to this code, preserving learning history.
        await deactivateEnrollmentsForCode(courseId,codeId,latest,'deleted');

        // The /codes document is removed completely, so it cannot land in unused/used/expired.
        await latestRef.delete();

        try{document.getElementById('codeDetailModalV12')?.classList.remove('active');}catch(_){ }
        try{document.getElementById('subscriptionDeleteReasonWrap')?.style.setProperty('display','none');}catch(_){ }
        await refreshCourseCards();
        await window.loadCodesForCourse?.(courseId);

        if(currentOpenCourseId()===String(courseId) && !isAdmin){
          await ejectNow(buildDeletionMessage({
            subscriptionDeleted:true,
            subscriptionDeletedReason:reason,
            previousSubscriptionEndReason:reason
          }));
        }else{
          showCustomAlert?.('تم الحذف','تم حذف الاشتراك والكود نهائيًا من هذه الدورة. لن يظهر الكود في أي قائمة ولن يمكن استخدامه مرة أخرى.'+(reason?`\nالسبب: ${reason}`:''));
        }
      }
    );
  };

  function dataOr(v,fallback){ return (v===undefined||v===null||v==='')?fallback:v; }

  // Final access watcher: subscription document is the source of truth for this feature.
  window.watchCourseAccess=async function(courseId){
    if(!currentUser||!courseId||isAdmin)return;
    try{ window.__aaExpiryUnsub?.(); }catch(_){}
    try{ window.__aaExpiryCodeUnsub?.(); }catch(_){}
    try{ window.__aaExpiryTimers?.forEach?.(t=>clearTimeout(t)); }catch(_){}
    window.__aaExpiryTimers=[];

    const ref=db.collection('users').doc(String(currentUser.uid)).collection('enrolledCourses').doc(String(courseId));
    window.__aaExpiryUnsub=ref.onSnapshot(async snap=>{
      const e=snap.exists?(snap.data()||{}):null;
      if(!e){
        if(currentOpenCourseId()===String(courseId))
          await ejectNow('لم يعد لديك اشتراك فعال في هذه الدورة.');
        await refreshCourseCards();
        return;
      }

      if(e.subscriptionDeleted===true || e.enrollmentActive===false){
        if(currentOpenCourseId()===String(courseId)){
          await ejectNow(buildDeletionMessage(e));
        }
        await refreshCourseCards();
        return;
      }

      if(e.subscriptionSuspended===true){
        const until=toDate(e.subscriptionSuspendedUntil);
        if(!until || until.getTime()>Date.now()){
          if(currentOpenCourseId()===String(courseId)){
            await ejectNow(buildSuspensionMessage(e));
          }
          await refreshCourseCards();
          if(until){
            window.__aaExpiryTimers.push(setTimeout(()=>window.watchCourseAccess?.(courseId),Math.max(100,until.getTime()-Date.now()+100)));
          }
          return;
        }
        // Expired suspension: restore access automatically without touching code data.
        try{
          await ref.set({
            subscriptionSuspended:false,
            subscriptionSuspendedUntil:null,
            subscriptionSuspensionReason:null,
            subscriptionSuspensionMode:null,
            subscriptionSuspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),
            accessBlocked:false,
            blockedUntil:null,
            blockReason:null,
            accessBlockReason:null,
            accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()
          },{merge:true});
        }catch(e2){ console.warn('subscription suspension expiry cleanup',e2); }
        await refreshCourseCards();
        return;
      }

      // Legacy access-block fallback: never blocks a deleted subscription from becoming "subscribe".
      if(e.accessBlocked===true){
        const until=toDate(e.blockedUntil);
        if(!until || until.getTime()>Date.now()){
          const reason=String(e.blockReason||e.accessBlockReason||'تم إيقاف الاشتراك في هذه الدورة.');
          if(currentOpenCourseId()===String(courseId))
            await ejectNow(`اشتراكك في هذه الدورة موقوف حاليًا.\nينتهي الإيقاف: ${formatUntil(until)}\nالسبب: ${reason}`);
          await refreshCourseCards();
          return;
        }
      }
    });
  };

  // Attempting to enter a suspended subscription shows the same suspension dialog.
  // Deleted/inactive subscriptions are intentionally allowed through to the normal code-entry flow.
  const oldOpenCourseSubscription=window.openCourse;
  if(typeof oldOpenCourseSubscription==='function'&&!oldOpenCourseSubscription.__aaSubscriptionGuard){
    const wrapped=async function(courseId){
      if(currentUser&&!isAdmin){
        try{
          const {ref,exists,data}=await getEnrollment(courseId,currentUser.uid);
          if(exists){
            // Deleted/inactive subscriptions must always use the normal code-entry flow.
            // Clear legacy access flags first because older guards may still inspect them.
            if(data.enrollmentActive===false || data.subscriptionDeleted===true){
              if(data.accessBlocked===true || data.codeDeleted===true || data.subscriptionDeleted===true){
                try{
                  await ref.set({
                    enrollmentActive:false,
                    subscriptionDeleted:true,
                    accessBlocked:false,
                    blockedUntil:null,
                    blockReason:null,
                    accessBlockReason:null,
                    codeDeleted:false,
                    subscriptionSuspended:false,
                    subscriptionSuspendedUntil:null,
                    subscriptionSuspensionReason:null
                  },{merge:true});
                }catch(_){}
              }
              return oldOpenCourseSubscription.apply(this,arguments);
            }
            if(isSuspendedEnrollment(data)){
              return showCustomAlert?.('تم إيقاف اشتراكك',buildSuspensionMessage(data));
            }
          }
        }catch(_){}
      }
      return oldOpenCourseSubscription.apply(this,arguments);
    };
    wrapped.__aaSubscriptionGuard=true;
    wrapped.__original=oldOpenCourseSubscription;
    window.openCourse=wrapped;
  }

  // Always start the final watcher after opening a course.
  const oldOpenCourseContentSubscription=window.openCourseContent;
  if(typeof oldOpenCourseContentSubscription==='function'&&!oldOpenCourseContentSubscription.__aaSubscriptionWatcher){
    const wrapped=async function(courseId){
      const result=await oldOpenCourseContentSubscription.apply(this,arguments);
      if(currentUser&&!isAdmin&&currentOpenCourseId()===String(courseId)){
        try{ window.watchCourseAccess(courseId); }catch(_){}
      }
      return result;
    };
    wrapped.__aaSubscriptionWatcher=true;
    wrapped.__original=oldOpenCourseContentSubscription;
    window.openCourseContent=wrapped;
  }

  // On auth/session restore, immediately attach the subscription watcher to the active course.
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden||!currentUser||isAdmin||!currentOpenCourseId())return;
    window.watchCourseAccess?.(currentOpenCourseId());
  });

})();
