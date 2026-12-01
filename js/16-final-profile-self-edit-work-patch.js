(function(){
  const $p=id=>document.getElementById(id);
  const esc2=v=>{try{return window.esc?window.esc(v):String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}catch(_){return String(v??'')}};
  const getProfileHost=()=>document.getElementById('aaRebuiltProfilePage');
  let workEdit={photoFile:null};
  function ensureSelfModals(){
    const host=getProfileHost(); if(!host)return null;
    if(!$p('aaProfileSelfEditModal')){
      const m=document.createElement('div');m.id='aaProfileSelfEditModal';m.className='profile-self-modal';
      m.innerHTML=`<div class="profile-self-card" role="dialog" aria-modal="true" aria-labelledby="aaProfileEditTitle">
        <div class="profile-self-head"><div class="profile-self-icon"><i class="fas fa-user-pen"></i></div><div><h3 id="aaProfileEditTitle">تعديل الملف الشخصي</h3><div class="aa-profile-subtle">يمكنك تغيير الصورة والاسم ورقم الهاتف.</div></div><button type="button" class="profile-self-close" id="aaProfileEditClose"><i class="fas fa-xmark"></i></button></div>
        <div class="profile-self-avatar-editor"><div class="profile-self-avatar-preview" id="aaProfileEditPreview">م</div><label class="aa-profile-btn primary" style="min-height:42px" for="aaProfileEditPhoto"><i class="fas fa-camera"></i> تغيير الصورة</label><input id="aaProfileEditPhoto" type="file" accept="image/*" hidden></div>
        <div class="profile-self-grid"><label class="profile-self-field"><span>الاسم</span><input id="aaProfileEditName" class="aa-profile-self-input" type="text" maxlength="20" minlength="1" autocomplete="name"></label><label class="profile-self-field"><span>رقم الهاتف</span><input id="aaProfileEditPhone" class="aa-profile-self-input" type="text"></label>
          <div class="profile-self-field aa-profile-self-full"><span>خصوصية الحساب</span><label class="profile-privacy-toggle" for="aaProfileEditPrivate"><input id="aaProfileEditPrivate" type="checkbox"><span class="profile-privacy-track"><span class="profile-privacy-knob"></span></span><span class="profile-privacy-copy"><strong id="aaProfilePrivacyTitle">الحساب عام</strong><small id="aaProfilePrivacyHint">يمكن للجميع رؤية الملف الشخصي.</small></span></label></div>
        </div>
        <div class="profile-self-status" id="aaProfileEditStatus"></div>
        <div class="profile-self-actions"><button type="button" class="aa-profile-self-btn" id="aaProfileEditCancel">إلغاء</button><button type="button" class="aa-profile-self-btn primary" id="aaProfileEditSave"><i class="fas fa-check"></i> حفظ التعديلات</button></div>
      </div>`;host.appendChild(m);
      $p('aaProfileEditClose').onclick=()=>m.classList.remove('active');$p('aaProfileEditCancel').onclick=()=>m.classList.remove('active');
      m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('active')});
      $p('aaProfileEditPhoto').addEventListener('change',()=>{workEdit.photoFile=$p('aaProfileEditPhoto').files?.[0]||null;const f=workEdit.photoFile;if(!f)return;const u=URL.createObjectURL(f);$p('aaProfileEditPreview').innerHTML=`<img src="${u}" alt="">`});
      $p('aaProfileEditPrivate').addEventListener('change',updatePrivacyCopy);
      $p('aaProfileEditSave').onclick=saveSelfProfile;
    }
    if(!$p('aaProfileSelfWorkModal')){
      const m=document.createElement('div');m.id='aaProfileSelfWorkModal';m.className='profile-self-modal';
      m.innerHTML=`<div class="profile-self-card" role="dialog" aria-modal="true" aria-labelledby="aaProfileWorkTitle"><div class="profile-self-head"><div class="profile-self-icon"><i class="fas fa-images"></i></div><div><h3 id="aaProfileWorkTitle">إضافة عمل إلى المعرض</h3><div class="aa-profile-subtle">أضف عملًا شخصيًا ليظهر داخل معرض ملفك الشخصي.</div></div><button type="button" class="profile-self-close" id="aaProfileWorkClose"><i class="fas fa-xmark"></i></button></div>
        <div class="profile-self-grid"><label class="profile-self-field"><span>عنوان العمل</span><input id="aaProfileWorkName" class="aa-profile-self-input" type="text" placeholder="مثال: تصميم هوية بصرية"></label><label class="profile-self-field"><span>نوع العمل</span><input id="aaProfileWorkType" class="aa-profile-self-input" type="text" placeholder="مثال: شعار، واجهة، هوية"></label><label class="profile-self-field aa-profile-self-full"><span>وصف العمل</span><textarea id="aaProfileWorkDesc" class="aa-profile-self-input" rows="4" placeholder="اكتب وصفًا مختصرًا للعمل"></textarea></label><div class="profile-self-field aa-profile-self-full"><span>صور العمل</span><label class="profile-self-drop" for="aaProfileWorkFiles"><i class="fas fa-cloud-arrow-up"></i><strong>اختيار الصور</strong><span id="aaProfileWorkFilesName" class="aa-profile-subtle">لم يتم اختيار صور بعد</span></label><input id="aaProfileWorkFiles" type="file" accept="image/*" multiple hidden></div></div>
        <div class="profile-self-status" id="aaProfileWorkStatus"></div><div class="profile-self-actions"><button type="button" class="aa-profile-self-btn" id="aaProfileWorkCancel">إلغاء</button><button type="button" class="aa-profile-self-btn primary" id="aaProfileWorkSave"><i class="fas fa-plus"></i> إضافة إلى المعرض</button></div></div>`;host.appendChild(m);
      $p('aaProfileWorkClose').onclick=()=>m.classList.remove('active');$p('aaProfileWorkCancel').onclick=()=>m.classList.remove('active');m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('active')});
      $p('aaProfileWorkFiles').addEventListener('change',()=>{$p('aaProfileWorkFilesName').textContent=[...($p('aaProfileWorkFiles').files||[])].map(f=>f.name).join(' • ')||'لم يتم اختيار صور بعد'});
      $p('aaProfileWorkSave').onclick=saveSelfWork;
    }
    return host;
  }
  function wireSelfButtons(){
    const host=getProfileHost();if(!host)return;
    const edit=$p('aaProfileEdit'),add=$p('aaProfileAddWork'),logout=$p('aaProfileLogout');
    if(edit){edit.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();openSelfEdit();};}
    if(add){add.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();openSelfWork();};}
    if(logout&&currentUser&&!logout.dataset.profilePatched){logout.dataset.profilePatched='1';}
    ensureSelfModals();
  }
  function updatePrivacyCopy(){
    const toggle=$p('aaProfileEditPrivate'),title=$p('aaProfilePrivacyTitle'),hint=$p('aaProfilePrivacyHint');
    if(!toggle||!title||!hint)return;
    const isPrivate=!!toggle.checked;
    title.textContent=isPrivate?'الحساب خاص':'الحساب عام';
    hint.textContent=isPrivate?'لا يمكن لأحد رؤية الملف الشخصي إلا صاحب الحساب والمشرف.':'يمكن للجميع رؤية الملف الشخصي.';
  }

  async function openSelfEdit(){
    if(!currentUser)return triggerAuth?.();ensureSelfModals();
    const snap=await db.collection('users').doc(currentUser.uid).get().catch(()=>null);const p=snap?.exists?(snap.data()||{}):(currentUserProfile||{});
    const name=p.displayName||currentUser.displayName||'',phone=p.phone||'',photo=p.photoURL||p.photoUrl||p.photo||currentUser.photoURL||'';
    $p('aaProfileEditName').value=name;$p('aaProfileEditPhone').value=phone;$p('aaProfileEditPrivate').checked=p.profilePublic===false;updatePrivacyCopy();$p('aaProfileEditPhoto').value='';workEdit.photoFile=null;$p('aaProfileEditStatus').textContent='';$p('aaProfileEditPreview').innerHTML=photo?`<img src="${esc2(photo)}" alt="">`:esc2(name.slice(0,1)||'م');$p('aaProfileSelfEditModal').classList.add('active');
  }
  async function saveSelfProfile(){
    if(!currentUser)return;const btn=$p('aaProfileEditSave');const status=$p('aaProfileEditStatus');const name=$p('aaProfileEditName').value.trim(),phone=$p('aaProfileEditPhone').value.trim();if(!name){status.textContent='اكتب الاسم أولًا.';return;}if(Array.from(name).length>20){status.textContent='الاسم يجب ألا يتجاوز 20 حرفًا، والمسافة تُحسب حرفًا.';return;}btn.disabled=true;status.textContent='جاري حفظ التعديلات...';
    try{let photo=currentUser.photoURL||currentUserProfile?.photoURL||currentUserProfile?.photoUrl||currentUserProfile?.photo||'';if(workEdit.photoFile){photo=await uploadImage(workEdit.photoFile);if(!photo)throw Error('upload');}const profilePublic=!$p('aaProfileEditPrivate').checked;await currentUser.updateProfile({displayName:name,photoURL:photo||null});await db.collection('users').doc(currentUser.uid).set({uid:currentUser.uid,email:currentUser.email||'',displayName:name,phone,photoURL:photo||'',photoUrl:photo||'',profilePublic,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});currentUserProfile={...(currentUserProfile||{}),displayName:name,phone,photoURL:photo||'',photoUrl:photo||'',profilePublic};
      const avatar=$p('authToggleBtn')?.querySelector('.auth-user-avatar img');if(avatar&&photo)avatar.src=photo;const label=$p('authLabel');if(label)label.textContent=name;const nameNode=$p('aaProfileName');if(nameNode)nameNode.textContent=name;const emailNode=$p('aaProfileEmail');if(emailNode)emailNode.textContent=currentUser.email||'—';
      $p('aaProfileSelfEditModal').classList.remove('active');status.textContent='';if(window.openUserProfilePage)await window.openUserProfilePage();showCustomAlert?.('تم الحفظ',profilePublic?'تم تحديث بياناتك وإظهار الحساب للعامة.':'تم تحديث بياناتك وتفعيل خصوصية الحساب.');
    }catch(e){console.error('save profile self',e);status.textContent='تعذر حفظ التعديلات.';showCustomAlert?.('خطأ','تعذر حفظ تعديلات الملف الشخصي.')}finally{btn.disabled=false;}
  }
  function openSelfWork(){if(!currentUser)return triggerAuth?.();ensureSelfModals();['aaProfileWorkName','aaProfileWorkType','aaProfileWorkDesc'].forEach(id=>$p(id).value='');$p('aaProfileWorkFiles').value='';$p('aaProfileWorkFilesName').textContent='لم يتم اختيار صور بعد';$p('aaProfileWorkStatus').textContent='';$p('aaProfileWorkSave').disabled=false;$p('aaProfileSelfWorkModal').classList.add('active');}
  async function saveSelfWork(){
    if(!currentUser)return;const title=$p('aaProfileWorkName').value.trim(),type=$p('aaProfileWorkType').value.trim(),description=$p('aaProfileWorkDesc').value.trim(),files=[...($p('aaProfileWorkFiles').files||[])],btn=$p('aaProfileWorkSave'),status=$p('aaProfileWorkStatus');
    if(!title){status.textContent='اكتب عنوان العمل.';return;}if(!type){status.textContent='اكتب نوع العمل.';return;}if(!files.length){status.textContent='اختر صورة واحدة على الأقل.';return;}
    btn.disabled=true;status.textContent='جاري رفع الصور وإضافة العمل...';try{const urls=[];for(const f of files){const u=await uploadImage(f);if(!u)throw Error('upload');urls.push(u);}await db.collection('users').doc(currentUser.uid).collection('portfolioWorks').add({title,type,description,images:urls,createdAt:firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),deleted:false});$p('aaProfileSelfWorkModal').classList.remove('active');status.textContent='';if(window.openUserProfilePage)await window.openUserProfilePage();showCustomAlert?.('تمت الإضافة','تمت إضافة العمل إلى معرضك الشخصي.');}catch(e){console.error('save profile work',e);status.textContent='تعذر إضافة العمل.';showCustomAlert?.('خطأ','تعذر إضافة العمل إلى المعرض.')}finally{btn.disabled=false;}
  }
  window.__aaEnsureSelfModals=ensureSelfModals;
  window.__aaOpenSelfEdit=openSelfEdit;
  window.__aaOpenSelfWork=openSelfWork;

  function patchProfileUI(){
    const host=getProfileHost();if(!host)return false;wireSelfButtons();
    const add=$p('aaProfileAddWork'),edit=$p('aaProfileEdit');if(add&&add.textContent.indexOf('إضافة عمل')===-1)add.innerHTML='<i class="fas fa-plus"></i><span>إضافة عمل</span>';if(edit)edit.innerHTML='<i class="fas fa-user-pen"></i><span>تعديل الملف</span>';return true;
  }
  const oldOpenProfile=window.aaOpenProfile;
  if(oldOpenProfile&&!window.__profileSelfUiV2){window.__profileSelfUiV2=true;window.aaOpenProfile=async function(){const r=await oldOpenProfile.apply(this,arguments);patchProfileUI();return r;};}
  const oldOpenUser=window.openUserProfilePage;
  if(oldOpenUser&&!window.__profileSelfUserV2){window.__profileSelfUserV2=true;window.openUserProfilePage=async function(){const r=await oldOpenUser.apply(this,arguments);patchProfileUI();return r;};}
  const oldPublic=window.openPublicProfileFinal;
  if(oldPublic&&!window.__profileSelfPublicV2){window.__profileSelfPublicV2=true;window.openPublicProfileFinal=async function(){const r=await oldPublic.apply(this,arguments);patchProfileUI();return r;};}
  const oldChat=window.openChatProfileV13;
  if(oldChat&&!window.__profileSelfChatV2){window.__profileSelfChatV2=true;window.openChatProfileV13=async function(){const r=await oldChat.apply(this,arguments);patchProfileUI();return r;};window.openChatProfileV12=window.openChatProfileV13;}
  if(getProfileHost())patchProfileUI();
})();
