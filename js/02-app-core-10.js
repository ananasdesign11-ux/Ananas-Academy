        auth.onAuthStateChanged(async (user) => {
            if (user) {
                document.body.classList.remove('aa-chat-signing-out');
                const previousUid=String(currentUser?.uid||'');
                currentUser = user;
                if(previousUid && previousUid!==String(user.uid)) window.__aaResetChatForAccount?.();
                updateAuthAccountButton(user, currentUserProfile);
                
                try {
                    const adminDoc = await db.collection('admins').doc('main').get();
                    if (adminDoc.exists) {
                        const adminEmails = adminDoc.data().adminEmails || [];
                        isAdmin = adminEmails.includes(user.email);
                    } else { isAdmin = false; }
                } catch (e) { isAdmin = false; }
                document.querySelectorAll('.admin-only').forEach(el => {
                    if (isAdmin) el.classList.add('show'); else el.classList.remove('show');
                });
                document.querySelectorAll('[data-course-admin-actions="1"]').forEach(el => el.classList.toggle('show', !!isAdmin));

                try {
                    const userDoc = await db.collection('users').doc(user.uid).get();
                    if (userDoc.exists) {
                        currentUserProfile = userDoc.data() || {};
                        updateAuthAccountButton(user, currentUserProfile);
                        if (authPopup) authPopup.classList.remove('active');
                    } else {
                        currentUserProfile = { uid:user.uid, email:user.email || '', displayName:user.displayName || '' };
                        if (authPopup) authPopup.classList.add('active');
                        if (authStep1) authStep1.style.display = 'none'; if (authStep2) authStep2.style.display = 'block';
                        const emailInput = document.getElementById('emailInput'); if (emailInput) emailInput.value = '';
                        const passInput = document.getElementById('passInput'); if (passInput) passInput.value = '';
                        const profilePhone = document.getElementById('profilePhone'); if (profilePhone) profilePhone.value = '';
                        const profileGender = document.getElementById('profileGender'); if (profileGender) profileGender.value = 'male';
                        const profileName = document.getElementById('profileName');
                        if (profileName) {
                            if (user.displayName) profileName.value = user.displayName;
                            else profileName.value = '';
                        }
                        if (authStatus) authStatus.textContent = 'Complete your data to finish registration';
                    }
                } catch (error) { console.error(error); }
                renderCourses();
                refreshUserEnrollmentMap(true).then(() => updateCourseActionButtons()).catch(()=>{});
                setTimeout(restoreLastCourseRoute, 350);
            } else {
                // ===== LOGOUT LOGIC =====
                try{window.__aaCleanupAllUiForSignOut?.();}catch(_){}
                window.__aaResetChatForAccount?.();
                currentUser = null; currentUserProfile = {}; isAdmin = false;
                window.__aaViewedProfileUid = '';
                if (window.profileState) { window.profileState.uid = null; window.profileState.isSelf = false; window.profileState.source = null; window.profileState.returnPoint = null; window.profileState.busy = false; }
                document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('show'));
                const t = translations[currentLang] || translations['ar'] || {};
                updateAuthAccountButton(null, {});
                
                // بعد تسجيل الخروج: إغلاق الملف الشخصي وأي صفحة داخل الدورة والعودة مباشرة للصفحة الرئيسية للدورات.
                document.querySelectorAll('#aaRebuiltProfilePage,#ananasV10ProfilePage,#ananasPrivateProfileOverlay,#ananasCanonicalProfilePage,#userProfilePage').forEach(el => {
                    el.classList.remove('active');
                    el.style.removeProperty('display');
                });

                const courseViewsToClose = [
                    ['courseDetailView', 'none'], ['courseLearningView', null], ['fullChatPage', null],
                    ['courseLessonsPage', null], ['courseLessonPlayerPage', null], ['courseDashboard', 'none'],
                    ['courseQuizzesPage', 'none'], ['courseAssignmentsPage', 'none'],
                    ['courseAssignmentDetailPage', null], ['courseChatPage', 'none']
                ];
                courseViewsToClose.forEach(([id, display]) => {
                    const el = document.getElementById(id);
                    if (!el) return;
                    if (display !== null) el.style.display = display;
                    el.classList.remove('active');
                });
                const coursesGrid = document.getElementById('coursesGridContainer');
                if (coursesGrid) coursesGrid.style.display = 'grid';
                const coursesHeader = document.getElementById('coursesListPageHeader');
                if (coursesHeader) coursesHeader.classList.remove('course-list-header-hidden');
                activeCourseId = null; activeLessonId = null;
                if (ytPlayer) { try { ytPlayer.destroy(); } catch(e) {} ytPlayer = null; ytPlayerReady = false; }
                if (typeof destroyLessonVideo === 'function') { try { destroyLessonVideo(); } catch(e) {} }
                if (chatUnsubscribe) { chatUnsubscribe(); chatUnsubscribe = null; }
                if (chatLockUnsubscribe) { chatLockUnsubscribe(); chatLockUnsubscribe = null; }
                if (typeof cancelReply === 'function') cancelReply();
                try { localStorage.removeItem('ananas_last_course_route'); localStorage.removeItem('lastCourseRoute'); localStorage.removeItem('activeCourseRoute'); } catch(e) {}
                renderCourses(); // العودة الفورية للصفحة الرئيسية بدون إعادة جلب الدورات
            }
        });

        if (document.getElementById('saveProfileBtn')) document.getElementById('saveProfileBtn').addEventListener('click', async function () {
            const btn = this; btn.disabled = true; 
            const t = translations[currentLang] || translations['ar'] || {};
            btn.textContent = 'Saving...';
            const nameInput = document.getElementById('profileName'); const name = nameInput ? nameInput.value.trim() : '';
            const genderInput = document.getElementById('profileGender'); const gender = genderInput ? genderInput.value : 'male';
            const codeInput = document.getElementById('countryCode'); const code = codeInput ? codeInput.value : '+966';
            const phoneInput = document.getElementById('profilePhone'); const phone = phoneInput ? phoneInput.value.trim() : '';
            if (!name) {
                if (authStatus) authStatus.textContent = 'Please enter your name';
                btn.disabled = false; btn.textContent = t.saveProfileLabel || 'Complete Sign Up'; return;
            }
            if (currentUser) {
                try {
                    await currentUser.updateProfile({ displayName: name });
                    await db.collection('users').doc(currentUser.uid).set({
                        uid: currentUser.uid, email: currentUser.email, displayName: name, gender: gender, phone: code + phone, createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    if (authPopup) authPopup.classList.remove('active');
                } catch (error) {
                    if (authStatus) authStatus.textContent = 'Error: ' + error.message;
                }
            }
            btn.disabled = false; btn.textContent = t.saveProfileLabel || 'Complete Sign Up';
        });

        // ================================================================
        // 8. أحداث الواجهة والتهيئة
        // ================================================================
        // اللغة العربية هي اللغة الوحيدة للمنصة.
        currentLang = 'ar';

        if (document.getElementById('themeToggle')) document.getElementById('themeToggle').addEventListener('click', () => {
            document.body.classList.toggle('light-mode');
            const isLight = document.body.classList.contains('light-mode');
            const logo = document.getElementById('siteLogo');
            if (logo) logo.src = isLight ? 'https://i.postimg.cc/q7Frnj7k/image.png' : 'https://i.postimg.cc/WbmsKG5y/image.png';
            const themeIcon = document.getElementById('themeToggle');
            if (themeIcon) themeIcon.innerHTML = isLight ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
            persistCourseState();
        });


        // ===== Button interaction / ripple =====
        document.addEventListener('click', function(e) {
            const target = e.target.closest('button, .btn, .dashboard-btn, .nav-btn, .auth-btn');
            if(!target || target.disabled) return;
            if(getComputedStyle(target).position === 'static') target.style.position = 'relative';
            target.style.overflow = 'hidden';
            const rect = target.getBoundingClientRect();
            const ripple = document.createElement('span');
            ripple.className = 'ripple-effect';
            const size = Math.max(rect.width, rect.height);
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = (e.clientX - rect.left - size/2) + 'px';
            ripple.style.top = (e.clientY - rect.top - size/2) + 'px';
            target.appendChild(ripple);
            setTimeout(()=>ripple.remove(),600);
        });

        // ================================================================
        // 9. التهيئة النهائية واخفاء شاشة التحميل
        // ================================================================
        (async function init() {
            // Load the courses immediately and independently from remote text settings.
            // This prevents the courses page from staying empty until another action
            // (such as creating a new course) triggers loadCourses().
            const coursesPromise = loadCourses(false).catch(error => {
                console.error('Initial courses load failed:', error);
            });

            // Translations are loaded in parallel so a slow/failed texts document
            // can never block the first courses render.
            const translationsPromise = loadTranslations().catch(error => {
                console.error('Initial translations load failed:', error);
            });

            await Promise.allSettled([coursesPromise, translationsPromise]);

            // Re-render once after translations are ready, without another Firebase read.
            renderCourses();
            updateCourseActionButtons();

            // Hide Loading Screen with a smooth fade, without delaying the interactive UI.
            const loadingScreen = document.getElementById('loadingScreen');
            if (loadingScreen) {
                loadingScreen.classList.add('fade-out');
                setTimeout(() => {
                    loadingScreen.style.display = 'none';
                }, 350);
            }
        })();

        // ================================================================
        // 10. دالة حفظ النصوص الخاصة بصفحة الدورات
        // ================================================================
        document.getElementById('editCourseTextsBtn').addEventListener('click', () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'هذا الإجراء متاح للمشرف فقط.');
            const ids = [
                'editCPTCoursesPageTitleAr', 'editCPTCoursesPageTitleEn',
                'editCPTBackCoursesAr', 'editCPTBackCoursesEn',
                'editCPTLessonsLblAr', 'editCPTLessonsLblEn',
                'editCPTHoursLblAr', 'editCPTHoursLblEn',
                'editCPTQuizzesLblAr', 'editCPTQuizzesLblEn',
                'editCPTStudentsLblAr', 'editCPTStudentsLblEn',
                'editCPTLbTitleAr', 'editCPTLbTitleEn',
                'editCPTLessonsTitleAr', 'editCPTLessonsTitleEn',
                'editCPTChatTitleAr', 'editCPTChatTitleEn',
                'editCPTChatPlaceholderAr', 'editCPTChatPlaceholderEn',
                'editCPTEnrollBtnAr', 'editCPTEnrollBtnEn',
                'editCPTLessonAr', 'editCPTLessonEn',
                'editCPTQuizLabelAr', 'editCPTQuizLabelEn',
                'editCPTCompletedAr', 'editCPTCompletedEn',
                'editCPTEnrolledMsgAr', 'editCPTEnrolledMsgEn',
                'editCPTAddCourseTitleAr', 'editCPTAddCourseTitleEn',
                'editCPTManageCodesTitleAr', 'editCPTManageCodesTitleEn',
                'editCPTSkipAdAr', 'editCPTSkipAdEn',
                'editCPTSpeedAr', 'editCPTSpeedEn',
                'editCPTQualityAr', 'editCPTQualityEn',
                'editCPTSeekFwdAr', 'editCPTSeekFwdEn',
                'editCPTSeekBwdAr', 'editCPTSeekBwdEn'
            ];
            const arKeys = [
                'coursesPageTitle','backToCoursesText','cLessonsLbl','cHoursLbl','cQuizzesLbl','cStudentsLbl',
                'lbTitle','lessonsTitle','chatTitle','chatPlaceholder','enrollBtn','lesson','quizLabel',
                'completed','enrolledMsg','addCourseModalTitle','manageCodesTitle',
                'skipAd','speed','quality','seekFwd','seekBwd'
            ];
            const enKeys = [
                'coursesPageTitle','backToCoursesText','cLessonsLbl','cHoursLbl','cQuizzesLbl','cStudentsLbl',
                'lbTitle','lessonsTitle','chatTitle','chatPlaceholder','enrollBtn','lesson','quizLabel',
                'completed','enrolledMsg','addCourseModalTitle','manageCodesTitle',
                'skipAd','speed','quality','seekFwd','seekBwd'
            ];

            for(let i=0; i<ids.length; i+=2) {
                const arId = ids[i]; const enId = ids[i+1];
                const kIndex = Math.floor(i/2);
                const arEl = document.getElementById(arId); const enEl = document.getElementById(enId);
                if(arEl) arEl.value = translations['ar']?.[arKeys[kIndex]] || '';
                if(enEl) enEl.value = translations['en']?.[enKeys[kIndex]] || '';
            }
            document.getElementById('editCoursePageTextsModal').classList.add('active');
        });

        window.saveCoursePageTexts = async function() {
            const updates = {};
            const ids = [
                'editCPTCoursesPageTitleAr', 'editCPTCoursesPageTitleEn',
                'editCPTBackCoursesAr', 'editCPTBackCoursesEn',
                'editCPTLessonsLblAr', 'editCPTLessonsLblEn',
                'editCPTHoursLblAr', 'editCPTHoursLblEn',
                'editCPTQuizzesLblAr', 'editCPTQuizzesLblEn',
                'editCPTStudentsLblAr', 'editCPTStudentsLblEn',
                'editCPTLbTitleAr', 'editCPTLbTitleEn',
                'editCPTLessonsTitleAr', 'editCPTLessonsTitleEn',
                'editCPTChatTitleAr', 'editCPTChatTitleEn',
                'editCPTChatPlaceholderAr', 'editCPTChatPlaceholderEn',
                'editCPTEnrollBtnAr', 'editCPTEnrollBtnEn',
                'editCPTLessonAr', 'editCPTLessonEn',
                'editCPTQuizLabelAr', 'editCPTQuizLabelEn',
                'editCPTCompletedAr', 'editCPTCompletedEn',
                'editCPTEnrolledMsgAr', 'editCPTEnrolledMsgEn',
                'editCPTAddCourseTitleAr', 'editCPTAddCourseTitleEn',
                'editCPTManageCodesTitleAr', 'editCPTManageCodesTitleEn',
                'editCPTSkipAdAr', 'editCPTSkipAdEn',
                'editCPTSpeedAr', 'editCPTSpeedEn',
                'editCPTQualityAr', 'editCPTQualityEn',
                'editCPTSeekFwdAr', 'editCPTSeekFwdEn',
                'editCPTSeekBwdAr', 'editCPTSeekBwdEn'
            ];
            const arKeys = [
                'coursesPageTitle','backToCoursesText','cLessonsLbl','cHoursLbl','cQuizzesLbl','cStudentsLbl',
                'lbTitle','lessonsTitle','chatTitle','chatPlaceholder','enrollBtn','lesson','quizLabel',
                'completed','enrolledMsg','addCourseModalTitle','manageCodesTitle',
                'skipAd','speed','quality','seekFwd','seekBwd'
            ];
            const enKeys = [
                'coursesPageTitle','backToCoursesText','cLessonsLbl','cHoursLbl','cQuizzesLbl','cStudentsLbl',
                'lbTitle','lessonsTitle','chatTitle','chatPlaceholder','enrollBtn','lesson','quizLabel',
                'completed','enrolledMsg','addCourseModalTitle','manageCodesTitle',
                'skipAd','speed','quality','seekFwd','seekBwd'
            ];
            
            // المنصة عربية فقط: احفظ الحقول العربية ولا تنشئ أي نصوص إنجليزية.
            for(let i=0; i<ids.length; i+=2) {
                const el = document.getElementById(ids[i]);
                if(el) {
                    const key = arKeys[Math.floor(i/2)];
                    updates[`ar.${key}`] = el.value.trim();
                }
            }
            await saveToFirestore(updates, null, 'editCoursePageTextsModal');
        };


        const finishQuizButton=document.getElementById('finishQuizBtn');
        if(finishQuizButton){
            finishQuizButton.removeAttribute('onclick');
            finishQuizButton.addEventListener('click',function(e){e.preventDefault();if(!this.disabled)window.submitQuiz();});
        }

        async function restoreLastCourseRoute(){
            if(window.__restoredCourseRoute || !currentUser) return;
            try{
                let st=null;
                const lastSnap=await db.collection('users').doc(currentUser.uid).collection('courseState').doc('last').get();
                if(lastSnap.exists) st=lastSnap.data()||null;
                if(st?.courseId && st.courseId!==activeCourseId){ const exact=await db.collection('users').doc(currentUser.uid).collection('courseState').doc(st.courseId).get(); if(exact.exists) st=exact.data()||st; }
                if(!st || !st.courseId) return;
                const course=coursesData.find(c=>c.id===st.courseId); if(!course) return;
                window.__restoredCourseRoute=true;
                await openCourseContent(st.courseId);
                if(st.page==='overview')return;
                document.getElementById('courseOverviewContainer').style.display='none';
                document.getElementById('courseDashboard').style.display='flex';
                if(st.page==='dashboard')return;
                if(st.page==='learning'){switchCoursePage('learning');return;}
                if(st.page==='quizzes'){
                    switchCoursePage('quizzes');
                    if(st.quizId) setTimeout(()=>window.openQuiz(st.courseId,st.quizId,true),120);
                    return;
                }
                if(st.page==='assignments'){
                    switchCoursePage('assignments');
                    if(st.assignmentId) setTimeout(()=>window.openAssignmentDetail(st.courseId,st.assignmentId,true),120);
                    return;
                }
                if(st.page==='chat'){switchCoursePage('chat');return;}
                if(st.page==='lessonPlayer'&&st.lessonId){
                    switchCoursePage('learning');
                    const wait=()=>{if(lessonListCache.some(l=>l.id===st.lessonId)){openLessonPlayer(st.courseId,st.lessonId);}else setTimeout(wait,120);}; wait();
                }
            }catch(e){console.warn('restore route failed',e);} finally { setTimeout(()=>window.__restoredCourseRoute=false,300); }
        }
        // ===== Persistent page / language / theme state =====
        function restorePersistentState(){
            try{
                const raw=localStorage.getItem('ananas.lastCourseState'); if(!raw)return;
                const st=JSON.parse(raw); currentLang='ar';
                if(st.theme==='dark')document.body.classList.remove('light-mode'); else if(st.theme==='light')document.body.classList.add('light-mode');
            }catch(e){}
        }
        restorePersistentState();
        currentLang = 'ar';
        applyTranslations('ar');

        const adminGuardObserver=new MutationObserver((mutations)=>{
            if(!mutations.length)return;
            mutations.forEach(m=>m.addedNodes.forEach(node=>{
                if(node.nodeType!==1)return;
                if(node.matches?.('.admin-only')) node.classList.toggle('show',!!isAdmin);
                node.querySelectorAll?.('.admin-only').forEach(el=>el.classList.toggle('show',!!isAdmin));
            }));
        });
        adminGuardObserver.observe(document.body,{subtree:true,childList:true});

    

/* ===== FINAL PATCH: persistent course route + direct linked quiz/assignment + soft-deleted chat ===== */
(function(){
  function routeState(){
    return {uid:currentUser?.uid||'guest',courseId:activeCourseId,lessonId:activeLessonId||null,page:currentCoursePage,quizId:activeQuizId||null,assignmentId:window.activeAssignmentDetailId||null,lang:'ar',theme:document.body.classList.contains('light-mode')?'light':'dark'};
  }
  window.persistCourseState=function(){try{localStorage.setItem('ananas.lastCourseState',JSON.stringify(routeState()));}catch(e){}}

  /* Remember the exact page/item, including a quiz or assignment detail. */
  const __origSwitchCoursePage=window.switchCoursePage||switchCoursePage;
  window.switchCoursePage=function(page){
    if(currentCoursePage==='lessonPlayer' && page!=='lessonPlayer') {
      try{
        if(['quizzes','assignments','files','chat'].includes(page)) pauseLessonForInternalNavigation();
        else stopLessonForNavigation();
      }catch(e){}
    }
    return __origSwitchCoursePage(page);
  };

  /* Re-open the last route after a temporary suspension expires or is cancelled. */
  const __origOpenCourseContent=window.openCourseContent||openCourseContent;
  window.openCourseContent=async function(courseId){
    await __origOpenCourseContent(courseId);
    // Do not restore an old in-course route after an explicit course selection.
    if(window.__openingCourseFromCourses || window.__restoringCourseRoute) return;
    const raw=localStorage.getItem('ananas.lastCourseState'); if(!raw||!currentUser)return;
    let st; try{st=JSON.parse(raw);}catch(e){return;}
    if(st.uid!==currentUser.uid || st.courseId!==courseId || !st.page || st.page==='overview') return;
    window.__restoringCourseRoute=true;
    try{
      if(st.page==='dashboard') return;
      if(st.page==='learning'){__origSwitchCoursePage('learning');return;}
      if(st.page==='lessonPlayer'&&st.lessonId){
        __origSwitchCoursePage('learning');
        const wait=()=>{if(lessonListCache.some(l=>l.id===st.lessonId)){openLessonPlayer(courseId,st.lessonId);}else setTimeout(wait,120);}; wait(); return;
      }
      if(st.page==='quizzes'){
        __origSwitchCoursePage('quizzes');
        if(st.quizId){setTimeout(()=>window.openQuiz(courseId,st.quizId,true),100);} return;
      }
      if(st.page==='assignments'){
        __origSwitchCoursePage('assignments');
        if(st.assignmentId)setTimeout(()=>window.openAssignmentDetail(courseId,st.assignmentId,true),100); return;
      }
      if(st.page==='chat'){__origSwitchCoursePage('chat');return;}
    }finally{setTimeout(()=>window.__restoringCourseRoute=false,150);}
  };

  /* Save quiz/assignment identity whenever it is opened. */
  const __oldOpenQuiz=window.openQuiz;
  window.openQuiz=async function(courseId,quizId,fromLesson=false){
    if(!fromLesson){
      persistCourseState();
    }
    if(!currentUser){triggerAuth();return;}
    const proceed=async()=>{
      const doc=await db.collection('courses').doc(courseId).collection('quizzes').doc(quizId).get();
      if(!doc.exists)return showCustomAlert('خطأ','الاختبار غير موجود');
      const q=doc.data()||{};
      activeQuizId=quizId;activeQuizData=q;currentQuestionIndex=0;quizUserAnswers={};totalXPGained=0;quizCorrections=[];
      currentCoursePage='quizzes';
      document.getElementById('quizStartScreen').style.display='block';
      document.getElementById('quizActiveScreen').style.display='none';
      document.getElementById('quizResultScreen').style.display='none';
      const rl=document.getElementById('quizResultLoading');if(rl)rl.style.display='none';
      document.getElementById('quizStartTitle').textContent=q.titleAr||'اختبار';
      document.getElementById('quizStartDesc').textContent=`يتكون هذا الاختبار من ${(q.questions||[]).length} سؤال.`;
      document.getElementById('quizHeaderTitle').textContent=q.titleAr||'اختبار';
      addQuizRouteButtons(fromLesson);
      document.getElementById('quizOverlay').classList.add('active');
      persistCourseState();
    };
    if(fromLesson) return proceed();
    showCustomConfirm('تأكيد الدخول','هل أنت متأكد من بدء هذا الاختبار؟',proceed,()=>{});
  };

  function addQuizRouteButtons(fromLesson){
    const c=document.getElementById('quizContainer'); if(!c)return;
    let nav=document.getElementById('quizRouteNav');
    if(!nav){nav=document.createElement('div');nav.id='quizRouteNav';nav.style.cssText='display:flex;gap:8px;justify-content:flex-start;align-items:center;flex-wrap:wrap;margin:0 0 18px;';c.insertBefore(nav,c.firstChild);}
    nav.innerHTML=`<button type="button" class="full-page-back-btn" title="العودة للحصة" onclick="returnToQuizLesson()"><i class="fas fa-video"></i></button><button type="button" class="full-page-back-btn" title="الاختبارات" onclick="returnToQuizList()"><i class="fas fa-question-circle"></i></button>`;
    nav.dataset.fromLesson=fromLesson?'1':'0';
  }
  window.returnToQuizLesson=function(){
    const lid=activeLessonId||(()=>{try{return JSON.parse(localStorage.getItem('ananas.lastCourseState')||'{}').lessonId}catch(e){return null}})();
    document.getElementById('quizOverlay')?.classList.remove('active');activeQuizId=null;activeQuizData=null;
    if(activeCourseId&&lid){__origSwitchCoursePage('learning');setTimeout(()=>openLessonPlayer(activeCourseId,lid),50);}else if(activeCourseId)__origSwitchCoursePage('learning');
    persistCourseState();
  };
  window.returnToQuizList=function(){document.getElementById('quizOverlay')?.classList.remove('active');activeQuizId=null;activeQuizData=null;if(activeCourseId)__origSwitchCoursePage('quizzes');persistCourseState();};

  const __oldOpenAssignment=window.openAssignmentDetail;
  window.openAssignmentDetail=async function(courseId,assignmentId,fromLesson=false){
    window.activeAssignmentDetailId=assignmentId;currentCoursePage='assignments';persistCourseState();
    await __oldOpenAssignment(courseId,assignmentId);
    const page=document.getElementById('courseAssignmentDetailPage');if(!page)return;
    let nav=document.getElementById('assignmentRouteNav');
    if(!nav){nav=document.createElement('div');nav.id='assignmentRouteNav';nav.style.cssText='display:flex;gap:8px;align-items:center;margin-bottom:14px;';page.querySelector('.page-title')?.prepend(nav);}
    nav.innerHTML=`<button type="button" class="full-page-back-btn" title="العودة للحصة" onclick="returnToAssignmentLesson()"><i class="fas fa-video"></i></button><button type="button" class="full-page-back-btn" title="الواجبات" onclick="returnToAssignmentList()"><i class="fas fa-paint-brush"></i></button>`;
  };
  window.returnToAssignmentLesson=function(){const lid=activeLessonId||(()=>{try{return JSON.parse(localStorage.getItem('ananas.lastCourseState')||'{}').lessonId}catch(e){return null}})();document.getElementById('courseAssignmentDetailPage')?.classList.remove('active');if(activeCourseId&&lid){__origSwitchCoursePage('learning');setTimeout(()=>openLessonPlayer(activeCourseId,lid),50);}else if(activeCourseId)__origSwitchCoursePage('learning');persistCourseState();};
  window.returnToAssignmentList=function(){window.activeAssignmentDetailId=null;document.getElementById('courseAssignmentDetailPage')?.classList.remove('active');if(activeCourseId)__origSwitchCoursePage('assignments');persistCourseState();};

  /* Clicking the buttons under a lesson opens the actual linked item, not its list. */
  window.renderLessonRelatedActions=async function(courseId,lessonId){
    const area=document.getElementById('lessonRelatedActions');if(!area)return;area.innerHTML='';
    try{
      const qs=await db.collection('courses').doc(courseId).collection('quizzes').where('lessonId','==',lessonId).get();
      qs.forEach(doc=>{const b=document.createElement('button');b.className='related-action';b.innerHTML='<i class="fas fa-question-circle"></i> اختبار الحصة';b.onclick=()=>window.openQuiz(courseId,doc.id,true);area.appendChild(b);});
      const as=await db.collection('courses').doc(courseId).collection('assignments').where('lessonId','==',lessonId).get();
      as.forEach(doc=>{const b=document.createElement('button');b.className='related-action';b.innerHTML='<i class="fas fa-paint-brush"></i> واجب الحصة';b.onclick=()=>window.openAssignmentDetail(courseId,doc.id,true);area.appendChild(b);});
    }catch(e){console.error('related actions',e);}
  };

  /* Soft-delete chat messages: admins see the deleted message marked as deleted; students see a placeholder. */
  window.deleteChatMessage=async function(courseId,msgId,skipConfirm=false){
    if(!currentUser)return triggerAuth();
    const ref=db.collection('courses').doc(courseId).collection('chat').doc(msgId),snap=await ref.get();if(!snap.exists)return;
    const m=snap.data()||{};if(m.userId!==currentUser.uid&&!isAdmin)return showCustomAlert('غير مسموح','لا يمكنك حذف هذه الرسالة.');
    const remove=async()=>{await ref.update({deleted:true,deletedAt:firebase.firestore.FieldValue.serverTimestamp(),deletedBy:currentUser.uid});};
    if(skipConfirm)return remove();
    showCustomConfirm('حذف الرسالة من الجميع','سيتم حذف هذه الرسالة من جميع المشاركين وستظهر للمشرف كرسالة محذوفة. هل تريد المتابعة؟',remove,()=>{});
  };
  /* Ensure the enrollment agreement is explicit and cannot be bypassed. */
  const agree=document.getElementById('enrollTermsAgree'),continueBtn=document.getElementById('enrollTermsContinueBtn');
  if(agree&&continueBtn){const sync=()=>{continueBtn.disabled=!agree.checked;continueBtn.style.opacity=agree.checked?'1':'.5';continueBtn.style.cursor=agree.checked?'pointer':'not-allowed';};agree.addEventListener('change',sync);sync();}
})();
