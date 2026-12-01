(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asDate=v=>{try{return v?.toDate?v.toDate():(v?new Date(v):null)}catch(_){return null}};
const nowMs=()=>Date.now();

/* ---------- UI: global-code suspension is different from per-user suspension ---------- */
(function ensureDurationChoices(){
  const wrap=$('courseSuspendDurationChoices');
  if(!wrap)return;
  if(!wrap.querySelector('[data-duration="14d"]')){
    const b=document.createElement('button');
    b.type='button';b.className='suspend-duration-choice';b.dataset.duration='14d';
    b.innerHTML='<i class="fas fa-calendar-days"></i><span>14 يومًا</span>';
    const custom=wrap.querySelector('[data-duration="custom"]');
    wrap.insertBefore(b,custom||null);
  }
  const form=$('courseAccessSuspendModal');
  if(form){
    const title=form.querySelector('h3'); if(title) title.textContent='إيقاف كود الاشتراك';
    const label=$('suspendCodeLabel'); if(label) label.style.cssText='font-weight:800;margin-bottom:10px;';
    const users=$('courseAccessSuspendModal')?.querySelector('.code-suspend-users');
    if(users){
      users.style.display='none';
       const note=document.createElement('div');
       note.id='globalCodeSuspendNote';
       note.innerHTML='<div class="suspend-account-avatar" id="globalCodeSuspendAvatar"><i class="fas fa-user"></i></div><div class="suspend-account-copy"><strong id="globalCodeSuspendName">جاري تحميل بيانات الحساب...</strong><small class="suspend-account-email" id="globalCodeSuspendEmail">جاري تحميل البريد الإلكتروني...</small></div>';
       users.parentNode.insertBefore(note,users);
    }
    const btn=$('confirmCourseSuspendBtn'); if(btn) btn.textContent='إيقاف الكود';
  }
  // Rebind only once for our new option buttons.
  if(!window.__aaCodeV11DurationBound){
    window.__aaCodeV11DurationBound=true;
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('.suspend-duration-choice');
      if(!b)return;
      const s=$('courseSuspendDuration'); if(s)s.value=b.dataset.duration;
      document.querySelectorAll('.suspend-duration-choice').forEach(x=>x.classList.toggle('active',x===b));
      const custom=$('courseSuspendCustomWrap'); if(custom)custom.style.display=b.dataset.duration==='custom'?'block':'none';
    },true);
  }
})();

/* ---------- Helpers to keep the access state correct ---------- */
async function normalizeCodeState(courseId, codeId, data){
  const c={...(data||{})};
  const end=asDate(c.endTime); const until=asDate(c.suspendedUntil); const now=nowMs();
  if(c.disabled && until && until.getTime()<=now){
    await db.collection('courses').doc(courseId).collection('codes').doc(codeId).update({
      disabled:false,suspendedUntil:null,suspensionReason:null,suspensionMode:null,
      suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()
    }).catch(()=>{});
    c.disabled=false;c.suspendedUntil=null;c.suspensionReason=null;c.suspensionMode=null;
  }
  return c;
}

function codeStatus(c){
  const end=asDate(c.endTime), until=asDate(c.suspendedUntil), now=nowMs();
  if(end && !isNaN(end.getTime()) && end.getTime()<=now) return {key:'expired',label:'منتهي',color:'#e67e22'};
  if(c.disabled && (!until || until.getTime()>now)) return {key:'suspended',label:'موقوف',color:'#e74c3c',until};
  const used=Number(c.usedCount||0), max=Number(c.maxUses||1);
  if(used>=max) return {key:'active-full',label:'نشط فعال',color:'#16a085'};
  return {key:'active',label:'نشط فعال',color:'#16a085'};
}

/* ---------- Rebuild the code table renderer ---------- */
window.loadCodesForCourse=async function(courseId){
  if(!isAdmin||!courseId)return;
  const tbody=$('codesTableBody'); if(!tbody)return;
  tbody.innerHTML='<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:22px">جاري تحميل الأكواد...</td></tr>';
  try{
    const snap=await db.collection('courses').doc(courseId).collection('codes').orderBy('createdAt','desc').get();
    if(snap.empty){tbody.innerHTML='<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:22px">لا توجد أكواد بعد.</td></tr>';return;}
    const rows=[];
    for(const d of snap.docs){
      let c=await normalizeCodeState(courseId,d.id,d.data()||{});
      // Permanently deleted/archived codes must never appear in any lifecycle list.
      // This also repairs legacy records that were archived but left behind in /codes.
      try{
        if(await window.isCodePermanentlyArchived?.(courseId,c.normalizedCode||c.code)){
          await d.ref.delete();
          continue;
        }
        // Legacy subscription deletion used revokedUsers before the final lifecycle rule.
        // Treat any such code as permanently deleted as well.
        if(Array.isArray(c.revokedUsers)&&c.revokedUsers.length){
          await archiveCode(courseId,c,'deleted');
          await d.ref.delete();
          continue;
        }
      }catch(cleanErr){
        console.warn('legacy deleted code cleanup',d.id,cleanErr);
        // Never render a code that is explicitly marked as revoked even if cleanup failed.
        if(Array.isArray(c.revokedUsers)&&c.revokedUsers.length) continue;
      }
      const st=codeStatus(c);
      const start=asDate(c.startTime),end=asDate(c.endTime);
      const startTxt=start?start.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):'—';
      const endTxt=end?end.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):'مفتوح';
      const untilTxt=st.until?st.until.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):'';
      const used=Number(c.usedCount||0),max=Number(c.maxUses||1);
      const toggle=st.key==='suspended'
        ? `<button class="code-action-btn success" onclick="toggleEnrollmentCode('${esc(d.id)}',true)">إلغاء الإيقاف</button>`
        : st.key==='expired'
          ? `<button class="code-action-btn" disabled style="opacity:.55;cursor:not-allowed">منتهي</button>`
          : `<button class="code-action-btn danger" onclick="toggleEnrollmentCode('${esc(d.id)}',false)">إيقاف الكود</button>`;
      rows.push(`<tr data-code-row="${esc(d.id)}">
        <td><strong>${esc(c.code||d.id)}</strong><div style="color:var(--text-muted);font-size:.74rem;margin-top:4px">${st.key==='suspended'&&untilTxt?`الإيقاف حتى ${esc(untilTxt)}`:''}</div></td>
        <td>${esc(startTxt)}</td>
        <td>${esc(endTxt)}</td>
        <td>${used}/${max}</td>
        <td><span style="color:${st.color};font-weight:800">${st.label}</span></td>
        <td><div class="code-actions">${toggle}${used?`<button class="code-action-btn" onclick="manageCodeUsers('${esc(d.id)}')">المستخدمون (${used})</button>`:''}<button class="code-action-btn danger" onclick="deleteEnrollmentCode('${esc(d.id)}')">حذف</button></div></td>
      </tr>`);
    }
    tbody.innerHTML=rows.join('');
  }catch(e){console.error('load codes v11',e);tbody.innerHTML='<tr><td colspan="6" style="text-align:center;color:#e74c3c;padding:22px">تعذر تحميل الأكواد.</td></tr>';}
};

/* ---------- Open the global suspension modal ---------- */
window.toggleEnrollmentCode=async function(codeId,currentlySuspended){
  if(!isAdmin||!activeCourseId)return showCustomAlert?.('غير مسموح','هذه العملية للمشرف فقط.');
  const ref=db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId);
  const snap=await ref.get(); if(!snap.exists)return showCustomAlert?.('خطأ','الكود غير موجود.');
  const c=await normalizeCodeState(activeCourseId,codeId,snap.data()||{});
  if(codeStatus(c).key==='expired')return showCustomAlert?.('الكود منتهي','هذا الكود منتهي ولا يمكن إيقافه أو إعادة تشغيله.');
  if(currentlySuspended || codeStatus(c).key==='suspended'){
    try{
      await ref.update({disabled:false,suspendedUntil:null,suspensionReason:null,suspensionMode:null,suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()});
      await window.loadCodesForCourse(activeCourseId);
      showCustomAlert?.('تم الإلغاء','تم إلغاء إيقاف الكود، وعاد الكود نشطًا. سيتم السماح للحسابات بالدخول مجددًا.');
    }catch(e){showCustomAlert?.('خطأ','تعذر إلغاء إيقاف الكود: '+e.message);}
    return;
  }
  window.__aaCodeSuspendTarget=codeId;
  $('suspendCodeLabel').textContent=`الكود: ${c.code||codeId}`;
  $('courseSuspendDuration').value='1d';
  document.querySelectorAll('.suspend-duration-choice').forEach(b=>b.classList.toggle('active',b.dataset.duration==='1d'));
  $('courseSuspendUntil').value='';
  $('courseSuspendReason').value='';
  $('courseSuspendCustomWrap').style.display='none';

  $('courseAccessSuspendModal').classList.add('active');
};

/* ---------- Save global suspension */
(function rebindGlobalSuspendSave(){
  const btn=$('confirmCourseSuspendBtn'); if(!btn||window.__aaGlobalSuspendBound)return;
  window.__aaGlobalSuspendBound=true;
  btn.onclick=async function(){
    if(!isAdmin||!activeCourseId||!window.__aaCodeSuspendTarget)return;
    const mode=$('courseSuspendDuration').value;
    const reason=$('courseSuspendReason').value.trim();
    let until=null;
    if(mode==='custom'){
      const raw=$('courseSuspendUntil').value;
      if(!raw)return showCustomAlert?.('تنبيه','حدد تاريخ ووقت انتهاء الإيقاف.');
      const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
      if(!m)return showCustomAlert?.('تنبيه','أدخل تاريخًا ووقتًا صحيحين.');
      until=new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+03:00`);
      if(isNaN(until.getTime())||until.getTime()<=Date.now())return showCustomAlert?.('تنبيه','وقت الانتهاء يجب أن يكون في المستقبل.');
    }else if(mode!=='permanent'){
      const days=({'1d':1,'3d':3,'7d':7,'14d':14,'30d':30})[mode];
      if(!days)return showCustomAlert?.('تنبيه','مدة الإيقاف غير صحيحة.');
      until=new Date(Date.now()+days*86400000);
    }
    const codeId=window.__aaCodeSuspendTarget;
    const codeRef=db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId);
    try{
      btn.disabled=true;const old=btn.textContent;btn.textContent='جاري إيقاف الكود...';
      await codeRef.update({
        disabled:true,
        suspendedUntil:until?firebase.firestore.Timestamp.fromDate(until):null,
        suspensionReason:reason||null,
        suspensionMode:'global',
        suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),
        suspensionUpdatedBy:currentUser?.uid||null
      });
      $('courseAccessSuspendModal').classList.remove('active');
      await window.loadCodesForCourse(activeCourseId);
      showCustomAlert?.('تم الإيقاف',until?`تم إيقاف الكود حتى ${until.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}.`:'تم إيقاف الكود حتى تلغي الإيقاف يدويًا.');
    }catch(e){showCustomAlert?.('خطأ','تعذر إيقاف الكود: '+e.message);}
    finally{btn.disabled=false;btn.textContent='إيقاف الكود';}
  };
})();

/* ---------- Client-side instant ejection and automatic timed restoration ---------- */
function aaSafeEject(reason){
  if(typeof window.aaEjectFromCourse==='function')return window.aaEjectFromCourse(reason);
  try{ if(window.__aaExpiryUnsub)window.__aaExpiryUnsub(); }catch(_){ }
  try{ if(window.__aaExpiryCodeUnsub)window.__aaExpiryCodeUnsub(); }catch(_){ }
  try{ window.mobileNavigate?.('courses'); }catch(_){ }
  try{ if(window.activeCourseId!==undefined)window.activeCourseId=null; }catch(_){ }
  if(reason)showCustomAlert?.('تم إنهاء الدخول',reason);
}

async function aaInspectEnrollment(courseId){
  if(!currentUser||!courseId||isAdmin)return;
  const er=db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId);
  const snap=await er.get();if(!snap.exists)return aaSafeEject('لم يعد لديك اشتراك فعال في هذه الدورة.');
  const e=snap.data()||{};if(e.enrollmentActive===false)return;if(!e.codeId)return;
  const cr=db.collection('courses').doc(courseId).collection('codes').doc(e.codeId);
  const cs=await cr.get();if(!cs.exists)return aaSafeEject('تم إنهاء كود الاشتراك المرتبط بحسابك.');
  const c=cs.data()||{};const now=Date.now();
  const end=asDate(c.endTime),until=asDate(c.suspendedUntil);
  if(end&&end.getTime()<=now)return aaSafeEject('انتهى كود الاشتراك، وتم إخراجك من الدورة.');
  if(end){setTimeout(()=>aaInspectEnrollment(courseId),Math.max(100,end.getTime()-now+100));}
  if(c.disabled&&(!until||until.getTime()>now))return aaSafeEject(until?`تم إيقاف كود الاشتراك حتى ${until.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}.`:'تم إيقاف كود الاشتراك حتى تلغي الإيقاف يدويًا.');
  if(c.disabled&&until&&until.getTime()<=now){await cr.update({disabled:false,suspendedUntil:null,suspensionReason:null,suspensionMode:null}).catch(()=>{});}
  if(!c.disabled&&until&&until.getTime()>now){setTimeout(()=>aaInspectEnrollment(courseId),until.getTime()-now+100);}
  const block=(Array.isArray(c.blockedUsers)?c.blockedUsers:[]).find(x=>String(typeof x==='string'?x:x?.uid)===String(currentUser.uid));
  if(block){const bu=asDate(block.suspendedUntil);if(!bu||bu.getTime()>now)return aaSafeEject('تم إيقاف دخولك إلى هذه الدورة.');setTimeout(()=>aaInspectEnrollment(courseId),Math.max(100,bu.getTime()-now+100));}
}
window.aaInspectEnrollment=aaInspectEnrollment;

/* Add a listener that reacts to code changes immediately for the currently open course. */
if(!window.__aaCodeLiveGuardBound){
  window.__aaCodeLiveGuardBound=true;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&window.activeCourseId)aaInspectEnrollment(window.activeCourseId).catch(()=>{});});
  const oldSwitch=window.switchCoursePage;
  if(typeof oldSwitch==='function'&&!oldSwitch.__aaCodeGuard){
    const wrap=function(target){const r=oldSwitch.apply(this,arguments);if(window.activeCourseId&&!isAdmin)aaInspectEnrollment(window.activeCourseId).catch(()=>{});return r;};wrap.__aaCodeGuard=true;window.switchCoursePage=wrap;
  }
}

/* Logout: always go to the main courses page before sign-out. */
const oldSignOut=window.signOutUser;
if(typeof oldSignOut==='function'&&!oldSignOut.__aaLogoutCodeGuard){
  const wrap=async function(){try{if(window.activeCourseId&&!isAdmin)aaSafeEject('تم تسجيل الخروج من الدورة.');}catch(_){}try{window.mobileNavigate?.('courses');}catch(_){}return oldSignOut.apply(this,arguments);};wrap.__aaLogoutCodeGuard=true;window.signOutUser=wrap;
}

/* Basic visual states for the modal. */
const s=document.createElement('style');s.textContent=`
#courseAccessSuspendModal .code-suspend-users{display:none!important}
#courseAccessSuspendModal .suspend-duration-choices{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#courseAccessSuspendModal .suspend-duration-choice{min-height:52px}
#courseAccessSuspendModal #globalCodeSuspendNote{padding:13px 14px;border:1px solid var(--border);border-radius:16px;background:var(--bg-secondary);margin:0 0 12px;display:flex;align-items:center;gap:12px;line-height:1.45;}
#courseAccessSuspendModal .suspend-account-avatar{width:52px;height:52px;flex:0 0 52px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:var(--accent-gradient);color:#fff;font-weight:900;font-size:1.15rem;border:2px solid rgba(108,92,231,.18);}
#courseAccessSuspendModal .suspend-account-avatar img{width:100%;height:100%;object-fit:cover;display:block;}
#courseAccessSuspendModal .suspend-account-copy{min-width:0;flex:1;}
#courseAccessSuspendModal .suspend-account-copy strong{display:block;font-size:.96rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#courseAccessSuspendModal .suspend-account-copy small{display:block;color:var(--text-muted);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#courseAccessSuspendModal .suspend-account-copy .suspend-account-email{direction:ltr;text-align:right;}
@media(max-width:600px){#courseAccessSuspendModal #globalCodeSuspendNote{align-items:flex-start;}}
@media(max-width:600px){#courseAccessSuspendModal .suspend-duration-choices{grid-template-columns:1fr!important}}
`;document.head.appendChild(s);

})();
