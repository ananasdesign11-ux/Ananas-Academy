(function(){
'use strict';

/* Linked-item navigation is the only place where lesson-return buttons are shown. */
const __baseOpenQuiz=window.openQuiz;
window.openQuiz=async function(courseId,quizId,fromLesson=false){
  if(fromLesson){
    try{window.pauseLessonForInternalNavigation?.();}catch(_e){}
    window.__quizOpenedFromLesson={courseId,lessonId:activeLessonId,quizId};
  }
  const result=await __baseOpenQuiz.apply(this,arguments);
  const nav=document.getElementById('quizRouteNav');
  if(nav) nav.style.display=fromLesson?'flex':'none';
  return result;
};
const __baseOpenAssignment=window.openAssignmentDetail;
window.openAssignmentDetail=async function(courseId,assignmentId,fromLesson=false){
  if(fromLesson){
    try{window.pauseLessonForInternalNavigation?.();}catch(_e){}
    window.__assignmentOpenedFromLesson={courseId,lessonId:activeLessonId,assignmentId};
  }
  const result=await __baseOpenAssignment.apply(this,arguments);
  const nav=document.getElementById('assignmentRouteNav');
  if(nav) nav.style.display=fromLesson?'flex':'none';
  return result;
};

function resumeLessonFromInternalPage(courseId,lessonId,fromFiles=false){
  if(!courseId||!lessonId)return false;
  if(String(activeCourseId||'')!==String(courseId)||String(activeLessonId||'')!==String(lessonId)||!lessonPlayer){
    try{__restoreLessonAndPlay(courseId,lessonId);return true;}catch(e){return false;}
  }
  try{
    document.getElementById('quizOverlay')?.classList.remove('active');
    document.getElementById('courseAssignmentDetailPage')?.classList.remove('active');
    const fp=document.getElementById('courseFilesPage');if(fp){fp.classList.remove('active');fp.style.display='none';}
    activeCourseId=courseId;activeLessonId=lessonId;currentCoursePage='lessonPlayer';
    if(typeof __origSwitchCoursePage==='function')__origSwitchCoursePage('lessonPlayer');
    else document.getElementById('courseLessonPlayerPage')?.classList.add('active');
    window.__lessonResumeAutoplay=false;
    let saved=Number(window.__lessonResumePosition||0);
    try{const uid=currentUser?.uid||'guest';const raw=localStorage.getItem(`ananas.lessonResume.${uid}.${courseId}.${lessonId}`);const d=raw?JSON.parse(raw)||{}:{};saved=Math.max(saved,Number(d.position||0));}catch(e){}
    window.__lessonResumePosition=Math.max(0,saved);
    window.__allowedLessonSeekUntil=Date.now()+2200;
    if(saved>0.5){try{lessonPlayer.seekTo(saved,true);}catch(e){try{lessonPlayer.seekTo(saved);}catch(_){} }showLessonResumeIndicator(saved);}
    /* Play immediately in the same click task so mobile browsers keep the user gesture. */
    try{const p=typeof lessonPlayer.playVideo==='function'?lessonPlayer.playVideo():lessonPlayer.play?.();if(p?.catch)p.catch(()=>{});}catch(e){}
    updateLessonControls();
    window.__lessonResumeOnReturn=null;
    window.__lessonReturnContext=null;
    try{persistCourseState();}catch(e){}
    /* Reconcile with Firestore after playback has already resumed. */
    try{
      const ref=lessonProgressRef(courseId,lessonId);
      ref?.get?.().then(snap=>{
        if(!snap?.exists)return;
        const serverPos=Number(snap.data()?.lastPosition||0);
        if(serverPos>saved+1.5 && String(activeLessonId)===String(lessonId) && currentCoursePage==='lessonPlayer'){
          window.__allowedLessonSeekUntil=Date.now()+1200;
          try{lessonPlayer.seekTo(serverPos,true);}catch(e){}
          window.__lessonResumePosition=serverPos;
        }
      }).catch(()=>{});
    }catch(e){}
    return true;
  }catch(e){console.warn('resume existing lesson failed',e);return false;}
}
window.resumeLessonFromInternalPage=resumeLessonFromInternalPage;

async function __restoreLessonAndPlay(courseId,lessonId){
  if(!courseId||!lessonId)return;
  window.__lessonResumePosition=0;
  try{
    const ref=db.collection('users').doc(currentUser.uid).collection('courseProgress').doc(courseId).collection('lessons').doc(lessonId);
    const snap=await ref.get();if(snap.exists)window.__lessonResumePosition=Number(snap.data()?.lastPosition||0);
    const st=await db.collection('users').doc(currentUser.uid).collection('courseState').doc(courseId).get();
    if(st.exists&&String(st.data()?.lessonId)===String(lessonId))window.__lessonResumePosition=Math.max(window.__lessonResumePosition,Number(st.data()?.lessonTime||0));
  }catch(e){}
  window.__lessonResumeAutoplay=true;
  activeCourseId=courseId;activeLessonId=lessonId;currentCoursePage='learning';
  document.getElementById('quizOverlay')?.classList.remove('active');
  document.getElementById('courseAssignmentDetailPage')?.classList.remove('active');
  __origSwitchCoursePage('learning');
  const wait=()=>{if(Array.isArray(lessonListCache)&&lessonListCache.some(l=>String(l.id)===String(lessonId))){openLessonPlayer(courseId,lessonId);}else setTimeout(wait,100);};
  wait();
}
window.returnToQuizLesson=function(){const x=window.__quizOpenedFromLesson||{};const cid=x.courseId||activeCourseId,lid=x.lessonId||activeLessonId;const ok=resumeLessonFromInternalPage(cid,lid);return ok?Promise.resolve(true):__restoreLessonAndPlay(cid,lid);};
window.returnToAssignmentLesson=function(){const x=window.__assignmentOpenedFromLesson||{};const cid=x.courseId||activeCourseId,lid=x.lessonId||activeLessonId;const ok=resumeLessonFromInternalPage(cid,lid);return ok?Promise.resolve(true):__restoreLessonAndPlay(cid,lid);};

/* Ensure YouTube autoplay/resume also works when the iframe API loads after this patch. */
function installYTResume(){
 if(!window.YT||!YT.Player||window.__ananasYTResumePatched)return;
 const Orig=YT.Player;if(Orig.__ananasWrapped)return;
 function Wrapped(container,opts){
   opts=opts||{};opts.events=opts.events||{};const old=opts.events.onReady;
   opts.events.onReady=async function(ev){if(typeof old==='function')await old(ev);const p=lessonPlayer;const t=Number(window.__lessonResumePosition||0);if(p&&t>2){try{p.seekTo(t,true);}catch(e){}}if(p&&window.__lessonResumeAutoplay){window.__lessonResumeAutoplay=false;setTimeout(()=>{try{p.playVideo();}catch(e){}},120);}};
   return new Orig(container,opts);
 }
 Wrapped.prototype=Orig.prototype;Wrapped.__ananasWrapped=true;YT.Player=Wrapped;window.__ananasYTResumePatched=true;
}
try{installYTResume();}catch(e){}
const oldYTReady=window.onYouTubeIframeAPIReady;
window.onYouTubeIframeAPIReady=function(){if(typeof oldYTReady==='function')oldYTReady();setTimeout(installYTResume,0);};

/* Completed lessons are visibly green; completion remains account-scoped in Firestore. */
const css=document.createElement('style');css.textContent=`
.lesson-card.completed{border-color:rgba(34,197,94,.75)!important;background:linear-gradient(180deg,var(--bg-card),rgba(34,197,94,.06))!important;box-shadow:0 6px 22px rgba(34,197,94,.10)!important;}
.lesson-card.completed .card-actions button{background:linear-gradient(135deg,#16a34a,#22c55e)!important;color:#fff!important;}
#codeLifecycleTabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px;}
#codeLifecycleTabs button{border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-primary);padding:9px 14px;border-radius:12px;font-family:inherit;font-weight:800;cursor:pointer;}
#codeLifecycleTabs button.active{background:var(--accent-gradient);color:#fff;border-color:transparent;}
.code-card-button{width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg-secondary);color:var(--text-primary);font-family:inherit;font-weight:800;cursor:pointer;text-align:right;}
.code-card-button small{color:var(--text-muted);direction:ltr;}
.code-card-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}
#codeDetailModal{max-width:620px!important;max-height:80vh;overflow:auto;}
@media(max-width:768px){
 #courseDetailView{top:var(--nav-height-mobile,70px)!important;bottom:calc(66px + env(safe-area-inset-bottom))!important;}
 #courseDetailView>*{box-sizing:border-box!important;}
 #manageCodesModal{max-height:calc(100dvh - var(--nav-height-mobile,70px) - 12px)!important;overflow-y:auto!important;margin-bottom:calc(66px + env(safe-area-inset-bottom))!important;}
 #codeLifecycleTabs{display:grid!important;grid-template-columns:1fr!important;}
 #codesTable{display:block!important;overflow-x:hidden!important;width:100%!important;}
 #codesTable thead{display:none!important;}
 #codesTable tbody,#codesTable tr,#codesTable td{display:block!important;width:100%!important;box-sizing:border-box!important;}
 #codesTable tr{margin-bottom:10px;}
}
`;
document.head.appendChild(css);

/* Make terms management a true standalone control, not part of the codes form. */
function ensureStandaloneTerms(){
 const inside=document.getElementById('manageTermsBtn');if(inside)inside.remove();
 const codes=document.getElementById('manageCodesBtn');if(!codes||document.getElementById('manageTermsStandaloneBtn'))return;
 const b=document.createElement('button');b.id='manageTermsStandaloneBtn';b.className=codes.className;b.innerHTML='<i class="fas fa-file-contract"></i> إدارة الشروط والأحكام';b.title='إدارة الشروط والأحكام';b.onclick=()=>window.openTermsEditor();codes.parentElement?.insertBefore(b,codes.nextSibling);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensureStandaloneTerms);else ensureStandaloneTerms();

/* Public terms link always shows the current/latest course terms. */
const tl=document.getElementById('enrollCodeTermsLink');if(tl)tl.onclick=e=>{e.preventDefault();window.openEnrollmentTermsPreview();};

/* Before leaving/suspension, force the latest position into Firestore. */
window.saveLessonPositionBeforeLeaving=async function(){
  try{
    await window.saveLessonProgressNow?.();
    await window.persistCourseState?.();
  }catch(e){console.warn('تعذر حفظ آخر نقطة للحصة:',e);}
};

})();
