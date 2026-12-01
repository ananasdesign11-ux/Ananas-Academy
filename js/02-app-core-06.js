        function buildHtmlLessonAdapter(video){
            return {
                getCurrentTime:()=>Number(video.currentTime)||0,getDuration:()=>Number(video.duration)||0,
                getPlayerState:()=>video.ended?LESSON_MEDIA_STATE.ENDED:(video.paused?LESSON_MEDIA_STATE.PAUSED:LESSON_MEDIA_STATE.PLAYING),
                playVideo:()=>video.play(),pauseVideo:()=>video.pause(),isMuted:()=>!!video.muted,mute:()=>{video.muted=true;},
                unMute:()=>{video.muted=false;},setVolume:v=>{video.volume=Math.max(0,Math.min(1,Number(v)/100));},
                getVolume:()=>Math.round((Number(video.volume)||0)*100),setPlaybackRate:r=>{video.playbackRate=Number(r)||1;},
                seekTo:s=>{video.currentTime=Math.max(0,Math.min(Number(s)||0,video.duration||Number(s)||0));},
                destroy:()=>{try{video.pause();video.removeAttribute('src');video.load();}catch(e){}}
            };
        }
        function buildVimeoLessonAdapter(player){
            return {
                getCurrentTime:()=>Number(window.__vimeoLessonTime||0),getDuration:()=>Number(window.__vimeoLessonDuration||0),
                getPlayerState:()=>window.__vimeoLessonState||LESSON_MEDIA_STATE.PAUSED,
                playVideo:()=>player.play(),pauseVideo:()=>player.pause(),isMuted:()=>Number(window.__vimeoLessonVolume||1)===0,
                mute:()=>{window.__vimeoLessonVolume=0;return player.setVolume(0);},unMute:()=>{window.__vimeoLessonVolume=1;return player.setVolume(1);},
                setVolume:v=>{window.__vimeoLessonVolume=Math.max(0,Math.min(1,Number(v)/100));return player.setVolume(window.__vimeoLessonVolume);},
                getVolume:()=>Math.round(Number(window.__vimeoLessonVolume||1)*100),setPlaybackRate:r=>player.setPlaybackRate(Number(r)||1),
                seekTo:s=>player.setCurrentTime(Number(s)||0),destroy:()=>player.destroy()
            };
        }
        function showLessonResumeIndicator(seconds){
            const el=document.getElementById('lessonResumeIndicator');if(!el)return;
            const txt=Number(seconds)>0.5?`استئناف من ${formatVideoTime(seconds)}`:'';
            el.textContent=txt;el.classList.toggle('show',!!txt);
            if(txt)setTimeout(()=>el.classList.remove('show'),3500);
        }
        async function restoreLessonPlayerPosition(){
            let saved=Number(window.__lessonResumePosition||0);
            if(currentUser&&activeCourseId&&activeLessonId){
                saved=Math.max(saved,Number(readLocalLessonResume(activeCourseId,activeLessonId).position||0));
            }
            try{
                if(currentUser&&activeCourseId){
                    const snap=await db.collection('users').doc(currentUser.uid).collection('courseState').doc(activeCourseId).get();
                    const st=snap.exists?(snap.data()||{}):{};
                    if(String(st.lessonId||'')===String(activeLessonId||''))saved=Math.max(saved,Number(st.lessonTime||0));
                }
                const ref=lessonProgressRef(activeCourseId,activeLessonId);
                const ps=await ref?.get();
                if(ps?.exists){
                    const d=ps.data()||{};
                    saved=Math.max(saved,Number(d.lastPosition||0));
                    if(d.cheatDetected){ lessonWatchState.cheatDetected=true; window.__lessonCheatDetected=true; }
                }
                const done=await db.collection('users').doc(currentUser.uid).collection('completedLessons').doc(activeLessonId).get();
                if(done.exists){
                    const d=done.data()||{};
                    lessonWatchState.granted=true;
                    if(d.cheatDetected){ lessonWatchState.cheatDetected=true; window.__lessonCheatDetected=true; }
                }
            }catch(e){}
            window.__lessonResumePosition=Math.max(0,saved);
            window.__allowedLessonSeekUntil=Date.now()+2200;
            lessonWatchState.lastObservedPosition=saved;
            if(saved>0.5){
                try{await Promise.resolve(lessonPlayer.seekTo(saved,true));}catch(e){try{await Promise.resolve(lessonPlayer.seekTo(saved));}catch(_){} }
                showLessonResumeIndicator(saved);
            }
            window.__allowedLessonSeekUntil=Date.now()+1200;
            return saved;
        }

        function updateLessonCenterButton(){
            let isPlaying=false;
            try{
                const state=lessonPlayer?.getPlayerState?.();
                isPlaying=state===LESSON_MEDIA_STATE.PLAYING || (window.YT&&state===YT.PlayerState.PLAYING);
            }catch(e){}
            const touchOrNoMouse=(()=>{try{return !window.matchMedia('(hover:hover) and (pointer:fine)').matches;}catch(_){return true;}})();
            const btn=document.getElementById('lessonCenterPlayBtn');
            /* The desktop center indicator is controlled exclusively by the new desktop indicator controller below. */
            if(btn && touchOrNoMouse){
                btn.innerHTML=isPlaying?'<i class="fas fa-pause"></i>':'<i class="fas fa-play"></i>';
                btn.setAttribute('aria-label',isPlaying?'إيقاف الفيديو':'تشغيل الفيديو');
                btn.setAttribute('title',isPlaying?'إيقاف الفيديو':'تشغيل الفيديو');
            }
            const desktopBtn=document.getElementById('lessonDesktopPlayBtn');
            if(desktopBtn){
                desktopBtn.innerHTML=isPlaying?'<i class="fas fa-pause"></i>':'<i class="fas fa-play"></i>';
                desktopBtn.setAttribute('aria-label',isPlaying?'إيقاف الفيديو':'تشغيل الفيديو');
                desktopBtn.setAttribute('title',isPlaying?'إيقاف الفيديو':'تشغيل الفيديو');
            }
        }

        function handleLessonPlaybackPlaying(){
            lessonWatchState.lastTick=Date.now();
            const wrapper=document.getElementById('lessonVideoWrapper');
            if(wrapper){
                wrapper.classList.remove('show-center-play');
            }
            updateLessonCenterButton();
            showLessonControls();
            updateLessonControls();
        }
        function handleLessonPlaybackStopped(state){
            lessonWatchState.lastTick=null;window.saveLessonProgressNow?.();window.persistCourseState?.();
            updateLessonCenterButton();
            const wrapper=document.getElementById('lessonVideoWrapper');
            if(wrapper){
                if(lessonUsesMousePointer()){
                    wrapper.classList.remove('show-center-play');
                }else if(state!==LESSON_MEDIA_STATE.PLAYING){
                    wrapper.classList.add('show-center-play');
                }
            }
            showLessonControls();
            updateLessonControls();
            if(state===LESSON_MEDIA_STATE.ENDED){ lessonWatchState.naturallyEnded=true; checkLessonAutoCompletion(true); }
        }
        function loadLessonVideo(lesson){
            bindLessonControlsAutoHide();
            destroyLessonVideo();
            showLessonControls();
            const url=String(lesson?.url||'').trim(),ytId=getYouTubeId(url),vimeoId=getVimeoId(url),megaEmbedUrl=getMegaEmbedUrl(url);
            lessonMediaAspectRatio=/youtube\.com\/shorts\//i.test(url)?9/16:16/9;
            updateLessonCenterButton();
            document.getElementById('lessonCustomControls').style.display='';
            if(megaEmbedUrl){
                createLessonMegaPlayer(megaEmbedUrl);
                return;
            }
            if(ytId){
                lessonPlayerType='youtube';
                if(window.YT&&YT.Player)createLessonYTPlayer(ytId);
                else{
                    window._pendingLessonVideoId=ytId;
                    if(!window._lessonYoutubeCallbackBound){
                        const prev=window.onYouTubeIframeAPIReady;
                        window.onYouTubeIframeAPIReady=function(){if(typeof prev==='function')prev();if(window._pendingLessonVideoId)createLessonYTPlayer(window._pendingLessonVideoId);};
                        window._lessonYoutubeCallbackBound=true;
                    }
                }
                return;
            }
            if(vimeoId&&window.Vimeo&&window.Vimeo.Player){lessonPlayerType='vimeo';createLessonVimeoPlayer(vimeoId);return;}
            if(isDirectLessonVideoUrl(url)){createLessonHTML5Player(url);return;}
            const c=document.getElementById('lessonYtPlayerContainer');
            c.innerHTML=`<div class="lesson-external-fallback"><i class="fas fa-link"></i><strong>هذا الرابط ليس ملف فيديو مباشرًا.</strong><span>استخدم رابط MP4/WebM أو رابط YouTube/Vimeo حتى تعمل جميع أدوات مشغل أناناس.</span><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">فتح الرابط الأصلي</a></div>`;
        }
        function createLessonHTML5Player(url){
            const c=document.getElementById('lessonYtPlayerContainer');c.innerHTML='';
            const v=document.createElement('video');v.preload='metadata';v.playsInline=true;v.controls=false;v.disablePictureInPicture=true;v.setAttribute('controlsList','nodownload noplaybackrate');v.src=url;c.appendChild(v);
            lessonHtmlVideo=v;lessonPlayerType='html5';lessonPlayer=buildHtmlLessonAdapter(v);window.lessonPlayer=lessonPlayer;
            v.addEventListener('loadedmetadata',async()=>{
                if(v.videoWidth>0&&v.videoHeight>0)lessonMediaAspectRatio=v.videoWidth/v.videoHeight;
                lessonPlayerReady=true;
                lessonWatchState.duration=lessonPlayer.getDuration()||lessonWatchState.duration;
                await restoreLessonPlayerPosition();
                startLessonPlaybackMonitor();
                updateLessonControls();
                if(window.__lessonResumeAutoplay){
                    window.__lessonResumeAutoplay=false;
                    try{const playPromise=lessonPlayer.playVideo?.();if(playPromise?.catch)playPromise.catch(()=>{});}catch(e){}
                }
                if(!lessonWatchState.lastTick){const w=document.getElementById('lessonVideoWrapper');if(w){if(lessonUsesMousePointer()){w.classList.remove('show-center-play');}else w.classList.add('show-center-play');}}
            },{once:true});
            v.addEventListener('play',handleLessonPlaybackPlaying);v.addEventListener('pause',()=>handleLessonPlaybackStopped(LESSON_MEDIA_STATE.PAUSED));v.addEventListener('ended',()=>handleLessonPlaybackStopped(LESSON_MEDIA_STATE.ENDED));
            v.addEventListener('error',()=>{const s=document.getElementById('lessonCompletionStatus');if(s){s.style.display='block';s.className='lesson-completion-status';s.innerHTML='<i class="fas fa-triangle-exclamation"></i> تعذر تشغيل ملف الفيديو من هذا الرابط. استخدم رابط فيديو مباشر.';}});
        }
        function createLessonVimeoPlayer(videoId){
            const c=document.getElementById('lessonYtPlayerContainer');c.innerHTML='';
            const host=document.createElement('div');host.style.width='100%';host.style.height='100%';c.appendChild(host);
            const p=new Vimeo.Player(host,{id:videoId,controls:false,title:false,byline:false,portrait:false,autoplay:false,dnt:true,playsinline:true});
            lessonVimeoInstance=p;lessonPlayer=buildVimeoLessonAdapter(p);lessonPlayerType='vimeo';window.lessonPlayer=lessonPlayer;window.__vimeoLessonState=LESSON_MEDIA_STATE.PAUSED;window.__vimeoLessonVolume=1;
            p.on('loaded',async()=>{
                try{
                    const vw=Number(await p.getVideoWidth?.())||0;
                    const vh=Number(await p.getVideoHeight?.())||0;
                    if(vw>0&&vh>0)lessonMediaAspectRatio=vw/vh;
                }catch(e){}
                window.__vimeoLessonDuration=Number(await p.getDuration())||lessonWatchState.duration;
                lessonPlayerReady=true;
                await restoreLessonPlayerPosition();
                startLessonPlaybackMonitor();
                updateLessonControls();
                if(window.__lessonResumeAutoplay){
                    window.__lessonResumeAutoplay=false;
                    try{await p.play();}catch(e){}
                }
            });
            p.on('timeupdate',d=>{window.__vimeoLessonTime=Number(d.seconds)||0;window.__vimeoLessonDuration=Number(d.duration)||window.__vimeoLessonDuration||0;});
            p.on('play',()=>{window.__vimeoLessonState=LESSON_MEDIA_STATE.PLAYING;handleLessonPlaybackPlaying();});
            p.on('pause',()=>{window.__vimeoLessonState=LESSON_MEDIA_STATE.PAUSED;handleLessonPlaybackStopped(LESSON_MEDIA_STATE.PAUSED);});
            p.on('ended',()=>{window.__vimeoLessonState=LESSON_MEDIA_STATE.ENDED;handleLessonPlaybackStopped(LESSON_MEDIA_STATE.ENDED);});
            p.on('volumechange',d=>{window.__vimeoLessonVolume=Number(d.volume)||0;});
        }
        function createLessonYTPlayer(videoId){
            lessonPlayerType='youtube';
            lessonPlayer=new YT.Player('lessonYtPlayerContainer',{videoId,playerVars:{rel:0,modestbranding:1,playsinline:1,controls:0,disablekb:1,fs:0,iv_load_policy:3,cc_load_policy:0,autoplay:0},
                events:{
                    onReady:async()=>{
                        lessonMediaAspectRatio=/youtube\.com\/shorts\//i.test(String(lessonCurrentData?.url||''))?9/16:16/9;
                        lessonPlayerReady=true;
                        lessonWatchState.duration=lessonPlayer.getDuration()||lessonWatchState.duration;
                        await restoreLessonPlayerPosition();
                        startLessonPlaybackMonitor();
                        updateLessonControls();
                        if(window.__lessonResumeAutoplay){
                            window.__lessonResumeAutoplay=false;
                            setTimeout(()=>{try{lessonPlayer.playVideo();}catch(e){}},120);
                        }
                        if(!lessonWatchState.lastTick){const w=document.getElementById('lessonVideoWrapper');if(w){if(lessonUsesMousePointer()){w.classList.remove('show-center-play');}else w.classList.add('show-center-play');}}
                    },
                    onStateChange:e=>{if(e.data===YT.PlayerState.PLAYING)handleLessonPlaybackPlaying();else handleLessonPlaybackStopped(e.data);}
                }});
            window.lessonPlayer=lessonPlayer;
        }

        function startLessonPlaybackMonitor() {
            if(lessonPlaybackTimer) clearInterval(lessonPlaybackTimer);
            lessonPlaybackTimer=setInterval(()=>{
                if(!lessonPlayerReady||!lessonPlayer||!lessonCurrentData)return;
                try{
                    const state=lessonPlayer.getPlayerState();
                    const now=Date.now();
                    const current=Number(lessonPlayer.getCurrentTime())||0;
                    const duration=Number(lessonPlayer.getDuration())||Number(lessonWatchState.duration)||0;
                    if(state===LESSON_MEDIA_STATE.PLAYING || (window.YT&&state===YT.PlayerState.PLAYING)){
                        if(lessonWatchState.lastTick)lessonWatchState.watchedSeconds+=Math.max(0,Math.min(2.5,(now-lessonWatchState.lastTick)/1000));
                        lessonWatchState.lastTick=now;
                    }else{lessonWatchState.lastTick=null;}

                    const prev=Number(lessonWatchState.lastObservedPosition||current);
                    const jump=current-prev;
                    const suppress=Number(window.__allowedLessonSeekUntil||0)>now;
                    if(!suppress && jump>getLessonSkipThreshold(duration)){
                        markLessonCheating(`تقديم ${Math.round(jump)} ثانية دفعة واحدة`);
                    }
                    lessonWatchState.lastObservedPosition=current;
                    updateLessonControls();
                    if(!window.__lessonProgressSaveAt||now-window.__lessonProgressSaveAt>=1000){
                        window.__lessonProgressSaveAt=now;window.saveLessonProgressNow?.();
                    }
                    if(state===LESSON_MEDIA_STATE.ENDED || (duration>0&&current>=duration-0.25)){
                        if(!lessonWatchState.naturallyEnded){lessonWatchState.naturallyEnded=true;checkLessonAutoCompletion(true);}
                    }
                }catch(e){console.warn('Lesson progress monitor:',e);}
            },120);
        }

        function updateLessonControls() {
            if(!lessonPlayerReady || !lessonPlayer) return;
            try {
                const current = Number(lessonPlayer.getCurrentTime()) || 0;
                const duration = Number(lessonPlayer.getDuration()) ||
                                 Number(lessonWatchState.duration) || 1;

                lessonWatchState.duration = duration;
                updateLessonCenterButton();

                const fill = document.getElementById('lessonProgressBarFill');
                const timer = document.getElementById('lessonTimerDisplay');
                const isScrubbing=!!window.__lessonSeekScrubber?.isDragging?.();

                if(!isScrubbing){
                    if(fill) {
                        const pct=Math.min(100, Math.max(0, (current / duration) * 100));
                        fill.style.width=pct+'%';
                        const thumb=document.getElementById('lessonProgressBarThumb'); if(thumb) thumb.style.left=pct+'%';
                    }

                    if(timer) {
                        timer.textContent =
                            `${formatVideoTime(current)} / ${formatVideoTime(duration)}`;
                    }

                    const pct=Math.min(100,Math.max(0,(current/duration)*100));
                    const thumb=document.getElementById('lessonProgressBarThumb');
                    if(thumb)thumb.style.left=pct+'%';
                }
            } catch(e) {}
        }

        async function checkLessonAutoCompletion(forceEnded=false) {
            if(!currentUser || !lessonCurrentData || !lessonPlayerReady || !lessonPlayer) return;
            let currentPosition=0,duration=0;
            try{currentPosition=Number(lessonPlayer.getCurrentTime())||0;duration=Number(lessonPlayer.getDuration())||0;}catch(e){return;}
            if(duration<=0)return;
            lessonWatchState.duration=duration;
            const percent=(currentPosition/duration)*100;
            if(forceEnded || (percent>=99.9 && lessonPlayer.getPlayerState?.()===LESSON_MEDIA_STATE.ENDED)){
                lessonWatchState.naturallyEnded = forceEnded || lessonWatchState.naturallyEnded;
                if(lessonWatchState.granted || lessonCompletionInFlight) return;
                await completeLessonManually(activeCourseId,activeLessonId,true);
            }
        }

        function unlockLessonManualCompletionButton(courseId, lessonId) {
            const card = document.querySelector(
                `#lessonsCardsContainer .lesson-card[data-id="${lessonId}"]`
            );

            if(card) {
                card.classList.add('lesson-ready-to-complete');

                const actions = card.querySelector('.card-actions');
                if(actions && !actions.querySelector('.lesson-manual-complete-btn')) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'lesson-manual-complete-btn';
                    button.dataset.lessonComplete = lessonId;
                    button.innerHTML = '<i class="fas fa-check-circle"></i> إتمام الحصة';
                    button.onclick = function(event) {
                        event.stopPropagation();
                        completeLessonManually(courseId, lessonId);
                    };
                    actions.appendChild(button);
                }
            }

            /*
             * The card list is normally hidden while the video page is open.
             * Keep the state in the lesson cache too, so the button is present
             * immediately when the student returns to the lessons page.
             */
            const cached = lessonListCache.find(l => l.id === lessonId);
            if(cached) {
                cached.readyToComplete = false;
                cached.progressPercent = Math.min(100, Number(window.lessonProgressCache?.[lessonId]?.percent || 80));
            }
        }

        async function completeLessonManually(courseId, lessonId, fromNaturalEnd=false) {
            if(!currentUser){ triggerAuth(); return; }
            if(lessonCompletionInFlight) return;
            const lesson=lessonListCache.find(l=>l.id===lessonId); if(!lesson) return;

            let progress=window.lessonProgressCache?.[lessonId]||{};
            let pos=Number(progress.position||0),dur=Number(progress.duration||0);
            if(activeLessonId===lessonId&&lessonPlayerReady&&lessonPlayer){
                try{pos=Number(lessonPlayer.getCurrentTime())||0;dur=Number(lessonPlayer.getDuration())||dur;}catch(e){}
            }
            if(dur<=0)dur=Math.max(1,(Number(lesson.duration)||0)*60);
            const ended=!!fromNaturalEnd || pos >= dur-1.0;
            if(!ended){
                showCustomAlert('تابع حتى النهاية','شاهد الحصة حتى نهايتها بالكامل للحصول على نقاط XP.');
                return;
            }
            const cheated=!!lessonWatchState.cheatDetected || !!window.__lessonCheatDetected;
            lessonCompletionInFlight=true;
            try{
                const completedRef=db.collection('users').doc(currentUser.uid).collection('completedLessons').doc(lessonId);
                const result=await db.runTransaction(async transaction=>{
                    const snap=await transaction.get(completedRef);
                    if(snap.exists)return {newlyCompleted:false,xp:Number(snap.data()?.xpEarned||0),cheatDetected:!!snap.data()?.cheatDetected};
                    const xpAmount=cheated?0:(Number(lesson.xpReward)||0);
                    transaction.set(completedRef,{
                        completedAt:firebase.firestore.FieldValue.serverTimestamp(),
                        xpEarned:xpAmount,
                        completionPercent:100,
                        completionPosition:pos,
                        cheatDetected:cheated,
                        completionReason:cheated?'skipped-to-end':'watched-to-end'
                    });
                    return {newlyCompleted:true,xp:xpAmount,cheatDetected:cheated};
                });

                if(result.newlyCompleted && !result.cheatDetected && Number(result.xp||0)>0){
                    try{
                        const statsRef=db.collection('userStats').doc(currentUser.uid);
                        const statsSnap=await statsRef.get();
                        const xpAmount=Number(result.xp||0);
                        if(statsSnap.exists)await statsRef.set({xp:firebase.firestore.FieldValue.increment(xpAmount),rank:firebase.firestore.FieldValue.increment(1)},{merge:true});
                        else await statsRef.set({xp:xpAmount,level:1,rank:'#1',progress:0,avgScore:'0%',awards:[]},{merge:true});
                    }catch(statsError){console.warn('Lesson completed but XP stats write failed:',statsError);}
                }

                try{
                    await lessonProgressRef(courseId,lessonId)?.set({
                        lastPosition:Math.max(pos,dur),position:Math.max(pos,dur),duration:dur,percent:100,progress:100,
                        cheatDetected:result.cheatDetected||false,completionReason:result.cheatDetected?'skipped-to-end':'watched-to-end',
                        updatedAt:firebase.firestore.FieldValue.serverTimestamp()
                    },{merge:true});
                }catch(e){}

                lessonWatchState.granted=true;
                const cached=lessonListCache.find(l=>l.id===lessonId);
                if(cached){cached.readyToComplete=false;cached.completed=true;cached.progressPercent=100;}
                const card=document.querySelector(`#lessonsCardsContainer .lesson-card[data-id="${lessonId}"]`);
                if(card){
                    card.classList.remove('lesson-ready-to-complete');card.classList.add('completed');
                    card.querySelector('.lesson-manual-complete-btn')?.remove();
                    const meta=card.querySelector('.lesson-meta,[data-lesson-meta]');
                    if(meta){meta.style.color='#2ecc71';if(!meta.textContent.includes('مكتملة'))meta.textContent+=' · ✓ مكتملة';}
                    if(!card.querySelector('.lesson-completed-badge')){const badge=document.createElement('span');badge.className='lesson-completed-badge';badge.innerHTML=`<i class="fas fa-circle-check"></i> ${result.cheatDetected?'مكتملة بدون XP':'مكتملة'}`;card.appendChild(badge);}
                }
                window.lessonProgressCache=window.lessonProgressCache||{};window.lessonProgressCache[lessonId]={percent:100,position:dur,duration:dur};
                renderLessonPlayerList();await refreshLessonDoneIndicators();await renderLessonCompletionStatus(courseId,lessonId);
                if(result.newlyCompleted){
                    showCustomAlert(result.cheatDetected?'تم إكمال الحصة بدون XP':'تم إكمال الحصة',result.cheatDetected?'تم اكتشاف تقديم كبير إلى نهاية الفيديو، لذلك لن تحصل على نقاط XP لهذه الحصة.':'تمت مشاهدة الحصة حتى النهاية وحصلت على نقاط الخبرة مرة واحدة فقط.');
                }
            }catch(error){
                console.error('Lesson completion failed:',error);
                showCustomAlert('تعذر حفظ إكمال الحصة','تم تشغيل الفيديو حتى النهاية، لكن تعذر حفظ حالة الإكمال الآن. تحقق من اتصالك وقواعد Firestore.');
            }finally{lessonCompletionInFlight=false;}
        }

        async function grantLessonAutoXP(courseId, lessonId, xpAmount) {
            if(!currentUser) return;
            const completedRef = db.collection('users').doc(currentUser.uid).collection('completedLessons').doc(lessonId);
            try {
                const result = await db.runTransaction(async transaction => {
                    const snap = await transaction.get(completedRef);
                    if(snap.exists) return false;
                    transaction.set(completedRef,{completedAt:firebase.firestore.FieldValue.serverTimestamp(),xpEarned:xpAmount});
                    const statsRef = db.collection('userStats').doc(currentUser.uid);
                    const statsSnap = await transaction.get(statsRef);
                    if(statsSnap.exists) {
                        transaction.update(statsRef,{xp:firebase.firestore.FieldValue.increment(xpAmount),rank:firebase.firestore.FieldValue.increment(1)});
                    } else {
                        transaction.set(statsRef,{xp:xpAmount,level:1,rank:'#1',progress:0,avgScore:'0%',awards:[]});
                    }
                    return true;
                });
                if(result) {
                    /*
                     * Update the current lesson card immediately instead of
                     * waiting for a complete lessons reload.
                     */
                    const currentCard = document.querySelector(
                        `#lessonsCardsContainer .lesson-card[data-id="${lessonId}"]`
                    );

                    if(currentCard) {
                        currentCard.classList.add('completed');

                        const meta = currentCard.querySelector('.lesson-meta, [data-lesson-meta]');
                        if(meta && !meta.textContent.includes('مكتملة')) {
                            meta.textContent += ' · ✓ مكتملة';
                        }

                        if(!currentCard.querySelector('.lesson-completed-badge')) {
                            const badge = document.createElement('span');
                            badge.className = 'lesson-completed-badge';
                            badge.innerHTML = '<i class="fas fa-check-circle"></i> مكتملة';
                            badge.style.cssText =
                                'display:inline-flex;align-items:center;gap:5px;margin-top:8px;' +
                                'padding:5px 9px;border-radius:999px;font-size:.78rem;' +
                                'font-weight:800;color:#1f9d55;background:rgba(46,204,113,.12);';
                            currentCard.appendChild(badge);
                        }
                    }

                    /*
                     * Update the sidebar immediately as well.
                     */
                    const sidebarDone = document.querySelector(
                        `#lessonPlayerList .lesson-player-item .done[data-done="${lessonId}"]`
                    );
                    if(sidebarDone) {
                        sidebarDone.style.display = 'inline';
                    }

                    const status = document.getElementById('lessonCompletionStatus');
                    if(status) {
                        status.className = 'lesson-completion-status completed';
                        status.innerHTML =
                            `<i class="fas fa-check-circle"></i> أحسنت! وصلت إلى نهاية الحصة.`;
                    }

                    refreshLessonDoneIndicators();

                    /*
                     * Keep the list data in sync without forcing a visible
                     * page refresh/re-render that could make cards disappear.
                     */
                    const cachedLesson = lessonListCache.find(l => l.id === lessonId);
                    if(cachedLesson) cachedLesson.completed = true;

                    showCustomAlert(
                        'مبارك!',
                        `تم إكمال الحصة تلقائيًا ومنحك ${xpAmount} نقطة خبرة.`
                    );
                }
            } catch(e) {
                lessonWatchState.granted = false;
                console.error('Auto lesson XP error:',e);
            }
        }

        let lessonSeekFeedbackTimer=null;
        let lessonSeekFeedbackDirection='';
        let lessonSeekFeedbackTotal=0;
        function showLessonSeekFeedback(seconds){
            const el=document.getElementById('lessonSeekFeedback');
            if(!el)return;
            const n=Number(seconds)||0;
            if(!n)return;
            const dir=n>0?'forward':'back';
            const amount=Math.abs(n);
            if(lessonSeekFeedbackDirection===dir) lessonSeekFeedbackTotal+=amount;
            else { lessonSeekFeedbackDirection=dir; lessonSeekFeedbackTotal=amount; }
            el.dataset.direction=dir;
            const icon=el.querySelector('[data-seek-icon]');
            const text=el.querySelector('[data-seek-text]');
            if(icon) icon.className=dir==='forward'?'fas fa-forward':'fas fa-backward';
            if(text) text.textContent=`${dir==='forward'?'+':'−'}${lessonSeekFeedbackTotal} ثوانٍ`;
            el.classList.add('show');
            const wrapper=document.getElementById('lessonVideoWrapper');
            wrapper?.classList.add('lesson-seek-feedback-active');
            clearTimeout(lessonSeekFeedbackTimer);
            lessonSeekFeedbackTimer=setTimeout(()=>{
                el.classList.remove('show');
                wrapper?.classList.remove('lesson-seek-feedback-active');
                lessonSeekFeedbackTimer=setTimeout(()=>{lessonSeekFeedbackDirection='';lessonSeekFeedbackTotal=0;},220);
            },760);
        }
        function getLessonCurrentTime(){
            try{
                if(lessonPlayerType==='html5' && lessonHtmlVideo) return Number(lessonHtmlVideo.currentTime)||0;
                return Number(lessonPlayer?.getCurrentTime?.()||0);
            }catch(_){return 0;}
        }
        function getLessonDuration(){
            try{
                if(lessonPlayerType==='html5' && lessonHtmlVideo) return Number(lessonHtmlVideo.duration)||Number(lessonWatchState.duration)||0;
                return Number(lessonPlayer?.getDuration?.()||lessonWatchState.duration||0);
            }catch(_){return Number(lessonWatchState.duration)||0;}
        }
        function setLessonCurrentTime(time){
            const t=Math.max(0,Number(time)||0);
            try{
                if(lessonPlayerType==='html5' && lessonHtmlVideo){lessonHtmlVideo.currentTime=t;return true;}
                if(typeof lessonPlayer?.seekTo==='function'){lessonPlayer.seekTo(t,true);return true;}
            }catch(_){}
            return false;
        }
        function seekLessonBy(seconds){
            if(!lessonPlayerReady||!lessonPlayer)return;
            const n=Number(seconds)||0;
            if(!n)return;
            window.__allowedLessonSeekUntil=Date.now()+1200;
            const durNow=getLessonDuration();
            if(n>0){
                lessonWatchState.intentionalForwardSeekSeconds=Number(lessonWatchState.intentionalForwardSeekSeconds||0)+n;
                const cur=getLessonCurrentTime();
                if(durNow>0 && lessonWatchState.intentionalForwardSeekSeconds>Math.max(45,durNow*.20) && cur/durNow>.65){
                    markLessonCheating('تجميع تقديمات متتالية للوصول المتسارع إلى نهاية الفيديو');
                }
            }
            const current=getLessonCurrentTime();
            const next=Math.max(0,Math.min(durNow||Infinity,current+n));
            if(setLessonCurrentTime(next)){
                showLessonSeekFeedback(n);
                showLessonControls(2200);
                updateLessonControls();
                window.saveLessonProgressNow?.();
            }
        }
        function toggleLessonPlayback(){
            if(!lessonPlayerReady||!lessonPlayer)return;
            const state=lessonPlayer.getPlayerState?.();
            const playing=state===LESSON_MEDIA_STATE.PLAYING || (window.YT&&state===YT.PlayerState.PLAYING);
            playing?lessonPlayer.pauseVideo():lessonPlayer.playVideo();
        }
        /* Playback/seek button handlers are bound once in the final capture-phase controller below. */
        document.getElementById('lessonMuteBtn')?.addEventListener('click',()=>{
            if(!lessonPlayerReady) return;
            try{
              if(lessonPlayerType==='html5' && lessonHtmlVideo){
                lessonHtmlVideo.muted=!lessonHtmlVideo.muted;
                document.getElementById('lessonMuteBtn').innerHTML=lessonHtmlVideo.muted?'<i class="fas fa-volume-mute"></i>':'<i class="fas fa-volume-up"></i>';
              }else{
                const muted=!!lessonPlayer.isMuted?.();
                muted?lessonPlayer.unMute?.():lessonPlayer.mute?.();
                document.getElementById('lessonMuteBtn').innerHTML=muted?'<i class="fas fa-volume-up"></i>':'<i class="fas fa-volume-mute"></i>';
              }
              showLessonControls(2200);
            }catch(e){console.warn('Mute toggle failed:',e);}
        });
        document.getElementById('lessonVolumeSlider')?.addEventListener('input',e=>{if(!lessonPlayerReady)return;const v=Number(e.target.value);lessonPlayer.unMute();lessonPlayer.setVolume(v);document.getElementById('lessonMuteBtn').innerHTML=v===0?'<i class="fas fa-volume-mute"></i>':'<i class="fas fa-volume-up"></i>';});
        /* Legacy keyboard handler removed; final capture-phase controller is authoritative. */

        /* Mobile multi-tap seek: two taps start at 10s, each extra tap adds 10s in the same direction. */
        (function bindMobileDoubleTap(){
            const wrapper=document.getElementById('lessonVideoWrapper');
            if(!wrapper || wrapper.dataset.doubleTapBound==='1') return;
            wrapper.dataset.doubleTapBound='1';
            let lastTap=0, lastSide='', tapCount=0, resetTimer=null;
            const reset=()=>{lastTap=0;lastSide='';tapCount=0;if(resetTimer){clearTimeout(resetTimer);resetTimer=null;}};
            wrapper.addEventListener('touchend',function(e){
                if(currentCoursePage!=='lessonPlayer'||!lessonPlayerReady||!lessonPlayer)return;
                if(e.target.closest('.lesson-platform-controls,.lesson-video-center-play,button,input')) return;
                const touch=e.changedTouches?.[0]; if(!touch)return;
                const rect=wrapper.getBoundingClientRect();
                const x=touch.clientX-rect.left;
                const side=x < rect.width/2 ? 'left':'right';
                const now=Date.now();
                const sameSequence=lastTap && now-lastTap<=420 && side===lastSide;
                if(sameSequence){
                    tapCount+=1;
                    const totalSeconds=tapCount*10;
                    e.preventDefault();
                    wrapper.dataset.suppressNextTapClick='1';
                    window.__allowedLessonSeekUntil=Date.now()+1200;
                    seekLessonBy(side==='left'?-10:10);
                    showLessonControls();
                    const ind=document.getElementById('lessonResumeIndicator');
                    if(ind){
                        ind.textContent=side==='left'?`↶ ${totalSeconds} ثوانٍ`:`↷ ${totalSeconds} ثوانٍ`;
                        ind.classList.add('show');
                        clearTimeout(ind.__hideTimer);
                        ind.__hideTimer=setTimeout(()=>ind.classList.remove('show'),700);
                    }
                    clearTimeout(resetTimer);
                    resetTimer=setTimeout(reset,520);
                }else{
                    lastTap=now; lastSide=side; tapCount=0;
                    clearTimeout(resetTimer);
                    resetTimer=setTimeout(reset,430);
                }
            },{passive:false});
        })();
