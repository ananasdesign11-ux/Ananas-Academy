(function(){
'use strict';

/* ---------- A. Lesson progress is account data, not localStorage ---------- */
let progressWriteTimer=null, progressWriteBusy=false;
function lessonProgressRef(courseId,lessonId){
  if(!currentUser||!courseId||!lessonId)return null;
  return db.collection('users').doc(currentUser.uid).collection('courseProgress').doc(courseId).collection('lessons').doc(lessonId);
}
function lessonResumeStorageKey(courseId,lessonId){
  return `ananas.lessonResume.${currentUser?.uid||'guest'}.${courseId}.${lessonId}`;
}
function writeLocalLessonResume(courseId,lessonId,pos,duration){
  try{
    localStorage.setItem(lessonResumeStorageKey(courseId,lessonId),JSON.stringify({position:Number(pos)||0,duration:Number(duration)||0,updatedAt:Date.now()}));
  }catch(e){}
}
function readLocalLessonResume(courseId,lessonId){
  try{const raw=localStorage.getItem(lessonResumeStorageKey(courseId,lessonId));return raw?JSON.parse(raw)||{}:{};}catch(e){return {};}
}
async function saveLessonProgressNow(){
  if(!currentUser||!activeCourseId||!activeLessonId||!lessonPlayer)return;
  if(window.__lessonProgressWriteBusy)return;
  try{
    window.__lessonProgressWriteBusy=true;
    const pos=Number(lessonPlayer.getCurrentTime?.()||0);
    const duration=Number(lessonPlayer.getDuration?.()||lessonWatchState.duration||0);
    if(!Number.isFinite(pos)||!Number.isFinite(duration)||duration<=0)return;
    const percent=Math.max(0,Math.min(100,(pos/duration)*100));
    writeLocalLessonResume(activeCourseId,activeLessonId,pos,duration);
    window.lessonProgressCache=window.lessonProgressCache||{};
    window.lessonProgressCache[activeLessonId]={percent,position:pos,duration};
    const ref=lessonProgressRef(activeCourseId,activeLessonId);
    if(ref){
      await ref.set({
        lessonId:activeLessonId,courseId:activeCourseId,
        lastPosition:pos,position:pos,
        maxWatchedSeconds:Math.max(Number(lessonWatchState.watchedSeconds||0),pos),
        watchedPlaybackSeconds:Number(lessonWatchState.watchedSeconds||0),
        duration,percent,progress:percent,
        updatedAt:firebase.firestore.FieldValue.serverTimestamp()
      },{merge:true});
    }
    if(typeof window.persistCourseState==='function') await window.persistCourseState();
  }catch(e){console.warn('تعذر حفظ تقدم الحصة:',e);}
  finally{window.__lessonProgressWriteBusy=false;}
}
window.saveLessonProgressNow=saveLessonProgressNow;
window.prepareLessonResume=async function(courseId,lessonId){
  if(!currentUser)return;
  try{
    let best=Number(readLocalLessonResume(courseId,lessonId).position||0);
    const ref=lessonProgressRef(courseId,lessonId);const snap=await ref?.get();
    if(snap?.exists){
      const d=snap.data()||{};
      lessonWatchState.watchedSeconds=Math.max(0,Number(d.watchedPlaybackSeconds||0));
      best=Math.max(best,Number(d.lastPosition||0));
    }
    const st=await db.collection('users').doc(currentUser.uid).collection('courseState').doc(courseId).get();
    if(st.exists){
      const d=st.data()||{};
      if(String(d.lessonId)===String(lessonId))best=Math.max(best,Number(d.lessonTime||0));
    }
    window.__lessonResumePosition=Math.max(0,best);
  }catch(e){window.__lessonResumePosition=Math.max(0,Number(readLocalLessonResume(courseId,lessonId).position||0));}
};
/* Persist watched progress while playing; this supplements Firestore and local resume state. */
setInterval(()=>{if(currentUser&&activeCourseId&&activeLessonId&&lessonPlayerReady&&lessonPlayer){saveLessonProgressNow();}},5000);

/* ---------- B. One-time codes, lifetime uniqueness, details and tabs ---------- */
function normCode(v){return String(v||'').toUpperCase().replace(/\s+/g,'').trim();}
async function archiveCode(courseId,data,reason){
  const n=normCode(data?.normalizedCode||data?.code);if(!n)return false;
  const payload={normalizedCode:n,code:data?.code||n,reason:reason||'deleted',archivedAt:firebase.firestore.FieldValue.serverTimestamp()};
  await db.collection('courses').doc(courseId).collection('codeArchive').doc(n).set(payload,{merge:true});
  return true;
}
async function isCodePermanentlyArchived(courseId,rawCode){
  const n=normCode(rawCode);if(!n)return false;
  const keys=[...new Set([n,n.toLowerCase()])];
  const snaps=await Promise.all(keys.map(k=>db.collection('courses').doc(courseId).collection('codeArchive').doc(k).get()));
  return snaps.some(s=>s.exists);
}
window.isCodePermanentlyArchived=isCodePermanentlyArchived;
const oldLoadCodes=window.loadCodesForCourse;
window.loadCodesForCourse=async function(courseId){
  if(!isAdmin)return;
  const tbody=document.getElementById('codesTableBody');if(!tbody)return;
  try{
    const snap=await db.collection('courses').doc(courseId).collection('codes').get();
    let host=document.getElementById('codeLifecycleTabs');
    if(!host){
      host=document.createElement('div');host.id='codeLifecycleTabs';host.innerHTML='<button data-filter="unused">الأكواد غير المستخدمة</button><button data-filter="used">الأكواد المستخدمة</button><button data-filter="expired">الأكواد المنتهية</button>';tbody.closest('table')?.parentElement?.insertBefore(host,tbody.closest('table'));
      host.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{host.querySelectorAll('button').forEach(x=>x.classList.remove('active'));b.classList.add('active');window.__codeLifecycleFilter=b.dataset.filter;window.loadCodesForCourse(courseId);}));
    }
    if(!window.__codeLifecycleFilter)window.__codeLifecycleFilter='unused';
    host.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.filter===window.__codeLifecycleFilter));
    const rows=[];snap.forEach(doc=>{const c=doc.data()||{}, used=Number(c.usedCount||0)>0, end=c.endTime?.toDate?c.endTime.toDate():c.endTime?new Date(c.endTime):null, expired=!!end&&end.getTime()<Date.now();let category=expired?'expired':used?'used':'unused';if(category!==window.__codeLifecycleFilter)return;const info=Array.isArray(c.usedByInfo)?c.usedByInfo:[];const name=info[0]?.name||'كود غير مستخدم';const label=category==='used'?name:(c.code||'كود');rows.push(`<tr data-code-row="${doc.id}"><td colspan="6"><button class="code-card-button" onclick="__codeDetail('${courseId}','${doc.id}')"><span>${escapeHtml(label)}</span><small>${escapeHtml(c.code||'')}</small></button><div class="code-card-actions"><button class="code-action-btn danger" onclick="toggleEnrollmentCode('${doc.id}',${!!c.disabled})">${c.disabled?'إلغاء الإيقاف':'إيقاف'}</button><button class="code-action-btn danger" onclick="deleteEnrollmentCode('${doc.id}')">حذف</button></div></td></tr>`);});
    tbody.innerHTML=rows.length?rows.join(''):'<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:30px">لا توجد أكواد في هذه القائمة.</td></tr>';
  }catch(e){console.error(e);showCustomAlert('خطأ','تعذر تحميل الأكواد.');}
};

/* Delete = archive forever + block the linked account immediately. */
window.deleteEnrollmentCode=async function(codeId){
 if(!isAdmin||!activeCourseId)return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
 showCustomConfirm('حذف الكود','سيتم حذف الكود وأرشفته نهائيًا ومنع الحساب المرتبط به من الدخول حتى يستخدم كودًا جديدًا. هل أنت متأكد؟',async()=>{
  try{const ref=db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId),snap=await ref.get();if(!snap.exists)return;const d=snap.data()||{};await archiveCode(activeCourseId,d,'deleted');const batch=db.batch();for(const uid of (d.usedBy||[])){batch.set(db.collection('users').doc(String(uid)).collection('enrolledCourses').doc(activeCourseId),{codeDeleted:true,accessBlocked:true,accessBlockReason:'تم حذف كود الاشتراك. يجب استخدام كود جديد.',accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});}await batch.commit();await ref.delete();document.getElementById('codeDetailModalV12')?.classList.remove('active');await window.loadCodesForCourse(activeCourseId);showCustomAlert('تم الحذف','تم حذف الكود وأرشفته نهائيًا.');}catch(e){showCustomAlert('خطأ','تعذر حذف الكود: '+e.message);}
 });
};

/* Create: no expiry is allowed; max one account; archived/deleted codes can never be reused. */
window.createNewCode=async function(){
 if(!isAdmin||!activeCourseId)return;const codeVal=safeGetValue('newCodeInput').trim(),n=normCode(codeVal),startStr=safeGetValue('codeStartDate'),endStr=safeGetValue('codeEndDate');
 if(!codeVal||!startStr)return showCustomAlert('خطأ','أدخل الكود وتاريخ البدء.');
 try{
   const archived=await isCodePermanentlyArchived(activeCourseId,n);
   if(archived)return showCustomAlert('خطأ','هذا الكود تم حذفه أو أرشفته سابقًا ولا يمكن إنشاء كود مطابق له مرة أخرى.');
   const active=await db.collection('courses').doc(activeCourseId).collection('codes').get();
   if(active.docs.some(d=>normCode(d.data()?.normalizedCode||d.data()?.code)===n))return showCustomAlert('خطأ','هذا الكود موجود بالفعل.');
   const start=new Date(startStr),end=endStr?new Date(endStr):null;
   await db.collection('courses').doc(activeCourseId).collection('codes').add({code:codeVal,normalizedCode:n,startTime:firebase.firestore.Timestamp.fromDate(start),endTime:end?firebase.firestore.Timestamp.fromDate(end):null,maxUses:1,usedCount:0,usedBy:[],usedByInfo:[],revokedUsers:[],blockedUsers:[],disabled:false,suspendedUntil:null,suspensionReason:null,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
   document.getElementById('newCodeInput').value='';
   await window.loadCodesForCourse(activeCourseId);
   showCustomAlert('تم الإنشاء','تم إنشاء الكود.');
 }catch(e){showCustomAlert('خطأ','تعذر إنشاء الكود: '+e.message);}
};

/* ---------- C. Separate Terms button ---------- */
function setupTermsButton(){
 const old=document.getElementById('manageTermsBtn');if(old)old.remove();
 if(document.getElementById('manageTermsStandaloneBtn'))return;
 const codeBtn=document.getElementById('manageCodesBtn');if(!codeBtn)return;
 const b=document.createElement('button');b.id='manageTermsStandaloneBtn';b.className=codeBtn.className;b.title='إدارة الشروط والأحكام';b.innerHTML='<i class="fas fa-file-contract"></i> إدارة الشروط والأحكام';b.onclick=()=>window.openTermsEditor();codeBtn.parentElement?.insertBefore(b,codeBtn.nextSibling);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setupTermsButton);else setupTermsButton();

/* Latest terms are always shown in the public preview; accepted terms remain snapshotted in enrollment. */
const termsLink=document.getElementById('enrollCodeTermsLink');if(termsLink)termsLink.onclick=e=>{e.preventDefault();window.openEnrollmentTermsPreview();};

/* ---------- D. Mobile content viewport: fixed bars are never content ---------- */
const st=document.createElement('style');st.textContent=`
@media(max-width:768px){
 :root{--ananas-top:var(--nav-height-mobile,70px);--ananas-bottom:calc(66px + env(safe-area-inset-bottom));}
 body{padding-top:var(--ananas-top)!important;padding-bottom:var(--ananas-bottom)!important;overflow:hidden!important;}
 #mobileBottomNav{position:fixed!important;left:0!important;right:0!important;bottom:0!important;height:var(--ananas-bottom)!important;z-index:10000!important;}
 .navbar{position:fixed!important;top:0!important;left:0!important;right:0!important;height:var(--ananas-top)!important;z-index:10001!important;}
 #courseDetailView{position:fixed!important;top:var(--ananas-top)!important;bottom:var(--ananas-bottom)!important;left:0!important;right:0!important;height:auto!important;min-height:0!important;overflow:hidden!important;}
 #courseDetailView>.course-overview,#courseDetailView>#courseDashboard,#courseDetailView>#courseLessonsPage,#courseDetailView>#courseLessonPlayerPage,#courseDetailView>#courseQuizzesPage,#courseDetailView>#courseAssignmentsPage,#courseDetailView>#courseChatPage{height:100%!important;max-height:none!important;min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important;padding:16px 12px 24px!important;box-sizing:border-box!important;}
 #codeLifecycleTabs{display:grid;grid-template-columns:1fr;gap:8px;margin:10px 0;}
 #codeLifecycleTabs button{padding:10px;border:1px solid var(--border);border-radius:12px;background:var(--bg-secondary);color:var(--text-primary);font-family:inherit;font-weight:800;cursor:pointer;}
 #codeLifecycleTabs button.active{background:var(--accent-gradient);color:#fff;border-color:transparent;}
 .code-card-button{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--bg-secondary);color:var(--text-primary);font-family:inherit;font-weight:800;cursor:pointer;text-align:right;}
 .code-card-button small{color:var(--text-muted);font-weight:600;direction:ltr;}
 .code-card-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;}
 #manageCodesModal .admin-table{display:block;overflow-x:auto;max-width:100%;}
 #manageCodesModal{max-height:calc(100dvh - var(--ananas-top) - 20px);overflow-y:auto;}
}
`;
document.head.appendChild(st);

})();
