(function(){
'use strict';
if(window.__aaChatStage10AdminSuperpowers)return;window.__aaChatStage10AdminSuperpowers=true;
const $=id=>document.getElementById(id);
const courseRef=()=>activeCourseId?db.collection('courses').doc(String(activeCourseId)):null;
const isAdminNow=()=>typeof isAdmin!=='undefined'&&!!isAdmin;
const ts=()=>firebase.firestore.FieldValue.serverTimestamp();
function ms(v){try{if(v?.toMillis)return v.toMillis();if(v?.toDate)return v.toDate().getTime();const n=Number(v);return Number.isFinite(n)?n:0}catch(_){return 0}}

/* ---------- Pinned messages ---------- */
let pinUnsub=null,pinState={messageIds:[],index:0};
function pinDoc(){return courseRef()?.collection('settings').doc('chatPins')||null;}
async function loadPins(){
  pinUnsub?.();pinUnsub=null;const ref=pinDoc();if(!ref)return;
  pinUnsub=ref.onSnapshot(s=>{const ids=Array.isArray(s.data()?.messageIds)?s.data().messageIds.map(String):[];pinState.messageIds=ids;pinState.index=Math.min(pinState.index,Math.max(0,ids.length-1));renderPinBar();markPinnedMessages();},e=>console.warn('chat pins read failed',e));
}
function messageById(id){return document.querySelector('#courseChatPage .chat-msg[data-message-id="'+CSS.escape(String(id))+'"]');}
function messageSummary(el){return (el?.querySelector('.chat-image-caption')?.innerText?.trim()||el?.querySelector('.t')?.innerText?.trim()||'صورة').replace(/\s+/g,' ').slice(0,100)}
function renderPinBar(){
  const bar=$('aaChatPinnedBar');
  if(!bar)return;
  if(!pinState.messageIds.length){bar.classList.remove('open');bar.setAttribute('aria-hidden','true');bar.innerHTML='';return;}
  pinState.index=Math.min(pinState.index,pinState.messageIds.length-1);
  const id=pinState.messageIds[pinState.index],el=messageById(id);
  bar.classList.add('open');bar.setAttribute('aria-hidden','false');
  const summary=messageSummary(el)||'اضغط للانتقال إلى الرسالة';
  const prevDisabled=pinState.messageIds.length<2?' disabled':'';
  bar.innerHTML='<button type="button" class="aa-pin-nav" data-pin-nav="prev" aria-label="الرسالة المثبتة السابقة"'+prevDisabled+'><i class="fas fa-chevron-right"></i></button>'
    +'<div class="aa-pin-main" data-pin-goto="1"><div class="aa-pin-icon"><i class="fas fa-thumbtack"></i></div><div class="aa-pin-copy"><span class="aa-pin-title">رسالة مثبتة</span><span class="aa-pin-text">'+escapeHtml(summary)+'</span></div></div>'
    +'<span class="aa-pin-counter">'+(pinState.index+1)+' / '+pinState.messageIds.length+'</span>'
    +'<button type="button" class="aa-pin-nav" data-pin-nav="next" aria-label="الرسالة المثبتة التالية"'+prevDisabled+'><i class="fas fa-chevron-left"></i></button>';
}

function markPinnedMessages(){document.querySelectorAll('#courseChatPage .chat-msg.aa-pinned-message').forEach(el=>el.classList.remove('aa-pinned-message'));pinState.messageIds.forEach(id=>messageById(id)?.classList.add('aa-pinned-message'));}
async function savePins(ids){const ref=pinDoc();if(!ref)throw new Error('no-course');await ref.set({messageIds:[...new Set(ids.map(String))].slice(0,50),updatedAt:ts(),updatedBy:currentUser.uid},{merge:true});}
async function togglePin(id){if(!isAdminNow()||!id)return;const next=pinState.messageIds.includes(String(id))?pinState.messageIds.filter(x=>x!==String(id)):[...pinState.messageIds,String(id)];await savePins(next);showCopyToast(next.includes(String(id))?'تم تثبيت الرسالة':'تم إلغاء تثبيت الرسالة');}
window.__aaChatStage10TogglePin=togglePin;
window.__aaChatStage10IsPinned=id=>pinState.messageIds.includes(String(id||''));
window.__aaStage10RefreshPinsInternal=loadPins;
window.__aaStage10RenderPinsInternal=renderPinBar;

const pinDomObserver=new MutationObserver(()=>{if(pinState.messageIds.length)renderPinBar();});
const pinDomTarget=$('chatPageMessagesList');if(pinDomTarget)pinDomObserver.observe(pinDomTarget,{childList:true,subtree:true});

/* ---------- Mute state ---------- */
let muteUnsub=null,currentMute=null,muteStateReady=true;
function muteDoc(uid){return courseRef()?.collection('chatMutes').doc(String(uid))||null;}
function muteActive(d){const until=ms(d?.until);return !!d?.muted&&(!until||Date.now()<until)}
function applyMuteUI(){
  const student=!isAdminNow()&&!!currentUser&&!!activeCourseId;
  const active=student && (!muteStateReady || muteActive(currentMute||{}));
  const ids=['fullChatPageInput','fullChatInput','fullChatPageSendBtn','fullSendChatBtn','fullChatPageFileInput','fullChatFileInput','chatEmojiBtnPage'];
  ids.forEach(id=>{const el=$(id);if(el){el.disabled=active;el.setAttribute('aria-disabled',active?'true':'false');}});
  const input=$('fullChatPageInput');
  if(input){input.readOnly=active;input.tabIndex=active?-1:0;input.placeholder=active?(muteStateReady?'تم كتمك من الكتابة في الدردشة':'جارٍ التحقق من حالة الكتم...'):'اكتب رسالتك هنا...';}
  const shell=$('courseChatPage')?.querySelector('.chat-composer-shell');
  if(shell){
    shell.classList.toggle('aa-chat-muted-composer',active);
    shell.setAttribute('aria-disabled',active?'true':'false');
    shell.dataset.muted=active?'1':'0';
    let b=$('aaChatMuteBanner');
    if(!b){b=document.createElement('div');b.id='aaChatMuteBanner';shell.parentElement?.insertBefore(b,shell);}
    b.textContent=currentMute?.reason?`تم كتمك من الدردشة: ${currentMute.reason}`:'تم كتمك من الكتابة في الدردشة.';
    b.classList.toggle('open',student&&muteActive(currentMute||{}));
  }
}
function loadMute(){
  muteUnsub?.();muteUnsub=null;currentMute=null;
  if(isAdminNow()||!currentUser||!activeCourseId){muteStateReady=true;applyMuteUI();return;}
  muteStateReady=false;applyMuteUI();
  const ref=muteDoc(currentUser.uid);
  if(!ref){muteStateReady=true;applyMuteUI();return;}
  muteUnsub=ref.onSnapshot(s=>{
    currentMute=s.exists?s.data():null;
    muteStateReady=true;
    applyMuteUI();
    if(muteActive(currentMute||{})&&ms(currentMute.until)){setTimeout(()=>applyMuteUI(),Math.max(0,ms(currentMute.until)-Date.now()+50));}
  },()=>{muteStateReady=true;applyMuteUI();});
}
async function assertNotMuted(){
  if(isAdminNow())return true;
  if(muteActive(currentMute||{})){showCustomAlert('الدردشة مكتومة',currentMute.reason?'لا يمكنك الكتابة حالياً. السبب: '+currentMute.reason:'لا يمكنك الكتابة في الدردشة حالياً.');return false;}
  return true;
}

/* Hard interaction guard: a muted student cannot focus, type, open attachments, use emoji, or send. */
document.addEventListener('focusin',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
  e.target?.blur?.();
},{capture:true});
document.addEventListener('compositionstart',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
},{capture:true});
document.addEventListener('beforeinput',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
},{capture:true});
document.addEventListener('keydown',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
},{capture:true});
document.addEventListener('paste',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
},{capture:true});
document.addEventListener('drop',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
},{capture:true});
document.addEventListener('pointerdown',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
},{capture:true});
document.addEventListener('click',e=>{
  const shell=e.target?.closest?.('#courseChatPage .chat-composer-shell');
  if(!shell||shell.dataset.muted!=='1'||isAdminNow())return;
  e.preventDefault();e.stopImmediatePropagation();
},{capture:true});
async function loadAdminTargetPreview(modal,payload,type){
  const body=$('aaChatAdminModalBody');
  if(!body||!payload?.userId)return;
  const safe=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));
  try{
    const userSnap=await db.collection('users').doc(String(payload.userId)).get();
    const u=userSnap.exists?(userSnap.data()||{}):{};
    const name=u.displayName||u.name||'طالب';
    const photo=u.photoURL||u.photoUrl||u.photo||'';
    const avatar=photo?`<img src="${safe(photo)}" alt="" style="width:46px;height:46px;border-radius:14px;object-fit:cover;display:block">`:`<span style="width:46px;height:46px;border-radius:14px;background:var(--accent-gradient);color:#fff;display:grid;place-items:center;font-weight:900;font-size:1.05rem">${safe(name.slice(0,1))}</span>`;
    let preview=`<div class="aa-admin-target" style="display:flex;align-items:center;gap:11px;padding:11px 12px;border:1px solid var(--border);border-radius:15px;background:var(--bg-secondary);margin-bottom:12px">${avatar}<div style="min-width:0"><strong style="display:block;font-size:.9rem">${safe(name)}</strong><span style="display:block;margin-top:2px;color:var(--text-muted);font-size:.74rem">الطالب المستهدف</span></div></div>`;
    if(type==='warning'&&payload.messageId){
      const msgSnap=await db.collection('courses').doc(String(activeCourseId)).collection('chat').doc(String(payload.messageId)).get();
      if(msgSnap.exists){
        const d=msgSnap.data()||{},images=Array.isArray(d.imageUrls)?d.imageUrls.filter(Boolean):(d.imageUrl?[d.imageUrl]:[]),text=String(d.message||'').trim(),caption=String(d.imageCaption||d.caption||'').trim();
        let msg='';
        if(text)msg+=`<div style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.75">${safe(text)}</div>`;
        if(images.length)msg+=`<img src="${safe(images[0])}" alt="" style="display:block;width:100%;max-height:190px;object-fit:cover;border-radius:12px;margin-top:8px">`;
        if(caption)msg+=`<div style="margin-top:7px;color:var(--text-muted);font-size:.77rem;line-height:1.6">${safe(caption)}</div>`;
        if(!msg)msg='<span style="color:var(--text-muted)">رسالة بدون نص أو صورة.</span>';
        preview+=`<div style="padding:11px 12px;border:1px solid rgba(108,92,231,.22);border-radius:15px;background:var(--bg-secondary);margin-bottom:10px"><div style="font-size:.73rem;font-weight:900;color:var(--accent1);margin-bottom:7px"><i class="fas fa-message"></i> الرسالة التي سيُرسل بسببها التحذير</div>${msg}</div>`;
      }
    }
    const marker=body.querySelector('[data-admin-target-preview]');
    if(marker)marker.innerHTML=preview;
  }catch(e){console.warn('admin target preview failed',e);}
}

function openAdminModal(type,payload){
  let modal=$('aaChatAdminModal');if(!modal){modal=document.createElement('div');modal.id='aaChatAdminModal';modal.innerHTML='<div class="aa-admin-modal-card"><h3 id="aaChatAdminModalTitle"></h3><div id="aaChatAdminModalBody"></div><div class="aa-admin-actions"><button type="button" id="aaChatAdminCancel">إلغاء</button><button type="button" id="aaChatAdminSave" class="primary">حفظ</button></div></div>';document.body.appendChild(modal);modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open')});$('aaChatAdminCancel').onclick=()=>modal.classList.remove('open');}
  const title=$('aaChatAdminModalTitle'),body=$('aaChatAdminModalBody');
  if(type==='mute'){
    title.innerHTML='<div style="display:flex;align-items:center;gap:10px"><span style="width:42px;height:42px;border-radius:13px;background:rgba(108,92,231,.10);color:var(--accent1);display:grid;place-items:center"><i class="fas fa-microphone-slash"></i></span><span><strong style="display:block">كتم الطالب</strong><small style="display:block;margin-top:3px;color:var(--text-muted);font-weight:600">منع الطالب من الكتابة في هذه الدردشة</small></span></div>';body.innerHTML='<div data-admin-target-preview></div><div class="aa-admin-field"><label>مدة الكتم</label><div class="aa-mute-duration-grid" id="aaAdminMuteDuration"><button type="button" class="aa-mute-duration-choice active" data-mute-duration="1h">ساعة واحدة</button><button type="button" class="aa-mute-duration-choice" data-mute-duration="1d">يوم واحد</button><button type="button" class="aa-mute-duration-choice" data-mute-duration="3d">3 أيام</button><button type="button" class="aa-mute-duration-choice" data-mute-duration="7d">7 أيام</button><button type="button" class="aa-mute-duration-choice" data-mute-duration="30d">30 يومًا</button><button type="button" class="aa-mute-duration-choice" data-mute-duration="custom">وقت مخصص</button><button type="button" class="aa-mute-duration-choice" data-mute-duration="manual">حتى إلغاء الكتم</button></div></div><div class="aa-admin-field" id="aaAdminMuteCustomWrap" style="display:none"><label>تاريخ ووقت انتهاء الكتم</label><input id="aaAdminMuteCustom" type="datetime-local"><small>سيُرفع الكتم تلقائيًا عند هذا الوقت.</small></div><label class="aa-admin-field"><span>سبب الكتم <small>(اختياري)</small></span><textarea id="aaAdminMuteReason" placeholder="يمكنك كتابة سبب الكتم أو ترك الحقل فارغًا"></textarea></label><div style="padding:11px 13px;border-radius:14px;background:rgba(108,92,231,.07);border:1px solid rgba(108,92,231,.14);color:var(--text-muted);font-size:.8rem"><i class="fas fa-circle-info" style="color:var(--accent1)"></i> سيتم منع الطالب من الكتابة وإرسال الصور والإيموجي طوال مدة الكتم.</div>';let muteMode='1h';const choices=[...modal.querySelectorAll('[data-mute-duration]')];choices.forEach(c=>c.addEventListener('click',()=>{choices.forEach(x=>x.classList.remove('active'));c.classList.add('active');muteMode=c.dataset.muteDuration;$('aaAdminMuteCustomWrap').style.display=muteMode==='custom'?'grid':'none';}));$('aaChatAdminSave').onclick=async()=>{const d=muteMode;let until=null;if(d==='custom'){const v=$('aaAdminMuteCustom').value;if(!v)return showCustomAlert('تنبيه','حدد تاريخ ووقت انتهاء الكتم.');until=new Date(v).getTime();}else if(d!=='manual'){const hrs=({'1h':1,'1d':24,'3d':72,'7d':168,'30d':720})[d];until=Date.now()+hrs*3600000;}if(until&&until<=Date.now())return showCustomAlert('تنبيه','وقت انتهاء الكتم يجب أن يكون في المستقبل.');try{await muteDoc(payload.userId).set({muted:true,until,reason:($('aaAdminMuteReason').value||'').trim(),mutedBy:currentUser.uid,mutedAt:ts()},{merge:true});modal.classList.remove('open');showCopyToast('تم كتم الطالب');}catch(e){console.error(e);showCustomAlert('خطأ','تعذر حفظ كتم الطالب.');}};
  }else if(type==='warning'){
    title.textContent='إرسال تحذير مخفي';body.innerHTML='<div data-admin-target-preview></div><div class="aa-admin-field"><label>التحذير</label><textarea id="aaAdminWarningText" placeholder="اكتب رسالة التحذير التي ستظهر لهذا الطالب فقط..."></textarea></div>'; $('aaChatAdminSave').onclick=async()=>{const text=($('aaAdminWarningText').value||'').trim();if(!text)return showCustomAlert('تنبيه','اكتب نص التحذير.');try{await courseRef().collection('chatWarnings').add({userId:payload.userId,messageId:payload.messageId,text,createdAt:ts(),createdBy:currentUser.uid});modal.classList.remove('open');showCopyToast('تم إرسال التحذير للطالب فقط');}catch(e){console.error(e);showCustomAlert('خطأ','تعذر إرسال التحذير.');}};
  }
  modal.classList.add('open');
  if(type==='mute'||type==='warning')void loadAdminTargetPreview(modal,payload,type);
}

window.__aaOpenChatAdminModal=openAdminModal;

/* ---------- Student warning inbox ---------- */
let warningUnsub=null;
function loadWarnings(){warningUnsub?.();warningUnsub=null;if(!currentUser||isAdminNow()||!activeCourseId)return;try{warningUnsub=courseRef().collection('chatWarnings').where('userId','==',currentUser.uid).limit(20).onSnapshot(s=>renderWarnings(s.docs.map(d=>({id:d.id,...(d.data()||{})}))),e=>{console.warn('warning load failed',e);warningUnsub=null})}catch(e){console.warn('warning listener failed',e)}}
function renderWarnings(items){let old=$('aaChatWarningStack');if(!old){old=document.createElement('div');old.id='aaChatWarningStack';Object.assign(old.style,{position:'fixed',left:'12px',right:'12px',bottom:'calc(76px + env(safe-area-inset-bottom))',zIndex:'2147483604',display:'grid',gap:'8px',pointerEvents:'none'});document.body.appendChild(old)}old.innerHTML=items.map(w=>{const el=messageById(w.messageId);return '<div style="pointer-events:auto;background:var(--bg-card);border:1px solid rgba(231,76,60,.35);border-radius:15px;padding:10px 12px;box-shadow:0 18px 50px rgba(0,0,0,.25);"><strong style="display:block;color:#e74c3c;font-size:.8rem">تنبيه خاص</strong><div style="margin-top:4px;font-size:.8rem;line-height:1.6">'+escapeHtml(w.text||'')+'</div>'+(el?'<button type="button" data-warning-goto="'+escapeHtml(w.messageId)+'" style="margin-top:8px;border:0;background:transparent;color:var(--accent1);font:inherit;font-weight:800;cursor:pointer">الانتقال للرسالة المخالفة</button>':'')+'</div>'}).join('');}

document.addEventListener('click',e=>{const b=e.target.closest?.('[data-warning-goto]');if(!b)return;const el=messageById(b.getAttribute('data-warning-goto'));if(el){window.__aaHighlightChatMessage?.(b.getAttribute('data-warning-goto'));}},true);

async function permanentlyDeleteChatMessage(courseId,msgId){
  if(!isAdminNow()||!courseId||!msgId)return false;
  const ref=db.collection('courses').doc(String(courseId)).collection('chat').doc(String(msgId));
  try{
    await ref.delete();
    const node=document.querySelector(`#courseChatPage .chat-msg[data-message-id="${CSS.escape(String(msgId))}"]`);
    if(node)node.remove();
    if(pinState.messageIds.includes(String(msgId))){
      pinState.messageIds=pinState.messageIds.filter(x=>x!==String(msgId));
      pinState.index=Math.min(pinState.index,Math.max(0,pinState.messageIds.length-1));
      renderPinBar();
    }
    showCopyToast('تم حذف الرسالة نهائيًا');
    return true;
  }catch(e){console.error(e);showCustomAlert('خطأ','تعذر حذف الرسالة نهائيًا.');return false;}
}
window.__aaChatStage10PermanentDelete=permanentlyDeleteChatMessage;

/* ---------- Pin navigation ---------- */
document.addEventListener('click',e=>{
  const bar=e.target.closest?.('#aaChatPinnedBar');if(!bar||!pinState.messageIds.length)return;
  const nav=e.target.closest?.('[data-pin-nav]');
  if(nav){e.preventDefault();e.stopImmediatePropagation();if(pinState.messageIds.length<2)return;const dir=nav.dataset.pinNav==='prev'?-1:1;pinState.index=(pinState.index+dir+pinState.messageIds.length)%pinState.messageIds.length;renderPinBar();return;}
  const main=e.target.closest?.('[data-pin-goto]');if(!main)return;e.preventDefault();e.stopImmediatePropagation();
  const id=pinState.messageIds[pinState.index],el=messageById(id);if(el){window.__aaHighlightChatMessage?.(id);setTimeout(()=>{if(pinState.messageIds.length>1){pinState.index=(pinState.index+1)%pinState.messageIds.length;renderPinBar();}},1700);}
},true);

/* ---------- Guard both chat send paths ---------- */
const wrapSend=name=>{const original=window[name];if(typeof original!=='function'||original.__aaStage10MuteWrapped)return;const wrapped=async function(){if(!(await assertNotMuted()))return;return original.apply(this,arguments)};wrapped.__aaStage10MuteWrapped=true;wrapped.__original=original;window[name]=wrapped;};
setTimeout(()=>{wrapSend('sendFullPageChatMessage');wrapSend('sendImages');},0);

/* ---------- Lifecycle ---------- */
let lastCourse=null,lastUser=null;
function sync(){const cid=String(activeCourseId||''),uid=String(currentUser?.uid||'');if(cid===lastCourse&&uid===lastUser)return;lastCourse=cid;lastUser=uid;loadPins();loadMute();loadWarnings();renderPinBar();}
new MutationObserver(()=>sync()).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style']});
const oldSwitch=window.switchCoursePage;if(typeof oldSwitch==='function'&&!oldSwitch.__aaStage10Wrapped){const wrapped=function(page){const r=oldSwitch.apply(this,arguments);if(page==='chat')setTimeout(sync,0);else if(page!=='chat'){pinUnsub?.();pinUnsub=null;muteUnsub?.();muteUnsub=null;warningUnsub?.();warningUnsub=null;}return r};wrapped.__aaStage10Wrapped=true;wrapped.__original=oldSwitch;window.switchCoursePage=wrapped;}
sync();
})();
