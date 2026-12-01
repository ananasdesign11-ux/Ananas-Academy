(function(){
    'use strict';
    const $ = id => document.getElementById(id);
    const chatPage = $('courseChatPage');
    const chatList = $('chatPageMessagesList');
    const scrollBtn = $('chatScrollBottomBtn');
    const unreadBadge = $('chatUnreadCount');
    const adminRoot = $('chatAdminRoot');
    const backBtn = $('chatBackBtn');
    if(!chatPage || !chatList) return;

    let chatUserAtBottom = true;
    let chatUnread = 0;
    let chatUnreadBoundaryId = null;
    let chatUnreadLastId = null;
    let chatInitialized = false;
    let chatLastMessageId = null;
    let chatAdminMenuOpen = false;

    function safeEscape(value){
        if(typeof escapeHtml === 'function') return escapeHtml(String(value ?? ''));
        return String(value ?? '').replace(/[&<>'\"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','\"':'&quot;'}[ch]));
    }
    function isAdminUser(){ return typeof isAdmin !== 'undefined' && !!isAdmin; }
    function removeUnreadDivider(){ chatList.querySelector('.chat-unread-divider')?.remove(); }
    function clearUnreadMessages(){
        chatUnread=0;
        chatUnreadBoundaryId=null;
        chatUnreadLastId=null;
        removeUnreadDivider();
        try{window.__chatStage23ClearUnreadTimer?.();}catch(_){ }
    }
    window.__aaChatClearUnreadLocal=clearUnreadMessages;
    let chatBottomAnimationFrame=0;
    function scrollToBottom(behavior='smooth'){
        if(chatBottomAnimationFrame)cancelAnimationFrame(chatBottomAnimationFrame);
        const startTop=Number(chatList.scrollTop)||0;
        const startTime=performance.now();
        const duration=behavior==='smooth'?900:0;
        const easeOutCubic=t=>1-Math.pow(1-t,3);
        const getMaxTop=()=>Math.max(0,chatList.scrollHeight-chatList.clientHeight);
        const finish=()=>{
            if(chatBottomAnimationFrame){cancelAnimationFrame(chatBottomAnimationFrame);chatBottomAnimationFrame=0;}
            chatList.scrollTop=getMaxTop();
            chatUserAtBottom=true;
            try{window.__chatStage23HandleScroll?.();}catch(_){}
            updateScrollButton();
        };
        if(!duration){
            finish();
            return;
        }
        chatUserAtBottom=true;
        const step=now=>{
            const progress=Math.min(1,(now-startTime)/duration);
            const eased=easeOutCubic(progress);
            const maxTop=getMaxTop();
            const next=startTop+(maxTop-startTop)*eased;
            chatList.scrollTop=Math.round(next);
            if(progress<1){
                chatBottomAnimationFrame=requestAnimationFrame(step);
            }else{
                finish();
            }
        };
        chatBottomAnimationFrame=requestAnimationFrame(step);
        updateScrollButton();
    }
    function updateScrollButton(){
        const away = !chatUserAtBottom || (chatList.scrollHeight - chatList.clientHeight - chatList.scrollTop > 120);
        scrollBtn?.classList.toggle('visible',away);
        if(unreadBadge){
            unreadBadge.hidden = chatUnread <= 0;
            unreadBadge.textContent = chatUnread > 99 ? '99+' : String(chatUnread);
        }
        if(scrollBtn) scrollBtn.setAttribute('aria-hidden',away ? 'false' : 'true');
    }
    function renderAdminMenu(){
        if(!adminRoot) return;
        adminRoot.innerHTML='';
        chatAdminMenuOpen=false;
        if(!isAdminUser()) return;
        const menuButton=document.createElement('button');
        menuButton.type='button';
        menuButton.id='chatAdminMenuBtn';
        menuButton.className='chat-admin-menu-btn';
        menuButton.setAttribute('aria-label','خيارات الإشراف');
        menuButton.setAttribute('aria-expanded','false');
        menuButton.innerHTML='<i class="fas fa-ellipsis-vertical" aria-hidden="true"></i>';

        const menu=document.createElement('div');
        menu.id='chatAdminMenu';
        menu.className='chat-admin-menu';
        menu.setAttribute('role','menu');
        menu.innerHTML=`
            <button type="button" id="clearChatPageBtn" role="menuitem"><i class="fas fa-trash" aria-hidden="true"></i><span>حذف المحادثة كلها</span></button>
            <button type="button" id="chatLockBtn" role="menuitem"><i class="fas fa-lock" aria-hidden="true"></i><span>قفل الدردشة</span></button>
            <button type="button" id="chatAnnouncementBtn" role="menuitem"><i class="fas fa-bullhorn" aria-hidden="true"></i><span>رسالة إعلان</span></button>
            <button type="button" id="chatSlowModeBtn" role="menuitem"><i class="fas fa-hourglass-half" aria-hidden="true"></i><span>الوضع البطيء</span></button>`;
        const syncChatLockMenu=()=>{
            const locked=!!currentChatLock?.locked;
            const lock=$('chatLockBtn');
            if(lock){
                lock.style.display='flex';
                lock.innerHTML=locked
                    ? '<i class="fas fa-lock-open" aria-hidden="true"></i><span>فتح الدردشة</span>'
                    : '<i class="fas fa-lock" aria-hidden="true"></i><span>قفل الدردشة</span>';
                lock.setAttribute('aria-label',locked?'فتح الدردشة':'قفل الدردشة');
            }
        };
        window.__aaSyncChatLockMenu=syncChatLockMenu;
        const syncChatSlowMenu=()=>{try{window.__aaChatStage11SyncAdminMenu?.();}catch(_){}};
        window.__aaSyncChatSlowMenu=syncChatSlowMenu;
        syncChatLockMenu();
        syncChatSlowMenu();
        adminRoot.append(menuButton,menu);

        menuButton.addEventListener('click',e=>{
            e.stopPropagation();
            chatAdminMenuOpen=!chatAdminMenuOpen;
            menu.classList.toggle('open',chatAdminMenuOpen);
            menuButton.setAttribute('aria-expanded',chatAdminMenuOpen?'true':'false');
        });
        $('clearChatPageBtn')?.addEventListener('click',async e=>{
            e.preventDefault(); e.stopPropagation();
            menu.classList.remove('open'); chatAdminMenuOpen=false;
            if(!isAdminUser() || !activeCourseId)return;
            showCustomConfirm('حذف المحادثة','سيتم حذف جميع الرسائل. هل أنت متأكد؟',async()=>{
                const snap=await db.collection('courses').doc(activeCourseId).collection('chat').get();
                const batch=db.batch(); snap.forEach(d=>batch.delete(d.ref)); await batch.commit();
                chatUnread=0; chatLastMessageId=null;
                scrollToBottom('auto');
            });
        });
        $('chatLockBtn')?.addEventListener('click',async e=>{
            e.preventDefault(); e.stopPropagation();
            menu.classList.remove('open'); chatAdminMenuOpen=false;
            if(typeof isAdmin==='undefined'||!isAdmin||!activeCourseId)return;
            if(currentChatLock?.locked){
                if(typeof window.unlockCourseChat==='function') await window.unlockCourseChat();
                else await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set({locked:false,startAt:null,endAt:null,reason:'',autoExpire:false,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
            }else{
                if(typeof window.openChatLockDialog==='function') window.openChatLockDialog();
            }
            window.__aaSyncChatLockMenu?.();
        });
        $('chatAnnouncementBtn')?.addEventListener('click',e=>{
            e.preventDefault(); e.stopPropagation();
            menu.classList.remove('open'); chatAdminMenuOpen=false;
            if(typeof isAdmin==='undefined'||!isAdmin||!activeCourseId)return;
            window.__aaOpenChatStage11Modal?.('announcement');
        });
        $('chatSlowModeBtn')?.addEventListener('click',async e=>{
            e.preventDefault(); e.stopPropagation();
            menu.classList.remove('open'); chatAdminMenuOpen=false;
            if(typeof isAdmin==='undefined'||!isAdmin||!activeCourseId)return;
            const enabled=!!window.__aaChatStage11SlowEnabled?.();
            if(enabled)await window.__aaChatStage11SetSlowMode?.(false);
            else window.__aaOpenChatStage11Modal?.('slow');
        });
    }
    function closeAdminMenu(){
        const menu=$('chatAdminMenu'),btn=$('chatAdminMenuBtn');
        if(menu)menu.classList.remove('open');
        if(btn)btn.setAttribute('aria-expanded','false');
        chatAdminMenuOpen=false;
    }

    backBtn?.addEventListener('click',()=>{
        closeAdminMenu();
        try{cancelReply?.();}catch(e){}
        try{switchCoursePage('dashboard');}catch(e){
            const detail=$('courseDetailView'); if(detail) detail.style.display='none';
        }
    });
    scrollBtn?.addEventListener('click',()=>scrollToBottom('smooth'));
    let chatScrollRaf=0;
    chatList.addEventListener('scroll',()=>{
        if(chatScrollRaf)return;
        chatScrollRaf=requestAnimationFrame(()=>{
            chatScrollRaf=0;
            const distance=chatList.scrollHeight-chatList.clientHeight-chatList.scrollTop;
            chatUserAtBottom=distance<=80;
            updateScrollButton();
            try{window.__chatStage23HandleScroll?.();}catch(_){ }
        });
    },{passive:true});
    document.addEventListener('click',e=>{
        if(chatAdminMenuOpen && !adminRoot?.contains(e.target)) closeAdminMenu();
    },{passive:true});

    function formatDateLabel(date){
        const today=new Date();
        const d0=new Date(date.getFullYear(),date.getMonth(),date.getDate());
        const t0=new Date(today.getFullYear(),today.getMonth(),today.getDate());
        const diff=Math.round((t0-d0)/86400000);
        if(diff===0)return 'اليوم';
        if(diff===1)return 'أمس';
        return date.toLocaleDateString('ar-SA',{day:'numeric',month:'long',year:'numeric'});
    }

    // Replace only the chat-page renderer; Firestore data shape and all other site functions remain unchanged.
    window.loadChatPage=async function(courseId,options={}){
        const container=$('chatPageMessagesList'); if(!container)return;
        const forceRefresh=!!(options&&options.forceRefresh);
        const courseKey=String(courseId||'');
        const sessions=window.__aaChatSessions||(window.__aaChatSessions=new Map());
        const accountUid=String(currentUser?.uid||'guest');
        let session=sessions.get(courseKey);
        if(session && session.accountUid!==accountUid){
            try{session.unsubscribe?.();}catch(_){}
            if(chatUnsubscribe===session.unsubscribe) chatUnsubscribe=null;
            sessions.delete(courseKey);
            session=null;
        }
        if(!session){
            session={
                courseId:courseKey,
                accountUid,
                unsubscribe:null,
                initialized:false,
                hiddenIds:new Set(),
                hiddenLoaded:false,
                docs:new Map(),
                allDocs:new Map(),
                lastId:null
            };
            sessions.set(courseKey,session);
        }

        renderAdminMenu();
        loadChatLockState?.(courseId);
        updateScrollButton();

        /* Keep the existing DOM alive while navigating around the site.
           A session may have no active listener after leaving the course, but its
           already-rendered messages remain visible and are reused immediately. */
        if(session.initialized && container.querySelector('.chat-msg') && !forceRefresh){
            if(!session.unsubscribe){
                /* Reconnect silently in the background; never replace the visible DOM. */
            }else{
                chatUnsubscribe=session.unsubscribe;
                chatInitialized=true;
                chatLastMessageId=session.lastId;
                requestAnimationFrame(()=>requestAnimationFrame(()=>scrollToBottom('auto')));
                return;
            }
        }else if(!container.querySelector('.chat-msg')){
            container.innerHTML='<p style="color:var(--text-muted);text-align:center;padding:30px;">جاري تحميل الرسائل...</p>';
        }

        if(chatUnsubscribe && chatUnsubscribe!==session.unsubscribe){
            try{chatUnsubscribe();}catch(_){ }
            chatUnsubscribe=null;
        }

        chatUnread=0; chatUserAtBottom=true; updateScrollButton();
        const profileCache=window.__chatProfileCache=window.__chatProfileCache||{};

        function tsMs(value){
            try{
                if(value?.toMillis)return value.toMillis();
                if(value?.toDate)return value.toDate().getTime();
                if(value?.seconds)return Number(value.seconds)*1000+Math.floor(Number(value.nanoseconds||0)/1e6);
                const n=Number(value); return Number.isFinite(n)?n:0;
            }catch(_){return 0;}
        }
        function docContentSignature(doc){
            const m=doc.data()||{};
            return JSON.stringify({
                userId:m.userId||'',userName:m.userName||'',message:m.message||'',text:m.text||'',messageType:m.messageType||'',
                imageUrl:m.imageUrl||'',imageUrls:Array.isArray(m.imageUrls)?m.imageUrls:[],
                edited:!!m.edited,deleted:!!m.deleted,
                replyToId:m.replyToId||'',replyToName:m.replyToName||'',replyToText:m.replyToText||''
            });
        }
        function dateFromDoc(doc){
            const m=doc.data()||{};
            const ms=tsMs(m.createdAt);
            return new Date(ms||Date.now());
        }
        function buildMessageNode(doc,allDocsMap){
            const m=doc.data()||{};
            const currentUserId=currentUser?.uid||null;
            if(m.messageType==='announcement'){
                const wrap=document.createElement('div');
                wrap.className='chat-announcement-divider';
                const date=dateFromDoc(doc);
                const text=String(m.message||m.text||'').trim();
                const admin=!!isAdmin;
                wrap.dataset.messageId=String(doc.id);
                wrap.dataset.messageType='announcement';
                wrap.innerHTML=`<article class="chat-announcement-card"><div class="chat-announcement-top"><span class="chat-announcement-icon" aria-hidden="true"><i class="fas fa-bullhorn"></i></span><div class="chat-announcement-heading"><strong>تعميم</strong><span>${safeEscape(date.toLocaleTimeString('ar-SA',{hour:'2-digit',minute:'2-digit'}))}</span></div>${admin?`<button type="button" class="chat-announcement-menu-btn" data-announcement-action="menu" aria-label="خيارات التعميم" aria-expanded="false"><i class="fas fa-ellipsis-vertical"></i></button><div class="chat-announcement-menu" role="menu"><button type="button" data-announcement-action="edit"><i class="fas fa-pen"></i><span>تعديل التعميم</span></button><button type="button" data-announcement-action="delete" class="danger"><i class="fas fa-trash"></i><span>حذف التعميم</span></button></div>`:''}</div><div class="chat-announcement-text" dir="auto">${safeEscape(text)}</div><div class="chat-announcement-footer"><span><i class="fas fa-circle-info"></i> إعلان إداري</span><small>${safeEscape(date.toLocaleDateString('ar-SA',{day:'numeric',month:'long',year:'numeric'}))}</small></div></article>`;
                return wrap;
            }
            const isMine=m.userId===currentUserId;
            const profileUid=String(m.userId||'');
            const profile=profileCache[profileUid]||{name:m.userName||'مستخدم',photo:'',isAdmin:false};
            const date=dateFromDoc(doc);
            const images=Array.isArray(m.imageUrls)?m.imageUrls:(m.imageUrl?[m.imageUrl]:[]);
            const deleted=!!m.deleted;
            let replyAuthorName=m.replyToName||'مستخدم';
            if(m.replyToId){
                const original=allDocsMap.get(String(m.replyToId));
                const originalUid=String(original?.data()?.userId||'');
                if(originalUid===currentUserId){
                    replyAuthorName='أنت';
                }else if(originalUid&&profileCache[originalUid]?.name){
                    replyAuthorName=profileCache[originalUid].name;
                }
            }
            const originalReplyDoc=m.replyToId?allDocsMap.get(String(m.replyToId)):null;
            const replyTargetDeleted=!!originalReplyDoc?.data()?.deleted;
            const originalReplyData=originalReplyDoc?.data()||{};
            const messageText=String(m.message||'').trim();
            // One source of truth: image captions are the message text for image messages.
            const imageCaption=String(m.imageCaption||m.caption||(images.length?messageText:'')).trim();
            const rawReplyText=replyTargetDeleted?'هذه الرسالة محذوفة':(m.replyToText||originalReplyData.imageCaption||originalReplyData.caption||(Array.isArray(originalReplyData.imageUrls)&&originalReplyData.imageUrls.length?originalReplyData.message:'')||originalReplyData.message||'');
            const replyLines=String(rawReplyText).replace(/\r/g,'').split('\n');
            const firstReplyLine=(replyLines[0]||'').trim();
            const replyText=replyLines.length>1?`${firstReplyLine}…`:firstReplyLine;
            const replyImages=replyTargetDeleted?[]:(Array.isArray(originalReplyData.imageUrls)?originalReplyData.imageUrls.filter(Boolean):(originalReplyData.imageUrl?[originalReplyData.imageUrl]:[]));
            const replyThumb=replyImages[0]||'';
            const showDeletedOwnContent=!!(deleted&&isAdmin);
            const showMessageContent=!deleted||showDeletedOwnContent;
            const replyMedia=(showMessageContent&&m.replyToId&&!replyTargetDeleted&&replyThumb)?`<div class="aa-reply-media"><img class="aa-reply-thumb" src="${safeEscape(replyThumb)}" alt=""><div class="rt${replyText?'':' aa-reply-no-caption'}">${replyText?safeEscape(replyText):''}</div></div>`:'';
            const reply=(showMessageContent&&m.replyToId)?`<div class="reply-block ${replyTargetDeleted?'reply-to-deleted':''}" data-reply-to-id="${safeEscape(m.replyToId||'')}" data-reply-deleted="${replyTargetDeleted?'1':'0'}"><div class="ru">${safeEscape(replyAuthorName)}</div>${replyMedia || `<div class="rt">${safeEscape(replyText)}</div>`}</div>`:'';
            const gallery=(showMessageContent&&images.length)?`<div class="message-gallery" data-image-count="${images.length}">${images.slice(0,4).map((u,i)=>`<figure class="chat-media-item"><div class="chat-media-frame"><img src="${safeEscape(u)}" alt="صورة" loading="lazy" decoding="async" onclick="openChatMessageGallery('${safeEscape(courseId)}','${safeEscape(doc.id)}',${i},this)">${images.length>4&&i===3?`<span class="chat-media-more">+${images.length-4}</span>`:''}</div></figure>`).join('')}</div>`:'';
            const captionHtml=(showMessageContent&&images.length&&imageCaption)?`<div class="chat-image-caption">${safeEscape(imageCaption)}</div>`:'';
            let body='';
            if(deleted){
                body=isAdmin
                    ? `<div style="color:#e74c3c;font-size:.78rem;font-weight:800;margin-bottom:5px;"><i class="fas fa-trash"></i> تم حذف هذه الرسالة</div>${showDeletedOwnContent?`${gallery}${captionHtml}${(!images.length&&messageText)?`<div class="t">${safeEscape(messageText)}${m.edited?'<span class="edited-label">(معدلة)</span>':''}</div>`:''}`:''}`
                    : '<div class="t" style="color:var(--text-muted);font-style:italic;"><i class="fas fa-ban"></i> هذه الرسالة محذوفة</div>';
            }else{
                const textHtml=(!images.length&&messageText)?`<div class="t">${safeEscape(messageText)}${m.edited?'<span class="edited-label">(معدلة)</span>':''}</div>`:'';
                body=`${gallery}${captionHtml}${textHtml}`;
            }
            const canEdit=!!window.__aaChatCanEditMessage?.(m);
            const actions=deleted&&!isAdmin
                ? `<div class="msg-actions deleted-message-actions"><button type="button" onclick="hideChatMessageFromAccount('${safeEscape(courseId)}','${safeEscape(doc.id)}')" title="حذف من حسابي" aria-label="حذف من حسابي"><i class="fas fa-trash"></i></button></div>`
                : (deleted ? '' : `<div class="msg-actions"><button onclick='replyTo(${JSON.stringify(doc.id)},${JSON.stringify(replyAuthorName||m.userName||profile.name||'زائر')},${JSON.stringify(images.length?imageCaption:m.message||'')},${JSON.stringify(images[0]||'')})' title="رد"><i class="fas fa-reply"></i></button>${isMine&&canEdit?`<button data-chat-action="edit" onclick="editChatMessage('${safeEscape(courseId)}','${safeEscape(doc.id)}')" title="تعديل"><i class="fas fa-edit"></i></button>`:''}${(isMine||isAdmin)?`<button onclick="deleteChatMessage('${safeEscape(courseId)}','${safeEscape(doc.id)}')" title="حذف"><i class="fas fa-trash"></i></button>`:''}</div>`);
            const adminHeader=(isMine&&profile.isAdmin&&!deleted)?`<div class="msg-header chat-admin-sender-header"><span class="chat-profile-name chat-profile-name-trigger chat-admin-name" data-profile-uid="${safeEscape(profileUid)}">${safeEscape(profile.name||m.userName||'مستخدم')}</span><span class="chat-admin-badge" aria-label="المشرف"><i class="fas fa-shield-halved"></i><span>مشرف</span></span></div>`:'';
            const wrapper=document.createElement('div');
            wrapper.innerHTML=`<div class="chat-msg ${isMine?'sent':'received'} ${deleted?'deleted-message':''}" data-message-id="${safeEscape(doc.id)}" data-user-id="${safeEscape(m.userId||'')}" data-created-at="${safeEscape(date.getTime())}">${adminHeader}${reply}${body}<div class="msg-time">${safeEscape(date.toLocaleTimeString('ar-SA',{hour:'2-digit',minute:'2-digit'}))}</div>${actions}</div>`;
            return wrapper.firstElementChild;
        }
        async function ensureProfileData(allDocs){
            const ids=[...new Set(allDocs.map(d=>String(d.data()?.userId||'')).filter(Boolean))];
            let adminEmails=new Set();
            try{
                const adminSnap=await db.collection('admins').doc('main').get();
                const emails=adminSnap.exists?(adminSnap.data()?.adminEmails||[]):[];
                adminEmails=new Set((Array.isArray(emails)?emails:[]).map(x=>String(x||'').trim().toLowerCase()).filter(Boolean));
            }catch(_){adminEmails=new Set();}
            return Promise.all(ids.map(async uid=>{
                if(profileCache[uid] && Object.prototype.hasOwnProperty.call(profileCache[uid],'isAdmin'))return;
                try{
                    const snap=await db.collection('users').doc(uid).get();
                    const p=snap.exists?(snap.data()||{}):{};
                    const email=String(p.email||'').trim().toLowerCase();
                    profileCache[uid]={name:p.displayName||p.name||'مستخدم',photo:p.photoURL||p.photoUrl||p.photo||'',isAdmin:adminEmails.has(email)};
                }catch(_){profileCache[uid]={name:'مستخدم',photo:'',isAdmin:false};}
            }));
        }
        function orderedVisibleDocs(allDocs){
            return allDocs.filter(d=>!session.hiddenIds.has(String(d.id)));
        }
        function fullInitialRender(visibleDocs,allDocs){
            let html='',lastDate='',previousUserId=null,previousWasReceived=false;
            for(const doc of visibleDocs){
                const m=doc.data()||{},date=dateFromDoc(doc),dateLabel=formatDateLabel(date);
                if(dateLabel!==lastDate){
                    html+=`<div class="chat-date-divider" role="separator">${safeEscape(dateLabel)}</div>`;
                    lastDate=dateLabel; previousUserId=null; previousWasReceived=false;
                }
                const isMine=m.userId===(currentUser?.uid||null),profileUid=String(m.userId||''),profile=profileCache[profileUid]||{name:m.userName||'مستخدم',photo:''};
                const node=buildMessageNode(doc,allDocs);
                /* Announcements are standalone cards, not chat bubbles; never attach a sender avatar/name to them. */
                if(m.messageType==='announcement'){
                    const announcementText=node.querySelector('.chat-announcement-text');
                    if(announcementText)announcementText.setAttribute('dir','auto');
                    html+=node.outerHTML;
                    previousUserId=null; previousWasReceived=false;
                    continue;
                }
                if(!isMine&&previousWasReceived&&previousUserId===profileUid)node.classList.add('chat-msg-grouped');
                if(!isMine&&(!previousWasReceived||previousUserId!==profileUid)){
                    const avatar=document.createElement('div');
                    avatar.className='chat-profile-avatar chat-profile-avatar-outside'; avatar.dataset.profileUid=profileUid;
                    avatar.innerHTML=profile.photo?`<img src="${safeEscape(profile.photo)}" alt="">`:safeEscape((profile.name||'مستخدم').slice(0,1));
                    const header=document.createElement('div'); header.className='msg-header';
                    header.innerHTML=`<span class="chat-profile-name chat-profile-name-trigger" data-profile-uid="${safeEscape(profileUid)}">${safeEscape(profile.name||m.userName||'مستخدم')}</span>${profile.isAdmin?'<span class="chat-admin-badge" aria-label="المشرف"><i class="fas fa-shield-halved"></i><span>مشرف</span></span>':''}`;
                    node.prepend(header); node.prepend(avatar);
                }
                html+=node.outerHTML;
                previousUserId=profileUid; previousWasReceived=!isMine;
            }
            container.innerHTML=html||'<p style="color:var(--text-muted);text-align:center;padding:30px;">لا توجد رسائل.</p>';
            window.__chatStage23ScheduleUnreadMarker?.();
        }
        function refreshGroupingAround(targetIds){
            const nodes=[...container.querySelectorAll('.chat-msg')];
            const idxs=[];
            targetIds.forEach(id=>{
                const i=nodes.findIndex(n=>n.dataset.messageId===String(id)); if(i>=0){idxs.push(i-1,i,i+1);}
            });
            [...new Set(idxs)].filter(i=>i>=0&&i<nodes.length).forEach(i=>{
                const node=nodes[i],mMine=node.classList.contains('sent');
                if(mMine)return;
                const prev=nodes[i-1],same=prev&&!prev.classList.contains('sent')&&prev.dataset.userId===node.dataset.userId;
                node.classList.toggle('chat-msg-grouped',!!same);
                const avatar=node.querySelector('.chat-profile-avatar-outside'),header=node.querySelector('.msg-header');
                if(same){avatar?.remove();header?.remove();}
                else if(!avatar&&!header){
                    const uid=String(node.dataset.userId||''),p=profileCache[uid]||{name:'مستخدم',photo:''};
                    const av=document.createElement('div');av.className='chat-profile-avatar chat-profile-avatar-outside';av.dataset.profileUid=uid;av.innerHTML=p.photo?`<img src="${safeEscape(p.photo)}" alt="">`:safeEscape((p.name||'مستخدم').slice(0,1));
                    const h=document.createElement('div');h.className='msg-header';h.innerHTML=`<span class="chat-profile-name chat-profile-name-trigger" data-profile-uid="${safeEscape(uid)}">${safeEscape(p.name||'مستخدم')}</span>${p.isAdmin?'<span class="chat-admin-badge" aria-label="المشرف"><i class="fas fa-shield-halved"></i><span>مشرف</span></span>':''}`;
                    node.prepend(h);node.prepend(av);
                }
            });
        }
        function replaceNode(doc,allDocsMap){
            const old=container.querySelector(`[data-message-id="${CSS.escape(String(doc.id))}"]`); if(!old)return false;
            const newNode=buildMessageNode(doc,allDocsMap);
            old.replaceWith(newNode);
            return true;
        }
        function insertNode(doc,visibleDocs,allDocsMap){
            const newNode=buildMessageNode(doc,allDocsMap);
            const ms=tsMs(doc.data()?.createdAt)||Date.now();
            const nodes=[...container.querySelectorAll('.chat-msg')];
            let before=null;
            for(const n of nodes){if(Number(n.dataset.createdAt||0)>ms){before=n;break;}}
            if(before)before.before(newNode);else{
                /* Normal chat sends are chronological: add only the new bubble. */
                const last=container.querySelector('.chat-msg:last-of-type');
                if(last)last.after(newNode);else container.appendChild(newNode);
            }
            const prev=newNode.previousElementSibling;
            if(prev?.classList.contains('chat-date-divider')||!prev){
                const dateLabel=formatDateLabel(dateFromDoc(doc));
                const previousMsg=[...container.querySelectorAll('.chat-msg')].find(n=>n===newNode)?.previousElementSibling;
                if(!previousMsg || previousMsg.classList.contains('chat-date-divider')){
                    const divider=document.createElement('div');divider.className='chat-date-divider';divider.setAttribute('role','separator');divider.textContent=dateLabel;
                    newNode.before(divider);
                }
            }
            refreshGroupingAround([doc.id]);
        }
        function removeNode(id){
            const node=container.querySelector(`[data-message-id="${CSS.escape(String(id))}"]`); if(node)node.remove();
        }
        function applySnapshotIncrementally(snapshot){
            const allDocs=snapshot.docs;
            const visibleDocs=orderedVisibleDocs(allDocs);
            const newMap=new Map(visibleDocs.map(d=>[String(d.id),d]));
            const oldMap=session.docs;
            const newIds=[...newMap.keys()].filter(id=>!oldMap.has(id));
            const changedIds=[];
            oldMap.forEach((oldDoc,id)=>{if(!newMap.has(id))removeNode(id);});
            newMap.forEach((doc,id)=>{
                const old=oldMap.get(id);
                if(!old){insertNode(doc,visibleDocs,new Map(allDocs.map(d=>[String(d.id),d])));changedIds.push(id);return;}
                if(docContentSignature(old)!==docContentSignature(doc)){
                    replaceNode(doc,new Map(allDocs.map(d=>[String(d.id),d])));changedIds.push(id);
                }else{
                    const oldMs=tsMs(old.data()?.createdAt),newMs=tsMs(doc.data()?.createdAt);
                    if(oldMs!==newMs){
                        const node=container.querySelector(`[data-message-id="${CSS.escape(String(id))}"]`);
                        if(node){
                            node.dataset.createdAt=String(newMs||0);
                            const timeEl=node.querySelector('.msg-time');
                            if(timeEl){timeEl.textContent=dateFromDoc(doc).toLocaleTimeString('ar-SA',{hour:'2-digit',minute:'2-digit'});}
                        }
                    }
                }
            });
            session.docs=newMap;session.allDocs=new Map(allDocs.map(d=>[String(d.id),d]));session.lastId=visibleDocs[visibleDocs.length-1]?.id||null;
            if(newIds.length&&!chatUserAtBottom){
                if(!chatUnreadBoundaryId)chatUnreadBoundaryId=newIds[0];
                chatUnreadLastId=newIds[newIds.length-1];
                chatUnread+=newIds.length;
            }
            if(changedIds.length)refreshGroupingAround(changedIds);
            window.__chatStage23ScheduleUnreadMarker?.();
            return changedIds;
        }

        window.__aaRefreshHiddenChat=async function(refreshCourseId){
            const sid=String(refreshCourseId||courseId||'');
            const ss=sessions.get(sid);
            if(!ss)return;
            try{
                const next=await (window.__aaLoadHiddenChatIds?.(sid)||Promise.resolve(new Set()));
                ss.hiddenIds=next instanceof Set?next:new Set(next||[]);
                ss.hiddenLoaded=true;
                if(!container||String(window.activeCourseId||courseId)!==sid)return;
                ss.docs.forEach((doc,id)=>{if(ss.hiddenIds.has(String(id)))removeNode(id);});
                ss.docs=new Map([...ss.docs].filter(([id])=>!ss.hiddenIds.has(String(id))));
                ss.lastId=[...ss.docs.keys()].at(-1)||null;
                updateScrollButton();
                window.__chatStage23ScheduleUnreadMarker?.();
            }catch(err){console.warn('hidden chat refresh',err);}
        };
        try{
            if(!session.hiddenLoaded){
                session.hiddenIds=await (window.__aaLoadHiddenChatIds?.(courseId)||Promise.resolve(new Set()));
                session.hiddenLoaded=true;
            }
            const attachSnapshot=()=>{
                let firstForSubscription=!session.initialized;
                const realUnsub=db.collection('courses').doc(courseId).collection('chat').orderBy('createdAt','asc').onSnapshot(async snapshot=>{
                    try{
                        const allDocs=snapshot.docs;
                        await ensureProfileData(allDocs);
                        if(!session.initialized){
                            if(snapshot.empty){
                                container.innerHTML='<p style="color:var(--text-muted);text-align:center;padding:30px;">لا توجد رسائل.</p>';
                                session.docs=new Map();session.allDocs=new Map();session.initialized=true;session.lastId=null;
                            }else{
                                const visibleDocs=orderedVisibleDocs(allDocs);
                                fullInitialRender(visibleDocs,new Map(allDocs.map(d=>[String(d.id),d])));
                                session.docs=new Map(visibleDocs.map(d=>[String(d.id),d]));
                                session.allDocs=new Map(allDocs.map(d=>[String(d.id),d]));
                                session.initialized=true;session.lastId=visibleDocs[visibleDocs.length-1]?.id||null;
                            }
                            window.__chatStage23SyncFromDocs?.(allDocs,courseId);
                            window.__aaStage11HandleChatDocs?.(allDocs);
                            window.__aaStage11RenderSlowDivider?.();
                            chatInitialized=true;chatLastMessageId=session.lastId;
                            requestAnimationFrame(()=>requestAnimationFrame(()=>scrollToBottom('auto')));
                        }else{
                            const wasBottom=chatUserAtBottom;
                            applySnapshotIncrementally(snapshot);
                            session.allDocs=new Map(allDocs.map(d=>[String(d.id),d]));
                            window.__aaStage11HandleChatDocs?.(allDocs);
                            window.__aaStage11RenderSlowDivider?.();
                            window.__chatStage23SyncFromDocs?.(allDocs,courseId);
                            chatLastMessageId=session.lastId;
                            if(wasBottom){requestAnimationFrame(()=>scrollToBottom('auto'));}
                        }
                        updateScrollButton();
                    }catch(err){console.error('chat incremental render',err);}
                },err=>{
                    console.error(err);
                    if(!session.initialized)container.innerHTML='<p style="color:#e74c3c;text-align:center;padding:30px;">حدث خطأ في تحميل الدردشة.</p>';
                    updateScrollButton();
                });
                const wrappedUnsub=()=>{try{realUnsub?.();}finally{session.unsubscribe=null;if(chatUnsubscribe===wrappedUnsub)chatUnsubscribe=null;}};
                session.unsubscribe=wrappedUnsub;chatUnsubscribe=wrappedUnsub;
            };
            if(session.unsubscribe){
                chatUnsubscribe=session.unsubscribe;
                chatInitialized=session.initialized;
                chatLastMessageId=session.lastId;
                return;
            }
            attachSnapshot();
        }catch(e){
            console.error(e);
            if(!session.initialized)container.innerHTML='<p style="color:#e74c3c;text-align:center;padding:30px;">خطأ في الاتصال بالدردشة.</p>';
        }
    };
    // Re-render the admin-only top-bar control whenever the auth state changes.
    const observeAuthState=()=>{ renderAdminMenu(); };
    if(typeof auth!=='undefined' && auth?.onAuthStateChanged){ auth.onAuthStateChanged(observeAuthState); }
    else if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',observeAuthState,{once:true}); else observeAuthState();
})();
