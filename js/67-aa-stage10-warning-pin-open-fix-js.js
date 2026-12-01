(function(){
'use strict';
if(window.__aaStage10WarningPinOpenFix)return;window.__aaStage10WarningPinOpenFix=true;
const $=id=>document.getElementById(id);
const chatPage=$('courseChatPage');
let warningOpenUnsub=null;
let warningSeenSession=new Set();
let lastChatOpenToken=0;
function warningSeenKey(){return `ananas.chatWarningsSeen.${String(currentUser?.uid||'guest')}.${String(activeCourseId||'')}`;}
function loadWarningSeen(){try{const raw=JSON.parse(localStorage.getItem(warningSeenKey())||'[]');warningSeenSession=new Set(Array.isArray(raw)?raw.map(String):[]);}catch(_){warningSeenSession=new Set();}}
function saveWarningSeen(){try{localStorage.setItem(warningSeenKey(),JSON.stringify([...warningSeenSession]));}catch(_){}}

function ensureWarningModal(){
  let m=$('aaChatWarningModal');
  if(m)return m;
  m=document.createElement('div');
  m.id='aaChatWarningModal';
  m.setAttribute('aria-hidden','true');
  m.innerHTML=`<div class="aa-warning-card" role="dialog" aria-modal="true" aria-labelledby="aaWarningTitle">
    <div class="aa-warning-head"><div class="aa-warning-icon"><i class="fas fa-triangle-exclamation"></i></div><div><h3 id="aaWarningTitle" class="aa-warning-title">تحذير من المشرف</h3><div class="aa-warning-subtitle">هذا التحذير خاص بك ولا يظهر لبقية الطلاب.</div></div></div>
    <div id="aaWarningMessage" class="aa-warning-message"></div>
    <div id="aaWarningTargetWrap" class="aa-warning-target-wrap" style="display:none"><div class="aa-warning-target-label"><i class="fas fa-message"></i><span>الرسالة المرتبط بها التحذير</span></div><div id="aaWarningTarget" class="aa-warning-target"></div></div>
    <div id="aaWarningLinked" class="aa-warning-linked"><i class="fas fa-link"></i> تم ربط هذا التحذير برسالة محددة في الدردشة لتوضيح سبب التنبيه.</div>
    <div class="aa-warning-actions"><button type="button" id="aaWarningAcknowledge" class="primary">حسنًا</button><button type="button" id="aaWarningGoto">الانتقال إلى الرسالة</button></div>
  </div>`;
  document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m)closeWarning();});
  $('aaWarningAcknowledge').onclick=()=>closeWarning();
  $('aaWarningGoto').onclick=async()=>{
    const id=m.dataset.messageId;
    closeWarning();
    if(!id)return;
    let el=document.querySelector('#courseChatPage .chat-msg[data-message-id="'+CSS.escape(String(id))+'"]');
    if(!el){
      try{
        const ref=db.collection('courses').doc(String(activeCourseId)).collection('chat').doc(String(id));
        const snap=await ref.get();
        if(snap.exists && typeof window.loadChatPage==='function'){
          await window.loadChatPage(activeCourseId,{forceRefresh:true});
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          el=document.querySelector('#courseChatPage .chat-msg[data-message-id="'+CSS.escape(String(id))+'"]');
        }
      }catch(err){console.warn('warning goto message failed',err);}
    }
    if(el){
      window.__aaScrollToChatMessagePrecisely?.(id,'smooth');
      setTimeout(()=>window.__aaHighlightChatMessage?.(id),180);
    }
  };
  return m;
}
function closeWarning(){const m=$('aaChatWarningModal');if(!m)return;m.classList.remove('open');m.setAttribute('aria-hidden','true');}
async function openWarning(item){
  const m=ensureWarningModal();
  m.dataset.messageId=String(item.messageId||'');
  const msg=$('aaWarningMessage'),link=$('aaWarningLinked'),goto=$('aaWarningGoto'),targetWrap=$('aaWarningTargetWrap'),target=$('aaWarningTarget');
  if(msg)msg.textContent=String(item.text||'');
  if(link)link.innerHTML='هذا التحذير مرتبط مباشرة برسالة محددة في الدردشة.';
  if(goto)goto.style.display=item.messageId?'':'none';
  if(targetWrap)targetWrap.style.display=item.messageId?'':'none';
  if(target)target.innerHTML='<div style="color:var(--text-muted);font-size:.8rem">جاري تحميل الرسالة المرتبطة...</div>';
  m.classList.add('open');m.setAttribute('aria-hidden','false');
  if(!item.messageId||!activeCourseId)return;
  try{
    const ref=db.collection('courses').doc(String(activeCourseId)).collection('chat').doc(String(item.messageId));
    const snap=await ref.get();
    if(!snap.exists){
      if(target)target.innerHTML='<div class="aa-warning-target-text">تعذر العثور على الرسالة المرتبطة.</div>';
      return;
    }
    const d=snap.data()||{},images=Array.isArray(d.imageUrls)?d.imageUrls.filter(Boolean):(d.imageUrl?[d.imageUrl]:[]),text=String(d.message||'').trim(),caption=String(d.imageCaption||d.caption||'').trim();
    const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    let html='';
    if(text)html+=`<div class="aa-warning-target-text">${esc(text)}</div>`;
    if(images.length)html+=images.slice(0,1).map(u=>`<img src="${esc(u)}" alt="" loading="lazy">`).join('');
    if(caption)html+=`<div class="aa-warning-target-caption">${esc(caption)}</div>`;
    if(!html)html='<div class="aa-warning-target-text" style="color:var(--text-muted)">رسالة بدون نص أو صورة.</div>';
    if(target)target.innerHTML=html;
  }catch(err){
    console.warn('warning linked message load failed',err);
    if(target)target.innerHTML='<div class="aa-warning-target-text">تعذر تحميل الرسالة المرتبطة.</div>';
  }
}
function warningRef(){return activeCourseId&&currentUser?db.collection('courses').doc(String(activeCourseId)).collection('chatWarnings'):null;}
async function openPendingWarningOnChatEntry(){
  if(!currentUser||typeof isAdmin!=='undefined'&&isAdmin||!activeCourseId)return;
  const token=++lastChatOpenToken;
  loadWarningSeen();
  try{
    const ref=warningRef();if(!ref)return;
    const snap=await ref.where('userId','==',currentUser.uid).limit(30).get();
    if(token!==lastChatOpenToken||!chatPage||chatPage.offsetParent===null)return;
    const items=snap.docs.map(d=>({id:d.id,...(d.data()||{})})).sort((a,b)=>{
      const am=a.createdAt?.toMillis?a.createdAt.toMillis():Number(a.createdAt||0),bm=b.createdAt?.toMillis?b.createdAt.toMillis():Number(b.createdAt||0);return am-bm;
    });
    const pending=items.find(x=>!warningSeenSession.has(String(x.id)));
    if(pending){warningSeenSession.add(String(pending.id));saveWarningSeen();void openWarning(pending);}
  }catch(e){console.warn('chat warning modal load failed',e);}
}
function stopWarningEntryWatcher(){warningOpenUnsub?.();warningOpenUnsub=null;closeWarning();}
function refreshPinsForOpenChat(){
  try{
    if(typeof window.__aaStage10RefreshPinsInternal==='function')window.__aaStage10RefreshPinsInternal();
  }catch(e){console.warn('chat pins refresh failed',e);}
  setTimeout(()=>{try{if(typeof window.__aaStage10RefreshPinsInternal==='function')window.__aaStage10RefreshPinsInternal();if(typeof window.__aaStage10RenderPinsInternal==='function')window.__aaStage10RenderPinsInternal();}catch(e){}},180);
  setTimeout(()=>{try{if(typeof window.__aaStage10RenderPinsInternal==='function')window.__aaStage10RenderPinsInternal();}catch(e){}},700);
}
const oldSwitch=window.switchCoursePage;
if(typeof oldSwitch==='function'&&!oldSwitch.__aaStage10WarningPinOpenFixWrapped){
  const wrapped=function(page){
    const r=oldSwitch.apply(this,arguments);
    if(page==='chat'){
      refreshPinsForOpenChat();
      if(!(typeof isAdmin!=='undefined'&&!!isAdmin))setTimeout(openPendingWarningOnChatEntry,80);
    }else{
      stopWarningEntryWatcher();
    }
    return r;
  };
  wrapped.__aaStage10WarningPinOpenFixWrapped=true;
  wrapped.__original=oldSwitch;
  window.switchCoursePage=wrapped;
}
// Also hook the actual chat loader; this catches direct openings that do not pass through the visible button route.
const oldLoadChat=window.loadChatPage;
if(typeof oldLoadChat==='function'&&!oldLoadChat.__aaStage10WarningPinOpenFixWrapped){
  const wrappedLoad=async function(){
    const r=await oldLoadChat.apply(this,arguments);
    setTimeout(()=>{refreshPinsForOpenChat();if(!(typeof isAdmin!=='undefined'&&!!isAdmin))openPendingWarningOnChatEntry();},80);
    return r;
  };
  wrappedLoad.__aaStage10WarningPinOpenFixWrapped=true;
  wrappedLoad.__original=oldLoadChat;
  window.loadChatPage=wrappedLoad;
}
window.__aaStage10OpenWarning=openPendingWarningOnChatEntry;
window.__aaStage10RefreshPins=refreshPinsForOpenChat;
})();
