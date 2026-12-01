        /* Progress bar: click or drag the thumb; live preview never moves the real video until release. */
        (function bindLessonSeekScrubber(){
            const wrap=document.getElementById('lessonProgressBarWrap');
            const fill=document.getElementById('lessonProgressBarFill');
            const thumb=document.getElementById('lessonProgressBarThumb');
            const preview=document.getElementById('lessonSeekPreview');
            const previewVideo=document.getElementById('lessonSeekPreviewVideo');
            const previewTime=document.getElementById('lessonSeekPreviewTime');
            if(!wrap||!fill||!thumb||wrap.dataset.scrubberBound==='1')return;
            wrap.dataset.scrubberBound='1';
            let dragging=false,pointerId=null,pendingRatio=0,rafId=0,previewRequest=0,previewReady=false,previewTarget=0;
            const clampRatio=r=>Math.max(0,Math.min(1,Number(r)||0));
            const getDuration=()=>Number(lessonPlayer?.getDuration?.()||lessonWatchState.duration||0);
            const ratioFromEvent=ev=>{const rect=wrap.getBoundingClientRect();return clampRatio((Number(ev.clientX)-rect.left)/Math.max(1,rect.width));};
            const paintScrub=ratio=>{
                const d=getDuration(),t=d>0?d*ratio:0,pct=(ratio*100).toFixed(3)+'%';
                fill.style.width=pct;thumb.style.left=pct;wrap.setAttribute('aria-valuenow',String(Math.round(ratio*100)));
                if(previewTime)previewTime.textContent=formatVideoTime(t);
                pendingRatio=ratio;return t;
            };
            const positionPreview=ratio=>{
                if(!preview)return;
                const rect=wrap.getBoundingClientRect(),pw=preview.offsetWidth||176,half=pw/2;
                const x=Math.min(Math.max(rect.left+rect.width*ratio,half+8),window.innerWidth-half-8);
                preview.style.left=`${x-rect.left}px`;
            };
            const ensurePreviewVideo=()=>{
                if(!previewVideo||lessonPlayerType!=='html5'||!lessonHtmlVideo)return false;
                const src=String(lessonHtmlVideo.currentSrc||lessonHtmlVideo.src||'').trim();if(!src)return false;
                if(previewVideo.dataset.source!==src){
                    try{previewVideo.pause();}catch(e){}
                    previewVideo.src=src;previewVideo.dataset.source=src;previewReady=false;previewVideo.load();
                }
                return true;
            };
            const requestPreview=time=>{
                previewTarget=Math.max(0,Number(time)||0);
                if(!ensurePreviewVideo())return;
                preview.classList.add('show');
                positionPreview(pendingRatio);
                const token=++previewRequest;
                const render=()=>{
                    if(token!==previewRequest||!previewVideo)return;
                    if(!previewReady&&!previewVideo.readyState){setTimeout(render,50);return;}
                    const duration=Number(previewVideo.duration)||0;
                    const target=Math.max(0,Math.min(previewTarget,duration||previewTarget));
                    const done=()=>{
                        previewVideo.removeEventListener('seeked',done);
                        if(token!==previewRequest)return;
                        try{previewVideo.pause();}catch(e){}
                    };
                    previewVideo.addEventListener('seeked',done,{once:true});
                    try{previewVideo.currentTime=target;}catch(e){previewVideo.removeEventListener('seeked',done);}
                };
                render();
            };
            previewVideo?.addEventListener('loadedmetadata',()=>{previewReady=true;});
            previewVideo?.addEventListener('loadeddata',()=>{previewReady=true;});
            const showPreviewForRatio=ratio=>{const t=paintScrub(ratio);positionPreview(ratio);requestPreview(t);};
            const releasePreview=()=>{previewRequest++;preview?.classList.remove('show');try{previewVideo?.pause();}catch(e){}};
            const commitRatio=ratio=>{
                if(!lessonPlayerReady||!lessonPlayer)return;
                const d=getDuration();if(d<=0)return;
                const target=d*clampRatio(ratio);window.__allowedLessonSeekUntil=Date.now()+1500;
                try{
                    if(typeof lessonPlayer.seekTo==='function') lessonPlayer.seekTo(target,true);
                    else setLessonCurrentTime(target);
                }catch(err){
                    try{setLessonCurrentTime(target);}catch(_){}
                }
                window.__lessonResumePosition=target;
                lessonWatchState.lastObservedPosition=target;
                updateLessonControls();
                window.saveLessonProgressNow?.();
            };
            const beginScrub=ev=>{
                if(!lessonPlayerReady||!lessonPlayer)return;
                if(ev.pointerType==='mouse' && ev.button!==0)return;
                dragging=true;pointerId=ev.pointerId;wrap.classList.add('dragging');
                try{wrap.setPointerCapture(pointerId);}catch(e){}
                showLessonControls();
                showPreviewForRatio(ratioFromEvent(ev));
                ev.preventDefault();
                ev.stopPropagation();
            };
            wrap.addEventListener('pointerdown',beginScrub,{passive:false});
            wrap.addEventListener('pointermove',ev=>{
                if(!dragging||ev.pointerId!==pointerId)return;
                pendingRatio=ratioFromEvent(ev);
                if(!rafId)rafId=requestAnimationFrame(()=>{rafId=0;if(dragging)showPreviewForRatio(pendingRatio);});
                ev.preventDefault();
                ev.stopPropagation();
            },{passive:false});
            const finish=ev=>{
                if(!dragging||ev.pointerId!==pointerId)return;
                const ratio=ratioFromEvent(ev);dragging=false;pointerId=null;wrap.classList.remove('dragging');
                try{wrap.releasePointerCapture?.(ev.pointerId);}catch(e){}
                if(rafId){cancelAnimationFrame(rafId);rafId=0;}
                paintScrub(ratio);
                commitRatio(ratio);
                releasePreview();
                ev.preventDefault();
                ev.stopPropagation();
            };
            wrap.addEventListener('pointerup',finish,{passive:false});
            wrap.addEventListener('pointercancel',finish,{passive:false});
            wrap.addEventListener('lostpointercapture',()=>{
                if(!dragging)return;const ratio=clampRatio(pendingRatio);dragging=false;pointerId=null;wrap.classList.remove('dragging');commitRatio(ratio);releasePreview();
            });
            window.addEventListener('resize',()=>{if(dragging)positionPreview(pendingRatio);},{passive:true});
            window.addEventListener('orientationchange',()=>{setTimeout(()=>{if(dragging)positionPreview(pendingRatio);},60);},{passive:true});
            window.__lessonSeekScrubber={isDragging:()=>dragging};
        })();
        /* ===== UNIFIED SPEED SLIDER: compact, anchored above the speed button ===== */
        (function(){
            const oldBtn=document.getElementById('lessonSpeedBtn');
            const oldMenu=document.getElementById('lessonSpeedDropdown');
            if(!oldBtn||!oldMenu||window.__aaSpeedSliderInstalled)return;
            window.__aaSpeedSliderInstalled=true;

            /* Remove every listener attached directly to the legacy speed controls. */
            const btn=oldBtn.cloneNode(true);
            const menu=oldMenu.cloneNode(false);
            btn.id='lessonSpeedBtn';
            menu.id='lessonSpeedDropdown';
            menu.className='settings-dropdown aa-speed-slider-menu';
            oldBtn.replaceWith(btn);
            oldMenu.replaceWith(menu);

            menu.innerHTML=`
              <div class="aa-speed-reset-row">
                <button type="button" class="aa-speed-reset" aria-label="إعادة السرعة إلى 1" title="إعادة السرعة إلى 1">1x</button>
              </div>
              <div class="aa-speed-adjust-row">
                <button type="button" class="aa-speed-step aa-speed-plus" aria-label="زيادة السرعة" title="زيادة السرعة">+</button>
                <input id="aaSpeedRange" class="aa-speed-range" type="range" min="0.5" max="2" step="0.1" value="1" aria-label="سرعة التشغيل">
                <button type="button" class="aa-speed-step aa-speed-minus" aria-label="إنقاص السرعة" title="إنقاص السرعة">−</button>
              </div>
              <div class="aa-speed-value" id="aaSpeedValue">1.0x</div>
            `;

            const range=menu.querySelector('#aaSpeedRange');
            const valueEl=menu.querySelector('#aaSpeedValue');
            const reset=menu.querySelector('.aa-speed-reset');
            const plus=menu.querySelector('.aa-speed-plus');
            const minus=menu.querySelector('.aa-speed-minus');
            const sliderStep=0.1;

            const isTouch=()=>{
                try{return window.matchMedia('(max-width:768px), (hover:none), (pointer:coarse)').matches || (navigator.maxTouchPoints||0)>0;}
                catch(_){return (navigator.maxTouchPoints||0)>0;}
            };
            const getPlayer=()=>{try{return lessonPlayerReady&&lessonPlayer?lessonPlayer:null;}catch(_){return null;}};
            const clampRate=r=>Math.max(0.5,Math.min(2,Math.round((Number(r)||1)*10)/10));
            const setRate=rate=>{
                const player=getPlayer();
                const n=clampRate(rate);
                if(!player)return;
                try{
                    if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo) lessonHtmlVideo.playbackRate=n;
                    else player.setPlaybackRate?.(n);
                }catch(e){console.warn('speed slider failed',e);return;}
                range.value=String(n);
                const pct=Math.max(0,Math.min(100,((n-0.5)/1.5)*100));
                range.style.setProperty('--aa-speed-pct',`${pct}%`);
                valueEl.textContent=`${n.toFixed(1)}x`;
                btn.innerHTML=`${Number.isInteger(n)?n.toFixed(0):n.toFixed(1)}x <i class="fas fa-caret-down"></i>`;
            };

            const readRate=()=>{
                try{
                    if(typeof lessonPlayerType!=='undefined'&&lessonPlayerType==='html5'&&lessonHtmlVideo) return clampRate(lessonHtmlVideo.playbackRate||1);
                    const v=Number(window.__lessonPlaybackRate||1);
                    return clampRate(v);
                }catch(_){return 1;}
            };

            const positionMenu=()=>{
                if(!menu.classList.contains('show'))return;
                menu.style.position='fixed';
                menu.style.visibility='hidden';
                menu.style.left='0px';menu.style.top='0px';menu.style.right='auto';menu.style.bottom='auto';
                const br=btn.getBoundingClientRect();
                const mr=menu.getBoundingClientRect();
                const gap=6;
                let left=br.left+(br.width-mr.width)/2;
                let top=br.top-mr.height;
                const pad=8;
                left=Math.max(pad,Math.min(window.innerWidth-mr.width-pad,left));
                if(top<pad) top=Math.min(window.innerHeight-mr.height-pad,br.bottom+gap);
                top=Math.max(pad,top);
                menu.style.left=`${Math.round(left)}px`;
                menu.style.top=`${Math.round(top)}px`;
                menu.style.visibility='visible';
                menu.style.setProperty('--aa-speed-origin-x',`${Math.round(Math.max(8,Math.min(mr.width-8,br.left+br.width/2-left)))}px`);
            };

            const openMenu=()=>{
                if(!getPlayer())return;
                const current=readRate();
                range.value=String(current);
                valueEl.textContent=`${current.toFixed(1)}x`;
                menu.classList.add('show');
                requestAnimationFrame(positionMenu);
            };
            const closeMenu=()=>menu.classList.remove('show');

            btn.addEventListener('click',e=>{
                e.preventDefault();e.stopPropagation();
                if(menu.classList.contains('show'))closeMenu(); else openMenu();
            });
            range.addEventListener('input',e=>{e.stopPropagation();setRate(e.target.value);});
            plus.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setRate((Number(range.value)||1)+sliderStep);});
            minus.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setRate((Number(range.value)||1)-sliderStep);});
            reset.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setRate(1);});
            menu.addEventListener('click',e=>e.stopPropagation());
            document.addEventListener('click',e=>{
                if(!menu.classList.contains('show'))return;
                if(e.target.closest?.('#lessonSpeedBtn,#lessonSpeedDropdown'))return;
                closeMenu();
            },true);
            window.addEventListener('resize',positionMenu,{passive:true});
            window.addEventListener('scroll',positionMenu,{passive:true});
            window.addEventListener('orientationchange',()=>setTimeout(positionMenu,80),{passive:true});

            /* Keep the display synchronized if the actual player rate changes elsewhere (for example hold-to-2x). */
            const syncRate=()=>{
                const n=readRate();
                range.value=String(n);
                const pct=Math.max(0,Math.min(100,((n-0.5)/1.5)*100));
                range.style.setProperty('--aa-speed-pct',`${pct}%`);
                valueEl.textContent=`${n.toFixed(1)}x`;
                btn.innerHTML=`${Number.isInteger(n)?n.toFixed(0):n.toFixed(1)}x <i class="fas fa-caret-down"></i>`;
            };
            setTimeout(syncRate,0);
            window.__aaSpeedSlider={setRate,syncRate,open:openMenu,close:closeMenu,isTouch};
        })();
        function isLessonTouchDevice(){
            return (navigator.maxTouchPoints||0)>0 || 'ontouchstart' in window;
        }
        function getLessonPreferredOrientation(){
            return Number(lessonMediaAspectRatio||16/9) < 1.15 ? 'portrait' : 'landscape';
        }
        async function applyLessonFullscreenOrientation(){
            if(!isLessonTouchDevice()||!window.screen?.orientation?.lock)return;
            try{await screen.orientation.lock(getLessonPreferredOrientation());}catch(e){}
        }
        async function restoreLessonPortraitOrientation(){
            if(!isLessonTouchDevice()||!window.screen?.orientation)return;
            try{screen.orientation.unlock?.();}catch(e){}
            try{await screen.orientation.lock('portrait');}catch(e){}
        }
        async function enterLessonFullscreen(){
            const el=document.getElementById('lessonVideoWrapper');
            if(!el)return;
            if(document.fullscreenElement){
                try{await document.exitFullscreen?.();}catch(e){}
                return;
            }
            try{
                const request=el.requestFullscreen?.bind(el)||el.webkitRequestFullscreen?.bind(el);
                if(request){
                    const promise=request();
                    if(promise?.then) await promise;
                    await applyLessonFullscreenOrientation();
                    return;
                }
                if(lessonHtmlVideo?.webkitEnterFullscreen){
                    lessonHtmlVideo.webkitEnterFullscreen();
                    return;
                }
            }catch(e){console.warn('Lesson fullscreen failed:',e);}
        }
        document.addEventListener('fullscreenchange',()=>{
            if(!document.fullscreenElement){restoreLessonPortraitOrientation();}
        });
        document.addEventListener('webkitfullscreenchange',()=>{
            const active=document.fullscreenElement||document.webkitFullscreenElement;
            if(!active)restoreLessonPortraitOrientation();
        });
        document.getElementById('fullPageAddLessonBtn')?.addEventListener('click',()=>document.getElementById('addLessonBtn')?.click());

        // === إدارة الاختبارات ===
        async function loadQuizzesForCourse(courseId) {
            const container = document.getElementById('quizzesListContainer');
            const t = translations[currentLang] || translations['ar'] || {};
            container.innerHTML = `<h4 style="margin-bottom:15px; font-weight:700;">${t.quizzesTitle || 'Course Quizzes'}</h4>`;
            try {
                const snap = await window.__aaGetCourseCollectionSnapshot(courseId,'quizzes');
                if(snap.empty) {
                    container.innerHTML += `<div style="color:var(--text-muted);">لا توجد اختبارات مضافة بعد.</div>`;
                    return;
                }
                snap.forEach(doc => {
                    const q = doc.data();
                    const item = document.createElement('div'); 
                    item.className = 'sidebar-quiz-item';
                    item.dataset.id = doc.id;
                    if(activeQuizId === doc.id) item.classList.add('active');
                    item.innerHTML = `
                        <div>
                            <div class="q-title">${q.titleAr || 'اختبار'}</div>
                            <div class="q-meta">${(q.questions || []).length} أسئلة</div>
                        </div>
                        ${isAdmin ? `
                        <div class="admin-actions">
                            <button onclick="event.stopPropagation(); editQuiz('${courseId}', '${doc.id}')"><i class="fas fa-edit"></i></button>
                            <button class="delete" onclick="event.stopPropagation(); deleteQuiz('${courseId}', '${doc.id}')"><i class="fas fa-trash"></i></button>
                        </div>` : ''}
                    `;
                    item.addEventListener('click', () => openQuiz(courseId, doc.id));
                    container.appendChild(item);
                });
            } catch(e) { console.error(e); }
        }

        // === NEW QUIZ LOGIC ===
        window.openQuiz = async function(courseId, quizId) {
            if (!currentUser) { triggerAuth(); return; }
            // Show custom confirm modal
            showCustomConfirm('تأكيد الدخول', 'هل أنت متأكد من بدء هذا الاختبار؟', async () => {
                const doc = await db.collection('courses').doc(courseId).collection('quizzes').doc(quizId).get();
                if(!doc.exists) return showCustomAlert('خطأ', 'الاختبار غير موجود');
                const q = doc.data();
                
                activeQuizId = quizId;
                activeQuizData = q;
                currentQuestionIndex = 0;
                quizUserAnswers = {};
                totalXPGained = 0;
                quizCorrections = [];

                // Reset UI
                document.getElementById('quizStartScreen').style.display = 'block';
                document.getElementById('quizActiveScreen').style.display = 'none';
                document.getElementById('quizResultScreen').style.display = 'none';
                const resultLoading=document.getElementById('quizResultLoading'); if(resultLoading)resultLoading.style.display='none';
                document.getElementById('quizStartTitle').textContent = q.titleAr || 'اختبار';
                document.getElementById('quizStartDesc').textContent = `يتكون هذا الاختبار من ${(q.questions || []).length} سؤال.`;
                document.getElementById('quizHeaderTitle').textContent = q.titleAr || 'Quiz';
                
                document.getElementById('quizOverlay').classList.add('active');
            }, () => {});
        };

        window.startQuiz = function() {
            document.getElementById('quizStartScreen').style.display = 'none';
            document.getElementById('quizActiveScreen').style.display = 'block';
            renderQuestion();
        };

        window.closeQuiz = function() {
            document.getElementById('quizOverlay').classList.remove('active');
            activeQuizId = null;
            activeQuizData = null;
            // Reload quizzes in case of progress update
            if(activeCourseId) {
                loadQuizzesForCourse(activeCourseId);
                loadQuizzesPage(activeCourseId);
            }
        };

        function renderQuestion() {
            const questions = activeQuizData.questions || [];
            if(questions.length === 0) return showCustomAlert('خطأ', 'لا توجد أسئلة في هذا الاختبار.');
            
            const q = questions[currentQuestionIndex];
            const total = questions.length;
            const t = translations[currentLang] || translations['ar'] || {};

            // Progress is based on answered questions, not merely navigating between them.
            const answeredCount = Object.keys(quizUserAnswers || {}).filter(k => {
                const v = quizUserAnswers[k];
                return v !== undefined && v !== null && String(v).trim() !== '';
            }).length;
            const pct = total ? (answeredCount / total) * 100 : 0;
            document.getElementById('quizProgressFill').style.width = pct + '%';
            document.getElementById('quizProgressText').textContent = `${answeredCount} / ${total}`;
            document.getElementById('quizProgressPercent').textContent = Math.round(pct) + '%';

            // Display Question Text
            document.getElementById('questionText').textContent = q.questionAr || '';

            // Display Image
            const imgEl = document.getElementById('questionImage');
            if(q.image) {
                imgEl.src = q.image;
                imgEl.style.display = 'block';
            } else {
                imgEl.style.display = 'none';
            }

            // Display Options
            const optionsArea = document.getElementById('optionsArea');
            optionsArea.innerHTML = '';
            optionsArea.style.display = 'none';

            // Remove old .selected class
            document.querySelectorAll('.option-item').forEach(el => el.classList.remove('selected'));

            if(q.type === 'mcq' || q.type === 'truefalse') {
                optionsArea.style.display = 'flex';
                let options = q.options || [];
                if(q.type === 'truefalse') {
                    options = [t.trueOption || 'صح', t.falseOption || 'خطأ'];
                }
                options.forEach((opt, index) => {
                    const div = document.createElement('div');
                    div.className = 'option-item';
                    const input = document.createElement('input');
                    input.type = 'radio';
                    input.name = `q-${currentQuestionIndex}`;
                    input.value = opt;
                    // Check saved answer
                    if(quizUserAnswers[currentQuestionIndex] === opt) {
                        input.checked = true;
                        div.classList.add('selected');
                    }
                    input.onchange = () => {
                        document.querySelectorAll('.option-item').forEach(el => el.classList.remove('selected'));
                        div.classList.add('selected');
                        quizUserAnswers[currentQuestionIndex] = opt;
                    };
                    const label = document.createElement('label');
                    label.textContent = opt;
                    div.appendChild(input);
                    div.appendChild(label);
                    // Click on div selects radio
                    div.onclick = (e) => {
                        if(e.target.tagName !== 'INPUT') {
                            const inp = div.querySelector('input[type="radio"]');
                            if(inp) { inp.checked = true; inp.dispatchEvent(new Event('change')); }
                        }
                    };
                    optionsArea.appendChild(div);
                });
            }

            // Buttons
            document.getElementById('prevQuestionBtn').style.display = currentQuestionIndex === 0 ? 'none' : 'block';
            const isLast = currentQuestionIndex === total - 1;
            document.getElementById('nextQuestionBtn').style.display = isLast ? 'none' : 'block';
            document.getElementById('finishQuizBtn').style.display = isLast ? 'block' : 'none';
            document.getElementById('finishQuizBtn').disabled = false;
            document.getElementById('finishQuizBtn').style.pointerEvents = 'auto';
        }

        window.prevQuestion = function() {
            if(currentQuestionIndex > 0) {
                currentQuestionIndex--;
                renderQuestion();
            }
        };

        window.nextQuestion = function() {
            if(currentQuestionIndex < activeQuizData.questions.length - 1) {
                currentQuestionIndex++;
                renderQuestion();
            }
        };

        window.submitQuiz = async function() {
            const finishBtn=document.getElementById('finishQuizBtn');
            if(finishBtn?.dataset.submitting==='1')return;
            if(!activeQuizData||!activeQuizId)return showCustomAlert('خطأ','لا يوجد اختبار مفتوح حالياً.');
            const questions=Array.isArray(activeQuizData.questions)?activeQuizData.questions:[];
            if(!questions.length)return showCustomAlert('خطأ','لا توجد أسئلة في هذا الاختبار.');
            if(finishBtn){finishBtn.dataset.submitting='1';finishBtn.disabled=true;}
            let correctCount=0,totalXp=0;quizCorrections=[];
            questions.forEach((q,index)=>{
                const userAnswer=quizUserAnswers[index]||'';
                const correct=(q.type==='mcq'||q.type==='truefalse')&&userAnswer===q.correctAnswer;
                if(correct){correctCount++;totalXp+=Number(q.xpReward)||0;}
                else quizCorrections.push({questionText:currentLang==='ar'?q.questionAr:q.questionEn,userAnswer:userAnswer||'لم يتم الإجابة',correctAnswer:q.correctAnswer||''});
            });
            const totalQuestions=questions.length,pct=Math.round((correctCount/totalQuestions)*100),passed=pct>=50;
            // Show the result immediately. Firestore/XP work happens after the UI changes.
            document.getElementById('quizActiveScreen').style.display='none';
            document.getElementById('quizResultScreen').style.display='block';
            const circle=document.getElementById('scoreCircle');circle.textContent=pct+'%';circle.className='score-circle '+(passed?'pass':'fail');
            document.getElementById('resultTitle').textContent=passed?'أحسنت! الاختبار مكتمل':'أعد المحاولة';
            document.getElementById('resultDetails').textContent=`لقد أجبت بشكل صحيح على ${correctCount} من ${totalQuestions} سؤال.`;
            const corrections=document.getElementById('resultCorrections');corrections.innerHTML=quizCorrections.length?'<h4>تصحيح الأخطاء:</h4>'+quizCorrections.map(err=>`<div class="correction-item"><p><strong>السؤال:</strong> ${escapeHtml(err.questionText)}</p><p><span class="wrong">إجابتك: ${escapeHtml(err.userAnswer)}</span></p><p><span class="correct">الإجابة الصحيحة: ${escapeHtml(err.correctAnswer)}</span></p></div>`).join(''):'';
            const loading=document.getElementById('quizResultLoading'); if(loading)loading.style.display='flex';
            let xpEarned=0,alreadyCompleted=false;
            try{
                if(passed&&currentUser){
                    const doneRef=db.collection('userStats').doc(currentUser.uid).collection('completedQuizzes').doc(activeQuizId);
                    const done=await doneRef.get();
                    alreadyCompleted=done.exists;
                    if(!alreadyCompleted){
                        xpEarned=totalXp;
                        const statsRef=db.collection('userStats').doc(currentUser.uid),stats=await statsRef.get();
                        if(stats.exists)await statsRef.update({xp:firebase.firestore.FieldValue.increment(xpEarned),rank:firebase.firestore.FieldValue.increment(1)});
                        else await statsRef.set({xp:xpEarned,level:1,rank:'#1',progress:0,avgScore:'0%',awards:[]});
                        await doneRef.set({passedAt:firebase.firestore.FieldValue.serverTimestamp(),score:pct,xpEarned});
                    }
                }
                if(passed){
                    document.getElementById('resultDetails').textContent=`لقد أجبت بشكل صحيح على ${correctCount} من ${totalQuestions} سؤال. ${xpEarned?`حصلت على ${xpEarned} نقطة خبرة لأول نجاح لك.`:'هذا الاختبار مكتمل لديك بالفعل ولن تحصل على XP مرة أخرى.'}`;
                }else{
                    document.getElementById('resultDetails').textContent=`لقد أجبت بشكل صحيح على ${correctCount} من ${totalQuestions} سؤال. لم تحصل على نقاط خبرة، ويمكنك إعادة المحاولة.`;
                }
                if(loading)loading.style.display='none';
                if(activeCourseId)loadQuizzesPage(activeCourseId);
            }catch(error){
                console.error('submitQuiz XP/save error:',error);
                if(loading){loading.querySelector('span:last-child').textContent='ظهرت النتيجة، لكن تعذر حفظ حالة XP حالياً.';loading.querySelector('.mini-spin')?.remove();}
            }finally{if(finishBtn){finishBtn.disabled=false;finishBtn.dataset.submitting='0';}}
        };


        window.editQuiz = async function(courseId, quizId) {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'تعديل الاختبارات متاح للمشرف فقط.');
            const doc = await db.collection('courses').doc(courseId).collection('quizzes').doc(quizId).get();
            if(!doc.exists) return showCustomAlert('خطأ', 'الاختبار غير موجود');
            const q = doc.data();
            
            document.getElementById('addQuizTitleAr').value = q.titleAr || '';
            document.getElementById('addQuizTitleEn').value = q.titleEn || '';
            await populateQuizLessonSelect(courseId,q.lessonId||'');
            
            // Populate existing questions
            const container = document.getElementById('questionsContainer');
            container.innerHTML = '';
            const questions = q.questions || [];
            questions.forEach((qData, idx) => {
                addQuestionToForm(qData, idx);
            });
            if(questions.length === 0) addQuestionToForm();

            document.getElementById('addQuizModalTitle').textContent = 'تعديل الاختبار';
            const originalSave = window.saveQuiz;
            window.saveQuiz = async function() {
                if(!isAdmin) return showCustomAlert('غير مسموح', 'حفظ الاختبارات متاح للمشرف فقط.');
                const titleAr = safeGetValue('addQuizTitleAr');
                const titleEn = safeGetValue('addQuizTitleEn');
                const lessonId = safeGetSelectVal('addQuizLessonId') || null;
                if(!titleAr) return showCustomAlert('خطأ', 'الرجاء إدخال عنوان الاختبار.');
                
                // Collect questions
                const questionItems = container.querySelectorAll('.question-item');
                const finalQuestions = [];
                for(let item of questionItems) {
                    const qAr = item.querySelector('.q-ar').value.trim();
                    const qEn = qAr;
                    const type = item.querySelector('.q-type').value;
                    
                    // Get correct answer from radio buttons
                    const selectedRadio = item.querySelector('input.correct-answer:checked');
                    const checkedRow = selectedRadio?.closest('.quiz-option-row');
                    let correctAnswer = checkedRow
                        ? (checkedRow.querySelector('.q-option')?.value || '').trim()
                        : (selectedRadio?.value || '').trim();
                    if(type === 'truefalse' && selectedRadio) correctAnswer = selectedRadio.value;

                    const xpReward = parseInt(item.querySelector('.q-xp').value) || 0;
                    const fileInput = item.querySelector('.q-image');
                    let imageUrl = '';
                    if(fileInput && fileInput.files && fileInput.files[0]) {
                        imageUrl = await uploadImage(fileInput.files[0]);
                        if(!imageUrl) return showCustomAlert('خطأ', 'خطأ في رفع صورة السؤال.');
                    }
                    
                    // Build Options
                    const options = [];
                    if(type === 'mcq') {
                        const optInputs = item.querySelectorAll('.q-option');
                        optInputs.forEach(inp => {
                            const val = inp.value.trim();
                            if(val) options.push(val);
                        });
                        if(!selectedRadio || !String(correctAnswer).trim()) return showCustomAlert('خطأ', 'الرجاء تحديد الإجابة الصحيحة لسؤال الاختيار من متعدد.');
                    }
                    if(!qAr) {
                        showCustomAlert('خطأ', 'الرجاء ملء نص السؤال بالعربية.');
                        return;
                    }
                    finalQuestions.push({
                        questionAr: qAr, questionEn: qEn, type, options, correctAnswer, xpReward, image: imageUrl
                    });
                }
                
                await db.collection('courses').doc(courseId).collection('quizzes').doc(quizId).update({
                    titleAr, titleEn: titleAr, lessonId, questions: finalQuestions
                });
                document.getElementById('addQuizModal').classList.remove('active');
                window.__aaInvalidateCourseReadCache?.(courseId,'quizzes');
                loadQuizzesForCourse(courseId);
                loadQuizzesPage(courseId);
                window.saveQuiz = originalSave;
                showCustomAlert('تم التعديل', 'تم تعديل الاختبار بنجاح!');
            };
            document.getElementById('addQuizModal').classList.add('active');
        };

        window.deleteQuiz = async function(courseId, quizId) {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'حذف الاختبارات متاح للمشرف فقط.');
            showCustomConfirm('تأكيد الحذف', 'هل أنت متأكد من حذف هذا الاختبار؟', async () => {
                await db.collection('courses').doc(courseId).collection('quizzes').doc(quizId).delete();
                document.querySelector(`#fullPageQuizzesContainer .quiz-full-card[data-id="${quizId}"]`)?.remove();
                if(!document.querySelector('#fullPageQuizzesContainer .quiz-full-card')) document.getElementById('fullPageQuizzesContainer').innerHTML='<div style="color:var(--text-muted);text-align:center;padding:60px 20px;">لا توجد اختبارات مضافة بعد.</div>';
                await db.collection('courses').doc(courseId).update({quizzes: firebase.firestore.FieldValue.increment(-1)});
                window.__aaInvalidateCourseReadCache?.(courseId,'quizzes');
                loadQuizzesForCourse(courseId);
                if(activeLessonId) loadQuizzesForLesson(courseId, activeLessonId);
                loadCourses();
                showCustomAlert('تم الحذف', 'تم حذف الاختبار.');
            });
        };

        async function loadQuizzesForLesson(courseId, lessonId) {
            const container = document.getElementById('activeLessonQuizzes');
            // Remove previous quizzes list if exists
            let existingList = container.querySelector('.lesson-quizzes-list');
            if(existingList) existingList.remove();

            const listContainer = document.createElement('div');
            listContainer.className = 'lesson-quizzes-list';
            listContainer.innerHTML = '<h4 style="margin-bottom:10px;">الاختبارات المرتبطة بهذه الحصة</h4>';
            try {
                const allQuizSnap = await window.__aaGetCourseCollectionSnapshot(courseId,'quizzes');
                const matchedDocs = allQuizSnap.docs.filter(d=>(d.data()||{}).deleted!==true && String(d.data()?.lessonId||'')===String(lessonId));
                const snap = {empty:matchedDocs.length===0,docs:matchedDocs};
                if(snap.empty) { 
                    listContainer.innerHTML += `<p style="color:var(--text-muted);">لا توجد اختبارات مرتبطة.</p>`; 
                    container.appendChild(listContainer);
                    return; 
                }
                snap.forEach(doc => {
                    const q = doc.data();
                    const div = document.createElement('div'); div.className = 'sidebar-quiz-item';
                    div.innerHTML = `<div class="q-title">${q.titleAr || 'اختبار'}</div><div class="q-meta">${(q.questions || []).length} أسئلة</div>`;
                    div.onclick = () => openQuiz(courseId, doc.id);
                    listContainer.appendChild(div);
                });
                container.appendChild(listContainer);
            } catch(e) { 
                listContainer.innerHTML += `<p style="color:var(--text-muted);">خطأ.</p>`;
                container.appendChild(listContainer);
            }
        }

        async function populateQuizLessonSelect(courseId, selectedId='') {
            const select=document.getElementById('addQuizLessonId'); if(!select)return;
            select.innerHTML='<option value="">بدون حصة</option>';
            try{
                const snap=await window.__aaGetCourseCollectionSnapshot(courseId,'lessons');
                snap.forEach(d=>{const l=d.data()||{};const opt=document.createElement('option');opt.value=d.id;opt.textContent=l.titleAr || 'حصة';if(String(d.id)===String(selectedId))opt.selected=true;select.appendChild(opt);});
            }catch(e){console.error('populate quiz lessons',e);}
        }
