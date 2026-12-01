(function(){
  'use strict';
  const $v12=id=>document.getElementById(id);
  const escV12=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const asDateV12=v=>{try{if(!v)return null;const d=v.toDate?v.toDate():new Date(v);return isNaN(d.getTime())?null:d}catch(_){return null}};
  const codeRefV12=(courseId,codeId)=>db.collection('courses').doc(courseId).collection('codes').doc(codeId);
  const usedInfoV12=c=>Array.isArray(c?.usedByInfo)?c.usedByInfo.filter(Boolean):[];
  const usedCountV12=c=>Number(c?.usedCount||0);
  const maxUsesV12=c=>Number(c?.maxUses||1);
  function legacySuspendedV12(c){
    const until=asDateV12(c?.suspendedUntil), now=Date.now();
    if(until && until.getTime()<=now)return false;
    return c?.disabled===true || c?.isSuspended===true || c?.status==='suspended' || c?.state==='suspended' || c?.suspensionStatus==='suspended';
  }
  function expiredV12(c){const end=asDateV12(c?.endTime);return !!end&&end.getTime()<=Date.now();}
  function categoryV12(c){return expiredV12(c)?'expired':usedCountV12(c)>0?'used':'unused';}
  function suspensionLabelV12(c){
    const until=asDateV12(c?.suspendedUntil);
    if(!legacySuspendedV12(c))return '';
    return until?`موقوف حتى ${until.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}`:'موقوف';
  }
  async function normalizeLegacyCodeV12(courseId,codeId,c){
    const now=Date.now();const until=asDateV12(c?.suspendedUntil);
    if(legacySuspendedV12(c) && until && until.getTime()<=now){
      const patch={disabled:false,isSuspended:false,status:'active',state:'active',suspensionStatus:'active',suspendedUntil:null,suspensionReason:null,suspensionMode:null,suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()};
      await codeRefV12(courseId,codeId).update(patch).catch(()=>{});
      return {...c,...patch};
    }
    return c;
  }
  function ensureLifecycleBoardV12(){
    let b=$v12('codeLifecycleBoardV12');
    if(b)return b;
    const table=$v12('codesTable');
    if(!table)return null;
    b=document.createElement('div');b.id='codeLifecycleBoardV12';
    table.parentElement?.insertBefore(b,table);
    table.style.display='none';
    return b;
  }
  function ensureDetailModalV12(){
    let m=$v12('codeDetailModalV12');if(m)return m;
    m=document.createElement('div');m.id='codeDetailModalV12';m.className='edit-modal';
    m.innerHTML='<button type="button" onclick="this.parentElement.classList.remove(\'active\')" style="position:static;float:left;font-size:1.5rem;background:none;border:none;color:var(--text-muted);cursor:pointer;">&times;</button><h3>تفاصيل الكود</h3><div id="codeDetailBodyV12"></div>';
    document.body.appendChild(m);return m;
  }

  function ensureCodeExpiryEditModalV12(){
    let m=$v12('codeExpiryEditModalV12');if(m)return m;
    m=document.createElement('div');
    m.id='codeExpiryEditModalV12';
    m.className='edit-modal';
    m.innerHTML=`
      <button type="button" onclick="closeCodeExpiryEditorV12()" aria-label="إغلاق"
        style="position:static;float:left;font-size:1.5rem;background:none;border:none;color:var(--text-muted);cursor:pointer;">&times;</button>
      <div class="expiry-editor-head">
        <div class="expiry-editor-icon"><i class="fas fa-calendar-days"></i></div>
        <div>
          <h3>تعديل تاريخ انتهاء الكود</h3>
          <p>غيّر تاريخ انتهاء هذا الكود أو اجعله بدون تاريخ انتهاء.</p>
        </div>
      </div>
      <div class="expiry-current" id="codeExpiryCurrentV12"></div>
      <div class="expiry-field">
        <label for="codeExpiryInputV12">تاريخ نهاية الكود</label>
        <input type="datetime-local" id="codeExpiryInputV12">
        <label class="expiry-unlimited">
          <input type="checkbox" id="codeExpiryUnlimitedV12">
          <span>إلغاء تاريخ الانتهاء وجعل الكود بلا انتهاء</span>
        </label>
      </div>
      <div class="expiry-actions">
        <button type="button" class="expiry-cancel" onclick="closeCodeExpiryEditorV12()">إلغاء</button>
        <button type="button" class="expiry-save" id="saveCodeExpiryV12"><i class="fas fa-check"></i> حفظ التعديل</button>
      </div>`;
    document.body.appendChild(m);
    $v12('codeExpiryUnlimitedV12').addEventListener('change',function(){
      const input=$v12('codeExpiryInputV12');
      input.disabled=this.checked;
      if(this.checked) input.value='';
    });
    $v12('saveCodeExpiryV12').addEventListener('click',saveCodeExpiryV12);
    return m;
  }

  function toDatetimeLocalV12(d){
    if(!d || isNaN(d.getTime()))return '';
    const parts=new Intl.DateTimeFormat('en-CA',{
      timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',hour12:false
    }).formatToParts(d).reduce((o,x)=>(o[x.type]=x.value,o),{});
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}`;
  }

  function parseSaudiDatetimeV12(raw){
    const m=String(raw||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
    if(!m)return null;
    const d=new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+03:00`);
    return isNaN(d.getTime())?null:d;
  }

  window.closeCodeExpiryEditorV12=function(){
    $v12('codeExpiryEditModalV12')?.classList.remove('active');
  };

  window.openCodeExpiryEditorV12=async function(courseId,codeId){
    if(!isAdmin||!courseId||!codeId)return;
    const m=ensureCodeExpiryEditModalV12();
    const input=$v12('codeExpiryInputV12'),unlimited=$v12('codeExpiryUnlimitedV12');
    const current=$v12('codeExpiryCurrentV12');
    const btn=$v12('saveCodeExpiryV12');
    try{
      const snap=await codeRefV12(courseId,codeId).get();
      if(!snap.exists)return showCustomAlert?.('خطأ','الكود غير موجود.');
      const c=await normalizeLegacyCodeV12(courseId,codeId,snap.data()||{});
      const end=asDateV12(c.endTime);
      current.innerHTML=`الكود: <strong dir="ltr">${escV12(c.code||codeId)}</strong><br>التاريخ الحالي: <strong>${escV12(dateTextV12(end,'لا يوجد تاريخ نهاية'))}</strong>`;
      input.value=toDatetimeLocalV12(end);
      unlimited.checked=!end;
      input.disabled=unlimited.checked;
      window.__aaCodeExpiryTarget={courseId,codeId};
      btn.disabled=false;btn.innerHTML='<i class="fas fa-check"></i> حفظ التعديل';
      m.classList.add('active');
    }catch(e){
      console.error(e);
      showCustomAlert?.('خطأ','تعذر فتح تعديل تاريخ انتهاء الكود.');
    }
  };

  async function saveCodeExpiryV12(){
    if(!isAdmin||!window.__aaCodeExpiryTarget)return;
    const {courseId,codeId}=window.__aaCodeExpiryTarget;
    const input=$v12('codeExpiryInputV12'),unlimited=$v12('codeExpiryUnlimitedV12'),btn=$v12('saveCodeExpiryV12');
    let end=null;
    if(!unlimited.checked){
      end=parseSaudiDatetimeV12(input.value);
      if(!end)return showCustomAlert?.('تنبيه','حدد تاريخًا ووقتًا صحيحين.');
      if(end.getTime()<=Date.now())return showCustomAlert?.('تنبيه','تاريخ انتهاء الكود يجب أن يكون في المستقبل.');
    }
    try{
      btn.disabled=true;btn.innerHTML='<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
      const ref=codeRefV12(courseId,codeId);
      const snap=await ref.get();
      if(!snap.exists)throw new Error('الكود غير موجود.');
      await ref.update({
        endTime:end?firebase.firestore.Timestamp.fromDate(end):null,
        expirationUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),
        expirationUpdatedBy:currentUser?.uid||null
      });
      closeCodeExpiryEditorV12();
      await window.loadCodesForCourse(courseId);
      await window.__codeDetail(courseId,codeId);
      showCustomAlert?.('تم التحديث',end?`تم تعديل تاريخ انتهاء الكود إلى ${end.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}.`:'تم إلغاء تاريخ انتهاء الكود وأصبح بلا انتهاء.');
    }catch(e){
      console.error(e);
      showCustomAlert?.('خطأ','تعذر تعديل تاريخ انتهاء الكود: '+e.message);
    }finally{
      btn.disabled=false;btn.innerHTML='<i class="fas fa-check"></i> حفظ التعديل';
    }
  }
  function dateTextV12(d,empty='—'){return d?d.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):empty;}
  function genderTextV12(v){
    const g=String(v??'').trim().toLowerCase();
    if(g==='male'||g==='ذكر')return 'ذكر';
    if(g==='female'||g==='أنثى'||g==='انثى')return 'أنثى';
    return v?String(v):'غير محدد';
  }
  function codeStatusTextV12(c){
    if(expiredV12(c))return {key:'expired',label:'منتهي'};
    if(legacySuspendedV12(c))return {key:'suspended',label:'موقوف'};
    return {key:'active',label:'نشط'};
  }

  window.__codeDetail=async function(courseId,codeId){
    if(!isAdmin||!courseId||!codeId)return;
    const m=ensureDetailModalV12(),body=$v12('codeDetailBodyV12');
    body.innerHTML='<div style="padding:24px;text-align:center;color:var(--text-muted)">جاري تحميل التفاصيل...</div>';m.classList.add('active');
    try{
      const snap=await codeRefV12(courseId,codeId).get();
      if(!snap.exists){body.innerHTML='<div class="code-detail-empty">الكود غير موجود.</div>';return;}
      const c=await normalizeLegacyCodeV12(courseId,codeId,snap.data()||{});
      const users=usedInfoV12(c);
      const account=users[0]||{};
      let live={};
      if(account.uid){try{const us=await db.collection('users').doc(String(account.uid)).get();if(us.exists)live=us.data()||{};}catch(_){}}
      let enrolled=null;
      if(account.uid){try{const er=await db.collection('users').doc(String(account.uid)).collection('enrolledCourses').doc(courseId).get();if(er.exists)enrolled=er.data()||{};}catch(_){}}

      const name=live.displayName||live.name||account.name||'غير مستخدم';
      const email=live.email||account.email||'—';
      const phone=live.phone||account.phone||'—';
      const gender=genderTextV12(live.gender??account.gender);
      const photo=live.photoURL||live.photoUrl||live.photo||'';
      const accountCreatedAt=asDateV12(live.createdAt)||asDateV12(account.createdAt);
      const codeCreatedAt=asDateV12(c.createdAt);
      const start=asDateV12(c.startTime);
      const subscribedAt=asDateV12(enrolled?.enrolledAt)||asDateV12(account.usedAt)||asDateV12(account.subscriptionDate)||asDateV12(account.registeredAt)||asDateV12(c.usedAt);
      const end=asDateV12(c.endTime);
      const status=codeStatusTextV12(c);
      const usedCount=usedCountV12(c);
      const maxUses=maxUsesV12(c);
      const avatar=photo?`<img src="${escV12(photo)}" alt="">`:escV12(name.slice(0,1)||'م');
      const subscriptionUntil=asDateV12(enrolled?.subscriptionSuspendedUntil);
      const subscriptionSuspended=!!enrolled?.subscriptionSuspended &&
        (!subscriptionUntil || subscriptionUntil.getTime()>Date.now());
      const suspendDisabled=status.key==='expired'?' disabled':'';
      const suspendLabel=subscriptionSuspended?'إلغاء إيقاف الاشتراك':'إيقاف الاشتراك';
      const suspendIcon=subscriptionSuspended?'fa-circle-play':'fa-circle-stop';
      const statusClass=status.key==='active'?'code-detail-status-active':status.key==='suspended'?'code-detail-status-suspended':'code-detail-status-expired';
      const suspensionNote=status.key==='suspended' && c.suspendedUntil
        ? `<div class="code-detail-extra-note"><i class="fas fa-clock"></i> ينتهي الإيقاف: ${escV12(dateTextV12(asDateV12(c.suspendedUntil)))}</div>`
        : status.key==='suspended' && c.suspensionReason
          ? `<div class="code-detail-extra-note"><i class="fas fa-circle-info"></i> سبب الإيقاف: ${escV12(c.suspensionReason)}</div>`
          : '';

      body.innerHTML=`
        <div class="code-detail-account-v12">
          <div class="code-detail-avatar-v12">${avatar}</div>
          <div style="min-width:0;flex:1">
            <strong style="display:block;font-size:1.08rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escV12(name)}</strong>
            <small style="color:var(--text-muted);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escV12(email)}</small>
          </div>
        </div>
        <div class="code-detail-grid-v12">
          <div class="code-detail-item-v12"><strong>اسم الحساب</strong><span>${escV12(name)}</span></div>
          <div class="code-detail-item-v12"><strong>البريد الإلكتروني</strong><span dir="ltr">${escV12(email)}</span></div>
          <div class="code-detail-item-v12"><strong>رقم الهاتف</strong><span dir="ltr">${escV12(phone)}</span></div>
          <div class="code-detail-item-v12"><strong>الجنس</strong><span>${escV12(gender)}</span></div>
          <div class="code-detail-item-v12"><strong>معرف الحساب</strong><span dir="ltr">${escV12(account.uid||'—')}</span></div>
          <div class="code-detail-item-v12"><strong>تاريخ إنشاء الحساب</strong><span>${escV12(dateTextV12(accountCreatedAt,'غير متوفر'))}</span></div>
          <div class="code-detail-item-v12"><strong>الكود</strong><span dir="ltr">${escV12(c.code||codeId)}</span></div>
          <div class="code-detail-item-v12"><strong>معرف الكود</strong><span dir="ltr">${escV12(codeId)}</span></div>
          <div class="code-detail-item-v12"><strong>تاريخ إنشاء الكود</strong><span>${escV12(dateTextV12(codeCreatedAt,'غير متوفر'))}</span></div>
          <div class="code-detail-item-v12"><strong>تاريخ بداية الكود</strong><span>${escV12(dateTextV12(start,'غير متوفر'))}</span></div>
          <div class="code-detail-item-v12"><strong>تاريخ الاشتراك</strong><span>${escV12(dateTextV12(subscribedAt,'غير متوفر'))}</span></div>
          <div class="code-detail-item-v12"><strong>تاريخ انتهاء الكود</strong><span>${escV12(dateTextV12(end,'لا يوجد تاريخ نهاية'))}</span></div>
          <div class="code-detail-item-v12"><strong>حالة الكود</strong><span class="${statusClass}">${escV12(status.label)}</span></div>
          <div class="code-detail-item-v12"><strong>عدد الاستخدامات</strong><span dir="ltr">${escV12(usedCount)} / ${escV12(maxUses)}</span></div>
          ${suspensionNote}
        </div>
        <div class="code-detail-actions-v12">
          <button type="button" class="code-detail-action-v12 suspend" onclick="toggleEnrollmentCode('${escV12(codeId)}',${status.key==='suspended'});event.stopPropagation()"${suspendDisabled}>
            <i class="fas ${suspendIcon}"></i><span>${suspendLabel}</span>
          </button>
          <button type="button" class="code-detail-action-v12 delete" onclick="deleteEnrollmentCode('${escV12(codeId)}');event.stopPropagation()">
            <i class="fas fa-trash"></i><span>حذف الاشتراك</span>
          </button>
          <button type="button" class="code-detail-action-v12 expiry" onclick="openCodeExpiryEditorV12('${escV12(courseId)}','${escV12(codeId)}');event.stopPropagation()">
            <i class="fas fa-calendar-days"></i><span>تعديل تاريخ الانتهاء</span>
          </button>
        </div>`;
    }catch(e){console.error(e);body.innerHTML='<div style="padding:20px;color:#e74c3c;text-align:center">تعذر تحميل تفاصيل الكود.</div>';}
  };

  async function clearLegacyAccessBlockV12(courseId,codeId,users){
    const uids=(users||[]).map(x=>String(typeof x==='string'?x:x?.uid||'')).filter(Boolean);
    if(!uids.length)return;
    const batch=db.batch();let count=0;
    for(const uid of uids){
      const ref=db.collection('users').doc(uid).collection('enrolledCourses').doc(courseId);
      try{
        const s=await ref.get();if(!s.exists)continue;const e=s.data()||{};
        if(e.codeId&&String(e.codeId)!==String(codeId))continue;
        if(e.codeDeleted===true)continue;
        if(e.accessBlocked===true){batch.update(ref,{accessBlocked:false,blockedUntil:null,blockReason:null,accessBlockReason:null,accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()});count++;}
      }catch(_){}
    }
    if(count)await batch.commit().catch(()=>{});
  }

  async function populateGlobalCodeSuspendAccountV12(c,codeId){
    const avatar=$v12('globalCodeSuspendAvatar'),nameEl=$v12('globalCodeSuspendName'),emailEl=$v12('globalCodeSuspendEmail');
    const info=Array.isArray(c.usedByInfo)?c.usedByInfo[0]:null;
    const uid=String(info?.uid||c.usedBy?.[0]||'');
    let name=String(info?.name||'مستخدم'),email=String(info?.email||'لا يوجد بريد'),photo='';
    if(uid){
      try{
        const snap=await db.collection('users').doc(uid).get();
        if(snap.exists){
          const p=snap.data()||{};
          name=String(p.displayName||p.name||name||'مستخدم');
          email=String(p.email||email||'لا يوجد بريد');
          photo=String(p.photoURL||p.photoUrl||p.photo||'');
        }
      }catch(e){console.warn('تعذر تحميل صورة وبيانات حساب إيقاف الكود:',e)}
    }
    if(nameEl)nameEl.textContent=name;
    if(emailEl)emailEl.textContent=email;
    if(avatar)avatar.innerHTML=photo?`<img src="${escV12(photo)}" alt="${escV12(name)}">`:escV12(name.slice(0,1)||'م');
  }

  window.toggleEnrollmentCode=async function(codeId,currentlySuspended){
    if(!isAdmin||!activeCourseId)return showCustomAlert?.('غير مسموح','هذه العملية للمشرف فقط.');
    const ref=codeRefV12(activeCourseId,codeId);let snap=await ref.get();if(!snap.exists)return showCustomAlert?.('خطأ','الكود غير موجود.');
    let c=await normalizeLegacyCodeV12(activeCourseId,codeId,snap.data()||{});
    if(expiredV12(c))return showCustomAlert?.('الكود منتهي','هذا الكود منتهي ولا يمكن إيقافه أو إعادة تشغيله.');
    const isSusp=legacySuspendedV12(c)||currentlySuspended===true;
    if(isSusp){
      try{
        await ref.update({disabled:false,isSuspended:false,status:'active',state:'active',suspensionStatus:'active',suspendedUntil:null,suspensionReason:null,suspensionMode:null,suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()});
        await clearLegacyAccessBlockV12(activeCourseId,codeId,c.usedBy||[]);
        await window.loadCodesForCourse(activeCourseId);
        await window.__codeDetail(activeCourseId,codeId);
        showCustomAlert?.('تم إلغاء الإيقاف','تم إلغاء إيقاف الكود وأصبح نشطًا من جديد.');
      }catch(e){showCustomAlert?.('خطأ','تعذر إلغاء إيقاف الكود: '+e.message);}return;
    }
    window.__aaCodeSuspendTarget=codeId;
    $v12('suspendCodeLabel').textContent=`الكود: ${c.code||codeId}`;
    await populateGlobalCodeSuspendAccountV12(c,codeId);
    $v12('courseSuspendDuration').value='1d';
    document.querySelectorAll('.suspend-duration-choice').forEach(b=>b.classList.toggle('active',b.dataset.duration==='1d'));
    $v12('courseSuspendUntil').value='';$v12('courseSuspendReason').value='';$v12('courseSuspendCustomWrap').style.display='none';$v12('courseAccessSuspendModal').classList.add('active');
  };

  const oldConfirm=$v12('confirmCourseSuspendBtn');
  if(oldConfirm){oldConfirm.onclick=async function(){
    if(!isAdmin||!activeCourseId||!window.__aaCodeSuspendTarget)return;
    const mode=$v12('courseSuspendDuration').value,reason=$v12('courseSuspendReason').value.trim();let until=null;
    if(mode==='custom'){const raw=$v12('courseSuspendUntil').value;const m=raw&&raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);if(!m)return showCustomAlert?.('تنبيه','حدد تاريخ ووقت صحيحين.');until=new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:00+03:00`);if(isNaN(until.getTime())||until.getTime()<=Date.now())return showCustomAlert?.('تنبيه','وقت الانتهاء يجب أن يكون في المستقبل.');}
    else if(mode!=='permanent'){const days=({'1d':1,'3d':3,'7d':7,'14d':14,'30d':30})[mode];if(!days)return showCustomAlert?.('تنبيه','اختر مدة صحيحة.');until=new Date(Date.now()+days*86400000);}
    const id=window.__aaCodeSuspendTarget;const ref=codeRefV12(activeCourseId,id);try{
      this.disabled=true;this.textContent='جاري إيقاف الكود...';
      const ss=await ref.get();if(!ss.exists)throw new Error('الكود غير موجود');
      const c=ss.data()||{};
      await ref.update({disabled:true,isSuspended:true,status:'suspended',state:'suspended',suspensionStatus:'suspended',suspendedUntil:until?firebase.firestore.Timestamp.fromDate(until):null,suspensionReason:reason||null,suspensionMode:mode,suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),suspensionUpdatedBy:currentUser?.uid||null});
      // طرد الحسابات المرتبطة فعليًا بالكود مباشرةً، مع الإبقاء على codeId ليستطيع النظام السماح بالعودة بعد انتهاء الإيقاف.
      const uids=(c.usedBy||[]).map(x=>String(x)).filter(Boolean);const batch=db.batch();
      for(const uid of uids){const er=db.collection('users').doc(uid).collection('enrolledCourses').doc(activeCourseId);batch.set(er,{accessBlocked:true,blockedUntil:until?firebase.firestore.Timestamp.fromDate(until):null,blockReason:reason||'تم إيقاف كود الاشتراك.',accessBlockReason:reason||'تم إيقاف كود الاشتراك.',accessUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});}
      if(uids.length)await batch.commit();
      $v12('courseAccessSuspendModal').classList.remove('active');await window.loadCodesForCourse(activeCourseId);await window.__codeDetail(activeCourseId,id);showCustomAlert?.('تم الإيقاف',until?`تم إيقاف الكود حتى ${until.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}.`:'تم إيقاف الكود حتى تلغي الإيقاف يدويًا.');
    }catch(e){console.error(e);showCustomAlert?.('خطأ','تعذر إيقاف الكود: '+e.message);}finally{this.disabled=false;this.textContent='إيقاف الكود';}
  };}

  function setupCodeSearchFilterV12(){
    const root=$v12('codeSearchFilterV12');if(!root)return;
    const input=$v12('codeSearchInputV12'),clear=$v12('codeSearchClearV12');
    if(root.dataset.bound==='1')return;
    root.dataset.bound='1';
    input?.addEventListener('input',()=>{
      window.__codeAdminSearchV12=String(input.value||'').trim().toLocaleLowerCase('ar-SA');
      clear?.classList.toggle('show',!!input.value);
      window.loadCodesForCourse?.(activeCourseId);
    });
    clear?.addEventListener('click',()=>{
      if(input){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();}
    });
    root.querySelectorAll('[data-code-filter]').forEach(btn=>btn.addEventListener('click',()=>{
      root.querySelectorAll('[data-code-filter]').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      window.__codeAdminFilterV12=btn.dataset.codeFilter||'all';
      window.loadCodesForCourse?.(activeCourseId);
    }));
    if(!window.__codeAdminFilterV12)window.__codeAdminFilterV12='all';
  }

  window.loadCodesForCourse=async function(courseId){
    if(!isAdmin||!courseId)return;
    setupCodeSearchFilterV12();
    const oldTable=$v12('codesTable'),board=ensureLifecycleBoardV12();if(!board)return;
    board.innerHTML='<div style="grid-column:1/-1;padding:22px;text-align:center;color:var(--text-muted)">جاري تحميل الأكواد...</div>';
    try{
      const snap=await db.collection('courses').doc(courseId).collection('codes').get();
      const groups={unused:[],used:[],expired:[]};
      const q=String(window.__codeAdminSearchV12||'').trim().toLocaleLowerCase('ar-SA');
      const selectedFilter=window.__codeAdminFilterV12||'all';
      for(const d of snap.docs){
        const c=await normalizeLegacyCodeV12(courseId,d.id,d.data()||{});
        const key=categoryV12(c);
        if(selectedFilter!=='all'&&selectedFilter!==key)continue;
        const info=usedInfoV12(c);
        const searchable=[
          c.code,c.normalizedCode,
          ...info.flatMap(u=>[u?.name,u?.email]),
          c.usedByEmail,c.userEmail,c.email,c.userName,c.name
        ].filter(Boolean).join(' ').toLocaleLowerCase('ar-SA');
        if(q&&!searchable.includes(q))continue;
        groups[key].push({id:d.id,c});
      }
      const totalShown=Object.values(groups).reduce((n,a)=>n+a.length,0);
      const empty='<div class="code-lifecycle-empty">لا توجد أكواد مطابقة للبحث أو الفلترة الحالية.</div>';
      const panel=(key,title)=>{
        const items=groups[key];
        if(selectedFilter!=='all'&&selectedFilter!==key)return '';
        return `<section class="code-lifecycle-panel"><h4><span>${title}</span><small>${items.length} كود</small></h4><div class="code-lifecycle-list">${items.length?items.map(({id,c})=>{
          const info=usedInfoV12(c),u=info[0]||{},name=u.name||'كود غير مستخدم',email=u.email||'';
          const meta=email?`<small>${escV12(email)}</small>`:'';
          return `<div class="code-card-v12-wrap"><button type="button" class="code-card-v12 ${key}${legacySuspendedV12(c)?' suspended':''}" onclick="__codeDetail('${escV12(courseId)}','${escV12(id)}')"><span class="code-card-v12-main"><strong>${escV12(name)}</strong>${meta}</span></button></div>`;
        }).join(''):empty}</div></section>`;
      };
      board.innerHTML=totalShown?panel('unused','غير مستخدمة')+panel('used','مستخدمة')+panel('expired','منتهية'):'<div class="code-lifecycle-empty" style="grid-column:1/-1;padding:28px">لا توجد أكواد مطابقة للبحث أو الفلترة الحالية.</div>';
      if(oldTable)oldTable.style.display='none';
    }catch(e){console.error('code lifecycle v12',e);board.innerHTML='<div style="grid-column:1/-1;padding:22px;text-align:center;color:#e74c3c">تعذر تحميل الأكواد.</div>';}
  };
  window.manageCodeUsers=window.manageCodeUsers||function(){};
})();
