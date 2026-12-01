(function(){
  currentLang = 'ar';
  try { localStorage.setItem('ananas.language','ar'); } catch(e){}

  // Never render English text when Arabic is selected.
  const oldLang = window.currentLang;
  window.currentLang = 'ar';

  // Repair lesson counts from the actual lessons collection whenever a course is loaded.
  const repairCourseLessonCount = async (courseId) => {
    if(!courseId) return;
    try {
      const result = await recalculateCourseDuration(courseId, { render: false });
      const course = coursesData?.find(c=>c.id===courseId);
      if(course){ course.lessons=result.lessons; course.totalMinutes=result.totalMinutes; course.hours=result.hours; }
      renderCourses?.();
    } catch(e){ console.warn('تعذر إصلاح عداد الحصص:',e); }
  };
  window.repairCourseLessonCount = repairCourseLessonCount;

  // Robust quiz answer selection. Clicking anywhere on an option selects it.
  window.__installQuizAnswerFix = function(root){
    const scope=root||document;
    scope.querySelectorAll('.quiz-option-row').forEach(row=>{
      if(row.dataset.answerBound==='1') return;
      row.dataset.answerBound='1';
      const radio=row.querySelector('input.correct-answer');
      const text=row.querySelector('.q-option');
      const select=()=>{
        if(!radio) return;
        radio.checked=true;
        if(text) radio.value=text.value.trim();
        radio.dispatchEvent(new Event('change',{bubbles:true}));
        row.classList.add('is-correct');
        row.parentElement?.querySelectorAll('.quiz-option-row').forEach(r=>{if(r!==row)r.classList.remove('is-correct');});
      };
      row.addEventListener('click',e=>{ if(e.target.closest('.quiz-remove-option')) return; select(); });
      text?.addEventListener('input',()=>{ if(radio.checked) radio.value=text.value.trim(); });
    });
    scope.querySelectorAll('.correct-choice').forEach(choice=>{
      if(choice.dataset.answerBound==='1') return;
      choice.dataset.answerBound='1';
      choice.addEventListener('click',()=>{
        const radio=choice.querySelector('input.correct-answer');
        if(radio){ radio.checked=true; radio.dispatchEvent(new Event('change',{bubbles:true})); }
        choice.parentElement?.querySelectorAll('.correct-choice').forEach(c=>c.classList.toggle('is-correct',c===choice));
      });
    });
  };

  // Ensure changing to صح/خطأ ALWAYS creates exactly the two default choices.
  const oldAddQuestion = window.addQuestionToForm;
  if(typeof oldAddQuestion==='function' && !window.__quizTFPatched){
    window.__quizTFPatched=true;
    window.addQuestionToForm = function(data,idx){
      oldAddQuestion(data,idx);
      const cards=document.querySelectorAll('#questionsContainer .question-item');
      const card=cards[cards.length-1];
      if(!card) return;
      const select=card.querySelector('.q-type');
      const forceTF=()=>{
        if(select.value!=='truefalse') return;
        const wrap=card.querySelector('.options-wrapper');
        const group=card.dataset.correctGroup||('correct-radio-'+Date.now());
        card.dataset.correctGroup=group;
        wrap.innerHTML=`<div class="quiz-options-title"><span>الإجابة الصحيحة</span><small>اختر إجابة واحدة</small></div><div class="truefalse-grid"><label class="correct-choice"><input class="correct-answer" type="radio" name="${group}" value="صح"><span><i class="fas fa-check"></i> صح</span></label><label class="correct-choice"><input class="correct-answer" type="radio" name="${group}" value="خطأ"><span><i class="fas fa-xmark"></i> خطأ</span></label></div>`;
        window.__installQuizAnswerFix(card);
      };
      select?.addEventListener('change',forceTF);
      window.__installQuizAnswerFix(card);
      if(select?.value==='truefalse') forceTF();
    };
  }

  // Make quiz save read the actual selected option text, not a stale radio value.
  window.__getQuizCorrectAnswer = function(item){
    const checked=item?.querySelector('input.correct-answer:checked');
    if(!checked) return '';
    const row=checked.closest('.quiz-option-row');
    if(row){ return (row.querySelector('.q-option')?.value||'').trim(); }
    return String(checked.value||'').trim();
  };

  // Chat lock: apply the lock immediately after saving, and use an explicit locked state.
  const applyChatLockNow=()=>{
    const endMs=currentChatLock?.endAt?.toDate?currentChatLock.endAt.toDate().getTime():Number(currentChatLock?.endAt||0); const locked=!!currentChatLock?.locked && (!endMs || Date.now()<endMs);
    const input=document.getElementById('fullChatPageInput'),legacyInput=document.getElementById('fullChatInput'),send=document.getElementById('fullChatPageSendBtn'),legacySend=document.getElementById('fullSendChatBtn'),file=document.getElementById('fullChatPageFileInput'),legacyFile=document.getElementById('fullChatFileInput'),emoji=document.getElementById('chatEmojiBtnPage');
    if(input){input.disabled=locked&&!isAdmin;input.placeholder=locked&&!isAdmin?'الدردشة مقفلة حالياً':'اكتب رسالتك هنا...';}
    if(legacyInput)legacyInput.disabled=locked&&!isAdmin;
    if(send)send.disabled=locked&&!isAdmin; if(legacySend)legacySend.disabled=locked&&!isAdmin; if(file)file.disabled=locked&&!isAdmin; if(legacyFile)legacyFile.disabled=locked&&!isAdmin; if(emoji)emoji.disabled=locked&&!isAdmin;
    const banner=document.getElementById('chatLockBannerPage');
    if(banner){banner.classList.toggle('active',locked);banner.innerHTML=locked?'<strong><i class="fas fa-lock"></i> الدردشة مقفلة للطلاب</strong><div style="margin-top:4px;">'+escapeHtml(currentChatLock?.reason||'تم قفل الدردشة.')+'</div>':'';}
    document.getElementById('chatLockBtn')?.style.setProperty('display',isAdmin&&!locked?'inline-flex':'none');
    document.getElementById('chatUnlockBtn')?.style.setProperty('display',isAdmin&&locked?'inline-flex':'none');
  };
  const originalSaveLock=window.saveChatLockSettings;
  window.saveChatLockSettings=async function(){
    if(!isAdmin||!activeCourseId)return;
    const start=document.getElementById('chatLockStartInput')?.value||'',end=document.getElementById('chatLockEndInput')?.value||'',reason=(document.getElementById('chatLockReasonInput')?.value||'').trim()||'تم قفل الدردشة من قبل المشرف.';
    const autoExpire=document.getElementById('chatLockAutoExpire'); const effectiveEnd=autoExpire&& !autoExpire.checked? '' : end; const startDate=start?parseRiyadhDateTime(start):new Date(),endDate=effectiveEnd?parseRiyadhDateTime(effectiveEnd):null;
    if(Number.isNaN(startDate.getTime())||(endDate&&Number.isNaN(endDate.getTime()))||(endDate&&endDate<=startDate))return showCustomAlert('خطأ','تحقق من التاريخ والوقت.');
    const payload={locked:true,startAt:firebase.firestore.Timestamp.fromDate(startDate),endAt:endDate?firebase.firestore.Timestamp.fromDate(endDate):null,reason,timezone:'Asia/Riyadh',updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
    try{
      await db.collection('courses').doc(activeCourseId).collection('settings').doc('chat').set(payload,{merge:true});
      currentChatLock={...payload,startAt:firebase.firestore.Timestamp.fromDate(startDate),endAt:endDate?firebase.firestore.Timestamp.fromDate(endDate):null};
      applyChatLockNow();
      closeChatLockModal();
      showCustomAlert('تم القفل','تم قفل الدردشة على الطلاب.');
    }catch(e){console.error(e);showCustomAlert('خطأ','تعذر قفل الدردشة. تحقق من صلاحيات Firestore.');}
  };
  window.applyChatLockNow=applyChatLockNow;
    window.applyChatLockNow=(()=>{const orig=window.applyChatLockNow;return function(){const r=orig?.apply(this,arguments);try{const lock=document.getElementById('chatLockBtn'),unlock=document.getElementById('chatUnlockBtn');if(lock)lock.style.display=(currentChatLock?.locked)?'none':'flex';if(unlock)unlock.style.display=(currentChatLock?.locked)?'flex':'none';}catch(_){}return r;};})();
})();
