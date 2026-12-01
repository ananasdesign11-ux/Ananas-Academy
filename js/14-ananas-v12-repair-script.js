(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fmt=v=>{try{const d=v?.toDate?v.toDate():(v?new Date(v):null);return d&&!isNaN(d)?d.toLocaleString('ar-SA',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—'}catch(e){return'—'}};

/* 1) Fix the file picker: make the entire upload drop-zone reliably open the real input. */
window.__v12BindFilePicker=function(){
  const modal=$('ananasFileUploadModal'),drop=$('ananasFileDrop'),input=$('ananasUploadInput'),pick=$('ananasUploadPickText');
  if(!modal||!drop||!input)return;
  if(drop.dataset.v12bound!=='1'){
    drop.dataset.v12bound='1';
    drop.addEventListener('click',e=>{
      if(e.target===input)return;
      e.preventDefault(); e.stopPropagation();
      try{input.click()}catch(err){console.error('file picker',err)}
    });
    drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input.click()}});
    drop.setAttribute('role','button');drop.setAttribute('tabindex','0');
  }
  if(input.dataset.v12bound!=='1'){
    input.dataset.v12bound='1';
    input.addEventListener('change',()=>{
      if(pick)pick.textContent=input.files?.length?`تم اختيار ${input.files.length} ملف`:'اختر الملفات';
    });
  }
};
window.__v12BindFilePicker();

/* 2) Chat lock: rebuild from scratch and use one capture handler so old handlers cannot interfere. */
function buildChatLockV12(){
  const m=$('chatLockModal'); if(!m)return;
  m.className='edit-modal chat-lock-modal ananas-chat-lock-v12';
  m.innerHTML=`<div style="padding:22px 24px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px;background:linear-gradient(145deg,var(--bg-card),rgba(108,92,231,.05))">
    <div style="width:50px;height:50px;border-radius:16px;background:rgba(108,92,231,.10);color:var(--accent1);display:grid;place-items:center;font-size:1.25rem"><i class="fas fa-lock"></i></div>
    <div><h3 style="margin:0">قفل الدردشة</h3><p style="margin:5px 0 0;color:var(--text-muted);font-size:.82rem">اختر مدة القفل أو حدد وقتًا مخصصًا، ويمكن إبقاؤه حتى الفتح اليدوي.</p></div>
    <button type="button" id="chatV12Close" style="margin-inline-start:auto;width:40px;height:40px;border-radius:13px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-primary);cursor:pointer"><i class="fas fa-xmark"></i></button>
  </div>
  <div style="padding:22px 24px">
    <label class="v11-field"><span>بداية القفل</span><input id="chatV12Start" type="datetime-local"><small>افتراضيًا الوقت الحالي، ويمكنك تحديد وقت مستقبلي.</small></label>
    <div class="v11-field">
      <span>مدة القفل</span>
      <div id="chatV12DurationChoices" class="suspend-duration-choices" role="radiogroup" aria-label="مدة قفل الدردشة">
        <button type="button" class="suspend-duration-choice active" data-chat-lock-duration="1d"><i class="fas fa-clock"></i><span>يوم واحد</span></button>
        <button type="button" class="suspend-duration-choice" data-chat-lock-duration="3d"><i class="fas fa-calendar-day"></i><span>3 أيام</span></button>
        <button type="button" class="suspend-duration-choice" data-chat-lock-duration="7d"><i class="fas fa-calendar-week"></i><span>7 أيام</span></button>
        <button type="button" class="suspend-duration-choice" data-chat-lock-duration="14d"><i class="fas fa-calendar-days"></i><span>14 يومًا</span></button>
        <button type="button" class="suspend-duration-choice" data-chat-lock-duration="30d"><i class="fas fa-calendar-alt"></i><span>30 يومًا</span></button>
        <button type="button" class="suspend-duration-choice" data-chat-lock-duration="custom"><i class="fas fa-calendar-check"></i><span>وقت مخصص</span></button>
        <button type="button" class="suspend-duration-choice" data-chat-lock-duration="manual"><i class="fas fa-hand"></i><span>حتى الفتح اليدوي</span></button>
      </div>
      <div id="chatV12CustomEndWrap" style="display:none;margin-top:10px">
        <label style="display:block;font-size:.84rem;font-weight:800;color:var(--text-primary);margin-bottom:7px">تاريخ ووقت انتهاء القفل</label>
        <input id="chatV12End" type="datetime-local" style="width:100%">
        <small style="display:block;color:var(--text-muted);margin-top:6px">حدد التاريخ والوقت الذي تريد عنده فتح الدردشة تلقائيًا.</small>
      </div>
      <small style="display:block;color:var(--text-muted);margin-top:8px">عند اختيار مدة جاهزة يُحسب وقت الانتهاء من بداية القفل. «حتى الفتح اليدوي» يبقي الدردشة مقفلة حتى يفتحها المشرف.</small>
    </div>
    <label class="v11-field"><span>سبب القفل <small>(اختياري)</small></span><textarea id="chatV12Reason" rows="4" placeholder="يمكنك كتابة سبب القفل أو ترك الحقل فارغًا"></textarea></label>
    <div style="padding:11px 13px;border-radius:14px;background:rgba(108,92,231,.07);border:1px solid rgba(108,92,231,.14);color:var(--text-muted);font-size:.8rem"><i class="fas fa-circle-info" style="color:var(--accent1)"></i> المشرف يستطيع إرسال الرسائل حتى أثناء القفل.</div>
    <div style="display:flex;gap:10px;margin-top:17px"><button type="button" id="chatV12Cancel" class="ananas-secondary-btn" style="flex:1">إلغاء</button><button type="button" id="chatV12Save" class="ananas-primary-btn" style="flex:1"><i class="fas fa-lock"></i> حفظ القفل</button></div>
  </div>`;
  const choices=[...m.querySelectorAll('[data-chat-lock-duration]')];
  const syncCustomEnd=()=>{
    const mode=m.querySelector('[data-chat-lock-duration].active')?.dataset.chatLockDuration||'1d';
    const wrap=$('chatV12CustomEndWrap'),end=$('chatV12End');
    const custom=mode==='custom';
    if(wrap)wrap.style.setProperty('display',custom?'block':'none','important');
    if(end){end.disabled=!custom;end.style.setProperty('display',custom?'block':'none','important');}
  };
  choices.forEach(btn=>btn.addEventListener('click',e=>{
    e.preventDefault();
    e.stopImmediatePropagation();
    choices.forEach(x=>x.classList.toggle('active',x===btn));
    syncCustomEnd();
  },true));
  $('chatV12Close').onclick=()=>m.classList.remove('active');
  $('chatV12Cancel').onclick=()=>m.classList.remove('active');
  $('chatV12Save').onclick=async()=>{
    if(!isAdmin||!activeCourseId)return;
    const mode=m.querySelector('[data-chat-lock-duration].active')?.dataset.chatLockDuration||'1d';
    const s=$('chatV12Start').value,e=$('chatV12End').value,reason=$('chatV12Reason').value.trim();
    const start=s?parseRiyadhDateTime(s):new Date();
    let end=null;
    if(mode==='custom'){
      if(!e)return showCustomAlert('تنبيه','حدد تاريخ ووقت انتهاء القفل.');
      end=parseRiyadhDateTime(e);
    }else if(mode!=='manual'){
      const days=({'1d':1,'3d':3,'7d':7,'14d':14,'30d':30})[mode];
      if(!days)return showCustomAlert('تنبيه','اختر مدة صحيحة للقفل.');
      end=new Date(start.getTime()+days*86400000);
    }
    if(isNaN(start.getTime())||(end&&isNaN(end.getTime()))||(end&&end<=start))return showCustomAlert('خطأ','تحقق من تاريخ ووقت بداية ونهاية القفل.');
    try{
      const payload={locked:true,startAt:firebase.firestore.Timestamp.fromDate(start),endAt:end?firebase.firestore.Timestamp.fromDate(end):null,autoExpire:!!end,reason,timezone:'Asia/Riyadh',updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
      await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set(payload,{merge:true});
      currentChatLock={...payload,startAt:firebase.firestore.Timestamp.fromDate(start),endAt:end?firebase.firestore.Timestamp.fromDate(end):null};
      window.applyChatLockNow?.();m.classList.remove('active');showCustomAlert('تم الحفظ','تم إعداد قفل الدردشة بنجاح.');
    }catch(err){console.error(err);showCustomAlert('خطأ','تعذر حفظ إعدادات قفل الدردشة.');}
  };
}
function openChatLockV12(){
  if(!isAdmin||!activeCourseId)return;
  const m=$('chatLockModal'); if(!m)return;
  buildChatLockV12();
  const n=new Date(),p=x=>String(x).padStart(2,'0');
  $('chatV12Start').value=`${n.getFullYear()}-${p(n.getMonth()+1)}-${p(n.getDate())}T${p(n.getHours())}:${p(n.getMinutes())}`;
  $('chatV12End').value='';$('chatV12Reason').value='';
  m.querySelectorAll('[data-chat-lock-duration]').forEach(b=>b.classList.toggle('active',b.dataset.chatLockDuration==='1d'));
  const customWrap=$('chatV12CustomEndWrap');
  const customEnd=$('chatV12End');
  if(customWrap)customWrap.style.setProperty('display','none','important');
  if(customEnd){customEnd.disabled=true;customEnd.style.setProperty('display','none','important');}
  m.classList.add('active');
}
document.addEventListener('click',e=>{
  const lock=e.target.closest?.('#chatLockBtn');
  if(lock){
    e.preventDefault();
    e.stopImmediatePropagation();
    if(currentChatLock?.locked){window.unlockCourseChat?.();}
    else{openChatLockV12();}
  }
},true);

/* 3) Avoid stale quiz timers / "no open quiz" from an already closed quiz. */
function clearQuizSessionTimers(){
  if(window.__quizTimer){clearInterval(window.__quizTimer);window.__quizTimer=null;}
  if(window.quizAutoSubmitTimer){clearTimeout(window.quizAutoSubmitTimer);window.quizAutoSubmitTimer=null;}
}
const baseCloseQuiz=window.closeQuiz;
window.closeQuiz=function(){
  clearQuizSessionTimers();
  const r=typeof baseCloseQuiz==='function'?baseCloseQuiz.apply(this,arguments):undefined;
  activeQuizId=null;activeQuizData=null;quizUserAnswers={};return r;
};
const baseSubmitQuiz=window.submitQuiz;
window.submitQuiz=async function(){
  if(!activeQuizData||!activeQuizId){
    /* Ignore stale timer/button events after the quiz has already been closed. */
    const overlay=$('quizOverlay');
    if(overlay&&!overlay.classList.contains('active'))return;
    return showCustomAlert('خطأ','لا يوجد اختبار مفتوح حالياً.');
  }
  return baseSubmitQuiz.apply(this,arguments);
};

/* 4) Video player controls: unify actual media commands + F/fullscreen + Space + click on video. */
function v12VideoCommand(action,arg){
  if(!lessonPlayerReady||!lessonPlayer)return false;
  try{
    if(action==='play')return Promise.resolve(typeof lessonPlayer.playVideo==='function'?lessonPlayer.playVideo():lessonPlayer.play?.());
    if(action==='pause')return Promise.resolve(typeof lessonPlayer.pauseVideo==='function'?lessonPlayer.pauseVideo():lessonPlayer.pause?.());
    if(action==='seek')return Promise.resolve(lessonPlayer.seekTo?.(arg,true));
    if(action==='volume')return Promise.resolve(lessonPlayer.setVolume?.(arg));
    if(action==='rate')return Promise.resolve(lessonPlayer.setPlaybackRate?.(arg));
  }catch(e){console.warn('Video command failed:',e);return false}
}
function lessonUsesMousePointer(){try{return window.matchMedia('(hover:hover) and (pointer:fine)').matches;}catch(_){return window.innerWidth>768;}}
function v12GetPlaybackState(){
  if(!lessonPlayerReady||!lessonPlayer)return LESSON_MEDIA_STATE.PAUSED;
  try{
    if(lessonPlayerType==='html5' && lessonHtmlVideo){
      if(lessonHtmlVideo.ended)return LESSON_MEDIA_STATE.ENDED;
      return lessonHtmlVideo.paused?LESSON_MEDIA_STATE.PAUSED:LESSON_MEDIA_STATE.PLAYING;
    }
    const s=lessonPlayer.getPlayerState?.();
    if(Number.isFinite(s))return s;
  }catch(e){}
  return LESSON_MEDIA_STATE.PAUSED;
}
async function v12TogglePlayback(){
  if(!lessonPlayerReady||!lessonPlayer)return;
  const state=v12GetPlaybackState();
  const shouldPlay=state!==LESSON_MEDIA_STATE.PLAYING;
  try{
    if(lessonPlayerType==='html5' && lessonHtmlVideo){
      if(shouldPlay){
        const result=lessonHtmlVideo.play();
        if(result?.catch)result.catch(err=>console.warn('HTML5 play failed:',err));
      }else{
        lessonHtmlVideo.pause();
      }
    }else if(lessonPlayerType==='vimeo' && lessonVimeoInstance){
      if(shouldPlay)await Promise.resolve(lessonPlayer.playVideo?.());
      else await Promise.resolve(lessonPlayer.pauseVideo?.());
    }else{
      if(shouldPlay)await Promise.resolve(lessonPlayer.playVideo?.());
      else await Promise.resolve(lessonPlayer.pauseVideo?.());
    }
    updateLessonCenterButton();
    showLessonControls(2800);
  }catch(e){
    console.warn('Unified lesson play/pause failed:',e);
    showLessonControls(2200);
    updateLessonCenterButton();
  }
}

document.getElementById('lessonCenterPlayBtn')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();v12TogglePlayback()},true);
document.getElementById('lessonCenterPlayBtn')?.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();v12TogglePlayback()}},true);
/* Leaving the lesson player through any related action must stop the media first. */
const lessonRelatedStopHandler=document.getElementById('lessonRelatedActions');
if(lessonRelatedStopHandler&&!lessonRelatedStopHandler.dataset.stopBound){
  lessonRelatedStopHandler.dataset.stopBound='1';
  lessonRelatedStopHandler.addEventListener('click',e=>{
    const btn=e.target.closest('button,[role="button"],a');
    if(!btn)return;
    try{window.pauseLessonForInternalNavigation?.();}catch(_e){}
  },true);
}
document.getElementById('lessonSeekBackBtn')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();window.seekLessonBy?.(-10)},true);
document.getElementById('lessonSeekForwardBtn')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();window.seekLessonBy?.(10)},true);
document.getElementById('lessonProgressBarWrap')?.addEventListener('dblclick',e=>{e.preventDefault();v12TogglePlayback()},true);
const videoWrap=$('lessonVideoWrapper');
videoWrap?.addEventListener('click',e=>{
  if(e.target.closest('.lesson-platform-controls,.lesson-video-center-play,button,input,.settings-dropdown'))return;
  /* Touch background taps only reveal controls. Playback is controlled exclusively
     by the center circle on touch devices. Desktop click-to-toggle remains intact. */
  if(videoWrap.dataset.touchInteraction==='1'){
    delete videoWrap.dataset.touchInteraction;
    delete videoWrap.dataset.touchRevealOnly;
    delete videoWrap.dataset.suppressNextTapClick;
    e.preventDefault();
    e.stopPropagation();
    showLessonControls();
    videoWrap.classList.add('show-center-play');
    updateLessonCenterButton();
    return;
  }
  if(videoWrap.dataset.suppressNextTapClick==='1'){
    delete videoWrap.dataset.suppressNextTapClick;
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  v12TogglePlayback();
});
/* 5) Personal portfolio work: replace the old assignment-linked uploader with a true personal portfolio item. */
function ensurePortfolioWorkV12(){
  let m=$('ananasPortfolioWorkModal');if(m)return m;
  m=document.createElement('div');m.id='ananasPortfolioWorkModal';m.className='ananas-modal-overlay';
  m.innerHTML=`<div class="ananas-modal-card" style="width:min(720px,100%)">
    <button type="button" class="ananas-modal-close" id="v12PortfolioClose"><i class="fas fa-xmark"></i></button>
    <div class="ananas-modal-heading"><div class="ananas-modal-heading-icon"><i class="fas fa-images"></i></div><div><h3>إضافة عمل إلى معرضي</h3><p>هذا العمل خاص بمعرضك الشخصي ولا يرتبط بالواجبات أو الاختبارات.</p></div></div>
    <div class="ananas-form-grid">
      <label class="ananas-field"><span>عنوان العمل</span><input id="v12WorkTitle" type="text" placeholder="مثال: تصميم هوية بصرية"></label>
      <label class="ananas-field"><span>نوع العمل</span><input id="v12WorkType" type="text" placeholder="مثال: هوية بصرية، تصميم واجهة، شعار"></label>
      <label class="ananas-field" style="grid-column:1/-1"><span>وصف العمل</span><textarea id="v12WorkDescription" rows="4" placeholder="اكتب وصفًا مختصرًا يوضح فكرة العمل وما قمت بتنفيذه"></textarea></label>
      <div style="grid-column:1/-1">
        <label class="v12-work-drop" for="v12WorkFiles"><i class="fas fa-cloud-arrow-up"></i><strong>إضافة صور العمل</strong><span>يمكنك اختيار صورة واحدة أو عدة صور لعرضها في المعرض</span><div class="v12-file-names" id="v12WorkFilesNames">لم يتم اختيار صور بعد</div></label>
        <input id="v12WorkFiles" type="file" accept="image/*" multiple hidden>
      </div>
    </div>
    <div id="v12WorkStatus" style="margin-top:10px;color:var(--text-muted);font-size:.82rem"></div>
    <div class="ananas-modal-actions"><button type="button" class="ananas-secondary-btn" id="v12WorkCancel">إلغاء</button><button type="button" class="ananas-primary-btn" id="v12WorkSave"><i class="fas fa-check"></i> إضافة إلى المعرض</button></div>
  </div>`;
  document.body.appendChild(m);
  $('v12PortfolioClose').onclick=()=>m.classList.remove('active');
  $('v12WorkCancel').onclick=()=>m.classList.remove('active');
  $('v12WorkFiles').onchange=()=>{$('v12WorkFilesNames').textContent=[...($('v12WorkFiles').files||[])].map(f=>f.name).join(' • ')||'لم يتم اختيار صور بعد'};
  $('v12WorkSave').onclick=async()=>{
    if(!currentUser)return triggerAuth?.();
    const title=$('v12WorkTitle').value.trim(),type=$('v12WorkType').value.trim(),description=$('v12WorkDescription').value.trim(),files=[...($('v12WorkFiles').files||[])],btn=$('v12WorkSave'),status=$('v12WorkStatus');
    if(!title)return showCustomAlert('تنبيه','اكتب عنوان العمل.');
    if(!type)return showCustomAlert('تنبيه','حدد نوع العمل.');
    if(!files.length)return showCustomAlert('تنبيه','أضف صورة واحدة على الأقل.');
    btn.disabled=true;status.textContent='جاري رفع صور العمل...';
    try{
      const urls=[];for(const f of files){const u=await uploadImage(f);if(!u)throw Error('upload');urls.push(u);}
      await db.collection('users').doc(currentUser.uid).collection('portfolioWorks').add({title,type,description,images:urls,createdAt:firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),deleted:false});
      m.classList.remove('active');await window.openUserProfilePage?.();showCustomAlert('تمت الإضافة','تمت إضافة العمل إلى معرضك الشخصي.');
      }
    catch(err){console.error(err);status.textContent='تعذر إضافة العمل.';showCustomAlert('خطأ','تعذر إضافة العمل إلى المعرض.')}
    finally{btn.disabled=false}
  };
  return m;
}
window.openProfileWorkUpload=function(){if(!currentUser)return triggerAuth?.();const m=ensurePortfolioWorkV12();$('v12WorkTitle').value='';$('v12WorkType').value='';$('v12WorkDescription').value='';$('v12WorkFiles').value='';$('v12WorkFilesNames').textContent='لم يتم اختيار صور بعد';$('v12WorkStatus').textContent='';m.classList.add('active')};

/* 6) Chat profile click + private shell with only name/image for non-authorized viewers. */
function ensurePrivateProfileOverlay(){
  let m=$('ananasPrivateProfileOverlay');if(m)return m;
  m=document.createElement('div');m.id='ananasPrivateProfileOverlay';m.innerHTML=`<div class="v12-private-card"><div class="v12-private-head"><div class="v12-private-avatar" id="v12PrivateAvatar"></div><div style="min-width:0"><h3 id="v12PrivateName" style="margin:0"></h3><p style="margin:4px 0 0;color:var(--text-muted);font-size:.82rem">الملف الشخصي</p></div><button type="button" id="v12PrivateClose" style="margin-inline-start:auto;width:40px;height:40px;border-radius:13px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-primary);cursor:pointer"><i class="fas fa-xmark"></i></button></div><div class="v12-private-body"><div class="v12-private-blur"><div class="v12-private-lock"><div class="v12-private-lock-box"><i class="fas fa-lock" style="font-size:1.5rem;color:var(--accent1)"></i><h3 style="margin:9px 0 5px">الحساب خاص</h3><p style="margin:0;color:var(--text-muted)">صاحب الحساب فعّل خصوصية ملفه الشخصي، لذلك لا يمكن للطلاب الآخرين رؤية بياناته أو أعماله أو نشاطه.</p></div></div></div><div class="v12-private-actions"><button class="primary" id="v12PrivateClose2">إغلاق</button></div></div></div>`;
  document.body.appendChild(m);$('v12PrivateClose').onclick=()=>m.classList.remove('active');$('v12PrivateClose2').onclick=()=>m.classList.remove('active');m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('active')});return m;
}
window.openChatProfileV12=async function(uid){
  if(!uid||!currentUser)return;
  if(uid===currentUser.uid||isAdmin)return window.openAnanasV10Profile?.(uid,uid===currentUser.uid);
  try{
    const snap=await db.collection('users').doc(uid).get();if(!snap.exists)return;
    const p=snap.data()||{},name=p.displayName||'مستخدم',photo=p.photoURL||p.photoUrl||p.photo||'';
    if(p.profilePublic===false){
      const m=ensurePrivateProfileOverlay(),av=$('v12PrivateAvatar');av.innerHTML=photo?`<img src="${esc(photo)}" alt="${esc(name)}">`:esc(name.slice(0,1));
      $('v12PrivateName').textContent=name;m.classList.add('active');return;
    }
    return window.openAnanasV10Profile?.(uid,false);
  }catch(e){console.error(e)}
};
document.addEventListener('click',async e=>{
  const trigger=e.target.closest?.('.chat-profile-avatar-outside,.chat-profile-name-trigger');
  if(!trigger)return;
  const uid=trigger.getAttribute('data-profile-uid');
  if(!uid)return;
  e.preventDefault();e.stopPropagation();
  try{window.openChatProfileV12(uid)}catch(err){console.error(err)}
},true);

})();

/* Final explicit overrides */
window.openChatLockDialog=openChatLockV12;
window.saveChatLockSettings=async function(){
  if(!isAdmin||!activeCourseId)return;
  const s=$('chatV12Start')?.value||'', e=$('chatV12End')?.value||'', r=($('chatV12Reason')?.value||'').trim();
  const timed=!!$('chatV12TimedChoice')?.querySelector('input:checked');
  const start=s?parseRiyadhDateTime(s):new Date(), end=timed&&e?parseRiyadhDateTime(e):null;
  if(isNaN(start.getTime())||(timed&&(!end||isNaN(end.getTime())))||(end&&end<=start))return showCustomAlert('خطأ','تحقق من أوقات بداية ونهاية القفل.');
  try{
    const payload={locked:true,startAt:firebase.firestore.Timestamp.fromDate(start),endAt:end?firebase.firestore.Timestamp.fromDate(end):null,autoExpire:!!end,reason:r,timezone:'Asia/Riyadh',updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
    await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set(payload,{merge:true});
    currentChatLock={...payload};
    window.applyChatLockNow?.();
    $('chatLockModal')?.classList.remove('active');
    showCustomAlert('تم الحفظ','تم إعداد قفل الدردشة بنجاح.');
  }catch(err){console.error(err);showCustomAlert('خطأ','تعذر حفظ إعدادات قفل الدردشة.')}
};

/* Clear any timer immediately after submitting, preventing stale "no open quiz" popups. */
const v12SubmitBase=window.submitQuiz;
window.submitQuiz=async function(){
  if(!activeQuizData||!activeQuizId){
    if($('quizOverlay')&&!$('quizOverlay').classList.contains('active'))return;
    return;
  }
  if(window.__quizTimer){clearInterval(window.__quizTimer);window.__quizTimer=null;}
  try{return await v12SubmitBase?.apply(this,arguments)}finally{if(window.__quizTimer&&$('quizResultScreen')?.style.display==='block'){clearInterval(window.__quizTimer);window.__quizTimer=null;}}
};

/* Restore the current lesson automatically when returning from a quiz, even if an older wrapper wins the race. */
const v12OldCloseQuiz=window.closeQuiz;
window.closeQuiz=async function(){
  clearQuizSessionTimers();
  const ret=window.v10QuizReturn||window.__quizOpenedFromLesson||null;
  const result=v12OldCloseQuiz?.apply(this,arguments);
  if(ret?.courseId&&ret?.lessonId){
    const cid=ret.courseId,lid=ret.lessonId,pos=Number(ret.position||window.__lessonResumePosition||0);
    window.__lessonResumePosition=pos;
    window.__lessonResumeAutoplay=true;
    let resumed=false;
    try{resumed=window.resumeLessonFromInternalPage?.(cid,lid) || false;}catch(e){console.warn('quiz direct resume',e)}
    if(!resumed){
      setTimeout(async()=>{
        try{await window.returnToQuizLesson?.();}catch(e){console.warn('quiz->lesson resume',e)}
      },120);
    }
  }
  return result;
};
