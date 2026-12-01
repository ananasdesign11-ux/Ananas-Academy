(function(){
'use strict';
if(window.__aaChatStage11Installed)return;window.__aaChatStage11Installed=true;
const $=id=>document.getElementById(id);
const courseRef=()=>activeCourseId?db.collection('courses').doc(String(activeCourseId)):null;
const settingRef=()=>courseRef()?.collection('settings').doc('chatStage11')||null;
const slowUserRef=()=>activeCourseId&&currentUser?.uid?db.collection('courses').doc(String(activeCourseId)).collection('chatSlowModeUsers').doc(String(currentUser.uid)):null;
const ts=()=>firebase.firestore.FieldValue.serverTimestamp();
let slowCfg={enabled:false,seconds:0};
let slowUntil=0,slowTimer=0,slowUnsub=null;
function ensureModal(){
  let m=$('aaChatStage11Modal');if(m)return m;
  m=document.createElement('div');m.id='aaChatStage11Modal';
  m.innerHTML='<button type="button" class="aa-stage11-close" id="aaStage11Close" aria-label="إغلاق"><i class="fas fa-xmark"></i></button><div class="aa-stage11-card"><div class="aa-stage11-head"><span class="aa-stage11-head-icon"><i id="aaStage11Icon" class="fas fa-bullhorn"></i></span><div><h3 id="aaStage11Title"></h3><p id="aaStage11Desc"></p></div></div><div id="aaStage11Body"></div><div class="aa-stage11-actions"><button type="button" id="aaStage11Cancel">إلغاء</button><button type="button" class="primary" id="aaStage11Save">حفظ</button></div></div>';
  document.body.appendChild(m);
  const close=()=>m.classList.remove('open');$('aaStage11Close').onclick=close;$('aaStage11Cancel').onclick=close;
  return m;
}
window.__aaOpenChatStage11Modal=function(type){
  if(typeof isAdmin==='undefined'||!isAdmin||!activeCourseId)return;
  const m=ensureModal(),title=$('aaStage11Title'),desc=$('aaStage11Desc'),body=$('aaStage11Body'),icon=$('aaStage11Icon');
  if(type==='announcement'||type==='announcement-edit'){
    const editing=type==='announcement-edit';
    icon.className='fas fa-bullhorn';title.textContent=editing?'تعديل التعميم':'رسالة إعلان';desc.textContent=editing?'عدّل نص التعميم ثم احفظ التغيير.':'اكتب التعميم الذي سيظهر لجميع المشاركين داخل الدردشة.';
    const opts=arguments[1]||{};
    body.innerHTML='<div class="aa-stage11-field"><label>نص التعميم</label><textarea id="aaStage11AnnouncementText" placeholder="اكتب التعميم الذي تريد إيصاله للطلاب..."></textarea></div><div class="aa-stage11-note"><i class="fas fa-circle-info" style="color:var(--accent1)"></i> يظهر التعميم داخل المحادثة كفاصل إداري مستقل، ويصل للطالب في واجهة واضحة عند دخوله الدردشة أو عند نشره أثناء وجوده فيها.</div>';
    $('aaStage11AnnouncementText').value=String(opts.text||'');
    $('aaStage11Save').textContent=editing?'حفظ التعديل':'نشر التعميم';
    $('aaStage11Save').onclick=async()=>{const text=($('aaStage11AnnouncementText').value||'').trim();if(!text)return showCustomAlert('تنبيه','اكتب نص التعميم.');try{if(editing){await courseRef().collection('chat').doc(String(opts.id||'')).update({message:text,text,edited:true,editedAt:firebase.firestore.FieldValue.serverTimestamp()});}else{await courseRef().collection('chat').add({messageType:'announcement',message:text,text,createdAt:ts(),userId:currentUser.uid,userName:currentUser.displayName||'المشرف',createdBy:currentUser.uid});}m.classList.remove('open');showCopyToast(editing?'تم تعديل التعميم':'تم نشر التعميم');}catch(e){console.error(e);showCustomAlert('خطأ',editing?'تعذر تعديل التعميم.':'تعذر نشر التعميم.')}};
  }else{
    icon.className='fas fa-hourglass-half';title.textContent='إعدادات الوضع البطيء';desc.textContent='حدد المدة بين رسائل كل طالب. لكل حساب عداد مستقل.';
    const options=[['5','5 ثوانٍ'],['10','10 ثوانٍ'],['15','15 ثانية'],['30','30 ثانية'],['60','دقيقة واحدة'],['120','دقيقتان'],['300','5 دقائق']];
    body.innerHTML='<div class="aa-stage11-field"><label>مدة الانتظار بين الرسائل</label><select id="aaStage11SlowSeconds">'+options.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')+'</select></div><div class="aa-stage11-note"><i class="fas fa-user-clock" style="color:var(--accent1)"></i> بعد إرسال الطالب تبدأ مهلة خاصة بحسابه فقط. المشرف لا يخضع للوضع البطيء، ويمكن إلغاؤه مباشرة من نفس زر الثلاث نقاط.</div>';
    $('aaStage11SlowSeconds').value=String(options.some(([v])=>Number(v)===Number(slowCfg.seconds))?slowCfg.seconds:options[0][0]);
    $('aaStage11Save').textContent='تفعيل الوضع البطيء';
    $('aaStage11Save').onclick=async()=>{const sec=Math.max(5,Number($('aaStage11SlowSeconds').value)||5);if(await window.__aaChatStage11SetSlowMode?.(true,sec))m.classList.remove('open');};
  }
  m.classList.add('open');
};
function slowEnabled(){return !!slowCfg.enabled&&Number(slowCfg.seconds||0)>0;}
window.__aaChatStage11SlowEnabled=slowEnabled;
window.__aaChatStage11SyncAdminMenu=function(){
  const b=$('chatSlowModeBtn');if(!b)return;
  const on=slowEnabled();
  b.innerHTML=on?'<i class="fas fa-circle-xmark" aria-hidden="true"></i><span>إلغاء الوضع البطيء</span>':'<i class="fas fa-hourglass-half" aria-hidden="true"></i><span>الوضع البطيء</span>';
  b.setAttribute('aria-label',on?'إلغاء الوضع البطيء':'الوضع البطيء');
};
function slowDividerEvents(){
  const raw=slowCfg?.dividerEvents;
  return Array.isArray(raw)
    ? raw.filter(x=>x&&typeof x==='object')
        .map(x=>({id:String(x.id||''),anchorId:String(x.anchorId||''),createdAt:Number(x.createdAt||0)}))
        .filter(x=>x.id)
        .sort((a,b)=>a.createdAt-b.createdAt)
    : [];
}
window.__aaChatStage11SetSlowMode=async function(enabled,seconds=0){
  if(!isAdmin||!activeCourseId)return false;
  try{
    const sec=enabled?Math.max(5,Number(seconds)||0):0;
    const ref=settingRef();
    if(!ref)return false;
    const snap=await ref.get();
    const current=snap.exists?(snap.data()||{}):{};
    let dividerEvents=Array.isArray(current.dividerEvents)
      ? current.dividerEvents.filter(x=>x&&typeof x==='object').slice(-99)
      : [];
    if(sec>0){
      const list=document.getElementById('chatPageMessagesList');
      const msgs=list?[...list.querySelectorAll('.chat-msg[data-message-id]')]:[];
      const anchorId=msgs.length?String(msgs[msgs.length-1].dataset.messageId||''):'';
      dividerEvents=[...dividerEvents,{id:`slow_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,anchorId,createdAt:Date.now()}];
    }
    await ref.set({enabled:sec>0,seconds:sec,dividerEvents,updatedAt:ts(),updatedBy:currentUser.uid},{merge:true});
    slowCfg={enabled:sec>0,seconds:sec,dividerEvents};
    window.__aaSyncChatSlowMenu?.();
    window.__aaStage11RenderSlowDivider?.();
    showCopyToast(sec>0?`تم تفعيل الوضع البطيء (${sec} ثانية)`:'تم إلغاء الوضع البطيء');
    return true;
  }catch(e){console.error(e);showCustomAlert('خطأ','تعذر تحديث الوضع البطيء.');return false;}
};
window.__aaStage11RenderSlowDivider=function(){
  const list=document.getElementById('chatPageMessagesList');if(!list)return;
  list.querySelectorAll('.chat-slowmode-divider').forEach(n=>n.remove());
  const events=slowDividerEvents();
  if(!events.length)return;
  const pending=[];
  events.forEach(ev=>{
    const div=document.createElement('div');
    div.className='chat-slowmode-divider';
    div.dataset.slowmodeEventId=ev.id;
    div.setAttribute('role','separator');
    div.innerHTML='<i class="fas fa-hourglass-half"></i><span>تم تفعيل الوضع البطيء</span>';
    const anchor=ev.anchorId?list.querySelector(`.chat-msg[data-message-id="${CSS.escape(ev.anchorId)}"]`):null;
    if(anchor)anchor.insertAdjacentElement('afterend',div);
    else pending.push(div);
  });
  pending.forEach(div=>list.appendChild(div));
};
let stage11SlowDividerQueued=false,stage11SlowDividerRendering=false;
const stage11SlowDividerObserver=new MutationObserver(records=>{
  if(stage11SlowDividerRendering)return;
  const relevant=records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.classList?.contains('chat-slowmode-divider')));
  if(!relevant)return;
  if(stage11SlowDividerQueued)return;
  stage11SlowDividerQueued=true;
  requestAnimationFrame(()=>{stage11SlowDividerQueued=false;stage11SlowDividerRendering=true;try{window.__aaStage11RenderSlowDivider?.();}finally{stage11SlowDividerRendering=false;}});
});
const stage11SlowDividerList=document.getElementById('chatPageMessagesList');
if(stage11SlowDividerList)stage11SlowDividerObserver.observe(stage11SlowDividerList,{childList:true,subtree:true});
function stage11AnnouncementSeenKey(){return `ananas.chat.announcement.seen.${String(currentUser?.uid||'')}.${String(activeCourseId||'')}`;}
function stage11AnnouncementSeenSet(){try{const a=JSON.parse(localStorage.getItem(stage11AnnouncementSeenKey())||'[]');return new Set(Array.isArray(a)?a.map(String):[]);}catch(_){return new Set();}}
function markStage11AnnouncementSeen(id){const set=stage11AnnouncementSeenSet();set.add(String(id));try{localStorage.setItem(stage11AnnouncementSeenKey(),JSON.stringify([...set].slice(-200)));}catch(_){}}
function showStage11AnnouncementPopup(item){
  let modal=$('aaChatStage11AnnouncementModal');
  if(!modal){
    modal=document.createElement('div');modal.id='aaChatStage11AnnouncementModal';
    modal.innerHTML='<div class="aa-stage11-announcement-card"><div class="aa-stage11-announcement-head"><span class="aa-stage11-announcement-icon"><i class="fas fa-bullhorn"></i></span><div><h3>تعميم</h3><p>إشعار مهم داخل الدردشة</p></div></div><div class="aa-stage11-announcement-body"><div id="aaStage11PopupText" class="aa-stage11-announcement-text" dir="auto"></div><div id="aaStage11PopupMeta" class="aa-stage11-announcement-meta"></div></div><div class="aa-stage11-announcement-actions"><button type="button" id="aaStage11PopupOk" class="primary">حسنًا، فهمت</button></div></div>';
    document.body.appendChild(modal);$('aaStage11PopupOk').onclick=()=>modal.classList.remove('open');modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open');});
  }
  const dt=item.createdAt?.toDate?item.createdAt.toDate():new Date(Number(item.createdAt)||Date.now());
  $('aaStage11PopupText').textContent=String(item.message||item.text||'');
  $('aaStage11PopupMeta').textContent=dt.toLocaleString('ar-SA',{dateStyle:'full',timeStyle:'short'});
  modal.classList.add('open');
}
window.__aaStage11HandleChatDocs=function(docs){
  if(isAdmin||!currentUser||!activeCourseId)return;
  const seen=stage11AnnouncementSeenSet();
  const items=(docs||[]).filter(d=>d.data?.().messageType==='announcement').map(d=>({id:d.id,...(d.data()||{})}));
  const pending=items.find(x=>!seen.has(String(x.id)));
  if(pending){markStage11AnnouncementSeen(pending.id);showStage11AnnouncementPopup(pending);}
};
document.addEventListener('click',async e=>{
  const btn=e.target.closest?.('[data-announcement-action]');
  if(btn){
    const card=btn.closest?.('[data-message-type="announcement"]');if(!card||!isAdmin||!activeCourseId)return;
    const action=btn.dataset.announcementAction,id=String(card.dataset.messageId||'');
    if(action==='menu'){
      e.preventDefault();e.stopPropagation();
      document.querySelectorAll('.chat-announcement-menu.open').forEach(x=>{if(x!==card.querySelector('.chat-announcement-menu'))x.classList.remove('open');});
      const menu=card.querySelector('.chat-announcement-menu');menu?.classList.toggle('open');btn.setAttribute('aria-expanded',menu?.classList.contains('open')?'true':'false');return;
    }
    e.preventDefault();e.stopPropagation();card.querySelector('.chat-announcement-menu')?.classList.remove('open');
    try{
      const snap=await courseRef().collection('chat').doc(id).get();if(!snap.exists)return;
      const data=snap.data()||{};
      if(action==='edit')return window.__aaOpenChatStage11Modal?.('announcement-edit',{id,text:String(data.message||data.text||'')});
      if(action==='delete'){
        const ok=typeof window.showCustomConfirm==='function'?await new Promise(r=>window.showCustomConfirm('حذف التعميم','سيتم حذف هذا التعميم نهائيًا من الدردشة. هل تريد المتابعة؟',()=>r(true),()=>r(false))):window.confirm('حذف التعميم نهائيًا؟');
        if(!ok)return;
        await snap.ref.delete();showCopyToast('تم حذف التعميم');
      }
    }catch(err){console.error('announcement action',err);showCustomAlert('خطأ','تعذر تنفيذ العملية على التعميم.');}
    return;
  }
  if(!e.target.closest?.('.chat-announcement-card'))document.querySelectorAll('.chat-announcement-menu.open').forEach(x=>x.classList.remove('open'));
});

function applySlowUI(){
  const student=!isAdmin&&!!currentUser&&!!activeCourseId;
  const active=student&&slowUntil>Date.now();
  const shell=$('courseChatPage')?.querySelector('.chat-composer-shell');
  ['fullChatPageInput','fullChatPageFileInput','chatEmojiBtnPage'].forEach(id=>{const el=$(id);if(el)el.disabled=active;});
  const send=$('fullChatPageSendBtn');
  if(send){
    if(active){
      if(!send.dataset.aaSlowOriginalHtml)send.dataset.aaSlowOriginalHtml=send.innerHTML;
      send.disabled=true;send.setAttribute('aria-disabled','true');send.classList.add('aa-slowmode-countdown-button');
      send.innerHTML='<span>'+Math.max(0,Math.ceil((slowUntil-Date.now())/1000))+'</span>';
      send.title='انتظر حتى ينتهي العداد قبل الإرسال';
    }else{
      send.disabled=false;send.removeAttribute('aria-disabled');send.classList.remove('aa-slowmode-countdown-button');
      if(send.dataset.aaSlowOriginalHtml){send.innerHTML=send.dataset.aaSlowOriginalHtml;delete send.dataset.aaSlowOriginalHtml;}
      send.removeAttribute('title');
    }
  }
  if(shell)shell.classList.toggle('aa-chat-slowmode',active);
}
function formatRemaining(msv){return String(Math.max(0,Math.ceil((Number(msv)||0)/1000)));}
function startCountdown(until){clearInterval(slowTimer);slowUntil=Number(until)||0;applySlowUI();if(slowUntil<=Date.now())return;slowTimer=setInterval(()=>{if(Date.now()>=slowUntil){clearInterval(slowTimer);slowTimer=0;slowUntil=0;applySlowUI();return;}applySlowUI();},250);}
async function loadSlowForStudent(){
  clearInterval(slowTimer);slowTimer=0;slowUntil=0;slowUnsub?.();slowUnsub=null;
  if(!currentUser||!activeCourseId){applySlowUI();return;}
  try{
    slowUnsub=settingRef()?.onSnapshot(s=>{const d=s.exists?s.data()||{}:{};slowCfg={enabled:!!d.enabled,seconds:Number(d.seconds)||0,dividerEvents:Array.isArray(d.dividerEvents)?d.dividerEvents:[]};window.__aaSyncChatSlowMenu?.();window.__aaStage11RenderSlowDivider?.();if(isAdmin)applySlowUI();else loadOwnCooldown();},()=>{});
  }catch(_){ }
  if(isAdmin){applySlowUI();window.__aaStage11RenderSlowDivider?.();return;}
  await loadOwnCooldown();
}
async function loadOwnCooldown(){
  if(!slowCfg.enabled||slowCfg.seconds<=0){startCountdown(0);return;}
  try{const s=await slowUserRef()?.get();const until=Number(s?.data()?.until||0);startCountdown(until);}catch(_){startCountdown(0);}
}
window.__aaChatStage11CanSend=async function(){
  if(isAdmin)return true;
  if(!slowCfg.enabled||slowCfg.seconds<=0)return true;
  if(slowUntil>Date.now()){applySlowUI();showCustomAlert('الوضع البطيء',`انتظر ${formatRemaining(slowUntil-Date.now())} قبل إرسال الرسالة التالية.`);return false;}
  return true;
};
window.__aaChatStage11MarkSent=async function(){
  if(isAdmin||!slowCfg.enabled||slowCfg.seconds<=0||!currentUser||!activeCourseId)return;
  const until=Date.now()+slowCfg.seconds*1000;
  startCountdown(until);
  try{await slowUserRef()?.set({until,seconds:slowCfg.seconds,updatedAt:ts()},{merge:true});}catch(e){console.warn('slow mode cooldown save',e);}
};
const oldSwitch=window.switchCoursePage;if(typeof oldSwitch==='function'&&!oldSwitch.__aaStage11Wrapped){const wrapped=function(page){const r=oldSwitch.apply(this,arguments);if(page==='chat')setTimeout(loadSlowForStudent,0);else{slowUnsub?.();slowUnsub=null;clearInterval(slowTimer);slowTimer=0;$('aaChatStage11AnnouncementModal')?.classList.remove('open');}return r};wrapped.__aaStage11Wrapped=true;wrapped.__original=oldSwitch;window.switchCoursePage=wrapped;}
loadSlowForStudent();
})();
