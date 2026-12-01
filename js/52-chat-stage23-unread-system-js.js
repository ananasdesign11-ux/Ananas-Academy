(function(){
  'use strict';
  if(window.__chatStage23UnreadSystemInstalled)return;
  window.__chatStage23UnreadSystemInstalled=true;

  const chatList=document.getElementById('chatPageMessagesList');
  const chatPage=document.getElementById('courseChatPage');
  const scrollBtn=document.getElementById('chatScrollBottomBtn');
  const unreadBadge=document.getElementById('chatUnreadCount');
  const dashboard=document.getElementById('courseDashboard');
  if(!chatList||!chatPage)return;

  let watchUnsub=null;
  let watchedCourseId=null;
  let unreadFirstId=null;
  let unreadLastId=null;
  let unreadCount=0;
  let readTimer=null;
  let viewportRaf=0;
  let lastStateSignature='';

  function uid(){return currentUser?.uid||'guest';}
  function stateKey(courseId){return `ananas.chat.read.${uid()}.${courseId}`;}
  function readState(courseId){
    try{const raw=localStorage.getItem(stateKey(courseId));return raw?Number(raw)||0:0;}catch(_){return 0;}
  }
  function saveRead(courseId,ms){
    if(!courseId||!Number.isFinite(ms)||ms<=0)return;
    try{localStorage.setItem(stateKey(courseId),String(Math.floor(ms)));}catch(_){}
  }
  function tsMs(v){
    if(v?.toMillis)return v.toMillis();
    if(v?.toDate){const d=v.toDate();return Number.isFinite(d.getTime())?d.getTime():0;}
    if(v?.seconds)return Number(v.seconds)*1000+Math.floor(Number(v.nanoseconds||0)/1e6);
    if(v instanceof Date)return v.getTime();
    const n=Number(v);return Number.isFinite(n)?n:0;
  }
  function currentOpenChat(){return chatPage.classList.contains('active')||getComputedStyle(chatPage).display!=='none';}
  function formatCount(n){return n>99?'99+':String(Math.max(0,n));}

  function clearReadTimer(){if(readTimer){clearTimeout(readTimer);readTimer=null;}}
  function removeDivider(){chatList.querySelector('.chat-unread-divider')?.remove();}
  function renderBadges(){
    if(unreadBadge){unreadBadge.hidden=unreadCount<=0;unreadBadge.textContent=formatCount(unreadCount);}
    renderDashboardBadge(unreadCount);
  }
  function clearState(){
    clearReadTimer();
    unreadFirstId=null;unreadLastId=null;unreadCount=0;lastStateSignature='';
    removeDivider();renderBadges();
  }

  window.__aaResetChatForAccount=function(){
    stopWatcher();
    try{window.__chatUnreadMarkerRaf&&cancelAnimationFrame(window.__chatUnreadMarkerRaf);}catch(_){}
    clearState();
    chatList.querySelectorAll('.chat-msg').forEach(n=>n.remove());
    try{window.__aaChatSessions?.clear();}catch(_){}
  };

  function dashboardChatButton(){
    if(!dashboard)return null;
    const btn=dashboard.querySelector('button.dashboard-btn[onclick*="chat"]');
    if(btn)btn.dataset.chatEntry='1';
    return btn;
  }
  function renderDashboardBadge(count){
    const btn=dashboardChatButton();
    if(!btn)return;
    let badge=btn.querySelector('.chat-dashboard-unread-badge');
    if(count>0){
      if(!badge){badge=document.createElement('span');badge.className='chat-dashboard-unread-badge';badge.setAttribute('aria-label','رسائل جديدة');btn.appendChild(badge);}
      badge.textContent=formatCount(count);badge.hidden=false;
    }else if(badge)badge.remove();
  }

  function setUnreadState(count,firstId,lastId){
    const nextCount=Math.max(0,Number(count)||0);
    const nextFirst=firstId||null;
    const nextLast=lastId||nextFirst;
    const changed=`${nextCount}|${nextFirst||''}|${nextLast||''}`!==lastStateSignature;
    unreadCount=nextCount;unreadFirstId=nextFirst;unreadLastId=nextLast;
    if(changed)clearReadTimer();
    lastStateSignature=`${unreadCount}|${unreadFirstId||''}|${unreadLastId||''}`;
    if(!unreadCount){removeDivider();}
    renderBadges();
  }

  function stopWatcher(){
    if(watchUnsub){try{watchUnsub();}catch(_){}watchUnsub=null;}
    watchedCourseId=null;
  }

  async function ensureBaseline(courseId){
    const saved=readState(courseId);
    if(saved>0)return saved;
    try{
      const snap=await db.collection('courses').doc(courseId).collection('chat').orderBy('createdAt','desc').limit(1).get();
      const ms=tsMs(snap.docs[0]?.data()?.createdAt)||Date.now();saveRead(courseId,ms);return ms;
    }catch(_){const now=Date.now();saveRead(courseId,now);return now;}
  }

  async function markReadToLatest(courseId){
    if(!courseId)return;
    try{
      const snap=await db.collection('courses').doc(courseId).collection('chat').orderBy('createdAt','desc').limit(1).get();
      const ms=tsMs(snap.docs[0]?.data()?.createdAt)||Date.now();
      saveRead(courseId,ms);
    }catch(_){}
    clearState();
  }

  function placeDividerAndReveal(){
    if(!currentOpenChat()||!unreadFirstId||unreadCount<=0)return;
    const target=chatList.querySelector(`.chat-msg[data-message-id="${CSS.escape(String(unreadFirstId))}"]`);
    if(!target)return;
    let divider=chatList.querySelector('.chat-unread-divider');
    if(!divider){
      divider=document.createElement('div');divider.className='chat-unread-divider';divider.setAttribute('role','separator');
      divider.innerHTML='<span>رسائل غير مقروءة</span>';target.before(divider);
    }else if(divider.nextElementSibling!==target){target.before(divider);}

    /* Put the divider at the top of the visible message area. With one/two messages it naturally leaves them all visible. */
    const desired=Math.max(0,target.offsetTop-divider.offsetHeight-10);
    if(Math.abs(chatList.scrollTop-desired)>2){chatList.scrollTop=desired;}
  }

  function isLastUnreadVisible(){
    if(!unreadLastId||unreadCount<=0)return false;
    const target=chatList.querySelector(`.chat-msg[data-message-id="${CSS.escape(String(unreadLastId))}"]`);
    if(!target)return false;
    const listRect=chatList.getBoundingClientRect();
    const rect=target.getBoundingClientRect();
    const visible=Math.min(rect.bottom,listRect.bottom)-Math.max(rect.top,listRect.top);
    return visible>=Math.min(rect.height*.78,listRect.height*.30) && rect.bottom<=listRect.bottom+6;
  }

  function scheduleReadAfterTwoSeconds(){
    if(!currentOpenChat()||!unreadCount||!unreadLastId||readTimer)return;
    if(!isLastUnreadVisible())return;
    const expectedLast=String(unreadLastId);
    readTimer=setTimeout(async()=>{
      readTimer=null;
      if(!currentOpenChat()||!unreadCount||String(unreadLastId)!==expectedLast)return;
      await markReadToLatest(activeCourseId);
    },2000);
  }

  window.__chatStage23ClearUnreadTimer=clearReadTimer;
  window.__chatStage23HasUnread=()=>unreadCount>0;
  window.__chatStage23SyncFromDocs=function(docs,courseId){
    if(!courseId||!Array.isArray(docs))return;
    const baseline=readState(courseId);
    if(!baseline){setUnreadState(0,null,null);return;}
    const me=String(currentUser?.uid||'guest');
    const incoming=docs.map(doc=>({doc,ms:tsMs(doc.data()?.createdAt)}))
      .filter(x=>x.ms>baseline&&String(x.doc.data()?.userId||'')!==me)
      .sort((a,b)=>a.ms-b.ms);
    setUnreadState(incoming.length,incoming[0]?.doc?.id||null,incoming[incoming.length-1]?.doc?.id||null);
    if(currentOpenChat()&&incoming.length)window.__chatStage23ScheduleUnreadMarker?.();
  };

  function startWatcher(courseId){
    if(!courseId||currentOpenChat()||watchedCourseId===courseId)return;
    stopWatcher();watchedCourseId=courseId;
    (async()=>{
      const baseline=await ensureBaseline(courseId);
      if(watchedCourseId!==courseId)return;
      try{
        watchUnsub=db.collection('courses').doc(courseId).collection('chat')
          .where('createdAt','>',firebase.firestore.Timestamp.fromMillis(baseline))
          .orderBy('createdAt','asc')
          .onSnapshot(snap=>{
            if(watchedCourseId!==courseId)return;
            const docs=snap.docs.filter(doc=>String(doc.data()?.userId||'')!==String(uid()));
            setUnreadState(docs.length,docs[0]?.id||null,docs[docs.length-1]?.id||null);
          },()=>setUnreadState(0,null,null));
      }catch(_){setUnreadState(0,null,null);}
    })();
  }

  window.__chatStage23ForceUnreadView=function(){
    if(scrollBtn&&unreadCount>0)scrollBtn.classList.add('visible');
    renderBadges();
  };
  window.__chatStage23HandleScroll=function(){
    if(!currentOpenChat())return;
    if(viewportRaf)return;
    viewportRaf=requestAnimationFrame(()=>{
      viewportRaf=0;
      if(!unreadCount){return;}
      scheduleReadAfterTwoSeconds();
    });
  };
  window.__chatStage23ScheduleUnreadMarker=function(){
    if(!currentOpenChat()||!unreadFirstId||unreadCount<=0)return;
    cancelAnimationFrame(window.__chatUnreadMarkerRaf||0);
    window.__chatUnreadMarkerRaf=requestAnimationFrame(()=>{
      const hadDivider=!!chatList.querySelector('.chat-unread-divider');
      placeDividerAndReveal();
      /* Only the first appearance positions the viewport. Later messages must never pull the user away. */
      if(hadDivider){
        const marker=chatList.querySelector('.chat-unread-divider');
        const target=unreadFirstId&&chatList.querySelector(`[data-message-id="${CSS.escape(String(unreadFirstId))}"]`);
        if(marker&&target&&marker.nextElementSibling!==target)target.before(marker);
      }
      scheduleReadAfterTwoSeconds();
    });
  };

  const oldSwitch=window.switchCoursePage;
  if(typeof oldSwitch==='function'&&!oldSwitch.__chatStage23Wrapped){
    const wrapped=function(page){
      const result=oldSwitch.apply(this,arguments);
      setTimeout(()=>{
        if(page==='chat'){
          stopWatcher();
          if(unreadCount>0)window.__chatStage23ScheduleUnreadMarker?.();
        }else if(activeCourseId){startWatcher(activeCourseId);}
      },60);
      return result;
    };
    wrapped.__chatStage23Wrapped=true;wrapped.__original=oldSwitch;window.switchCoursePage=wrapped;
  }

  const oldOpenCourse=window.openCourseContent;
  if(typeof oldOpenCourse==='function'&&!oldOpenCourse.__chatStage23Wrapped){
    const wrapped=async function(courseId){
      const result=await oldOpenCourse.apply(this,arguments);
      setTimeout(()=>startWatcher(courseId),80);
      return result;
    };
    wrapped.__chatStage23Wrapped=true;wrapped.__original=oldOpenCourse;window.openCourseContent=wrapped;
  }

  document.getElementById('backToCoursesBtn')?.addEventListener('click',()=>stopWatcher(),true);

  /* Lightweight reconciliation only when the active course changes; it never touches scroll position. */
  let lastCourse=null;
  let courseCheckTimer=null;
  function reconcileCourse(){
    const cid=activeCourseId||null;
    if(cid!==lastCourse){
      lastCourse=cid;
      if(!cid)stopWatcher();
      else if(!currentOpenChat())startWatcher(cid);
      renderDashboardBadge(unreadCount);
    }
    courseCheckTimer=setTimeout(reconcileCourse,1200);
  }
  reconcileCourse();

  renderDashboardBadge(unreadCount);
})();
