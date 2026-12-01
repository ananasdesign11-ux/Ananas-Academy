                // ================================================================
        // ===== REST OF EXISTING FUNCTIONS (LESSONS, COMPLETION, QUIZZES, ETC) =====
        // ================================================================

        document.getElementById('addLessonBtn').addEventListener('click', () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'إضافة الحصص متاحة للمشرف فقط.');
            if(!activeCourseId) return showCustomAlert('تنبيه', 'الرجاء فتح الدورة أولاً.');
            // This button is always the CREATE flow. Clear any stale lesson id
            // left by a previous edit so we never call update() for a new lesson.
            editingCourseId = null;
            document.getElementById('addLessonModal').classList.add('active');
            // Reset forms
            document.getElementById('addLessonTitleAr').value = '';
            document.getElementById('addLessonTitleEn').value = '';
            document.getElementById('addLessonType').value = 'video';
            document.getElementById('addLessonUrl').value = '';
            document.getElementById('addLessonDuration').value = '';
            document.getElementById('addLessonXP').value = '';
            document.getElementById('addLessonHasAssignment').checked = false;
            document.getElementById('assignmentXPHidden').style.display = 'none';
            document.getElementById('addLessonAssignmentTitleAr').value = '';
            document.getElementById('addLessonAssignmentTitleEn').value = '';
            document.getElementById('addLessonAssignmentXP').value = 50;
            document.getElementById('addLessonModalTitle').textContent = translations[currentLang]?.addLessonModalTitle || 'Add New Lesson';
            
            const originalSave = window.saveLesson;
            window.saveLesson = async function() {
                const titleAr = safeGetValue('addLessonTitleAr');
                const titleEn = safeGetValue('addLessonTitleEn');
                const type = document.getElementById('addLessonType').value;
                const url = safeGetValue('addLessonUrl');
                const duration = parseInt(safeGetValue('addLessonDuration')) || 0;
                const xpReward = parseInt(safeGetValue('addLessonXP')) || 0;
                const hasAssignment = document.getElementById('addLessonHasAssignment').checked;
                const assignmentXP = parseInt(safeGetValue('addLessonAssignmentXP')) || 50;
                const assignmentTitleAr = safeGetValue('addLessonAssignmentTitleAr');
                const assignmentTitleEn = safeGetValue('addLessonAssignmentTitleEn');
                
                if(!titleAr || !url) return showCustomAlert('خطأ', 'يرجى إدخال عنوان الحصة ورابطها.');

                try {
                    const lessonData = { 
                        titleAr, titleEn: titleAr, type, url, duration, xpReward,
                        hasAssignment: hasAssignment,
                        order: new Date().getTime() 
                    };
                    if(editingCourseId) {
                        await db.collection('courses').doc(activeCourseId).collection('lessons').doc(editingCourseId).update(lessonData);
                        editingCourseId = null;
                    } else {
                        const newLessonRef = await db.collection('courses').doc(activeCourseId).collection('lessons').add(lessonData);
                        // ===== Create Assignment if required =====
                        if(hasAssignment && assignmentTitleAr) {
                            await db.collection('courses').doc(activeCourseId).collection('assignments').add({
                                titleAr: assignmentTitleAr,
                                titleEn: assignmentTitleAr,
                                lessonId: newLessonRef.id,
                                xpReward: assignmentXP,
                                descAr: 'تصميم مطلوب في هذه الحصة',
                                descEn: 'تصميم مطلوب في هذه الحصة',
                                submissions: [],
                                createdAt: firebase.firestore.FieldValue.serverTimestamp()
                            });
                        }
                    }
                    
                    // Always recalculate from the actual lessons collection so add/edit
                    // operations keep both counters and displayed minutes authoritative.
                    await recalculateCourseDuration(activeCourseId, { render: false });
                    
                    document.getElementById('addLessonModal').classList.remove('active');
                    window.__aaInvalidateCourseReadCache?.(activeCourseId,'lessons');
                    window.__aaInvalidateCourseReadCache?.(activeCourseId,'assignments');
                    loadLessonsForCourse(activeCourseId);
                    loadCourses(true); // Update list stats
                    window.saveLesson = originalSave;
                    editingCourseId = null;
                    showCustomAlert('تم الحفظ', 'تم حفظ الحصة بنجاح!');
                } catch (error) {
                    window.saveLesson = originalSave;
                    editingCourseId = null;
                    showCustomAlert('خطأ', 'خطأ: ' + error.message);
                }
            };
            document.getElementById('addLessonModal').classList.add('active');
        });
        
        // Toggle Assignment fields in add lesson modal
        document.getElementById('addLessonHasAssignment').addEventListener('change', function() {
            document.getElementById('assignmentXPHidden').style.display = this.checked ? 'block' : 'none';
        });

        window.editLesson = async function(courseId, lessonId) {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'تعديل الحصص متاح للمشرف فقط.');
            editingCourseId = lessonId;
            const doc = await db.collection('courses').doc(courseId).collection('lessons').doc(lessonId).get();
            if(!doc.exists) return showCustomAlert('خطأ', 'الحصة غير موجودة');
            const l = doc.data();
            document.getElementById('addLessonTitleAr').value = l.titleAr;
            document.getElementById('addLessonTitleEn').value = l.titleEn;
            document.getElementById('addLessonType').value = l.type;
            document.getElementById('addLessonUrl').value = l.url;
            document.getElementById('addLessonDuration').value = l.duration;
            document.getElementById('addLessonXP').value = l.xpReward;
            
            // Populate Assignment fields
            document.getElementById('addLessonHasAssignment').checked = l.hasAssignment || false;
            document.getElementById('assignmentXPHidden').style.display = l.hasAssignment ? 'block' : 'none';
            // Fetch the linked assignment to pre-populate
            if(l.hasAssignment) {
                const assignSnapshot = await db.collection('courses').doc(courseId).collection('assignments').where('lessonId', '==', lessonId).get();
                if(!assignSnapshot.empty) {
                    const assignData = assignSnapshot.docs[0].data();
                    document.getElementById('addLessonAssignmentTitleAr').value = assignData.titleAr || '';
                    document.getElementById('addLessonAssignmentTitleEn').value = assignData.titleEn || '';
                    document.getElementById('addLessonAssignmentXP').value = assignData.xpReward || 50;
                }
            }
            
            document.getElementById('addLessonModalTitle').textContent = 'تعديل الحصة';
            const originalSave = window.saveLesson;
            window.saveLesson = async function() {
                const titleAr = safeGetValue('addLessonTitleAr');
                const titleEn = safeGetValue('addLessonTitleEn');
                const type = document.getElementById('addLessonType').value;
                const url = safeGetValue('addLessonUrl');
                const duration = parseInt(safeGetValue('addLessonDuration')) || 0;
                const xpReward = parseInt(safeGetValue('addLessonXP')) || 0;
                const hasAssignment = document.getElementById('addLessonHasAssignment').checked;
                const assignmentXP = parseInt(safeGetValue('addLessonAssignmentXP')) || 50;
                const assignmentTitleAr = safeGetValue('addLessonAssignmentTitleAr');
                const assignmentTitleEn = safeGetValue('addLessonAssignmentTitleEn');

                if(!titleAr || !url) return showCustomAlert('خطأ', 'يرجى إدخال عنوان الحصة ورابطها.');
                await db.collection('courses').doc(courseId).collection('lessons').doc(lessonId).update({
                    titleAr, titleEn: titleAr, type, url, duration, xpReward, hasAssignment
                });
                
                // Update or Create Assignment
                const assignSnapshot = await db.collection('courses').doc(courseId).collection('assignments').where('lessonId', '==', lessonId).get();
                if(hasAssignment && assignmentTitleAr) {
                    if(!assignSnapshot.empty) {
                        await assignSnapshot.docs[0].ref.update({
                            titleAr: assignmentTitleAr,
                            titleEn: assignmentTitleAr,
                            xpReward: assignmentXP
                        });
                    } else {
                        await db.collection('courses').doc(courseId).collection('assignments').add({
                            titleAr: assignmentTitleAr,
                            titleEn: assignmentTitleAr,
                            lessonId: lessonId,
                            xpReward: assignmentXP,
                            descAr: 'تصميم مطلوب في هذه الحصة',
                            descEn: 'تصميم مطلوب في هذه الحصة',
                            submissions: [],
                            createdAt: firebase.firestore.FieldValue.serverTimestamp()
                        });
                    }
                } else if(!hasAssignment && !assignSnapshot.empty) {
                    // Remove assignment if unchecked
                    await assignSnapshot.docs[0].ref.delete();
                }

                await recalculateCourseDuration(courseId, { render: false });
                document.getElementById('addLessonModal').classList.remove('active');
                window.__aaInvalidateCourseReadCache?.(courseId,'lessons');
                window.__aaInvalidateCourseReadCache?.(courseId,'assignments');
                loadLessonsForCourse(courseId);
                window.saveLesson = originalSave;
                showCustomAlert('تم التعديل', 'تم تعديل الحصة بنجاح!');
            };
            document.getElementById('addLessonModal').classList.add('active');
        };

        window.deleteLesson = async function(courseId, lessonId) {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'حذف الحصص متاح للمشرف فقط.');
            showCustomConfirm('تأكيد الحذف', 'هل أنت متأكد من حذف هذه الحصة؟', async () => {
                const doc = await db.collection('courses').doc(courseId).collection('lessons').doc(lessonId).get();
                if(!doc.exists) return;
                const l = doc.data();
                await db.collection('courses').doc(courseId).collection('lessons').doc(lessonId).delete();
                
                // Recalculate from the remaining live lessons so deleted lessons never count.
                await recalculateCourseDuration(courseId, { render: false });
                document.querySelector(`#lessonsCardsContainer .lesson-card[data-id="${lessonId}"]`)?.remove();
                if(!document.querySelector('#lessonsCardsContainer .lesson-card')) document.getElementById('lessonsCardsContainer').innerHTML='<p style="color:var(--text-muted);text-align:center;grid-column:1/-1;padding:50px;">لا توجد حصص مضافة بعد.</p>';
                window.__aaInvalidateCourseReadCache?.(courseId,'lessons');
                window.__aaInvalidateCourseReadCache?.(courseId,'assignments');
                loadLessonsForCourse(courseId);
                loadCourses();
                showCustomAlert('تم الحذف', 'تم حذف الحصة.');
            });
        };

        // === Lesson Assignment Link Logic ===
        async function renderLessonAssignmentLink(courseId, lessonId) {
            const area = document.getElementById('activeLessonQuizzes');
            // Remove old link if exists
            let existingLink = area.querySelector('.lesson-assignment-container');
            if(existingLink) existingLink.remove();

            if(!currentUser || !courseId || !lessonId) return;
            
            // Check if lesson has assignment
            const lessonSnap = await db.collection('courses').doc(courseId).collection('lessons').doc(lessonId).get();
            if(!lessonSnap.exists || !lessonSnap.data().hasAssignment) return;

            const container = document.createElement('div');
            container.className = 'lesson-assignment-container';
            container.style.cssText = 'margin-top: 10px; border-top: 1px solid var(--border); padding-top: 15px; text-align: center;';

            const btn = document.createElement('button');
            btn.className = 'btn btn-primary';
            btn.textContent = 'انتقال إلى صفحة الواجبات';
            btn.style.cssText = 'padding: 10px 20px; background: var(--accent-gradient); color:#fff; border:none; border-radius:var(--btn-radius); font-weight:700; cursor:pointer; transition: all 0.3s ease; box-shadow: 0 4px 12px rgba(108, 92, 231, 0.3);';
            btn.onclick = function() {
                switchCoursePage('assignments');
            };
            container.appendChild(btn);
            area.appendChild(container);
        }


        // ================================================================
        // ===== FULL LESSONS PAGE + YOUTUBE-LIKE PLAYER
        // ================================================================
        let lessonPlayer = null;
        let lessonPlayerReady = false;
        let lessonPlaybackTimer = null;
        let lessonControlsHideTimer = null;

        function clearLessonControlsHideTimer(){
            if(lessonControlsHideTimer){
                clearTimeout(lessonControlsHideTimer);
                lessonControlsHideTimer=null;
            }
        }

        function showLessonControls(delay=2800){
            const wrapper=document.getElementById('lessonVideoWrapper');
            if(!wrapper) return;
            clearLessonControlsHideTimer();
            wrapper.classList.remove('lesson-controls-hidden');
            if(currentCoursePage!=='lessonPlayer') return;
            lessonControlsHideTimer=setTimeout(()=>{
                if(currentCoursePage==='lessonPlayer'){
                    wrapper.classList.add('lesson-controls-hidden');
                    wrapper.classList.remove('lesson-touch-controls-visible');
                }
                lessonControlsHideTimer=null;
            },Math.max(1200,Number(delay)||2800));
        }

        function hideLessonControlsNow(){
            const wrapper=document.getElementById('lessonVideoWrapper');
            clearLessonControlsHideTimer();
            if(wrapper){
                wrapper.classList.add('lesson-controls-hidden');
                wrapper.classList.remove('lesson-touch-controls-visible');
            }
        }

        function bindLessonControlsAutoHide(){
            const wrapper=document.getElementById('lessonVideoWrapper');
            if(!wrapper || wrapper.dataset.controlsAutoHideBound==='1') return;
            wrapper.dataset.controlsAutoHideBound='1';
            const wake=(event)=>{
                if(currentCoursePage!=='lessonPlayer') return;
                const wasHidden=wrapper.classList.contains('lesson-controls-hidden');
                if(event?.type==='pointerdown' && event.pointerType==='touch'){
                    /* On touch devices, touching the video never toggles playback.
                       The center button is the only touch control for play/pause. */
                    wrapper.dataset.touchInteraction='1';
                    wrapper.dataset.touchRevealOnly=wasHidden?'1':'0';
                }else if(event?.type==='pointerdown'){
                    delete wrapper.dataset.touchInteraction;
                    delete wrapper.dataset.touchRevealOnly;
                }
                showLessonControls();
                if(typeof updateLessonCenterButton==='function')updateLessonCenterButton();
                if(event?.type==='pointerdown' && event.pointerType==='touch'){
                    wrapper.classList.add('lesson-touch-controls-visible');
                    wrapper.classList.add('show-center-play');
                    if(typeof updateLessonCenterButton==='function')updateLessonCenterButton();
                }
            };
            wrapper.addEventListener('pointermove',wake,{passive:true});
            wrapper.addEventListener('pointerdown',wake,{passive:true});
            wrapper.addEventListener('click',wake,true);
            wrapper.addEventListener('focusin',wake);
        }
        let lessonCurrentData = null;
        let lessonListCache = [];
        let lessonWatchState = { lessonId:null, watchedSeconds:0, lastTick:null, duration:0, granted:false, cheatDetected:false, lastObservedPosition:0, naturallyEnded:false, intentionalForwardSeekSeconds:0 };
        let lessonCompletionInFlight = false;

        function getYouTubeId(url) {
            if(!url) return null;
            const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
            return m ? m[1] : null;
        }

        function formatVideoTime(seconds) {
            seconds = Math.max(0, Math.floor(Number(seconds) || 0));
            const h = Math.floor(seconds/3600);
            const m = Math.floor((seconds%3600)/60);
            const s = seconds%60;
            return (h ? String(h).padStart(2,'0')+':' : '') + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
        }

        async function loadLessonsForCourse(courseId) {
            const container=document.getElementById('lessonsCardsContainer'),sidebar=document.getElementById('lessonPlayerList'); if(!container||!courseId)return;
            if(!container.querySelector('.lesson-card')&&!container.dataset.loaded){container.innerHTML='<div style="display:flex;justify-content:center;align-items:center;gap:10px;padding:45px;color:var(--text-muted);grid-column:1/-1;"><span class="mini-spin" style="display:inline-block;width:22px;height:22px;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent1);animation:spin 1s linear infinite;"></span><span>جاري تحميل الحصص...</span></div>';}
            try{
                const snap=await window.__aaGetCourseCollectionSnapshot(courseId,'lessons');
                const docs=snap.docs.filter(d=>d.data()?.deleted!==true).slice().sort((a,b)=>{
                    const ao=Number(a.data()?.order); const bo=Number(b.data()?.order);
                    if(Number.isFinite(ao)&&Number.isFinite(bo)&&ao!==bo)return ao-bo;
                    if(Number.isFinite(ao))return -1; if(Number.isFinite(bo))return 1;
                    return String(a.id).localeCompare(String(b.id));
                });
                const newCache=[];docs.forEach((doc,index)=>newCache.push({id:doc.id,...doc.data(),index:index+1}));
                lessonListCache=newCache;document.getElementById('lessonSidebarCount').textContent=`${Math.max(0,newCache.length)} حصة`;
                const completedMap={};
                if(currentUser){
                    const [completedSnap,progressSnap]=await Promise.all([
                        db.collection('users').doc(currentUser.uid).collection('completedLessons').get().catch(()=>null),
                        db.collection('users').doc(currentUser.uid).collection('courseProgress').doc(courseId).collection('lessons').get().catch(()=>null)
                    ]);
                    completedSnap?.forEach(d=>completedMap[d.id]=true);
                    if(progressSnap){
                        window.lessonProgressCache = window.lessonProgressCache || {};
                        progressSnap.forEach(d=>{
                            const pd=d.data()||{};
                            const pct=Number(pd.percent||pd.progress||0);
                            window.lessonProgressCache[d.id]={percent:pct,position:Number(pd.lastPosition||0),duration:Number(pd.duration||0)};
                        });
                    }
                }
                if(!newCache.length){container.innerHTML='<p style="color:var(--text-muted);text-align:center;grid-column:1/-1;padding:50px;">لا توجد حصص مضافة بعد.</p>';if(sidebar)sidebar.innerHTML='';container.dataset.loaded='1';return;}
                const fragment=document.createDocumentFragment();
                newCache.forEach((lesson,index)=>{
                    const done=!!completedMap[lesson.id],title=lesson.titleAr || 'حصة';
                    const card=document.createElement('div');card.className='full-page-card lesson-card'+(done?' completed':'');card.dataset.id=lesson.id;
                    const progressEntry = window.lessonProgressCache?.[lesson.id] || {};
                    const progressPercent = Math.max(0, Math.min(100, Number(progressEntry.percent || progressEntry.progress || 0)));
                    const readyToComplete = false;
                    card.innerHTML=`<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
                        <div style="cursor:pointer;flex:1;min-width:0;"><div style="font-size:1.08rem;font-weight:800;margin-bottom:7px;">${index+1}. ${escapeHtml(title||'حصة')}</div><div class="lesson-meta" data-lesson-meta style="color:${done?'#2ecc71':'var(--text-muted)'};font-size:.86rem;">${Math.max(0,Number(lesson.duration)||0)} دقيقة · ${Math.max(0,Number(lesson.xpReward)||0)} XP ${done?'· ✓ مكتملة':''}</div></div>
                        ${isAdmin?`<div class="admin-actions admin-only show" style="display:flex;gap:6px;"><button title="تعديل" onclick="event.stopPropagation();editLesson('${courseId}','${lesson.id}')" style="border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-primary);width:36px;height:36px;border-radius:50%;cursor:pointer;"><i class="fas fa-edit"></i></button><button title="حذف" onclick="event.stopPropagation();deleteLesson('${courseId}','${lesson.id}')" style="border:1px solid var(--border);background:var(--bg-secondary);color:#e74c3c;width:36px;height:36px;border-radius:50%;cursor:pointer;"><i class="fas fa-trash"></i></button></div>`:''}
                    </div>
                    <div class="card-actions">
                        <button type="button" onclick="event.stopPropagation();window.openLessonPlayer?.('${courseId}','${lesson.id}')"><i class="fas fa-play"></i> مشاهدة الحصة</button>
                        ${readyToComplete ? `<button type="button" class="lesson-manual-complete-btn" data-lesson-complete="${lesson.id}" onclick="event.stopPropagation();completeLessonManually('${courseId}','${lesson.id}')"><i class="fas fa-check-circle"></i> إتمام الحصة</button>` : ''}
                    </div>`;
                    card.onclick=()=>window.openLessonPlayer?.(courseId,lesson.id);fragment.appendChild(card);
                });
                container.replaceChildren(fragment);container.dataset.loaded='1';renderLessonPlayerList();
            }catch(e){console.error('Lessons load error:',e);if(!container.querySelector('.lesson-card'))container.innerHTML='<p style="color:#e74c3c;text-align:center;grid-column:1/-1;padding:40px;">حدث خطأ أثناء تحميل الحصص.</p>';}
        }

        function renderLessonPlayerList() {
            const sidebar = document.getElementById('lessonPlayerList');
            if(!sidebar) return;
            sidebar.innerHTML = '';
            lessonListCache.forEach((lesson, index) => {
                const item = document.createElement('div');
                item.className = 'lesson-player-item' + (lesson.id === activeLessonId ? ' active' : '');
                const title = lesson.titleAr || 'حصة';
                item.innerHTML = `
                    <div class="num">${index+1}</div>
                    <div class="info"><div class="title">${title || 'حصة'}</div><div class="meta">${lesson.duration || 0} دقيقة • ${lesson.xpReward || 0} XP</div></div>
                    <span class="done" data-done="${lesson.id}" style="display:none;">✓</span>`;
                item.onclick = () => window.openLessonPlayer?.(activeCourseId, lesson.id);
                sidebar.appendChild(item);
            });
            refreshLessonDoneIndicators();
        }

        async function refreshLessonDoneIndicators() {
            if(!currentUser) return;
            try {
                const snap = await db.collection('users').doc(currentUser.uid).collection('completedLessons').get();
                const done = {};
                snap.forEach(d => done[d.id] = true);
                document.querySelectorAll('.lesson-player-item .done').forEach(el => {
                    el.style.display = done[el.dataset.done] ? 'inline' : 'none';
                });
            } catch(e) { console.error(e); }
        }

        async function openLessonPlayer(courseId, lessonId) {
            // Resolve the lesson robustly from the current cache first; if a stale
            // cache is present, fall back to Firestore instead of silently aborting.
            let lesson = Array.isArray(lessonListCache)
                ? lessonListCache.find(l => String(l.id) === String(lessonId))
                : null;
            if(!lesson){
                try{
                    const snap=await db.collection('courses').doc(courseId).collection('lessons').doc(String(lessonId)).get();
                    if(snap.exists){
                        lesson={id:snap.id,...(snap.data()||{})};
                        lessonListCache=Array.isArray(lessonListCache)?lessonListCache:[];
                        const i=lessonListCache.findIndex(l=>String(l.id)===String(lessonId));
                        if(i>=0)lessonListCache[i]=lesson; else lessonListCache.push(lesson);
                    }
                }catch(e){console.warn('تعذر جلب الحصة مباشرة:',e);}
            }
            if(!lesson)return;

            // Set the active lesson and expose the player immediately.
            const previousLessonId=activeLessonId;
            activeCourseId=courseId;
            activeLessonId=lesson.id;
            currentCoursePage='lessonPlayer';
            lessonCurrentData=lesson;

            const detail=document.getElementById('courseDetailView');
            const lessonsPage=document.getElementById('courseLessonsPage');
            const playerPage=document.getElementById('courseLessonPlayerPage');
            if(detail){detail.style.display='flex';detail.style.visibility='visible';}
            if(lessonsPage){lessonsPage.classList.remove('active');lessonsPage.style.display='none';}
            if(playerPage){
                playerPage.classList.add('active');
                playerPage.style.display='block';
                playerPage.style.visibility='visible';
                playerPage.style.opacity='1';
                playerPage.style.zIndex='40';
            }
            document.getElementById('lessonPlayerTitle').textContent=lesson.titleAr||'حصة';
            document.getElementById('lessonPlayerMeta').textContent=`${lesson.duration||0} دقيقة • ${lesson.xpReward||0} XP`;
            try{renderLessonPlayerList();}catch(e){}
            try{setMobileNavActive?.('lessonPlayer');}catch(e){}

            resetLessonWatchState(lesson.id,lesson.duration);

            // Keep the UI/video path immediate. Secondary work runs in the background.
            const wasPlayingBeforeSwitch=!!(previousLessonId && lessonPlayer && lessonPlayerReady && String(previousLessonId)!==String(lesson.id) && (()=>{try{const s=lessonPlayer.getPlayerState?.();return s===LESSON_MEDIA_STATE.PLAYING || (window.YT&&s===YT.PlayerState.PLAYING);}catch(_){return false;}})());
            try{if(previousLessonId && lessonPlayer && lessonPlayerReady && String(previousLessonId)!==String(lesson.id)) window.saveLessonProgressNow?.();}catch(e){}
            try{if(previousLessonId && String(previousLessonId)!==String(lesson.id)) window.persistCourseState?.();}catch(e){}

            const resumeOnReturn=window.__lessonResumeOnReturn &&
                String(window.__lessonResumeOnReturn.courseId||'')===String(courseId) &&
                String(window.__lessonResumeOnReturn.lessonId||'')===String(lesson.id);
            if(resumeOnReturn){
                window.__lessonResumePosition=Math.max(Number(window.__lessonResumePosition||0),Number(window.__lessonResumeOnReturn.position||0));
                window.__lessonResumeAutoplay=window.__lessonResumeOnReturn.wasPlaying===true;
                delete window.__lessonResumeOnReturn;
            }

            // Start the actual player without waiting for Firestore resume reads.
            try{loadLessonVideo(lesson);}catch(e){console.error('تعذر فتح مشغل الحصة:',e);}
            Promise.resolve(window.prepareLessonResume?.(courseId,lesson.id)).then(()=>{
                if(String(activeLessonId)!==String(lesson.id) || currentCoursePage!=='lessonPlayer')return;
                const pos=Number(window.__lessonResumePosition||0);
                if(pos>0.5 && lessonPlayer?.seekTo){try{lessonPlayer.seekTo(pos,true);}catch(_){try{lessonPlayer.seekTo(pos);}catch(__){}}}
                if(wasPlayingBeforeSwitch || window.__lessonResumeAutoplay){
                    window.__lessonResumeAutoplay=false;
                    try{const pp=lessonPlayer?.playVideo?.()||lessonPlayer?.play?.();if(pp?.catch)pp.catch(()=>{});}catch(_){ }
                }
            }).catch(()=>{});
            Promise.resolve(window.renderLessonRelatedActions?.(courseId,lesson.id)).catch(()=>{});
            Promise.resolve(window.renderLessonCompletionStatus?.(courseId,lesson.id)).catch(()=>{});
            Promise.resolve(db.collection('users').doc(currentUser.uid).collection('completedLessons').doc(lesson.id).get())
                .then(s=>{if(String(activeLessonId)===String(lesson.id))lessonWatchState.granted=!!s?.exists;})
                .catch(()=>{if(String(activeLessonId)===String(lesson.id))lessonWatchState.granted=false;});
            try{persistCourseState();}catch(e){}
        }

        function resetLessonWatchState(lessonId, durationMinutes) {
            lessonWatchState = {
                lessonId, watchedSeconds:0, lastTick:null,
                duration:Math.max(1,(Number(durationMinutes)||0)*60),
                granted:false, cheatDetected:false, lastObservedPosition:0, naturallyEnded:false, intentionalForwardSeekSeconds:0
            };
        }

        function getLessonSkipThreshold(duration){
            return Math.max(30, Math.min(120, Number(duration||0) * 0.20));
        }

        function markLessonCheating(reason='قفزة زمنية كبيرة') {
            if(lessonWatchState.cheatDetected) return;
            lessonWatchState.cheatDetected=true;
            window.__lessonCheatDetected=true;
            window.__lessonCheatReason=reason;
            try{
                const status=document.getElementById('lessonCompletionStatus');
                if(status){
                    status.className='lesson-completion-status lesson-warning';
                    status.innerHTML='<i class="fas fa-triangle-exclamation"></i> تنبيه: تم اكتشاف تقديم كبير في الفيديو. ستستطيع إكمال الحصة، لكن هذه الحصة لن تمنحك نقاط XP.';
                }
            }catch(e){}
            try{
                writeLocalLessonResume(activeCourseId,activeLessonId,Number(lessonPlayer?.getCurrentTime?.()||0),Number(lessonPlayer?.getDuration?.()||lessonWatchState.duration||0));
                lessonProgressRef(activeCourseId,activeLessonId)?.set({cheatDetected:true,completionReason:'skipped-to-end',updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
            }catch(e){}
            try{
                const ind=document.getElementById('lessonResumeIndicator');
                if(ind){ind.textContent='⚠️ تقديم كبير: لن تُحتسب XP لهذه الحصة';ind.classList.add('show');clearTimeout(ind.__hideTimer);ind.__hideTimer=setTimeout(()=>ind.classList.remove('show'),2600);}
            }catch(e){}
        }

        async function renderLessonCompletionStatus(courseId, lessonId) {
            const el = document.getElementById('lessonCompletionStatus');
            if(!el) return;
            if(!currentUser) { el.className='lesson-completion-status'; el.innerHTML = 'سجّل الدخول لتسجيل تقدمك في هذه الحصة.'; return; }
            try{
                const doc = await db.collection('users').doc(currentUser.uid).collection('completedLessons').doc(lessonId).get();
                if(doc.exists) {
                    const d=doc.data()||{};
                    if(d.cheatDetected || Number(d.xpEarned||0)===0 && d.completionReason==='skipped-to-end'){
                        el.className = 'lesson-completion-status lesson-warning';
                        el.innerHTML = '<i class="fas fa-triangle-exclamation"></i> الحصة مكتملة، لكن لم تُمنح نقاط XP بسبب التقديم الكبير إلى نهاية الفيديو.';
                    }else{
                        el.className = 'lesson-completion-status completed';
                        el.innerHTML = '<i class="fas fa-circle-check"></i> تم إكمال الحصة حتى النهاية وحصلت على نقاط الخبرة مرة واحدة فقط. يمكنك إعادة المشاهدة في أي وقت.';
                    }
                    return;
                }
                el.className = 'lesson-completion-status';
                el.innerHTML = '<div><i class="fas fa-circle-play"></i> <strong>ملاحظة:</strong> يجب مشاهدة الحصة حتى النهاية للحصول على نقاط XP.</div><div class="lesson-status-warning-text"><i class="fas fa-triangle-exclamation"></i> التقديمات البسيطة داخل الفيديو مسموحة، أما الانتقال من منتصف الفيديو إلى نهايته دفعة واحدة فيُعتبر غشًا ويُحرمك من XP لهذه الحصة.</div>';
            }catch(e){
                el.className='lesson-completion-status';
                el.innerHTML='يجب مشاهدة الحصة حتى النهاية للحصول على نقاط XP. التقديم الكبير إلى نهاية الفيديو يمنع نقاط XP لهذه الحصة.';
            }
        }

        async function renderLessonRelatedActions(courseId, lessonId) {
            const area = document.getElementById('lessonRelatedActions');
            if(!area) return;
            area.innerHTML = '';
            try {
                const quizSnap = await db.collection('courses').doc(courseId).collection('quizzes').where('lessonId','==',lessonId).get();
                if(!quizSnap.empty) {
                    const quizBtn = document.createElement('button');
                    quizBtn.className = 'related-action';
                    quizBtn.innerHTML = `<i class="fas fa-question-circle"></i> ${quizSnap.size > 1 ? 'اختبارات الحصة' : 'اختبار الحصة'}`;
                    quizBtn.onclick = () => window.openQuiz(courseId, quizSnap.docs[0].id, true);
                    area.appendChild(quizBtn);
                }
                if(lessonCurrentData && lessonCurrentData.hasAssignment) {
                    const assignmentSnap = await db.collection('courses').doc(courseId).collection('assignments').where('lessonId','==',lessonId).get();
                    if(!assignmentSnap.empty) {
                        const aBtn = document.createElement('button');
                        aBtn.className = 'related-action';
                        aBtn.innerHTML = '<i class="fas fa-paint-brush"></i> واجب الحصة';
                        aBtn.onclick = () => { const d=assignmentSnap.docs[0]; window.openAssignmentDetail(courseId,d.id,true); };
                        area.appendChild(aBtn);
                    }
                }
            } catch(e) { console.error('Related lesson content error:',e); }
        }

        function destroyLessonVideo() {
            clearLessonControlsHideTimer();
            if(lessonPlaybackTimer){clearInterval(lessonPlaybackTimer);lessonPlaybackTimer=null;}
            if(lessonPlayer&&typeof lessonPlayer.destroy==='function'){try{lessonPlayer.destroy();}catch(e){}}
            if(lessonVimeoInstance){try{lessonVimeoInstance.destroy();}catch(e){}}
            lessonVimeoInstance=null;lessonHtmlVideo=null;lessonPlayer=null;window.lessonPlayer=null;lessonPlayerType=null;lessonPlayerReady=false;
            const c=document.getElementById('lessonYtPlayerContainer');if(c)c.innerHTML='';
            const controls=document.getElementById('lessonCustomControls');if(controls)controls.style.display='';
            const wrapper=document.getElementById('lessonVideoWrapper');
            wrapper?.classList.remove('show-center-play','lesson-controls-hidden');
        }

        /* ===== UNIFIED ANANAS LESSON PLAYER ===== */
        let lessonPlayerType=null, lessonHtmlVideo=null, lessonVimeoInstance=null;
        let lessonMediaAspectRatio=16/9;
        const LESSON_MEDIA_STATE={UNSTARTED:-1,ENDED:0,PLAYING:1,PAUSED:2,BUFFERING:3,CUED:5};

        function isDirectLessonVideoUrl(url){
            const s=String(url||'').trim();
            try{
                const u=new URL(s,window.location.href), path=u.pathname.toLowerCase();
                return /\.(mp4|webm|ogg|m4v|mov)(?:$|\/)/.test(path) || /[?&](?:format|ext)=(?:mp4|webm|ogg|m4v)/i.test(u.search);
            }catch(e){return /\.(mp4|webm|ogg|m4v|mov)(?:$|\?)/i.test(s);}
        }
        function getVimeoId(url){
            const m=String(url||'').match(/(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d{6,})/i);
            return m?m[1]:null;
        }

        // MEGA public video links are not direct media URLs. MEGA exposes
        // an embeddable media player for public video files instead.
        function getMegaEmbedUrl(url){
            const s=String(url||'').trim();
            if(!s)return null;
            try{
                const u=new URL(s,window.location.href);
                if(!/(?:^|\.)mega\.nz$/i.test(u.hostname))return null;

                // Already an embed URL: keep it as-is.
                if(/^\/embed\//i.test(u.pathname)){
                    return `https://mega.nz${u.pathname}${u.hash}`;
                }

                // Modern public file link: /file/FILE_ID#KEY
                const fileMatch=u.pathname.match(/^\/file\/([^/]+)$/i);
                if(fileMatch && u.hash.length>1){
                    return `https://mega.nz/embed/${fileMatch[1]}${u.hash}`;
                }

                // Legacy public file link: /#!FILE_ID!KEY
                const legacyHash=s.match(/mega\.nz\/#!([^!#]+)!([^#\s]+)/i);
                if(legacyHash){
                    return `https://mega.nz/embed/${legacyHash[1]}#${legacyHash[2]}`;
                }
            }catch(e){
                const legacyHash=s.match(/mega\.nz\/#!([^!#]+)!([^#\s]+)/i);
                if(legacyHash)return `https://mega.nz/embed/${legacyHash[1]}#${legacyHash[2]}`;
            }
            return null;
        }

        function createLessonMegaPlayer(embedUrl){
            const c=document.getElementById('lessonYtPlayerContainer');
            if(!c)return;
            c.innerHTML='';
            const iframe=document.createElement('iframe');
            iframe.src=embedUrl;
            iframe.title='مشغل فيديو MEGA';
            iframe.allow='autoplay; fullscreen; picture-in-picture';
            iframe.allowFullscreen=true;
            iframe.referrerPolicy='strict-origin-when-cross-origin';
            iframe.style.cssText='width:100%;height:100%;border:0;display:block;background:#000;';
            c.appendChild(iframe);
            lessonPlayerType='mega';
            lessonPlayer=null;
            lessonPlayerReady=true;
            // MEGA's player is cross-origin, so the custom controls/progress
            // monitor cannot inspect its playback state. Keep the MEGA UI intact.
            const controls=document.getElementById('lessonCustomControls');
            if(controls)controls.style.display='none';
            const w=document.getElementById('lessonVideoWrapper');
            if(w&&!w.classList.contains('lesson-touch-controls-visible'))w.classList.remove('show-center-play');
        }
