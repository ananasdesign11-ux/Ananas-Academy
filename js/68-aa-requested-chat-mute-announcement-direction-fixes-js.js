(function(){
  'use strict';

  function muteActiveNow(data){
    if(!data||data.muted!==true)return false;
    let until=0;
    try{
      if(data.until?.toMillis)until=data.until.toMillis();
      else if(data.until?.toDate)until=data.until.toDate().getTime();
      else until=Number(data.until)||0;
    }catch(_){until=0;}
    return !until || Date.now()<until;
  }

  async function readMuteState(courseId,userId){
    const snap=await db.collection('courses').doc(String(courseId)).collection('chatMutes').doc(String(userId)).get();
    return snap.exists && muteActiveNow(snap.data()||{});
  }

  function closeContextMenu(){
    document.getElementById('aaChatContextMenu')?.classList.remove('open');
    document.getElementById('aaChatContextOverlay')?.classList.remove('open');
    document.body.classList.remove('aa-chat-context-open');
  }

  async function syncMuteButtons(menu){
    if(!menu||!menu.classList.contains('open'))return;
    const buttons=[...menu.querySelectorAll('[data-admin-action="1"][data-admin-user-id]')].filter(b=>{const a=b.dataset.ctxAction;return a==='admin-mute'||a==='admin-unmute';});
    if(!buttons.length)return;
    const courseId=(typeof activeCourseId!=='undefined'&&activeCourseId)||window.activeCourseId||'';
    const byUid=new Map();
    buttons.forEach(b=>{const id=String(b.dataset.adminUserId||'');if(id)byUid.set(id,readMuteState(courseId,id));});
    try{
      const states=await Promise.all([...byUid.entries()].map(async([id,p])=>[id,await p]));
      const stateMap=new Map(states);
      buttons.forEach(b=>{
        const muted=stateMap.get(String(b.dataset.adminUserId||''))===true;
        b.dataset.ctxAction=muted?'admin-unmute':'admin-mute';
        b.innerHTML=muted
          ? '<i class="fas fa-microphone"></i><span>إلغاء كتم الطالب</span>'
          : '<i class="fas fa-microphone-slash"></i><span>كتم الطالب</span>';
      });
    }catch(err){
      console.warn('requested mute menu sync failed',err);
    }
  }

  function markMuteModal(){
    const modal=document.getElementById('aaChatAdminModal');
    if(!modal)return;
    modal.classList.toggle('aa-mute-modal',!!modal.querySelector('#aaAdminMuteDuration'));
  }

  function bindContextMenu(){
    const menu=document.getElementById('aaChatContextMenu');
    if(!menu||menu.dataset.requestedMuteBound==='1')return;
    menu.dataset.requestedMuteBound='1';
    const observer=new MutationObserver(()=>{
      if(menu.classList.contains('open'))syncMuteButtons(menu);
    });
    observer.observe(menu,{attributes:true,attributeFilter:['class']});
    if(menu.classList.contains('open'))syncMuteButtons(menu);
  }

  const bodyObserver=new MutationObserver(()=>{bindContextMenu();markMuteModal();});
  bodyObserver.observe(document.body,{childList:true,subtree:true});
  bindContextMenu();
  markMuteModal();

  /* Re-read the Firestore state on the exact mute/unmute click before allowing the older handler to run. */
  document.addEventListener('click',async function(e){
    const btn=e.target.closest?.('#aaChatContextMenu [data-admin-action="1"][data-admin-user-id][data-ctx-action]');
    if(!btn)return;
    const action=btn.dataset.ctxAction;
    if(action!=='admin-mute'&&action!=='admin-unmute')return;
    const admin=(typeof isAdmin!=='undefined'&&!!isAdmin);
    if(!admin)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const courseId=(typeof activeCourseId!=='undefined'&&activeCourseId)||window.activeCourseId||'';
    const targetUid=String(btn.dataset.adminUserId||'');
    const messageId=String(btn.dataset.adminMessageId||'');
    closeContextMenu();
    if(!courseId||!targetUid)return;
    try{
      const muted=await readMuteState(courseId,targetUid);
      if(muted){
        await db.collection('courses').doc(String(courseId)).collection('chatMutes').doc(targetUid).set({muted:false,until:null,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:currentUser?.uid||null},{merge:true});
        showCopyToast('تم إلغاء كتم الطالب');
      }else{
        window.__aaOpenChatAdminModal?.('mute',{userId:targetUid,messageId});
      }
    }catch(err){
      console.error('requested mute toggle failed',err);
      window.showCustomAlert?.('خطأ','تعذر التحقق من حالة كتم الطالب أو تحديثها.');
    }
  },true);

  /* Keep dir=auto on dynamically inserted announcement/popup text without touching unrelated page content. */
  const markAutoDirection=()=>{
    document.querySelectorAll('#courseChatPage .chat-announcement-text, #aaChatStage11AnnouncementModal .aa-stage11-announcement-text').forEach(el=>el.setAttribute('dir','auto'));
  };
  markAutoDirection();
})();
