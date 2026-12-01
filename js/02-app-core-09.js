        document.getElementById('courseSuspendDuration').addEventListener('change', function(){
            document.querySelectorAll('.suspend-duration-choice').forEach(b=>b.classList.toggle('active',b.dataset.duration===this.value));
            document.getElementById('courseSuspendCustomWrap').style.display = this.value === 'custom' ? 'block' : 'none';
        });

        document.getElementById('confirmCourseSuspendBtn').addEventListener('click', async function(){
            if (!isAdmin || !activeCourseId || !courseSuspendTargetCodeId) return;
            const btn=this, mode=document.getElementById('courseSuspendDuration').value, reason=document.getElementById('courseSuspendReason').value.trim();
            let until=null;
            if(mode==='custom'){
                const raw=document.getElementById('courseSuspendUntil').value;
                if(!raw) return showCustomAlert('تنبيه','حدد تاريخ ووقت انتهاء الإيقاف.');
                const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
                if(!m) return showCustomAlert('تنبيه','أدخل تاريخًا ووقتًا صحيحين.');
                until=new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+03:00`);
                if(isNaN(until.getTime())||until.getTime()<=Date.now()) return showCustomAlert('تنبيه','وقت الانتهاء يجب أن يكون في المستقبل.');
            } else if(mode!=='permanent') {
                const days=({'1d':1,'3d':3,'7d':7,'30d':30})[mode]||1;
                until=new Date(Date.now()+days*86400000);
            }
            try{
                btn.disabled=true; btn.dataset.originalText=btn.textContent; btn.textContent='جاري حفظ الإيقاف...';
                const selectedUids=[...document.querySelectorAll('#codeSuspendUsersList .suspend-user-check:checked')].map(x=>x.value);
                if(!selectedUids.length) return showCustomAlert('تنبيه','اختر حسابًا واحدًا على الأقل لإيقافه.');
                const selectedBlockedUsers=selectedUids.map(uid=>{
                    const info=courseSuspendUsersCache.find(x=>String(x.uid)===String(uid))||{};
                    return {uid:String(uid),name:info.name||'مستخدم',email:info.email||'',suspendedUntil:until?until.toISOString():null,reason:reason||null};
                });
                const codeRef=db.collection('courses').doc(activeCourseId).collection('codes').doc(courseSuspendTargetCodeId);
                const latestCodeSnap=await codeRef.get();
                const latestBlocked=latestCodeSnap.exists&&Array.isArray(latestCodeSnap.data()?.blockedUsers)?latestCodeSnap.data().blockedUsers:[];
                const keep=latestBlocked.filter(x=>!selectedUids.includes(String(typeof x==='string'?x:x?.uid)));
                const blockedUsers=keep.concat(selectedBlockedUsers);
                await codeRef.update({
                    blockedUsers,
                    userSuspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),
                    userSuspensionUpdatedBy:currentUser?.uid||null
                });
                document.getElementById('courseAccessSuspendModal').classList.remove('active');
                await loadCodesForCourse(activeCourseId);
                showCustomAlert('تم الإيقاف','تم إيقاف الحسابات المحددة بالمدة التي اخترتها.');
            }catch(e){showCustomAlert('خطأ','تعذر إيقاف الكود: '+e.message);}
            finally{btn.disabled=false;btn.textContent=btn.dataset.originalText||'إيقاف الكود';}
        });

        window.removeCodeUserEnrollment = async function(codeId, uid) {
            if (!isAdmin || !activeCourseId) return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
            showCustomConfirm('إلغاء الاشتراك','هل تريد إلغاء اشتراك هذا الحساب من الدورة؟ سيتم حذف استخدامه من هذا الكود، ولن يستطيع استخدام الكود نفسه مرة أخرى، وسيحتاج إلى كود جديد للاشتراك.', async () => {
                try {
                    const codeRef = db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId);
                    const enrollmentRef = db.collection('users').doc(uid).collection('enrolledCourses').doc(activeCourseId);
                    const snap = await codeRef.get();
                    if (!snap.exists) return showCustomAlert('خطأ','الكود غير موجود.');
                    const data = snap.data() || {};
                    const usedBy = Array.isArray(data.usedBy) ? data.usedBy : [];
                    const usedByInfo = Array.isArray(data.usedByInfo) ? data.usedByInfo : [];
                    const userInfo = usedByInfo.find(x => String(x?.uid) === String(uid)) || {};
                    const revokedUsers = Array.isArray(data.revokedUsers) ? data.revokedUsers : [];
                    const alreadyRevoked = revokedUsers.some(x => String(typeof x === 'string' ? x : x?.uid) === String(uid));
                    const nextUsedBy = usedBy.filter(x => String(x) !== String(uid));
                    const nextUsedByInfo = usedByInfo.filter(x => String(x?.uid) !== String(uid));
                    const nextBlocked = (Array.isArray(data.blockedUsers) ? data.blockedUsers : []).filter(x => String(typeof x === 'string' ? x : x?.uid) !== String(uid));
                    const nextRevoked = alreadyRevoked ? revokedUsers : revokedUsers.concat([{uid:String(uid),name:userInfo.name||'',email:userInfo.email||'',revokedAt:new Date().toISOString()}]);
                    await codeRef.update({
                        usedCount: Math.max(0, Number(data.usedCount || 0) - (usedBy.some(x => String(x) === String(uid)) ? 1 : 0)),
                        usedBy: nextUsedBy,
                        usedByInfo: nextUsedByInfo,
                        blockedUsers: nextBlocked,
                        revokedUsers: nextRevoked,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    await enrollmentRef.delete();
                    const row = document.querySelector(`[data-code-user=\"${CSS.escape(String(uid))}\"]`);
                    if (row) row.remove();
                    const countBtn = document.querySelector(`[data-code-row=\"${CSS.escape(String(codeId))}\"] button[onclick*=\"manageCodeUsers\"]`);
                    if (countBtn) countBtn.textContent = `المستخدمون (${nextUsedBy.length})`;
                    const countCell = document.querySelector(`[data-code-row=\"${CSS.escape(String(codeId))}\"] td:nth-child(4)`);
                    if (countCell) countCell.textContent = `${Math.max(0, Number(data.usedCount || 0) - (usedBy.some(x => String(x) === String(uid)) ? 1 : 0))}/${data.maxUses || 1}`;
                    showCustomAlert('تم إلغاء الاشتراك','تم إلغاء اشتراك الحساب. يجب استخدام كود جديد، ولا يمكن استخدام هذا الكود مرة أخرى لهذا الحساب.');
                    if (typeof refreshUserEnrollmentMap === 'function') { try { await refreshUserEnrollmentMap(true); } catch(e) {} }
                } catch(e) { showCustomAlert('خطأ','تعذر إلغاء الاشتراك: '+e.message); }
            });
        };

        window.cancelCodeUserSuspension = async function(codeId, uid) {
            if (!isAdmin || !activeCourseId) return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
            try {
                const ref = db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId);
                const snap = await window.__aaGetCourseCollectionSnapshot(courseId,'assignments');
                if (!snap.exists) return showCustomAlert('خطأ','الكود غير موجود.');
                const data = snap.data() || {};
                const blocked = Array.isArray(data.blockedUsers) ? data.blockedUsers : [];
                const remaining = blocked.filter(x => String(typeof x==='string'?x:x?.uid) !== String(uid));
                await ref.update({blockedUsers: remaining, userSuspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(), userSuspensionUpdatedBy:currentUser?.uid||null});
                const row = document.querySelector(`[data-code-user="${CSS.escape(String(uid))}"]`);
                if (row) { const status=row.querySelector('.code-user-status'); if(status){status.className='code-user-status active'; status.textContent='استخدم الكود بنجاح';} const action=row.querySelector('button[onclick*="cancelCodeUserSuspension"]'); if(action) action.closest('div[style*="margin-top:8px"]')?.remove(); }
                showCustomAlert('تم الإلغاء','تم إلغاء إيقاف هذا الحساب عن الكود.');
                if(document.getElementById('courseAccessSuspendModal')?.classList.contains('active')) { renderSuspendUserChoices(remaining); }
                await loadCodesForCourse(activeCourseId);
            } catch(e) { showCustomAlert('خطأ','تعذر إلغاء الإيقاف: '+e.message); }
        };
        window.openTermsEditor = async function(){
            if(!isAdmin || !activeCourseId) return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
            try {
                const snap=await db.collection('courses').doc(activeCourseId).get();
                const terms=(snap.exists && Array.isArray(snap.data()?.termsAndConditions)) ? snap.data().termsAndConditions : [];
                document.getElementById('termsEditorText').value=terms.join('\n');
                document.getElementById('termsEditorModal').classList.add('active');
            } catch(e){ showCustomAlert('خطأ','تعذر تحميل الشروط والأحكام.'); }
        };
        window.saveTermsEditor = async function(){
            if(!isAdmin || !activeCourseId) return;
            const terms=document.getElementById('termsEditorText').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
            try {
                await db.collection('courses').doc(activeCourseId).update({termsAndConditions:terms,termsUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()});
                document.getElementById('termsEditorModal').classList.remove('active');
                showCustomAlert('تم الحفظ','تم حفظ الشروط والأحكام.');
            } catch(e){ showCustomAlert('خطأ','تعذر حفظ الشروط والأحكام: '+e.message); }
        };
        window.openEnrollmentTermsPreview = async function(){
            const previewModal=document.getElementById('enrollTermsPreviewModal');
            const list=document.getElementById('enrollTermsPreviewList');
            if(!previewModal || !list) return;
            try {
                const courseId = activeCourseId || currentCourseId || window.pendingEnrollmentCourseId;
                if(!courseId){ list.innerHTML='<div style="color:var(--text-muted);">تعذر تحديد الدورة.</div>'; previewModal.classList.add('active'); return; }
                const snap=await db.collection('courses').doc(courseId).get();
                const terms=(snap.exists && Array.isArray(snap.data()?.termsAndConditions)) ? snap.data().termsAndConditions : [];
                list.innerHTML=terms.length ? terms.map((t,i)=>`<div style="padding:8px 0;border-bottom:1px solid var(--border);"><strong>${i+1}.</strong> ${String(t).replace(/</g,'&lt;')}</div>`).join('') : '<div style="color:var(--text-muted);">لا توجد شروط وأحكام مضافة حاليًا.</div>';
                previewModal.classList.add('active');
            } catch(e){
                showCustomAlert('خطأ','تعذر تحميل الشروط والأحكام.');
            }
        };

        async function requireEnrollmentTerms(courseId){
            const snap=await db.collection('courses').doc(courseId).get();
            const terms=(snap.exists && Array.isArray(snap.data()?.termsAndConditions)) ? snap.data().termsAndConditions : [];
            if(!terms.length) return true;
            return await new Promise(resolve=>{
                const modal=document.getElementById('enrollTermsModal'), list=document.getElementById('enrollTermsList'), agree=document.getElementById('enrollTermsAgree'), btn=document.getElementById('enrollTermsContinueBtn');
                list.innerHTML=terms.map((t,i)=>`<div style="padding:6px 0;border-bottom:1px solid var(--border);"><strong>${i+1}.</strong> ${String(t).replace(/</g,'&lt;')}</div>`).join('');
                agree.checked=false; modal.classList.add('active');
                btn.onclick=()=>{ if(!agree.checked){showCustomAlert('تنبيه','يجب الموافقة على الشروط والأحكام للمتابعة.');return;} modal.classList.remove('active'); resolve(true); };
            });
        }

        window.createNewCode = async function() {
            if(!activeCourseId) return;
            const codeVal = safeGetValue('newCodeInput').trim();
            const normalizedCode = codeVal.toUpperCase().replace(/\s+/g, '');
            const startDateStr = safeGetValue('codeStartDate');
            const endDateStr = safeGetValue('codeEndDate');
            const maxUses = 1;

            if(!codeVal || !startDateStr) return showCustomAlert('خطأ', 'الرجاء إدخال الكود وتاريخ البدء.');

            try {
                // التحقق من عدم تكرار الكود
                const allCodesSnapshot = await db.collection('courses').doc(activeCourseId).collection('codes').get();
                const duplicateDoc = allCodesSnapshot.docs.find(d => {
                    const existing = String((d.data() || {}).normalizedCode || (d.data() || {}).code || '').toUpperCase().replace(/\s+/g, '');
                    return existing === normalizedCode;
                });
                if (duplicateDoc) {
                    return showCustomAlert('خطأ', 'الكود موجود بالفعل في هذه الدورة! يمكنك تعديل حد استخدام الكود الموجود بدل إنشاء كود مطابق.');
                }
                const startTime = new Date(startDateStr);
                const endTime = endDateStr ? new Date(endDateStr) : null;

                await db.collection('courses').doc(activeCourseId).collection('codes').add({
                    code: codeVal,
                    normalizedCode: normalizedCode,
                    startTime: firebase.firestore.Timestamp.fromDate(startTime),
                    endTime: endTime ? firebase.firestore.Timestamp.fromDate(endTime) : null,
                    maxUses: 1,
                    usedCount: 0,
                    usedBy: [],
                    usedByInfo: [],
                    revokedUsers: [],
                    disabled: false,
                    suspendedUntil: null,
                    suspensionReason: null,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                showCustomAlert('تم الإنشاء', 'تم إنشاء الكود بنجاح!');
                document.getElementById('newCodeInput').value = '';
                loadCodesForCourse(activeCourseId);
            } catch (error) {
                showCustomAlert('خطأ', 'خطأ أثناء إنشاء الكود: ' + error.message);
            }
        };

        // === الدردشة (Sidebar & Full Page - Real-time, WhatsApp Style) ===
        async function loadFullChatForCourse(courseId) {
            const container = document.getElementById('fullChatMessagesList');
            if (!container) return;

            if (chatUnsubscribe) {
                chatUnsubscribe();
                chatUnsubscribe = null;
            }

            container.innerHTML = '<p style="color:var(--text-muted); text-align:center;">جاري تحميل الرسائل...</p>';

            const profileCache = window.__chatProfileCache = window.__chatProfileCache || {};

            try {
                chatUnsubscribe = db.collection('courses').doc(courseId).collection('chat')
                    .orderBy('createdAt', 'asc')
                    .onSnapshot(async (snapshot) => {
                        if (snapshot.empty) {
                            container.innerHTML = `<p style="color:var(--text-muted); text-align:center;">لا توجد رسائل.</p>`;
                            return;
                        }

                        const docs = snapshot.docs;
                        const ids = [...new Set(docs.map(d => String(d.data()?.userId || '')).filter(Boolean))];

                        await Promise.all(ids.map(async uid => {
                            if (profileCache[uid]) return;
                            try {
                                const snap = await db.collection('users').doc(uid).get();
                                const p = snap.exists ? (snap.data() || {}) : {};
                                profileCache[uid] = {
                                    name: p.displayName || p.name || 'مستخدم',
                                    photo: p.photoURL || p.photoUrl || p.photo || ''
                                };
                            } catch (_) {
                                profileCache[uid] = {name:'مستخدم', photo:''};
                            }
                        }));

                        const currentUserId = currentUser ? currentUser.uid : null;
                        let messagesHtml = '';
                        let lastDate = '';
                        let previousUserId = null;
                        let previousWasReceived = false;

                        docs.forEach(doc => {
                            const m = doc.data() || {};
                            const msgDate = m.createdAt?.toDate ? m.createdAt.toDate() :
                                (m.createdAt?.seconds ? new Date(m.createdAt.seconds * 1000) : new Date());

                            const today = new Date();
                            let dateStr = '';
                            const isToday = msgDate.toDateString() === today.toDateString();
                            const yesterday = new Date();
                            yesterday.setDate(today.getDate() - 1);
                            const isYesterday = msgDate.toDateString() === yesterday.toDateString();

                            if (isToday) dateStr = 'اليوم';
                            else if (isYesterday) dateStr = 'أمس';
                            else dateStr = msgDate.toLocaleDateString('ar-EG', {
                                day:'numeric', month:'long', year:'numeric'
                            });

                            if (dateStr !== lastDate) {
                                messagesHtml += `<div style="text-align:center; margin:15px 0; font-size:.8rem; color:var(--text-muted); background:var(--bg-card); padding:5px 15px; border-radius:20px; display:inline-block; align-self:center;">${escapeHtml(dateStr)}</div>`;
                                lastDate = dateStr;
                                previousUserId = null;
                                previousWasReceived = false;
                            }

                            const isMine = m.userId === currentUserId;
                            const profileUid = String(m.userId || '');
                            const profile = profileCache[profileUid] || {
                                name: m.userName || 'مستخدم',
                                photo: ''
                            };
                            const showHeader = !isMine && (!previousWasReceived || previousUserId !== profileUid);

                            let msgHtml = `<div class="chat-msg ${isMine ? 'sent' : 'received'} ${(!isMine && !showHeader) ? 'chat-msg-grouped' : ''}" data-message-id="${doc.id}">`;

                            if (showHeader) {
                                msgHtml += `<div class="chat-profile-avatar chat-profile-avatar-outside" data-profile-uid="${escapeHtml(profileUid)}">${profile.photo ? `<img src="${escapeHtml(profile.photo)}" alt="">` : escapeHtml((profile.name || 'مستخدم').slice(0,1))}</div><div class="msg-header"><span class="chat-profile-name chat-profile-name-trigger" data-profile-uid="${escapeHtml(profileUid)}">${escapeHtml(profile.name || m.userName || 'مستخدم')}</span></div>`;
                            }

                            if (m.replyToText) {
                                msgHtml += `<div class="reply-block"><div class="ru">${escapeHtml(m.replyToName || 'زائر')}</div><div class="rt">${escapeHtml(m.replyToText)}</div></div>`;
                            }

                            const legacyImages = Array.isArray(m.imageUrls) ? m.imageUrls.filter(Boolean) : (m.imageUrl ? [m.imageUrl] : []);
                            const legacyCaption = String(m.imageCaption || m.caption || (legacyImages.length ? (m.message || '') : '')).trim();
                            if (legacyImages.length) {
                                msgHtml += `<div class="message-gallery legacy-chat-gallery" data-image-count="${legacyImages.length}">${legacyImages.map((u,i)=>`<figure class="chat-media-item"><div class="chat-media-frame"><img src="${escapeHtml(u)}" alt="صورة" loading="lazy" decoding="async" onclick="openChatMessageGallery('${escapeHtml(courseId)}','${doc.id}',${i})"></div></figure>`).join('')}</div>`;
                                if (legacyCaption) msgHtml += `<div class="chat-image-caption">${escapeHtml(legacyCaption)}</div>`;
                            } else if (m.message) {
                                msgHtml += `<div class="t">${escapeHtml(m.message)}</div>`;
                            }

                            const timeStr = msgDate.toLocaleTimeString('ar-EG', {hour:'2-digit', minute:'2-digit'});
                            msgHtml += `<div class="msg-time">${timeStr}</div>`;
                            msgHtml += `<div class="msg-actions"><button onclick='replyTo(${JSON.stringify(doc.id)},${JSON.stringify(profile.name||m.userName||'زائر')},${JSON.stringify((legacyImages.length?legacyCaption:m.message||'').substring(0,120))},${JSON.stringify(legacyImages[0]||'')})'><i class="fas fa-reply"></i></button>`;

                            if (isMine) {
                                msgHtml += `<button onclick="deleteChatMessage('${courseId}', '${doc.id}')" style="color:#fff"><i class="fas fa-trash"></i></button>`;
                            } else if (isAdmin) {
                                msgHtml += `<button onclick="deleteChatMessage('${courseId}', '${doc.id}')" style="color:#e74c3c"><i class="fas fa-trash"></i></button>`;
                            }

                            msgHtml += `</div></div>`;
                            messagesHtml += msgHtml;

                            previousUserId = profileUid;
                            previousWasReceived = !isMine;
                        });

                        container.innerHTML = messagesHtml;
                        container.scrollTop = container.scrollHeight;
                    }, (error) => {
                        console.error("Chat error: ", error);
                        container.innerHTML = `<p style="color:var(--text-muted); text-align:center;">حدث خطأ في تحميل الدردشة.</p>`;
                    });
            } catch(e) {
                console.error(e);
                container.innerHTML = `<p style="color:var(--text-muted); text-align:center;">خطأ في الاتصال بالدردشة.</p>`;
            }
        }

        // Chat Reply functionality
        function replyTo(msgId, userName, msgText) {
            replyToMsgId = msgId;
            replyToUser = userName;
            replyToMsgText = msgText;
            
            const indicator = document.getElementById('replyIndicator');
            indicator.classList.add('active');
            document.getElementById('replyToName').textContent = userName;
            document.getElementById('replyToText') && (document.getElementById('replyToText').textContent = msgText);
            if(document.getElementById('chatReplyIndicatorPage')){document.getElementById('chatReplyIndicatorPage').classList.add('active');document.getElementById('chatReplyNamePage').textContent=userName;document.getElementById('chatReplyTextPage').textContent=msgText;}
            (document.getElementById('fullChatPageInput') || document.getElementById('fullChatInput'))?.focus();
        }

        function cancelReply() {
            replyToMsgId = null;
            replyToUser = '';
            replyToMsgText = '';
            document.getElementById('replyIndicator')?.classList.remove('active');
            document.getElementById('chatReplyIndicatorPage')?.classList.remove('active');
        }

        window.deleteChatMessage = async function(courseId, msgId) {
            showCustomConfirm('تأكيد الحذف', 'حذف هذه الرسالة؟', async () => {
                await db.collection('courses').doc(courseId).collection('chat').doc(msgId).delete();
                cancelReply();
            });
        };

        document.getElementById('openFullChatBtn').addEventListener('click', function() {
            if(!activeCourseId) return;
            document.getElementById('courseLearningView').classList.remove('active');
            document.getElementById('fullChatPage').classList.add('active');
            const t = translations[currentLang] || translations['ar'] || {};
            document.getElementById('fullChatTitle').textContent = t.fullChatTitle || 'Course Chat';
            loadFullChatForCourse(activeCourseId);
            cancelReply(); 
        });

        document.getElementById('closeFullChatBtn').addEventListener('click', function() {
            document.getElementById('fullChatPage').classList.remove('active');
            document.getElementById('courseLearningView').classList.add('active');
            cancelReply(); 
            if (chatUnsubscribe) {
                chatUnsubscribe();
                chatUnsubscribe = null;
            }
        });

        document.getElementById('clearChatBtn').addEventListener('click', async () => {
            if(!activeCourseId) return;
            showCustomConfirm('تأكيد الحذف', 'حذف جميع رسائل الدردشة؟', async () => {
                const snap = await db.collection('courses').doc(activeCourseId).collection('chat').get();
                const batch = db.batch();
                snap.forEach(d => batch.delete(d.ref));
                await batch.commit();
                cancelReply();
            });
        });

        document.getElementById('fullSendChatBtn').addEventListener('click', async () => {
            const input = document.getElementById('fullChatInput');
            const fileInput = document.getElementById('fullChatFileInput');
            if(!activeCourseId) return;
            if(currentChatLock?.locked && !isAdmin) return showCustomAlert('الدردشة مقفلة',currentChatLock.reason||'الدردشة مقفلة حالياً.');
            
            let imageUrl = null;
            if(fileInput && fileInput.files && fileInput.files[0]) {
                imageUrl = await uploadImage(fileInput.files[0]);
                if(!imageUrl) return showCustomAlert('خطأ', 'فشل رفع الصورة.');
                fileInput.value = '';
            }

            const message = input ? input.value.trim() : '';
            if(!message && !imageUrl) return;

            const chatData = {
                userId: currentUser ? currentUser.uid : null,
                userName: currentUser?.displayName || 'زائر',
                message: message || '',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            if(imageUrl) chatData.imageUrl = imageUrl;
            
            if(replyToMsgId) {
                chatData.replyToId = replyToMsgId;
                chatData.replyToName = replyToUser;
                chatData.replyToText = replyToMsgText;
            }
            
            await db.collection('courses').doc(activeCourseId).collection('chat').add(chatData);
            if(input) input.value = '';
            cancelReply();
        });

        // Enter key to send in chat
        document.getElementById('fullChatInput').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                document.getElementById('fullSendChatBtn').click();
            }
        });

        // === تفعيل التبويبات الجانبية ===
        document.querySelectorAll('.sidebar-tabs .tab-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.sidebar-tabs .tab-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                const targetId = this.dataset.target;
                document.querySelectorAll('.sidebar-panel').forEach(p => p.classList.remove('active'));
                document.getElementById(targetId).classList.add('active');
            });
        });

        // === تكبير وتصغير الشريط الجانبي ===
        document.getElementById('toggleSidebarBtn').addEventListener('click', function() {
            const sidebar = document.getElementById('courseSidebar');
            sidebar.classList.toggle('collapsed');
            if(sidebar.classList.contains('collapsed')) {
                this.innerHTML = '<i class="fas fa-chevron-right"></i>';
            } else {
                this.innerHTML = '<i class="fas fa-chevron-left"></i>';
            }
        });

        // === زر العودة ===
        document.getElementById('coursesNavBtn')?.addEventListener('click',e=>{e.preventDefault();mobileNavigate('courses');});

        // === الشعار واسم الموقع: العودة إلى الرئيسية ===
        document.getElementById('siteLogoHomeLink')?.addEventListener('click',e=>{
            e.preventDefault();
            e.stopPropagation();
            try{
                window.mobileNavigate?.('courses');
            }catch(_){}
        });

        document.getElementById('backToCoursesBtn').addEventListener('click', () => {
            try{stopLessonForNavigation();}catch(e){}
            document.getElementById('courseDetailView').style.display = 'none';
            document.getElementById('coursesGridContainer').style.display = 'grid';
            const coursesHeader = document.getElementById('coursesListPageHeader');
            if (coursesHeader) coursesHeader.classList.remove('course-list-header-hidden');
            activeCourseId = null;
            activeLessonId = null;
            document.getElementById('courseLearningView').classList.remove('active');
            document.getElementById('fullChatPage').classList.remove('active');
            document.getElementById('courseLessonsPage').classList.remove('active');
            document.getElementById('courseLessonPlayerPage').classList.remove('active');
            destroyLessonVideo();
            document.getElementById('courseDashboard').style.display = 'none';
            document.getElementById('courseQuizzesPage').style.display = 'none';
            document.getElementById('courseAssignmentsPage').style.display = 'none';
            document.getElementById('courseChatPage').style.display = 'none';
            if(chatUnsubscribe) {
                chatUnsubscribe();
                chatUnsubscribe = null;
            }
            cancelReply();
            renderCourses();
        });

        // ================================================================
        // 7. نظام المصادقة
        // ================================================================
        const authPopup = document.getElementById('authPopup');
        const authToggleBtn = document.getElementById('authToggleBtn');
        const authCloseBtn = document.getElementById('authCloseBtn');
        const authStatus = document.getElementById('authStatus');
        const authStep1 = document.getElementById('authStep1');
        const authStep2 = document.getElementById('authStep2');

        function updateAuthAccountButton(user = currentUser, profile = currentUserProfile || {}) {
            if (!authToggleBtn) return;
            if (!user) {
                const t = translations[currentLang] || translations['ar'] || {};
                authToggleBtn.innerHTML = `<i class="fas fa-user"></i> <span id="authLabel" class="auth-user-name">${escapeHtml(t.authLabel || 'Sign In')}</span>`;
                authToggleBtn.title = t.authLabel || 'Sign In';
                return;
            }
            const name = profile.displayName || profile.name || user.displayName || user.email?.split('@')[0] || 'مستخدم';
            const photo = profile.photoURL || profile.photoUrl || profile.photo || user.photoURL || '';
            const avatar = photo
                ? `<span class="auth-user-avatar"><img src="${escapeHtml(photo)}" alt="${escapeHtml(name)}"></span>`
                : `<span class="auth-user-avatar"><i class="fas fa-user"></i></span>`;
            authToggleBtn.innerHTML = `${avatar}<span id="authLabel" class="auth-user-name">${escapeHtml(name)}</span>`;
            authToggleBtn.title = name;
        }

        authToggleBtn.addEventListener('click', () => {
            if (currentUser) { window.openUserProfilePage ? window.openUserProfilePage() : openUserProfileModal(); }
            else {
                /* A previous logout intentionally hides all overlays; clear only that state before showing login. */
                document.body.classList.remove('aa-chat-signing-out');
                if (authPopup) authPopup.classList.add('active');
                if (authStep1) authStep1.style.display = 'block';
                if (authStep2) authStep2.style.display = 'none';
                if (authStatus) authStatus.textContent = '';
            }
        });

        function openUserProfileModal() {
            if (!currentUser) return;
            const p = currentUserProfile || {};
            const name = p.displayName || currentUser.displayName || 'مستخدم';
            const email = p.email || currentUser.email || 'غير متوفر';
            const uid = currentUser.uid || 'غير متوفر';
            const phone = p.phone || 'غير مضاف';
            const gender = p.gender === 'female' ? 'أنثى' : (p.gender === 'male' ? 'ذكر' : 'غير محدد');
            const created = p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString('ar-SA') : (p.createdAt ? new Date(p.createdAt).toLocaleDateString('ar-SA') : 'غير متوفر');
            const fields = [
                ['الاسم', name], ['البريد الإلكتروني', email], ['رقم الهاتف', phone], ['الجنس', gender], ['معرّف الحساب', uid], ['تاريخ إنشاء الحساب', created]
            ];
            const box = document.getElementById('userProfileFields');
            if (box) box.innerHTML = fields.map(([label,value]) => `<div style="padding:12px 14px;border:1px solid var(--border);border-radius:14px;background:var(--bg-secondary);display:flex;justify-content:space-between;gap:12px;align-items:center;"><strong>${escapeHtml(label)}</strong><span style="color:var(--text-muted);word-break:break-word;text-align:left;">${escapeHtml(String(value))}</span></div>`).join('');
            document.getElementById('userProfileModal')?.classList.add('active');
        }
        document.getElementById('closeUserProfileBtn')?.addEventListener('click', () => document.getElementById('userProfileModal')?.classList.remove('active'));
        document.getElementById('userProfileLogoutBtn')?.addEventListener('click', () => { document.getElementById('userProfileModal')?.classList.remove('active'); auth.signOut(); });
        function closeAuthPopup() {
            if (!authPopup) return;
            authPopup.classList.remove('active');
            // Remove any stale state that may have been left by the sign-out cleanup layer.
            document.body.classList.remove('aa-chat-signing-out');
        }
        if (authCloseBtn) {
            authCloseBtn.type = 'button';
            authCloseBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                closeAuthPopup();
            }, true);
        }

        if (document.getElementById('googleSignInBtn')) document.getElementById('googleSignInBtn').addEventListener('click', () => {
            auth.signInWithPopup(provider).catch(err => { if (authStatus) authStatus.textContent = 'Error: ' + err.message; });
        });

        if (document.getElementById('emailSignInBtn')) document.getElementById('emailSignInBtn').addEventListener('click', async () => {
            const emailInput = document.getElementById('emailInput');
            const passInput = document.getElementById('passInput');
            const email = emailInput ? emailInput.value.trim() : '';
            const pass = passInput ? passInput.value.trim() : '';
            if (!email || !pass) return authStatus.textContent = 'Please fill in the fields';
            if (pass.length < 6) return authStatus.textContent = 'Password must be at least 6 characters';

            try {
                await auth.signInWithEmailAndPassword(email, pass);
                if (authStatus) authStatus.textContent = 'Logging in...';
            } catch (error) {
                if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
                    try {
                        await auth.createUserWithEmailAndPassword(email, pass);
                        if (authStatus) authStatus.textContent = 'Account created successfully!';
                    } catch (createError) {
                        if (authStatus) authStatus.textContent = 'Error creating account: ' + createError.message;
                    }
                } else {
                    if (authStatus) authStatus.textContent = 'Login error: ' + error.message;
                }
            }
        });
