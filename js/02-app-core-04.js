        async function loadAssignmentsPage(courseId) {
            const container = document.getElementById('fullPageAssignmentsContainer');
            if(!container || !courseId) return;

            container.style.display = '';
            container.dataset.loaded = '';
            if(!container.querySelector('.assignment-page-grid')){
                container.innerHTML = `<div class="page-inline-loader" style="display:flex;justify-content:center;align-items:center;gap:10px;padding:45px;color:var(--text-muted);"><span class="mini-spin" style="display:inline-block;width:22px;height:22px;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent1);animation:spin 1s linear infinite;"></span><span>جاري تحميل الواجبات...</span></div>`;
            }

            try {
                const snap = await window.__aaGetCourseCollectionSnapshot(courseId,'assignments');

                /* Read every assignment document. Only an explicit boolean deleted=true removes it. */
                const docs = snap.docs
                    .filter(doc => (doc.data() || {}).deleted !== true)
                    .sort((a,b) => {
                        const av=(a.data()||{}).createdAt, bv=(b.data()||{}).createdAt;
                        const toMs=v=>{
                            try{
                                if(v && typeof v.toMillis==='function') return v.toMillis();
                                if(v instanceof Date) return v.getTime();
                                if(typeof v==='number') return v;
                                if(typeof v==='string') { const n=Date.parse(v); return Number.isFinite(n)?n:0; }
                            }catch(_){ }
                            return 0;
                        };
                        return toMs(bv)-toMs(av);
                    });

                const grid = document.createElement('div');
                grid.className='assignment-page-grid';

                if(!docs.length){
                    container.innerHTML = `<div style="color:var(--text-muted);text-align:center;padding:60px 20px;"><i class="fas fa-folder-open" style="font-size:2.6rem;display:block;margin-bottom:12px;color:var(--accent1);"></i><strong style="display:block;color:var(--text-primary);margin-bottom:5px;">لا توجد واجبات متاحة حاليًا.</strong><span>لم يتم العثور على واجبات غير محذوفة في هذه الدورة.</span></div>`;
                    container.dataset.loaded='1';
                    return;
                }

                docs.forEach(doc=>{
                    const a=doc.data()||{};
                    const submissions=Array.isArray(a.submissions)?a.submissions.filter(sub=>sub && sub.deleted!==true):[];
                    const approvedCount=submissions.filter(sub=>sub.approved===true).length;
                    const title=a.titleAr||a.title||'واجب';
                    const desc=a.descAr||a.descriptionAr||a.descEn||a.description||'';
                    const card=document.createElement('div');
                    card.className='full-page-card assignment-full-card';
                    card.dataset.id=doc.id;
                    card.innerHTML=`
                        <div style="display:flex;justify-content:space-between;gap:15px;align-items:flex-start;">
                            <div style="min-width:0;flex:1;cursor:pointer;" onclick="openAssignmentDetail('${String(courseId)}','${doc.id}')">
                                <h3 style="font-size:1.2rem;margin-bottom:7px;">${escapeHtml(title)}</h3>
                                <p style="color:var(--text-muted);line-height:1.6;margin-bottom:8px;">${escapeHtml(desc)}</p>
                                <div style="display:flex;gap:12px;flex-wrap:wrap;color:var(--text-muted);font-size:.84rem;">
                                    <span><i class="fas fa-star"></i> XP: ${Math.max(0,Number(a.xpReward)||0)}</span>
                                    <span><i class="fas fa-images"></i> ${submissions.length} أعمال</span>
                                    <span><i class="fas fa-check-circle"></i> ${approvedCount} معتمد</span>
                                </div>
                            </div>
                            ${isAdmin ? `<div style="display:flex;gap:6px;flex:0 0 auto;"><button title="حذف" class="admin-only show" onclick="event.stopPropagation();deleteAssignment('${String(courseId)}','${doc.id}')" style="border:1px solid var(--border);background:var(--bg-secondary);color:#e74c3c;width:36px;height:36px;border-radius:50%;cursor:pointer;"><i class="fas fa-trash"></i></button></div>` : ''}
                        </div>
                        <div class="card-actions"><button class="assignment-card-button" type="button" onclick="openAssignmentDetail('${String(courseId)}','${doc.id}')"><i class="fas fa-folder-open"></i> فتح الواجب ومشاهدة الأعمال</button></div>`;
                    grid.appendChild(card);
                });

                container.innerHTML='';
                container.appendChild(grid);
                container.dataset.loaded='1';
            } catch(e) {
                console.error('Assignments page load error:',e);
                container.innerHTML = `<div style="color:#e74c3c;text-align:center;padding:40px;"><i class="fas fa-triangle-exclamation" style="font-size:2rem;display:block;margin-bottom:10px;"></i><strong>تعذر تحميل الواجبات.</strong><div style="margin-top:6px;font-size:.82rem;opacity:.8;">تحقق من اتصال Firestore وصلاحيات قراءة الواجبات.</div></div>`;
                container.dataset.loaded='1';
            }
        }
        window.loadAssignmentsPage = loadAssignmentsPage;

        async function getAssignmentData(courseId, assignmentId){
            const snap = await db.collection('courses').doc(courseId).collection('assignments').doc(assignmentId).get();
            if(!snap.exists||snap.data()?.deleted===true)return null;
            return {ref:snap.ref,data:snap.data()};
        }

        function renderAssignmentDetailHtml(courseId, assignmentId, a){
            const submissions = (Array.isArray(a.submissions) ? a.submissions : []).filter(s=>s&&s.deleted!==true);
            let html=`<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px;">`;
            if(currentUser) html+=`<input type="file" id="assignmentDetailUpload" accept="image/*" multiple style="display:none"><button class="assignment-upload-btn" onclick="document.getElementById('assignmentDetailUpload').click()"><i class="fas fa-cloud-upload-alt"></i> إضافة صور العمل</button><span id="assignmentDetailStatus" style="color:var(--text-muted);align-self:center;"></span>`;
            else html+=`<p style="color:var(--text-muted);">سجّل الدخول لإضافة عملك.</p>`;
            html+=`</div><h3 style="margin-bottom:10px;">الأعمال الموجودة</h3><div class="assignment-work-grid">`;
            submissions.forEach((sub,index)=>{
                if(!canSeeSubmission(sub)) return;
                const workId=submissionWorkId(sub,index);
                const imgs=submissionImages(sub);
                if(!imgs.length) return;
                const own=canEditSubmission(sub);
                const status=sub.approved?'✅ معتمد':'⏳ قيد المراجعة';
                const first=imgs[0];
                const submissionName=escapeHtml(sub.userName||'طالب');
                const submissionPhoto=escapeHtml(sub.userPhoto||'');
                const profileUid=escapeHtml(sub.userId||'');
                html+=`<div class="assignment-work-card" data-work-id="${escapeHtml(workId)}" data-user-id="${profileUid}">
                    <button type="button" class="assignment-submitter" data-profile-uid="${profileUid}" ${profileUid?'':'disabled'}>
                        <span class="assignment-submitter-avatar">${submissionPhoto?`<img src="${submissionPhoto}" alt="">`:'<i class="fas fa-user"></i>'}</span>
                        <span class="assignment-submitter-name">${submissionName}</span>
                        <span class="assignment-submitter-status">${status}</span>
                    </button>
                    <div style="position:relative;">
                        <button type="button" onclick="openAssignmentWorkViewer('${courseId}','${assignmentId}','${escapeHtml(workId)}')" style="display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in;"><img src="${escapeHtml(first)}" alt="عمل مرفوع"></button>
                        ${imgs.length>1?`<span class="work-images-count"><i class="fas fa-images"></i> ${imgs.length}</span>`:''}
                    </div>
                    <div class="work-card-actions">
                        <button type="button" onclick="openAssignmentWorkViewer('${courseId}','${assignmentId}','${escapeHtml(workId)}')"><i class="fas fa-eye"></i> عرض العمل</button>
                        ${isAdmin&&!sub.approved?`<button type="button" onclick="approveSubmission('${courseId}','${assignmentId}','${escapeHtml(workId)}')" style="color:#2ecc71;"><i class="fas fa-check"></i> موافقة</button>`:''}
                        ${own?`<button type="button" onclick="editAssignmentWork('${courseId}','${assignmentId}','${escapeHtml(workId)}')"><i class="fas fa-edit"></i> تعديل</button>`:''}
                        ${(own||isAdmin)?`<button type="button" class="danger" onclick="deleteAssignmentWork('${courseId}','${assignmentId}','${escapeHtml(workId)}')"><i class="fas fa-trash"></i> حذف</button>`:''}
                    </div>
                </div>`;
            });
            html+=`</div>`;
            const visibleCount=submissions.filter(canSeeSubmission).length;
            if(!visibleCount) html+=`<p style="color:var(--text-muted);">لا توجد أعمال متاحة للعرض بعد.</p>`;
            return html;
        }

        async function hydrateAssignmentSubmitterProfiles(){
            const cards=[...document.querySelectorAll('#assignmentDetailContent .assignment-work-card[data-user-id]')];
            const ids=[...new Set(cards.map(card=>card.dataset.userId).filter(Boolean))];
            if(!ids.length)return;
            const cache=window.__assignmentSubmitterProfileCache=window.__assignmentSubmitterProfileCache||{};
            await Promise.all(ids.map(async uid=>{
                if(cache[uid])return;
                try{
                    const snap=await db.collection('users').doc(uid).get();
                    const p=snap.exists?(snap.data()||{}):{};
                    cache[uid]={name:p.displayName||p.name||'طالب',photo:p.photoURL||p.photoUrl||p.photo||''};
                }catch(_){cache[uid]={name:'طالب',photo:''};}
            }));
            cards.forEach(card=>{
                const uid=card.dataset.userId,p=cache[uid]||{};
                const nameEl=card.querySelector('.assignment-submitter-name');
                const avatar=card.querySelector('.assignment-submitter-avatar');
                if(nameEl&&p.name)nameEl.textContent=p.name;
                if(avatar&&p.photo)avatar.innerHTML=`<img src="${escapeHtml(p.photo)}" alt="">`;
            });
        }

        async function refreshAssignmentDetail(courseId,assignmentId){
            const result=await getAssignmentData(courseId,assignmentId); if(!result)return;
            document.getElementById('assignmentDetailContent').innerHTML=renderAssignmentDetailHtml(courseId,assignmentId,result.data);
            hydrateAssignmentSubmitterProfiles();
            if(isAdmin){
                const content=document.getElementById('assignmentDetailContent');
                const subs=Array.isArray(result.data.submissions)?result.data.submissions:[];
                const people=[]; const seen=new Set();
                subs.forEach(sub=>{ if(!sub?.userId || seen.has(sub.userId))return; seen.add(sub.userId); people.push({id:sub.userId,name:sub.userName||'طالب'}); });
                const bar=document.createElement('div'); bar.id='assignmentPeopleFilter'; bar.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px;padding:10px;border:1px solid var(--border);border-radius:14px;background:var(--bg-secondary);';
                const makeBtn=(label,id)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.user=id;b.style.cssText='border:1px solid var(--border);background:var(--bg-card);color:var(--text-primary);padding:8px 13px;border-radius:999px;cursor:pointer;font-family:inherit;font-weight:700;';b.onclick=()=>{bar.querySelectorAll('button').forEach(x=>{x.style.background='var(--bg-card)';x.style.color='var(--text-primary)';x.style.borderColor='var(--border)';});b.style.background='var(--accent-gradient)';b.style.color='#fff';b.style.borderColor='transparent';content.querySelectorAll('.assignment-work-card').forEach(card=>{card.style.display=(!id||card.dataset.userId===id)?'':'none';});};return b;};
                bar.appendChild(makeBtn('كل الأعمال','')); people.forEach(person=>bar.appendChild(makeBtn(person.name,person.id)));
                content.prepend(bar); bar.querySelector('button')?.click();
            }
            const inp=document.getElementById('assignmentDetailUpload');
            if(inp) inp.onchange=async e=>{
                const files=Array.from(e.target.files||[]); if(!files.length||!currentUser)return;
                const st=document.getElementById('assignmentDetailStatus'); st.textContent=`جاري رفع ${files.length} صورة إلى Cloudinary...`;
                try{
                    const urls=[]; for(const file of files){const url=await uploadImage(file); if(!url)throw Error('upload'); urls.push(url);}
                    const latest=await getAssignmentData(courseId,assignmentId); if(!latest)return;
                    const submissions=Array.isArray(latest.data.submissions)?[...latest.data.submissions]:[];
                    submissions.push({workId:(crypto.randomUUID?crypto.randomUUID():`work_${Date.now()}_${Math.random().toString(36).slice(2)}`),userId:currentUser.uid,userName:currentUserProfile?.displayName||currentUserProfile?.name||currentUser.displayName||'طالب',userPhoto:currentUserProfile?.photoURL||currentUserProfile?.photoUrl||currentUserProfile?.photo||currentUser.photoURL||'',images:urls,approved:false,xpGranted:false,uploadedAt:new Date().toISOString()});
                    await latest.ref.update({submissions});
                    await refreshAssignmentDetail(courseId,assignmentId); loadAssignmentsPage(courseId);
                }catch(err){console.error(err);st.textContent='فشل رفع الصور.';}
                e.target.value='';
            };
        }

        window.openAssignmentDetail = async function(courseId, assignmentId) {
            if(!$('ananasCanonicalProfilePage')?.classList.contains('active')) window.__ananasProfileReturnPoint={type:'assignment-detail',courseId,assignmentId};
            const page=document.getElementById('courseAssignmentDetailPage');
            page.classList.add('active');
            document.getElementById('courseAssignmentsPage').style.display='none';
            const result=await getAssignmentData(courseId,assignmentId);
            if(!result)return showCustomAlert('خطأ','الواجب غير موجود.');
            const a=result.data;
            document.getElementById('assignmentDetailTitle').textContent=a.titleAr || 'واجب';
            document.getElementById('assignmentDetailDesc').textContent=a.descAr || '';
            await refreshAssignmentDetail(courseId,assignmentId);
        };

        window.closeAssignmentDetail=function(){
            document.getElementById('courseAssignmentDetailPage')?.classList.remove('active');
            document.getElementById('courseAssignmentsPage').style.display='block';
            window.__ananasProfileReturnPoint={type:'assignments',courseId:activeCourseId||null};
        };

        window.openAssignmentWorkViewer=async function(courseId,assignmentId,workId){
            const result=await getAssignmentData(courseId,assignmentId); if(!result)return;
            const submissions=Array.isArray(result.data.submissions)?result.data.submissions:[];
            const index=submissions.findIndex((sub,i)=>submissionWorkId(sub,i)===workId);
            if(index<0)return;
            const sub=submissions[index]; if(!canSeeSubmission(sub))return showCustomAlert('غير متاح','هذا العمل لم تتم الموافقة عليه بعد.');
            openPlatformGalleryViewer(submissionImages(sub),`${sub.userName||'عمل مرفوع'}${sub.approved?' — معتمد':''}`);
        };

        window.deleteAssignmentWork=async function(courseId,assignmentId,workId){
            if(!currentUser||(!isAdmin&&!workId))return;
            const result=await getAssignmentData(courseId,assignmentId); if(!result)return;
            const submissions=Array.isArray(result.data.submissions)?[...result.data.submissions]:[];
            const index=submissions.findIndex((sub,i)=>submissionWorkId(sub,i)===workId); if(index<0)return;
            const sub=submissions[index];
            if(!isAdmin && sub.userId!==currentUser.uid)return showCustomAlert('غير مسموح','يمكنك حذف أعمالك فقط.');
            showCustomConfirm('حذف العمل','هل تريد حذف هذا العمل نهائياً؟',async()=>{
                submissions.splice(index,1);
                await result.ref.update({submissions});
                [...document.querySelectorAll('#assignmentDetailContent .assignment-work-card')].find(el=>el.dataset.workId===workId)?.remove();
                loadAssignmentsPage(courseId);
            });
        };

        window.approveSubmission = async function(courseId,assignId,workId){
            if(!isAdmin)return showCustomAlert('غير مسموح','الموافقة متاحة للمشرف فقط.');
            const result=await getAssignmentData(courseId,assignId); if(!result)return;
            const submissions=Array.isArray(result.data.submissions)?[...result.data.submissions]:[];
            const index=submissions.findIndex((sub,i)=>submissionWorkId(sub,i)===workId); if(index<0)return;
            const sub={...submissions[index]};
            if(sub.approved)return;
            sub.approved=true;
            let grantXp=0;
            if(!sub.xpGranted){
                grantXp=Number(result.data.xpReward)||0;
                sub.xpGranted=true;
            }
            submissions[index]=sub;
            await result.ref.update({submissions});
            if(grantXp&&sub.userId){
                const statsRef=db.collection('userStats').doc(sub.userId);
                const stats=await statsRef.get();
                if(stats.exists) await statsRef.update({xp:firebase.firestore.FieldValue.increment(grantXp),rank:firebase.firestore.FieldValue.increment(1)});
                else await statsRef.set({xp:grantXp,level:1,rank:'#1',progress:0,avgScore:'0%',awards:[]});
            }
            await refreshAssignmentDetail(courseId,assignId); loadAssignmentsPage(courseId);
            showCustomAlert('تمت الموافقة',grantXp?`تم اعتماد العمل ومنح الطالب ${grantXp} نقطة خبرة.`:'تم اعتماد العمل.');
        };

        window.editAssignmentWork=async function(courseId,assignmentId,workId){
            if(!currentUser)return triggerAuth();
            const result=await getAssignmentData(courseId,assignmentId); if(!result)return;
            const submissions=Array.isArray(result.data.submissions)?result.data.submissions:[];
            const index=submissions.findIndex((sub,i)=>submissionWorkId(sub,i)===workId); if(index<0)return;
            const sub=submissions[index]; if(sub.userId!==currentUser.uid)return showCustomAlert('غير مسموح','تعديل العمل متاح لمن قام برفعه فقط.');
            assignmentWorkEditorState={courseId,assignmentId,workId,images:submissionImages(sub)};
            renderAssignmentWorkEditor();
            document.getElementById('assignmentWorkEditModal').classList.add('active');
        };
        function renderAssignmentWorkEditor(){
            const box=document.getElementById('assignmentWorkEditImages'); if(!box||!assignmentWorkEditorState)return;
            box.innerHTML='';
            assignmentWorkEditorState.images.forEach((url,index)=>{
                const item=document.createElement('div'); item.className='work-edit-image';
                item.innerHTML=`<img src="${escapeHtml(url)}" alt=""><button class="remove" type="button" onclick="removeEditingWorkImage(${index})">&times;</button><div class="move"><button type="button" onclick="moveEditingWorkImage(${index},-1)">←</button><button type="button" onclick="moveEditingWorkImage(${index},1)">→</button></div>`;
                box.appendChild(item);
            });
        }
        window.removeEditingWorkImage=function(index){assignmentWorkEditorState?.images.splice(index,1);renderAssignmentWorkEditor();};
        window.moveEditingWorkImage=function(index,delta){
            if(!assignmentWorkEditorState)return; const n=index+delta; if(n<0||n>=assignmentWorkEditorState.images.length)return;
            const arr=assignmentWorkEditorState.images; [arr[index],arr[n]]=[arr[n],arr[index]]; renderAssignmentWorkEditor();
        };
        document.getElementById('assignmentWorkEditInput')?.addEventListener('change',async e=>{
            if(!assignmentWorkEditorState)return; const files=Array.from(e.target.files||[]); for(const file of files){const url=await uploadImage(file);if(url)assignmentWorkEditorState.images.push(url);} renderAssignmentWorkEditor(); e.target.value='';
        });
        window.closeAssignmentWorkEditor=function(){assignmentWorkEditorState=null;document.getElementById('assignmentWorkEditModal')?.classList.remove('active');};
        window.saveAssignmentWorkEdit=async function(){
            if(!assignmentWorkEditorState)return; if(!assignmentWorkEditorState.images.length)return showCustomAlert('تنبيه','يجب أن يحتوي العمل على صورة واحدة على الأقل.');
            const {courseId,assignmentId,workId,images}=assignmentWorkEditorState;
            const result=await getAssignmentData(courseId,assignmentId); if(!result)return;
            const submissions=Array.isArray(result.data.submissions)?[...result.data.submissions]:[];
            const index=submissions.findIndex((sub,i)=>submissionWorkId(sub,i)===workId); if(index<0)return;
            if(submissions[index].userId!==currentUser?.uid)return showCustomAlert('غير مسموح','لا يمكنك تعديل هذا العمل.');
            submissions[index]={...submissions[index],images:[...images],imageUrl:images[0],approved:false,xpGranted:false};
            await result.ref.update({submissions});
            closeAssignmentWorkEditor(); await refreshAssignmentDetail(courseId,assignmentId); loadAssignmentsPage(courseId);
        };

        let chatSelectedFiles=[];
        let editingChatMessageId=null;

        window.openChatMessageGallery=async function(courseId,msgId,startIndex=0,clickedEl=null){
            const sourceRect=clickedEl?.getBoundingClientRect?.()||null;
            const quickUrl=clickedEl?.currentSrc||clickedEl?.src||'';
            /* Open immediately from the URL already painted in the chat. Do not wait for Firestore. */
            if(quickUrl){
                window.openChatImageLightbox([quickUrl],'',0,{courseId,messageId:msgId,sourceRect});
            }
            const snap=await db.collection('courses').doc(courseId).collection('chat').doc(msgId).get(); if(!snap.exists)return;
            const m=snap.data()||{},images=Array.isArray(m.imageUrls)?m.imageUrls:(m.imageUrl?[m.imageUrl]:[]);
            if(!images.length)return;
            const caption=String(m.imageCaption||m.caption||(images.length?m.message:'')).trim();
            const profile=window.__chatProfileCache?.[String(m.userId||'')];
            const meta={courseId,messageId:msgId,userId:m.userId,userName:m.userId===currentUser?.uid?'أنت':(profile?.name||m.userName||'مستخدم'),photo:profile?.photo||'',createdAt:m.createdAt,mine:m.userId===currentUser?.uid,sourceRect};
            const current=chatLightboxState.items?.find?.(x=>x.messageId===String(msgId));
            if(current){
                current.userId=m.userId||current.userId;current.userName=meta.userName;current.photo=meta.photo;current.caption=caption;current.createdAt=m.createdAt;current.mine=meta.mine;
                if(document.getElementById('chatImageLightbox')?.classList.contains('active')){
                    const nameEl=document.querySelector('#chatImageLightbox .chat-image-lightbox-sender-copy strong');
                    const dateEl=document.querySelector('#chatImageLightbox .chat-image-lightbox-sender-copy span');
                    const capEl=document.querySelector('#chatImageLightbox .chat-image-lightbox-caption');
                    const avatarEl=document.querySelector('#chatImageLightbox .chat-image-lightbox-avatar');
                    if(nameEl)nameEl.textContent=meta.userName||'مستخدم';
                    if(dateEl)dateEl.textContent=chatLightboxFormatDate(m.createdAt);
                    if(capEl){capEl.textContent=caption;capEl.classList.toggle('is-hidden',!caption);}
                    if(avatarEl&&meta.photo)avatarEl.innerHTML=`<img src="${escapeHtml(meta.photo)}" alt="">`;
                }
            }
            /* The background conversation loader will replace the temporary one-item state with the full media set. */
        };
        window.editChatMessage=async function(courseId,msgId){
            if(!currentUser)return triggerAuth(); const snap=await db.collection('courses').doc(courseId).collection('chat').doc(msgId).get(); if(!snap.exists)return;
            const m=snap.data()||{}; if(m.userId!==currentUser.uid)return showCustomAlert('غير مسموح','يمكنك تعديل رسائلك فقط.'); if(!window.__aaChatCanEditMessage?.(m))return showCustomAlert('انتهت مدة التعديل','يمكن تعديل الرسالة خلال 15 دقيقة فقط من وقت إرسالها.');
            editingChatMessageId=msgId; document.getElementById('chatEditMessageInput').value=m.message||''; document.getElementById('chatEditMessageModal').classList.add('active');
        };
        window.closeChatEditModal=function(){editingChatMessageId=null;document.getElementById('chatEditMessageModal')?.classList.remove('active');};
        window.saveChatEditMessage=async function(){
            if(!editingChatMessageId||!activeCourseId||!currentUser)return;
            const text=document.getElementById('chatEditMessageInput').value.trim(); if(!text)return showCustomAlert('تنبيه','اكتب نص الرسالة.');
            const ref=db.collection('courses').doc(activeCourseId).collection('chat').doc(editingChatMessageId); const snap=await ref.get(); if(!snap.exists||snap.data().userId!==currentUser.uid)return showCustomAlert('غير مسموح','لا يمكنك تعديل هذه الرسالة.');
            if(!window.__aaChatCanEditMessage?.(snap.data()||{})){closeChatEditModal();return showCustomAlert('انتهت مدة التعديل','يمكن تعديل الرسالة خلال 15 دقيقة فقط من وقت إرسالها.');}
            await ref.update({message:text,edited:true,editedAt:firebase.firestore.FieldValue.serverTimestamp()}); closeChatEditModal(); window.showCopyToast?.('تم التعديل');
        };

        async function loadChatLockState(courseId){
            if(chatLockUnsubscribe){chatLockUnsubscribe();chatLockUnsubscribe=null;}
            const banner=document.getElementById('chatLockBannerPage');
            chatLockUnsubscribe=db.collection('courses').doc(courseId).collection('settings').doc('chat').onSnapshot(snap=>{
                currentChatLock=snap.exists?snap.data():null;
                let locked=false, reason='';
                if(currentChatLock?.locked){
                    const now=Date.now(), start=currentChatLock.startAt?.toDate?currentChatLock.startAt.toDate().getTime():Number(currentChatLock.startAt||0), end=currentChatLock.endAt?.toDate?currentChatLock.endAt.toDate().getTime():Number(currentChatLock.endAt||0);
                    locked=now>=start && (!end || now<end); reason=currentChatLock.reason||'تم قفل الدردشة.';
                }
                if(banner){banner.classList.toggle('active',locked); banner.innerHTML=`<strong><i class="fas fa-lock"></i> الدردشة مقفلة للطلاب</strong><div style="margin-top:4px;">${reason}</div>`;}
                const input=document.getElementById('fullChatPageInput'), legacyInput=document.getElementById('fullChatInput'), send=document.getElementById('fullChatPageSendBtn'), legacySend=document.getElementById('fullSendChatBtn'), file=document.getElementById('fullChatPageFileInput'), legacyFile=document.getElementById('fullChatFileInput'), emoji=document.getElementById('chatEmojiBtnPage');
                if(input){input.disabled=locked&&!isAdmin; input.placeholder=locked&&!isAdmin?'الدردشة مقفلة حالياً':'اكتب رسالتك هنا...';}
                if(legacyInput)legacyInput.disabled=locked&&!isAdmin;
                if(send)send.disabled=locked&&!isAdmin;
                if(legacySend)legacySend.disabled=locked&&!isAdmin;
                if(file)file.disabled=locked&&!isAdmin;
                if(legacyFile)legacyFile.disabled=locked&&!isAdmin;
                if(emoji)emoji.disabled=locked&&!isAdmin;
                document.getElementById('chatLockBtn')?.style.setProperty('display',isAdmin&&!locked?'inline-flex':'none');
                document.getElementById('chatUnlockBtn')?.style.setProperty('display',isAdmin&&locked?'inline-flex':'none');
            });
        }

        async function sendFullPageChatMessage(){
            const input=document.getElementById('fullChatPageInput'),fileInput=document.getElementById('fullChatPageFileInput');
            if(!activeCourseId||!currentUser)return triggerAuth();
            if(currentChatLock?.locked&&!isAdmin)return showCustomAlert('الدردشة مقفلة',currentChatLock.reason||'الدردشة مقفلة حالياً.');
            if(!isAdmin&&window.__aaChatStage11CanSend&&!(await window.__aaChatStage11CanSend()))return;
            const message=input?.value.trim()||''; const files=chatSelectedFiles.length?chatSelectedFiles:Array.from(fileInput?.files||[]);
            if(!message&&!files.length)return;
            const imageUrls=[]; if(files.length){
                for(const file of files){const url=await uploadImage(file);if(!url)return showCustomAlert('خطأ','فشل رفع إحدى الصور.');imageUrls.push(url);}
            }
            const data={userId:currentUser.uid,userName:currentUser.displayName||'طالب',message,createdAt:firebase.firestore.FieldValue.serverTimestamp()};
            if(imageUrls.length){data.imageUrls=imageUrls;data.imageUrl=imageUrls[0];}
            if(replyToMsgId){data.replyToId=replyToMsgId;data.replyToName=replyToUser;data.replyToText=replyToMsgText;}
            await db.collection('courses').doc(activeCourseId).collection('chat').add(data);
            await window.__aaChatStage11MarkSent?.();
            if(input)input.value=''; chatSelectedFiles=[]; if(fileInput)fileInput.value=''; renderChatImagePreview(); cancelReply();
        }
        function renderChatImagePreview(){
            const box=document.getElementById('chatImagePreviewPage');if(!box)return;box.innerHTML='';
            chatSelectedFiles.forEach((file,index)=>{const url=URL.createObjectURL(file);const item=document.createElement('div');item.className='preview-item';item.innerHTML=`<img src="${url}" alt=""><button type="button" onclick="removeChatSelectedImage(${index})">&times;</button>`;box.appendChild(item);});
        }
        window.removeChatSelectedImage=function(index){chatSelectedFiles.splice(index,1);renderChatImagePreview();const input=document.getElementById('fullChatPageFileInput');if(input)input.value='';};

        document.getElementById('fullPageCloseChatBtn')?.addEventListener('click',()=>switchCoursePage('dashboard'));
        document.getElementById('fullPageSendBtn')?.addEventListener('click',sendFullPageChatMessage);
        document.getElementById('fullChatPageSendBtn')?.addEventListener('click',sendFullPageChatMessage);
        document.getElementById('fullChatPageInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendFullPageChatMessage();}});
        document.getElementById('fullChatPageFileInput')?.addEventListener('change',e=>{chatSelectedFiles=Array.from(e.target.files||[]);renderChatImagePreview();});
        const emojiList=['😀','😂','😍','🥰','😎','😭','😡','👍','👏','🔥','❤️','🎉','✨','💯','🙏','🤍','🤣','😅','🤔','👀','💪','🙌','🌟','🎯','📚','✏️','🚀','😊','😮','😢','❤️‍🔥','💙'];
        document.getElementById('clearChatPageBtn')?.addEventListener('click',async()=>{if(!isAdmin||!activeCourseId)return;showCustomConfirm('حذف المحادثة','سيتم حذف جميع الرسائل. هل أنت متأكد؟',async()=>{const snap=await db.collection('courses').doc(activeCourseId).collection('chat').get();const batch=db.batch();snap.forEach(d=>batch.delete(d.ref));await batch.commit();});});
        document.getElementById('chatLockBtn')?.addEventListener('click',()=>openChatLockDialog());
        document.getElementById('chatUnlockBtn')?.addEventListener('click',async()=>{if(!isAdmin||!activeCourseId)return;await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set({locked:false,reason:'',updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});});

        function parseRiyadhDateTime(value){
            if(!value)return null;
            const m=value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/); if(!m)return new Date(NaN);
            return new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3]),Number(m[4])-3,Number(m[5])));
        }
        async function openChatLockDialog(){
            const courseId=currentCourseId();
    if(!isAdmin||!courseId)return;
            const now=new Date(); const pad=n=>String(n).padStart(2,'0');
            const start=document.getElementById('chatLockStartInput'),end=document.getElementById('chatLockEndInput'),reason=document.getElementById('chatLockReasonInput');
            if(start){start.value=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;}
            if(end)end.value=''; if(reason)reason.value='تم قفل الدردشة مؤقتاً من قبل المشرف.';
            document.getElementById('chatLockModal')?.classList.add('active');
        }
        window.closeChatLockModal=function(){document.getElementById('chatLockModal')?.classList.remove('active');};
        window.saveChatLockSettings=async function(){
            if(!isAdmin||!activeCourseId)return;
            const start=document.getElementById('chatLockStartInput')?.value||'',end=document.getElementById('chatLockEndInput')?.value||'',reason=(document.getElementById('chatLockReasonInput')?.value||'').trim();
            const autoExpire=document.getElementById('chatLockAutoExpire'); const effectiveEnd=autoExpire&& !autoExpire.checked? '' : end; const startDate=start?parseRiyadhDateTime(start):new Date(),endDate=effectiveEnd?parseRiyadhDateTime(effectiveEnd):null;
            if(Number.isNaN(startDate.getTime())||(endDate&&Number.isNaN(endDate.getTime()))||(endDate&&endDate<=startDate))return showCustomAlert('خطأ','تحقق من التاريخ والوقت بتوقيت المملكة العربية السعودية.');
            if(!reason)return showCustomAlert('خطأ','اكتب سبب قفل الدردشة.');
            await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set({locked:true,startAt:firebase.firestore.Timestamp.fromDate(startDate),endAt:endDate?firebase.firestore.Timestamp.fromDate(endDate):null,reason,timezone:'Asia/Riyadh',updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
            closeChatLockModal();
        };
