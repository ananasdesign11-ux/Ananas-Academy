(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fmtDate=v=>{try{const d=v?.toDate?v.toDate():(v?new Date(v):null);return d&&!isNaN(d)?d.toLocaleDateString('ar-SA',{year:'numeric',month:'long',day:'numeric'}):'—';}catch(e){return '—'}};

/* Make chat locking respect future start and optional future end. */
window.applyChatLockNow=function(){
 const d=currentChatLock||{};const now=Date.now();
 const start=d.startAt?.toDate?d.startAt.toDate().getTime():Number(d.startAt||0);
 const end=d.endAt?.toDate?d.endAt.toDate().getTime():Number(d.endAt||0);
 let locked=!!d.locked;
 if(start&&now<start)locked=false;
 if(end&&now>=end){locked=false;}
 const ids=['fullChatPageInput','fullChatInput'];ids.forEach(id=>{const el=$(id);if(el){el.disabled=locked&&!isAdmin;el.placeholder=locked&&!isAdmin?'الدردشة مقفلة حاليًا':'اكتب رسالتك هنا...';}});
 ['fullChatPageSendBtn','fullSendChatBtn','fullChatPageFileInput','fullChatFileInput','chatEmojiBtnPage'].forEach(id=>{const el=$(id);if(el)el.disabled=locked&&!isAdmin});
 const banner=$('chatLockBannerPage');if(banner){banner.classList.toggle('active',locked);banner.innerHTML=locked?`<strong><i class="fas fa-lock"></i> الدردشة مقفلة للطلاب</strong><div style="margin-top:4px">${esc(d.reason||'تم قفل الدردشة.')}</div>`:''}
 $('chatLockBtn')?.style.setProperty('display',isAdmin?'inline-flex':'none');
 window.__aaSyncChatLockMenu?.();
};

/* Ensure admin can inspect every part of another account without exposing the directory to students. */
const oldOpenPublic=window.openPublicProfileFinal;
window.openPublicProfileFinal=async function(uid){
 if(!oldOpenPublic)return;
 await oldOpenPublic.apply(this,arguments);
 if(!isAdmin||!uid)return;
 try{
   const snap=await db.collection('users').doc(uid).get();if(!snap.exists)return;const p=snap.data()||{};
   const fields=[['البريد الإلكتروني',p.email||'غير متوفر'],['معرّف الحساب',uid],['رقم الهاتف',p.phone||'غير مضاف'],['الحالة',p.profilePublic===false?'خاص':'عام'],['تاريخ التسجيل',fmtDate(p.createdAt)]];
   const box=$('profileDataList');if(box){const existing=box.innerHTML;box.innerHTML=existing+fields.map(x=>`<div class="profile-list-item"><strong>${esc(x[0])}</strong><span>${esc(x[1])}</span></div>`).join('');}
   let extra=$('profileAdminDetails');if(!extra){extra=document.createElement('section');extra.id='profileAdminDetails';extra.className='profile-panel';const sections=document.querySelector('.final-profile-sections');if(sections)sections.appendChild(extra);}
   const enrolled=[];try{const en=await db.collection('users').doc(uid).collection('enrolledCourses').get();for(const d of en.docs){const c=await db.collection('courses').doc(d.id).get();if(c.exists)enrolled.push(c.data()?.titleAr||'دورة');}}catch(_){}
   const uploads=[];for(const c of (await getActiveCatalog()).courses){const fs=await db.collection('courses').doc(c.id).collection('files').get().catch(()=>null);fs?.forEach(fd=>{const f=fd.data()||{};if(!f.deleted&&f.uploadedBy===uid)uploads.push({name:f.name||'ملف',course:c.titleAr||'دورة',date:f.uploadedAt})})}
   extra.innerHTML=`<h3>تفاصيل المشرف</h3><div class="profile-list"><div class="profile-list-item"><strong>الدورات المسجل بها</strong><span>${enrolled.length?enrolled.map(esc).join('، '):'لا توجد'}</span></div><div class="profile-list-item"><strong>الملفات التي رفعها</strong><span>${uploads.length||0}</span></div></div>`;
 }catch(e){console.warn('admin profile details',e)}
};

/* Generic future-ready profile links: any card/button with data-profile-uid opens the profile. */
document.addEventListener('click',e=>{const node=e.target.closest?.('[data-profile-uid]');if(!node||node.closest?.('#chatImageLightbox .chat-image-lightbox-sender'))return;const uid=node.dataset.profileUid;if(!uid)return;e.preventDefault();e.stopPropagation();window.viewProfileByUserId?.(uid)},true);

/* Assignment cards created by the fallback page expose the student profile as well. */
document.addEventListener('click',e=>{const t=e.target.closest?.('.assignment-v2-body strong[data-profile-uid]');if(!t)return;window.viewProfileByUserId?.(t.dataset.profileUid)},true);

/* Keep the dashboard/course navigation consistent from profile pages. */
window.closeUserProfileAndGo=function(page){$('userProfilePage')?.classList.remove('active');document.querySelectorAll('.nav-btn,.auth-btn').forEach(x=>x.classList.remove('active'));if(page==='courses')return window.mobileNavigate?.('courses');if(page&&window.switchCoursePage)return window.switchCoursePage(page)};

})();
