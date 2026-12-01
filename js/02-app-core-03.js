        // ================================================================
        // ===== NEW: PAGE SWITCHER LOGIC =====
        // ================================================================
        function captureLessonResumePosition(reason='navigation') {
            if (!activeCourseId || !activeLessonId || !lessonPlayer) return null;
            let position = 0;
            let duration = 0;
            try { position = Number(lessonPlayer.getCurrentTime?.() || 0); } catch(e) {}
            try { duration = Number(lessonPlayer.getDuration?.() || 0); } catch(e) {}
            position = Number.isFinite(position) ? Math.max(0, position) : 0;
            duration = Number.isFinite(duration) ? Math.max(0, duration) : 0;
            /* Preserve whether playback was actually running before we left.
               Manual pause must remain paused when the lesson is reopened; only a
               lesson that was playing when navigation/backgrounding happened may
               resume automatically. */
            let wasPlaying = false;
            try{
                const state = typeof window.v12GetPlaybackState === 'function' ? Number(window.v12GetPlaybackState()) : null;
                if(state === 1) wasPlaying = true;
                else if(lessonPlayerType === 'html5' && lessonHtmlVideo) wasPlaying = !lessonHtmlVideo.paused;
                else if(typeof lessonPlayer?.getPlayerState === 'function') wasPlaying = Number(lessonPlayer.getPlayerState()) === 1;
            }catch(_){ }
            /* pagehide/visibility-hidden can run after the lifecycle controller
               has already paused the player. Preserve the earlier true state so
               a lesson that was playing before leaving can still resume. */
            const preservePreviousPlaying = reason==='pagehide' || reason==='visibility-hidden' || reason==='beforeunload';
            if(!wasPlaying && preservePreviousPlaying && window.__lessonResumeOnReturn?.wasPlaying===true) wasPlaying=true;
            window.__lessonResumeOnReturn = {courseId: activeCourseId, lessonId: activeLessonId, position, reason, wasPlaying, savedAt: Date.now()};
            window.__lessonResumePosition = position;
            window.__lessonResumeAutoplay = wasPlaying;
            try {
                const key = `ananas.lessonResume.${currentUser?.uid || 'guest'}.${activeCourseId}.${activeLessonId}`;
                localStorage.setItem(key, JSON.stringify({position, duration, updatedAt: Date.now()}));
            } catch(e) {}
            return {courseId: activeCourseId, lessonId: activeLessonId, position, duration, reason};
        }
        window.captureLessonResumePosition = captureLessonResumePosition;

        async function saveLessonPositionBeforeLeaving() {
            if(!activeCourseId || !activeLessonId || !lessonPlayer || !currentUser) return;
            try {
                if(typeof window.saveLessonProgressNow === 'function') await window.saveLessonProgressNow();
                if(typeof window.persistCourseState === 'function') await window.persistCourseState();
            } catch(e) { console.warn('تعذر حفظ موضع الحصة:',e); }
        }

        function stopLessonForNavigation(reason='navigation') {
            try {
                if(currentCoursePage === 'lessonPlayer' && activeCourseId && activeLessonId && lessonPlayer){
                    captureLessonResumePosition(reason);
                    try{ if(typeof lessonPlayer.pauseVideo==='function') lessonPlayer.pauseVideo(); else lessonPlayer.pause?.(); }catch(e){}
                    const pending = window.saveLessonPositionBeforeLeaving?.();
                    if(pending && typeof pending.catch === 'function') pending.catch(()=>{});
                }
            } catch(e) {}
            destroyLessonVideo();
        }

        function pauseLessonForInternalNavigation(reason='internal-navigation'){
            try{
                if(currentCoursePage!=='lessonPlayer'||!activeCourseId||!activeLessonId||!lessonPlayer)return false;
                captureLessonResumePosition(reason);
                try{if(typeof lessonPlayer.pauseVideo==='function')lessonPlayer.pauseVideo();else lessonPlayer.pause?.();}catch(e){}
                try{window.saveLessonProgressNow?.();}catch(e){}
                try{window.persistCourseState?.();}catch(e){}
                return true;
            }catch(e){return false;}
        }
        window.pauseLessonForInternalNavigation=pauseLessonForInternalNavigation;

        window.registerMobileNavPage=function(page,label,icon){
            if(page!=='courses') return;
            const nav=document.getElementById('mobileBottomNav');if(!nav||nav.querySelector(`[data-page="${page}"]`))return;
            const btn=document.createElement('button');btn.className='mobile-nav-item';btn.dataset.page=page;btn.innerHTML=`<i class="${escapeHtml(icon||'fas fa-circle')}"></i><span>${escapeHtml(label||page)}</span>`;btn.onclick=()=>mobileNavigate(page);nav.appendChild(btn);
        };

        window.mobileNavigate = function(page){
            if(page === 'courses'){
                if(activeCourseId){
                    stopLessonForNavigation();
                    activeCourseId=null; activeLessonId=null; currentCoursePage='courses';
                    document.getElementById('courseDetailView').style.display='none';
                    document.getElementById('coursesGridContainer').style.display='grid';
                    const h=document.getElementById('coursesListPageHeader'); if(h)h.classList.remove('course-list-header-hidden');
                    loadCourses();
                }
                setMobileNavActive('courses');
                return;
            }
            if(page==='overview'){
                if(activeCourseId){switchCoursePage('overview');setMobileNavActive('overview');}
                return;
            }
            if(['learning','quizzes','assignments','chat'].includes(page) && activeCourseId){
                document.getElementById('courseOverviewContainer').style.display='none';
                switchCoursePage(page); setMobileNavActive(page);
            }
        };
        function setMobileNavActive(page){
            document.querySelectorAll('.mobile-nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
        }
        window.openPlatformImageViewer=function(url,caption=''){
            const viewer=document.getElementById('platformImageViewer');
            const img=document.getElementById('platformImageViewerImg');
            if(!viewer||!img||!url)return;
            img.src=url; document.getElementById('platformImageViewerCaption').textContent=caption||'';
            viewer.classList.add('active'); viewer.setAttribute('aria-hidden','false');
        };
        window.closePlatformImageViewer=function(){
            const viewer=document.getElementById('platformImageViewer'); if(!viewer)return;
            viewer.classList.remove('active'); viewer.setAttribute('aria-hidden','true');
            const img=document.getElementById('platformImageViewerImg'); if(img)img.src='';
        };
        window.openPlatformGalleryViewer=function(urls,caption=''){
            const viewer=document.getElementById('platformGalleryViewer'),content=document.getElementById('platformGalleryViewerContent');
            if(!viewer||!content)return; const list=Array.isArray(urls)?urls.filter(Boolean):[]; if(!list.length)return;
            content.innerHTML=`<div class="gallery-viewer-caption">${escapeHtml(caption||'')}</div>`+list.map(u=>`<img src="${escapeHtml(u)}" alt="">`).join('');
            viewer.classList.add('active'); viewer.setAttribute('aria-hidden','false');
        };
        window.closePlatformGalleryViewer=function(){const viewer=document.getElementById('platformGalleryViewer');if(!viewer)return;viewer.classList.remove('active');viewer.setAttribute('aria-hidden','true');document.getElementById('platformGalleryViewerContent').innerHTML='';};
        document.getElementById('platformImageViewer')?.addEventListener('click',e=>{if(e.target.id==='platformImageViewer')closePlatformImageViewer();});
        document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePlatformImageViewer();closePlatformGalleryViewer();}});
        /* ===== CHAT LIGHTBOX EXPERIENCE — Stage 9 ===== */
        let chatLightboxState={items:[],index:0,scale:1,x:0,y:0,dragging:false,moved:false,startX:0,startY:0,lastX:0,lastY:0,startTime:0,startScale:1,startDistance:0,pointers:new Map(),touchTapTarget:false,zoomRaf:0};
        let chatLightboxBound=false;
        function chatLightboxDistance(a,b){return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);}
        function chatLightboxIsTouch(){return window.matchMedia?.('(pointer:coarse)').matches===true;}
        function chatLightboxCurrent(){return chatLightboxState.items[chatLightboxState.index]||null;}
        function chatLightboxApply(){const img=document.querySelector('#chatImageLightbox .chat-image-lightbox-image');if(!img)return;img.style.transform=`translate3d(${chatLightboxState.x}px,${chatLightboxState.y}px,0) scale(${chatLightboxState.scale})`;img.classList.toggle('is-dragging',!!chatLightboxState.dragging);}
        function chatLightboxClamp(){
            const stage=document.querySelector('#chatImageLightbox .chat-image-lightbox-stage'),img=document.querySelector('#chatImageLightbox .chat-image-lightbox-image');
            if(!stage||!img)return;
            const r=img.getBoundingClientRect(),sr=stage.getBoundingClientRect();
            const ox=Math.max(0,(r.width-sr.width)/2),oy=Math.max(0,(r.height-sr.height)/2);
            chatLightboxState.x=Math.max(-ox,Math.min(ox,chatLightboxState.x));
            chatLightboxState.y=Math.max(-oy,Math.min(oy,chatLightboxState.y));
            chatLightboxApply();
        }
        function chatLightboxSetZoomTransition(animated){
            const img=document.querySelector('#chatImageLightbox .chat-image-lightbox-image');
            if(!img)return;
            img.style.transition=animated?'none':'none';
        }
        function chatLightboxSyncZoomUI(){
            const viewer=document.getElementById('chatImageLightbox');
            const percent=Math.max(100,Math.round(chatLightboxState.scale*100));
            viewer?.classList.toggle('is-zoomed',percent>100);
            const label=viewer?.querySelector('.chat-image-lightbox-zoom-percent');
            if(label)label.textContent=`${percent}%`;
            const reset=viewer?.querySelector('[data-lightbox-action="zoom-reset"]');
            if(reset)reset.disabled=percent===100;
        }
        function chatLightboxAnimateScale(target,cx=null,cy=null){
            const stage=document.querySelector('#chatImageLightbox .chat-image-lightbox-stage');if(!stage)return;
            cancelAnimationFrame(chatLightboxState.zoomRaf||0);
            const startScale=chatLightboxState.scale,startX=chatLightboxState.x,startY=chatLightboxState.y;
            let targetX=startX,targetY=startY;
            if(cx!=null&&cy!=null){const sr=stage.getBoundingClientRect(),dx=cx-sr.left-sr.width/2,dy=cy-sr.top-sr.height/2,ratio=target/startScale;targetX=(startX-dx)*ratio+dx;targetY=(startY-dy)*ratio+dy;}
            if(target===1){targetX=0;targetY=0;}
            chatLightboxSyncZoomUI();
            const begin=performance.now(),duration=170;
            const tick=now=>{
                const t=Math.min(1,(now-begin)/duration),e=t<1?1-Math.pow(1-t,3):1;
                chatLightboxState.scale=startScale+(target-startScale)*e;
                chatLightboxState.x=startX+(targetX-startX)*e;chatLightboxState.y=startY+(targetY-startY)*e;
                chatLightboxSyncZoomUI();chatLightboxClamp();
                if(t<1){chatLightboxState.zoomRaf=requestAnimationFrame(tick);}else{chatLightboxState.zoomRaf=0;chatLightboxState.scale=target;chatLightboxState.x=targetX;chatLightboxState.y=targetY;chatLightboxSyncZoomUI();chatLightboxClamp();}
            };
            chatLightboxState.zoomRaf=requestAnimationFrame(tick);
        }
        function chatLightboxScale(next,cx=null,cy=null,animated=false){
            const stage=document.querySelector('#chatImageLightbox .chat-image-lightbox-stage');if(!stage)return;
            const scale=Math.max(1,Math.min(5,Number(next)||1));
            if(animated){chatLightboxAnimateScale(scale,cx,cy);return;}
            cancelAnimationFrame(chatLightboxState.zoomRaf||0);chatLightboxState.zoomRaf=0;
            const old=chatLightboxState.scale;if(scale===old){chatLightboxClamp();chatLightboxSyncZoomUI();return;}
            if(cx!=null&&cy!=null){const sr=stage.getBoundingClientRect(),dx=cx-sr.left-sr.width/2,dy=cy-sr.top-sr.height/2,ratio=scale/old;chatLightboxState.x=(chatLightboxState.x-dx)*ratio+dx;chatLightboxState.y=(chatLightboxState.y-dy)*ratio+dy;}
            chatLightboxState.scale=scale;if(scale===1){chatLightboxState.x=0;chatLightboxState.y=0;}
            chatLightboxSyncZoomUI();chatLightboxClamp();requestAnimationFrame(chatLightboxClamp);
        }
        function chatLightboxCaption(visible){const c=document.querySelector('#chatImageLightbox .chat-image-lightbox-caption');if(c)c.classList.toggle('is-hidden',!visible);}
        function chatLightboxFormatDate(value){
            const d=value instanceof Date?value:new Date(Number(value)||Date.now());
            return d.toLocaleString('ar-SA',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
        }
        function chatLightboxMediaFromMessage(m,docId){
            if(m.deleted)return [];
            const out=[];
            const push=(url,type='image',poster='')=>{if(url)out.push({url,type,poster,messageId:String(docId||''),userId:String(m.userId||''),userName:m.userName||'مستخدم',caption:String(m.imageCaption||m.caption||(type==='image'?m.message:'' )||'').trim(),createdAt:m.createdAt,photo:''});};
            const imageUrls=Array.isArray(m.imageUrls)?m.imageUrls.filter(Boolean):(m.imageUrl?[m.imageUrl]:[]);
            imageUrls.forEach(u=>push(u,'image'));
            const videoUrls=Array.isArray(m.videoUrls)?m.videoUrls.filter(Boolean):(m.videoUrl?[m.videoUrl]:[]);
            const posters=Array.isArray(m.videoPosters)?m.videoPosters:[];
            videoUrls.forEach((u,i)=>push(u,'video',posters[i]||m.videoPoster||''));
            const mediaUrls=Array.isArray(m.mediaUrls)?m.mediaUrls.filter(Boolean):(m.mediaUrl?[m.mediaUrl]:[]);
            mediaUrls.forEach(u=>{const type=/\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/i.test(String(u))?'video':'image';if(!out.some(x=>x.url===u))push(u,type,m.mediaPoster||'');});
            return out;
        }
        async function chatLightboxLoadConversation(courseId){
            try{
                const snap=await db.collection('courses').doc(courseId).collection('chat').orderBy('createdAt','asc').get();
                const docs=snap.docs;
                const ids=[...new Set(docs.map(d=>String(d.data()?.userId||'')).filter(Boolean))];
                const cache=window.__chatProfileCache=window.__chatProfileCache||{};
                await Promise.all(ids.map(async uid=>{
                    if(cache[uid])return;
                    try{const ps=await db.collection('users').doc(uid).get();const p=ps.exists?(ps.data()||{}):{};cache[uid]={name:p.displayName||p.name||'مستخدم',photo:p.photoURL||p.photoUrl||p.photo||''};}
                    catch(_){cache[uid]={name:'مستخدم',photo:''};}
                }));
                return docs.flatMap(d=>{const m=d.data()||{},items=chatLightboxMediaFromMessage(m,d.id),profile=cache[String(m.userId||'')];items.forEach(x=>{x.userName=profile?.name||x.userName||'مستخدم';x.photo=profile?.photo||'';x.mine=m.userId===currentUser?.uid;});return items;});
            }catch(err){console.warn('chat lightbox media load',err);return []}
        }
        function renderChatLightbox(sourceRect=null){
            const viewer=document.getElementById('chatImageLightbox'),content=viewer?.querySelector('.chat-image-lightbox-content');if(!viewer||!content||!chatLightboxState.items.length)return;
            const n=chatLightboxState.items.length;cancelAnimationFrame(chatLightboxState.zoomRaf||0);chatLightboxState.zoomRaf=0;chatLightboxState.index=((chatLightboxState.index%n)+n)%n;document.getElementById('chatImageLightbox')?.classList.remove('is-zoomed');chatLightboxState.scale=1;chatLightboxState.x=0;chatLightboxState.y=0;chatLightboxState.dragging=false;chatLightboxState.moved=false;chatLightboxState.pointers.clear();
            const item=chatLightboxCurrent(),i=chatLightboxState.index,caption=item?.caption||'',name=item?.mine?'أنت':(item?.userName||'مستخدم'),photo=item?.photo||'';
            const media=item?.type==='video'
                ? `<video class="chat-image-lightbox-media chat-image-lightbox-video" src="${escapeHtml(item.url)}" ${item.poster?`poster="${escapeHtml(item.poster)}"`:''} controls playsinline preload="metadata"></video>`
                : `<img class="chat-image-lightbox-media chat-image-lightbox-image" src="${escapeHtml(item.url)}" alt="صورة في المحادثة">`;
            const thumbHtml=chatLightboxState.items.map((x,idx)=>x.type==='video'
                ? `<button type="button" class="chat-image-lightbox-thumb${idx===i?' active':''}" data-index="${idx}" aria-label="الوسيط ${idx+1}"><video src="${escapeHtml(x.url)}" ${x.poster?`poster="${escapeHtml(x.poster)}"`:''} muted playsinline preload="metadata"></video><span class="thumb-video-icon"><i class="fas fa-play"></i></span></button>`
                : `<button type="button" class="chat-image-lightbox-thumb${idx===i?' active':''}" data-index="${idx}" aria-label="الصورة ${idx+1}"><img src="${escapeHtml(x.url)}" alt=""></button>`).join('');
            content.innerHTML=`
                <div class="chat-image-lightbox-topbar">
                    <div class="chat-image-lightbox-sender" data-profile-uid="${escapeHtml(item?.userId||'')}" role="button" tabindex="0" aria-label="فتح ملف المرسل">
                        <div class="chat-image-lightbox-avatar">${photo?`<img src="${escapeHtml(photo)}" alt="">`:'<i class="fas fa-user"></i>'}</div>
                        <div class="chat-image-lightbox-sender-copy"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(chatLightboxFormatDate(item?.createdAt))}</span></div>
                    </div>
                    <div class="chat-image-lightbox-tools">
                        <button type="button" class="chat-image-lightbox-close" aria-label="إغلاق">&times;</button>
                        <button type="button" class="chat-image-lightbox-tool" data-lightbox-action="goto-message" aria-label="الانتقال للرسالة" title="الانتقال للرسالة"><i class="fas fa-comment-alt"></i></button>
                        <button type="button" class="chat-image-lightbox-tool" data-lightbox-action="zoom-in" aria-label="تكبير"><i class="fas fa-plus"></i></button>
                        <button type="button" class="chat-image-lightbox-tool" data-lightbox-action="zoom-out" aria-label="تصغير" title="تصغير"><i class="fas fa-minus"></i></button>
                        <button type="button" class="chat-image-lightbox-tool" data-lightbox-action="zoom-reset" aria-label="إرجاع الحجم إلى 100%" title="إرجاع الحجم إلى 100%"><i class="fas fa-expand-alt"></i></button>
                    </div>
                </div>
                <div class="chat-image-lightbox-stage">
                    <button type="button" class="chat-image-lightbox-nav prev" aria-label="الوسيط التالي"><i class="fas fa-chevron-left"></i></button>
                    ${media}
                    <button type="button" class="chat-image-lightbox-nav next" aria-label="الوسيط السابق"><i class="fas fa-chevron-right"></i></button>
                    <div class="chat-image-lightbox-counter"><span>${i+1} / ${n}</span><span class="chat-image-lightbox-zoom-percent">100%</span></div>
                </div>
                <div class="chat-image-lightbox-caption${caption?'':' is-hidden'}">${escapeHtml(caption)}</div>
                <div class="chat-image-lightbox-thumbs-bar"><div class="chat-image-lightbox-thumbs">${thumbHtml}</div></div>`;
            const stage=content.querySelector('.chat-image-lightbox-stage'),mediaEl=content.querySelector('.chat-image-lightbox-media'),close=content.querySelector('.chat-image-lightbox-close'),prev=content.querySelector('.chat-image-lightbox-nav.prev'),next=content.querySelector('.chat-image-lightbox-nav.next');
            if(mediaEl?.tagName==='IMG')mediaEl.onload=chatLightboxClamp;
            const show=d=>{chatLightboxState.index=(chatLightboxState.index+d+n)%n;renderChatLightbox();};
            prev.disabled=n<2;next.disabled=n<2;
            prev.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();show(1);});next.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();show(-1);});
            close.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();window.closeChatImageLightbox();});
            const sender=content.querySelector('.chat-image-lightbox-sender');
            const openSenderProfile=()=>{const uid=sender?.getAttribute('data-profile-uid');if(uid){document.body.classList.add('aa-chat-profile-over-lightbox');window.aaOpenProfile?.(uid,{kind:'chat-lightbox',returnPoint:{type:'chat',courseId:activeCourseId||null}});}};
            sender?.addEventListener('click',e=>{if(e.target.closest?.('.chat-image-lightbox-tool,.chat-image-lightbox-close'))return;e.preventDefault();e.stopPropagation();openSenderProfile();});
            sender?.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openSenderProfile();}});
            content.querySelector('[data-lightbox-action="zoom-in"]').addEventListener('click',()=>chatLightboxScale(chatLightboxState.scale+.15,null,null,true));
            content.querySelector('[data-lightbox-action="zoom-out"]').addEventListener('click',()=>chatLightboxScale(chatLightboxState.scale-.15,null,null,true));
            content.querySelector('[data-lightbox-action="zoom-reset"]').addEventListener('click',()=>chatLightboxScale(1,null,null,true));
            content.querySelector('[data-lightbox-action="goto-message"]').addEventListener('click',()=>window.__aaChatLightboxGotoMessage?.(item?.messageId));
            content.querySelectorAll('.chat-image-lightbox-thumb').forEach(b=>b.addEventListener('click',()=>{const idx=Number(b.dataset.index);if(Number.isFinite(idx)){chatLightboxState.index=idx;renderChatLightbox();}}));
            stage.addEventListener('wheel',e=>{e.preventDefault();chatLightboxScale(chatLightboxState.scale+(e.deltaY<0?.12:-.12),e.clientX,e.clientY,true);},{passive:false});
            stage.addEventListener('pointerdown',e=>{
                    if(e.target.closest?.('.chat-image-lightbox-nav,.chat-image-lightbox-tool,.chat-image-lightbox-close'))return;if(e.pointerType==='mouse'&&e.button!==0)return;
                    chatLightboxState.pointers.set(e.pointerId,e);try{stage.setPointerCapture(e.pointerId)}catch(_){ }
                    if(mediaEl?.tagName==='IMG'&&e.pointerType==='touch'&&chatLightboxState.pointers.size===2){const pts=[...chatLightboxState.pointers.values()];chatLightboxState.startDistance=chatLightboxDistance(pts[0],pts[1]);chatLightboxState.startScale=chatLightboxState.scale;chatLightboxState.moved=true;return;}
                    chatLightboxState.dragging=true;chatLightboxState.moved=false;chatLightboxState.startX=e.clientX;chatLightboxState.startY=e.clientY;chatLightboxState.lastX=e.clientX;chatLightboxState.lastY=e.clientY;chatLightboxState.startTime=Date.now();chatLightboxState.touchTapTarget=e.pointerType==='touch';
                });
            stage.addEventListener('pointermove',e=>{if(!chatLightboxState.pointers.has(e.pointerId))return;chatLightboxState.pointers.set(e.pointerId,e);if(mediaEl?.tagName==='IMG'&&chatLightboxState.pointers.size===2){const pts=[...chatLightboxState.pointers.values()],d=chatLightboxDistance(pts[0],pts[1]);if(chatLightboxState.startDistance)chatLightboxScale(chatLightboxState.startScale*(d/chatLightboxState.startDistance));chatLightboxState.moved=true;return;}if(!chatLightboxState.dragging)return;const dx=e.clientX-chatLightboxState.startX,dy=e.clientY-chatLightboxState.startY;if(Math.hypot(dx,dy)>7)chatLightboxState.moved=true;if(mediaEl?.tagName==='IMG'&&(e.pointerType==='mouse'||chatLightboxState.scale>1)){chatLightboxState.x+=e.clientX-chatLightboxState.lastX;chatLightboxState.y+=e.clientY-chatLightboxState.lastY;chatLightboxClamp();}else if(e.pointerType==='touch'&&mediaEl?.tagName==='IMG'){chatLightboxState.x=dx;chatLightboxState.y=dy;chatLightboxApply();}chatLightboxState.lastX=e.clientX;chatLightboxState.lastY=e.clientY;});
            const end=e=>{const hadTwo=chatLightboxState.pointers.size===2;chatLightboxState.pointers.delete(e.pointerId);if(hadTwo)return;if(!chatLightboxState.dragging)return;const dx=e.clientX-chatLightboxState.startX,dy=e.clientY-chatLightboxState.startY,duration=Date.now()-chatLightboxState.startTime,wasTouch=chatLightboxState.touchTapTarget,moved=chatLightboxState.moved;chatLightboxState.dragging=false;if(wasTouch&&!moved&&duration<280&&e.target?.closest?.('video')===null){const c=document.querySelector('#chatImageLightbox .chat-image-lightbox-caption');chatLightboxCaption(c?.classList.contains('is-hidden')===true);chatLightboxState.x=0;chatLightboxState.y=0;chatLightboxApply();return;}if(wasTouch&&chatLightboxState.scale===1&&Math.abs(dy)>72&&Math.abs(dy)>Math.abs(dx)*1.15&&duration<900){window.closeChatImageLightbox();return;}if(wasTouch&&chatLightboxState.scale===1&&Math.abs(dx)>64&&Math.abs(dx)>Math.abs(dy)*1.2&&duration<900){chatLightboxState.x=0;chatLightboxState.y=0;show(dx<0?1:-1);return;}if(chatLightboxState.scale===1){chatLightboxState.x=0;chatLightboxState.y=0;chatLightboxApply();}else chatLightboxClamp();};
            stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);stage.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&e.buttons===0)end(e);});stage.addEventListener('dblclick',e=>{if(mediaEl?.tagName!=='IMG')return;if(e.target.closest?.('.chat-image-lightbox-nav'))return;chatLightboxScale(chatLightboxState.scale===1?2.25:1,e.clientX,e.clientY);});
            requestAnimationFrame(()=>content.querySelector(`.chat-image-lightbox-thumb[data-index="${i}"]`)?.scrollIntoView({behavior:'auto',block:'nearest',inline:'center'}));
            const openingRect=sourceRect;
            if(openingRect&&mediaEl){
                requestAnimationFrame(()=>{
                    const targetRect=mediaEl.getBoundingClientRect();
                    const sx=openingRect.width/Math.max(1,targetRect.width), sy=openingRect.height/Math.max(1,targetRect.height);
                    const scale=Math.max(.08,Math.min(1.05,Math.min(sx,sy)));
                    const dx=(openingRect.left+openingRect.width/2)-(targetRect.left+targetRect.width/2);
                    const dy=(openingRect.top+openingRect.height/2)-(targetRect.top+targetRect.height/2);
                    mediaEl.style.transformOrigin='center center';
                    mediaEl.style.transition='none';
                    mediaEl.style.transform=`translate3d(${dx}px,${dy}px,0) scale(${scale})`;
                    mediaEl.style.opacity='0.92';
                    requestAnimationFrame(()=>{
                        mediaEl.style.transition='transform .23s cubic-bezier(.18,.86,.24,1),opacity .18s ease';
                        mediaEl.style.transform='translate3d(0,0,0) scale(1)';
                        mediaEl.style.opacity='1';
                        setTimeout(()=>{try{mediaEl.style.removeProperty('transition');}catch(_){ }},250);
                    });
                });
            }
            chatLightboxSyncZoomUI();
            chatLightboxCaption(!!caption);
        }
        window.openChatImageLightbox=async function(urls,caption='',startIndex=0,meta=null){
            const viewer=document.getElementById('chatImageLightbox');if(!viewer)return;
            let items=[];
            if(Array.isArray(urls)&&urls.length){
                items=urls.filter(Boolean).map(u=>({url:u,type:'image',messageId:meta?.messageId||'',userId:meta?.userId||'',userName:meta?.userName||'مستخدم',caption:caption||'',createdAt:meta?.createdAt,photo:meta?.photo||'',mine:meta?.mine===true}));
            }else if(meta?.courseId){
                // Fallback for callers that do not already know the media list.
                items=await chatLightboxLoadConversation(meta.courseId);
            }
            if(!items.length)return;
            const targetUrl=Array.isArray(urls)&&urls[startIndex]?urls[startIndex]:'';
            const found=targetUrl?items.findIndex(x=>x.url===targetUrl&&(!meta?.messageId||x.messageId===meta.messageId)): -1;
            chatLightboxState.items=items;
            chatLightboxState.index=found>=0?found:Math.max(0,Math.min(Number(startIndex)||0,items.length-1));
            viewer.classList.add('active','is-opening');viewer.setAttribute('aria-hidden','false');document.body.classList.add('aa-chat-lightbox-open');
            renderChatLightbox(meta?.sourceRect||null);
            if(!chatLightboxBound){chatLightboxBound=true;viewer.addEventListener('click',e=>{if(e.target===viewer)window.closeChatImageLightbox();});}
            // Enrich the current view in the background. The viewer is already visible, so there is no perceived wait.
            if(meta?.courseId){
                chatLightboxLoadConversation(meta.courseId).then(allItems=>{
                    if(!allItems.length||!viewer.classList.contains('active'))return;
                    const current=chatLightboxCurrent();
                    const currentKey=current?`${current.messageId}|${current.url}`:'';
                    chatLightboxState.items=allItems;
                    const enrichedIndex=Math.max(0,allItems.findIndex(x=>`${x.messageId}|${x.url}`===currentKey));
                    chatLightboxState.index=enrichedIndex>=0?enrichedIndex:Math.min(chatLightboxState.index,allItems.length-1);
                    renderChatLightbox(null);
                }).catch(()=>{});
            }
        };
        window.__aaChatLightboxGotoMessage=function(msgId){
            if(!msgId)return;window.closeChatImageLightbox();requestAnimationFrame(()=>{
                const el=document.querySelector(`#courseChatPage .chat-msg[data-message-id="${CSS.escape(String(msgId))}"]`)||document.querySelector(`#fullChatPage .chat-msg[data-message-id="${CSS.escape(String(msgId))}"]`);
                if(el){el.scrollIntoView({behavior:'smooth',block:'center'});window.__aaHighlightChatMessage?.(msgId);}
            });
        };
        window.closeChatImageLightbox=function(){const viewer=document.getElementById('chatImageLightbox');if(!viewer)return;viewer.classList.remove('active','is-zoomed');viewer.setAttribute('aria-hidden','true');document.body.classList.remove('aa-chat-lightbox-open');chatLightboxState.pointers.clear();chatLightboxState.items=[];chatLightboxState.index=0;chatLightboxState.scale=1;chatLightboxState.x=0;chatLightboxState.y=0;const content=viewer.querySelector('.chat-image-lightbox-content');if(content)content.innerHTML='';};
        document.addEventListener('keydown',e=>{const viewer=document.getElementById('chatImageLightbox');if(!viewer?.classList.contains('active'))return;if(e.key==='Escape'){e.preventDefault();window.closeChatImageLightbox();}else if(e.key==='ArrowLeft'){e.preventDefault();chatLightboxState.index=(chatLightboxState.index+1)%chatLightboxState.items.length;renderChatLightbox();}else if(e.key==='ArrowRight'){e.preventDefault();chatLightboxState.index=(chatLightboxState.index-1+chatLightboxState.items.length)%chatLightboxState.items.length;renderChatLightbox();}});

        function switchCoursePage(page) {
            if(currentCoursePage === 'lessonPlayer' && page !== 'lessonPlayer'){
                const reason = `course-page:${page}`;
                if(['quizzes','assignments','files','chat'].includes(page)) pauseLessonForInternalNavigation(reason);
                else stopLessonForNavigation(reason);
            }
            currentCoursePage = page;
            document.getElementById('courseDashboard').style.display = 'none';
            if(page!=='overview') document.getElementById('courseOverviewContainer').style.display='none';
            document.getElementById('courseLearningView').classList.remove('active');
            document.getElementById('fullChatPage').classList.remove('active');
            document.getElementById('courseLessonsPage').classList.remove('active');
            document.getElementById('courseLessonPlayerPage').classList.remove('active');
            document.getElementById('courseAssignmentDetailPage')?.classList.remove('active');
            document.getElementById('courseQuizzesPage').style.display = 'none';
            document.getElementById('courseAssignmentsPage').style.display = 'none';
            document.getElementById('courseChatPage').style.display = 'none';

            if(page === 'overview') {
                const overview = document.getElementById('courseOverviewContainer');
                const dashboard = document.getElementById('courseDashboard');
                if (dashboard) { dashboard.classList.remove('active'); dashboard.style.display='none'; }
                if (overview) { overview.classList.add('active'); overview.style.display='block'; }
            } else if(page === 'dashboard') {
                const overview = document.getElementById('courseOverviewContainer');
                const dashboard = document.getElementById('courseDashboard');
                if (overview) { overview.classList.remove('active'); overview.style.display='none'; }
                if (dashboard) { dashboard.classList.add('active'); dashboard.style.display='flex'; }
            } else if(page === 'learning') {
                document.getElementById('courseLessonsPage').classList.add('active');
                loadLessonsForCourse(activeCourseId);
            } else if(page === 'lessonPlayer') {
                document.getElementById('courseLessonPlayerPage').classList.add('active');
            } else if(page === 'quizzes') {
                document.getElementById('courseQuizzesPage').style.display = 'block';
                loadQuizzesPage(activeCourseId);
            } else if(page === 'assignments') {
                document.getElementById('courseAssignmentsPage').style.display = 'block';
                loadAssignmentsPage(activeCourseId);
            } else if(page === 'chat') {
                document.getElementById('courseChatPage').style.display = 'block';
                window.loadChatPage(activeCourseId);
            }
            setMobileNavActive(page === 'lessonPlayer' ? 'learning' : page);
            persistCourseState();
        }

        function persistCourseState() {
            try { localStorage.setItem('ananas.lastCourseState', JSON.stringify({uid:currentUser?.uid||'guest',courseId:activeCourseId,lessonId:activeLessonId,page:currentCoursePage,lang:currentLang,theme:document.body.classList.contains('light-mode')?'light':'dark'})); } catch(e) {}
        }

        // ===== FULL PAGE: QUIZZES =====
        async function loadQuizzesPage(courseId) {
            const container = document.getElementById('fullPageQuizzesContainer');
            if(!container) return;
            if(!container.querySelector('.quiz-page-grid') && !container.dataset.loaded){
                container.innerHTML='<div style="display:flex;justify-content:center;align-items:center;gap:10px;padding:45px;color:var(--text-muted);"><span class="mini-spin" style="display:inline-block;width:22px;height:22px;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent1);animation:spin 1s linear infinite;"></span><span>جاري تحميل الاختبارات...</span></div>';
            }
            try {
                const results = await Promise.allSettled([
                    window.__aaGetCourseCollectionSnapshot(courseId,'quizzes'),
                    currentUser ? db.collection('userStats').doc(currentUser.uid).collection('completedQuizzes').get() : Promise.resolve(null)
                ]);
                if(results[0].status!=='fulfilled') throw results[0].reason;
                const snap=results[0].value, completedSnap=results[1].status==='fulfilled'?results[1].value:null;
                const completedMap={};
                completedSnap?.forEach(d=>completedMap[d.id]=d.data()||{});
                const liveQuizDocs=snap.docs.filter(d=>d.data()?.deleted!==true); if(!liveQuizDocs.length){container.innerHTML='<div style="color:var(--text-muted);text-align:center;padding:60px 20px;">لا توجد اختبارات مضافة بعد.</div>';container.dataset.loaded='1';return;}
                const grid=document.createElement('div'); grid.className='quiz-page-grid';
                liveQuizDocs.forEach(doc=>{
                    const q=doc.data()||{}; const done=completedMap[doc.id]; const score=done?.score;
                    const card=document.createElement('div'); card.className='full-page-card quiz-full-card'; card.dataset.id=doc.id;
                    const status=done ? `<span style="color:#2ecc71;font-weight:800;">✓ مكتمل — ${Math.max(0,Number(score)||0)}%</span>` : '<span style="color:var(--text-muted);">لم يتم</span>';
                    card.innerHTML=`<div style="display:flex;justify-content:space-between;gap:15px;align-items:flex-start;">
                        <div style="cursor:pointer;flex:1;min-width:0;" onclick="openQuiz('${courseId}','${doc.id}')">
                            <div style="font-size:1.15rem;font-weight:800;margin-bottom:8px;">${escapeHtml(q.titleAr || 'اختبار')}</div>
                            <div style="color:var(--text-muted);font-size:.88rem;">${(q.questions||[]).length} أسئلة · آخر نتيجة: ${status}</div>
                        </div>
                        ${isAdmin?`<div class="admin-actions admin-only show" style="display:flex;gap:6px;"><button title="تعديل" onclick="event.stopPropagation();editQuiz('${courseId}','${doc.id}')" style="border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-primary);width:36px;height:36px;border-radius:50%;cursor:pointer;"><i class="fas fa-edit"></i></button><button title="حذف" onclick="event.stopPropagation();deleteQuiz('${courseId}','${doc.id}')" style="border:1px solid var(--border);background:var(--bg-secondary);color:#e74c3c;width:36px;height:36px;border-radius:50%;cursor:pointer;"><i class="fas fa-trash"></i></button></div>`:''}
                    </div><div class="card-actions"><button onclick="openQuiz('${courseId}','${doc.id}')"><i class="fas fa-play"></i> دخول الاختبار</button></div>`;
                    grid.appendChild(card);
                });
                const old=container.querySelector('.quiz-page-grid'); old?.replaceWith(grid); if(!old)container.innerHTML='',container.appendChild(grid); container.dataset.loaded='1';
            } catch(e){console.error(e);if(!container.querySelector('.quiz-page-grid'))container.innerHTML='<p style="color:#e74c3c;text-align:center;padding:40px;">حدث خطأ في تحميل الاختبارات.</p>';}
        }

        document.getElementById('fullPageAddQuizBtn')?.addEventListener('click', () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'هذا الإجراء متاح للمشرف فقط.');
            document.getElementById('addQuizBtn').click();
        });
        document.getElementById('fullPageAddAssignmentBtn')?.addEventListener('click', () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'هذا الإجراء متاح للمشرف فقط.');
            document.getElementById('addAssignmentBtn').click();
        });

        // ===== FULL PAGE: ASSIGNMENTS =====
        let assignmentWorkEditorState = null;

        function escapeHtml(value){
            return String(value ?? '').replace(/[&<>'"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch]));
        }
        function submissionImages(sub){
            if(Array.isArray(sub?.images) && sub.images.length) return sub.images.filter(Boolean);
            if(sub?.imageUrl) return [sub.imageUrl];
            if(Array.isArray(sub?.imageUrls)) return sub.imageUrls.filter(Boolean);
            return [];
        }
        function submissionWorkId(sub,index){ return String(sub?.workId || sub?.id || `legacy_${index}`); }
        function canSeeSubmission(sub){ return !!(isAdmin || sub?.approved || sub?.userId === currentUser?.uid); }
        function canEditSubmission(sub){ return !!(currentUser && sub?.userId === currentUser.uid); }
