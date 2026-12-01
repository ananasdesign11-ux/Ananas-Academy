(function(){
'use strict';
const chat=document.getElementById('courseChatPage'),composer=chat?.querySelector('.chat-composer-shell'),editInput=document.getElementById('chatEditMessageInput');
let toastTimer=null;
window.showCopyToast=function(message){let el=document.getElementById('aaChatCopyToast');if(!el){el=document.createElement('div');el.id='aaChatCopyToast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.appendChild(el);}clearTimeout(toastTimer);el.textContent=message||'تم النسخ';el.classList.add('show');toastTimer=setTimeout(()=>el.classList.remove('show'),1600);};
function syncComposerOffset(){if(!chat||!composer)return;const h=Math.ceil(composer.getBoundingClientRect().height||0);chat.style.setProperty('--aa-chat-composer-height',Math.max(78,h)+'px');}
if(composer){syncComposerOffset();if(window.ResizeObserver){new ResizeObserver(syncComposerOffset).observe(composer);}else window.addEventListener('resize',syncComposerOffset,{passive:true});}window.addEventListener('resize',syncComposerOffset,{passive:true});
if(editInput){editInput.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.shiftKey||e.isComposing)return;e.preventDefault();if(typeof window.saveChatEditMessage==='function')window.saveChatEditMessage();});}
// Keep the edit time limit enforced even when the edit window is opened by older UI paths.
const originalEdit=window.editChatMessage;
if(typeof originalEdit==='function'&&!originalEdit.__aaStage6Wrapped){const wrapped=async function(courseId,msgId){try{const snap=await db.collection('courses').doc(courseId).collection('chat').doc(msgId).get();if(!snap.exists)return;const data=snap.data()||{};if(data.userId!==currentUser?.uid)return window.showCustomAlert?.('غير مسموح','يمكنك تعديل رسائلك فقط.');if(!window.__aaChatCanEditMessage?.(data))return window.showCustomAlert?.('انتهت مدة التعديل','يمكن تعديل الرسالة خلال 15 دقيقة فقط من وقت إرسالها.');return originalEdit.apply(this,arguments);}catch(err){console.error(err);window.showCustomAlert?.('خطأ','تعذر فتح تعديل الرسالة.');}};wrapped.__aaStage6Wrapped=true;wrapped.__original=originalEdit;window.editChatMessage=wrapped;}
})();
