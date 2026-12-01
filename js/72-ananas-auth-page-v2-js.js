(function(){
  'use strict';
  if(window.__ananasAuthPageV2 || window.__ananasAuthPageV2Disabled)return;
  window.__ananasAuthPageV2=true;

  const $=id=>document.getElementById(id);
  let signupMode=false;
  let signupCreated=false;

  function setStatus(message,type){
    const loginEl=$('authStatus');
    const signupEl=$('aaSignupStatus');
    const el=signupMode?signupEl:loginEl;
    if(!el)return;
    el.textContent=message||'';
    el.classList.toggle('error',type==='error');
    el.classList.toggle('success',type==='success');
  }
  function setView(view){
    $('authLoginPanel')?.classList.toggle('active',view==='login');
    $('authSignupPanel')?.classList.toggle('active',view==='signup');
  }
  function updateSignupProgress(step){
    const safe=step===2?2:1;
    const pct=safe===2?100:50;
    const text=$('aaSignupProgressText'); if(text)text.textContent=`الخطوة ${safe} من 2`;
    const percent=$('aaSignupProgressPercent'); if(percent)percent.textContent=`${pct}%`;
    const fill=$('aaSignupProgressFill'); if(fill)fill.style.width=`${pct}%`;
    const labels=document.querySelectorAll('#authSignupPanel .aa-signup-step-labels span');
    labels.forEach((x,i)=>x.classList.toggle('active',i<safe));
    $('authStep1')?.classList.toggle('active',safe===1);
    $('authStep2')?.classList.toggle('active',safe===2 && !signupCreated);
    $('authStep2')?.setAttribute('aria-hidden',safe===2?'false':'true');
    const success=$('aaSignupSuccessPanel');
    if(success){success.classList.toggle('active',signupCreated);success.setAttribute('aria-hidden',signupCreated?'false':'true');}
    const back=$('backToLoginBtn'); if(back)back.style.display=signupCreated?'none':'';
  }
  function openAuth(){
    const popup=$('authPopup'); if(!popup)return;
    document.body.classList.remove('aa-chat-signing-out');
    popup.classList.add('active');
    popup.setAttribute('aria-hidden','false');
    signupMode=false;signupCreated=false;
    setView('login');
    updateSignupProgress(1);
    setStatus('');
    const e=$('emailInput'); if(e)e.focus({preventScroll:true});
    try{window.__ananasModalStackSync?.();}catch(_){ }
  }
  function openSignup(){
    const popup=$('authPopup'); if(!popup)return;
    document.body.classList.remove('aa-chat-signing-out');
    popup.classList.add('active');popup.setAttribute('aria-hidden','false');
    signupMode=true;signupCreated=false;
    setView('signup');updateSignupProgress(1);setStatus('');
    const se=$('signupEmailInput'); if(se)se.focus({preventScroll:true});
  }
  function closeAuth(){
    const popup=$('authPopup'); if(!popup)return;
    popup.classList.remove('active');popup.setAttribute('aria-hidden','true');
    document.body.classList.remove('aa-chat-signing-out');
    try{window.__ananasModalStackSync?.();}catch(_){ }
  }
  window.triggerAuth=openAuth;
  window.__aaOpenAuthPopup=openAuth;
  window.__aaCloseAuthPopup=closeAuth;

  document.addEventListener('click',function(e){
    const target=e.target?.closest?.('#authToggleBtn');
    if(target){
      e.preventDefault();e.stopImmediatePropagation();
      if(currentUser){window.openUserProfilePage?.()||window.aaOpenProfile?.(currentUser.uid,{kind:'self'});}else (window.__aaOpenAuthPopup||openAuth)();
      return;
    }
  },true);

  const close=$('authCloseBtn');
  if(close){close.type='button';close.onclick=e=>{e.preventDefault();e.stopPropagation();closeAuth();};}
  $('openSignupBtn')?.addEventListener('click',e=>{e.preventDefault();openSignup();});
  $('backToLoginBtn')?.addEventListener('click',e=>{e.preventDefault();openAuth();});
  $('aaSuccessContinueBtn')?.addEventListener('click',()=>{closeAuth();window.mobileNavigate?.('courses');});

  function replaceButton(id){
    const old=$(id); if(!old)return null;
    const clone=old.cloneNode(true); old.replaceWith(clone); return clone;
  }
  const googleBtn=replaceButton('googleSignInBtn');
  const emailBtn=replaceButton('emailSignInBtn');
  const signupNextBtn=replaceButton('signupNextBtn');
  const saveBtn=replaceButton('saveProfileBtn');

  googleBtn?.addEventListener('click',async()=>{
    if(!auth)return;
    googleBtn.disabled=true;setStatus('جاري فتح تسجيل الدخول بحساب Google...');
    try{await auth.signInWithPopup(provider);}catch(err){console.error(err);setStatus(err?.message||'تعذر تسجيل الدخول بحساب Google.','error');googleBtn.disabled=false;}
  });

  emailBtn?.addEventListener('click',async()=>{
    const email=($('emailInput')?.value||'').trim();
    const pass=($('passInput')?.value||'').trim();
    if(!email||!pass)return setStatus('أدخل البريد الإلكتروني وكلمة المرور أولًا.','error');
    if(pass.length<6)return setStatus('كلمة المرور يجب أن تكون 6 أحرف على الأقل.','error');
    emailBtn.disabled=true;setStatus('جاري تسجيل الدخول...');
    try{await auth.signInWithEmailAndPassword(email,pass);}catch(error){
      console.error(error);
      const msg=error?.code==='auth/invalid-credential'||error?.code==='auth/user-not-found'||error?.code==='auth/wrong-password'?'البريد الإلكتروني أو كلمة المرور غير صحيحة.':'تعذر تسجيل الدخول حاليًا. حاول مرة أخرى.';
      setStatus(msg,'error');emailBtn.disabled=false;
    }
  });

  signupNextBtn?.addEventListener('click',async()=>{
    const email=($('signupEmailInput')?.value||'').trim();
    const pass=($('signupPassInput')?.value||'').trim();
    if(!email)return setStatus('اكتب بريدك الإلكتروني أولًا.','error');
    if(pass.length<6)return setStatus('كلمة المرور يجب أن تكون 6 أحرف على الأقل.','error');
    signupNextBtn.disabled=true;setStatus('جاري إنشاء حسابك...');
    try{
      await auth.createUserWithEmailAndPassword(email,pass);
      updateSignupProgress(2);setStatus('','');
    }catch(error){
      console.error(error);
      const msg=error?.code==='auth/email-already-in-use'?'هذا البريد مستخدم بالفعل. جرّب تسجيل الدخول بدلًا من إنشاء حساب جديد.':(error?.message||'تعذر إنشاء الحساب.');
      setStatus(msg,'error');signupNextBtn.disabled=false;
    }
  });

  $('profilePhotoInput')?.addEventListener('change',e=>{
    const file=e.target.files?.[0]; if(!file)return;
    if(!file.type.startsWith('image/')){setStatus('اختر ملف صورة صالحًا.','error');e.target.value='';return;}
    const url=URL.createObjectURL(file);const prev=$('profilePhotoPreview');
    if(prev)prev.innerHTML=`<img src="${url}" alt="">`;
  });

  saveBtn?.addEventListener('click',async()=>{
    if(!currentUser)return setStatus('انتهت جلسة التسجيل. افتح التسجيل من جديد.','error');
    const name=($('profileName')?.value||'').trim();
    const gender=$('profileGender')?.value||'male';
    const code=$('countryCode')?.value||'+966';
    const phone=($('profilePhone')?.value||'').trim();
    if(!name)return setStatus('الاسم مطلوب لإكمال التسجيل.','error');
    if(!gender)return setStatus('اختر الجنس لإكمال التسجيل.','error');
    saveBtn.disabled=true;setStatus('جاري حفظ بياناتك وإنشاء الحساب...');
    try{
      let photoUrl=currentUser.photoURL||'';
      const photoFile=$('profilePhotoInput')?.files?.[0];
      if(photoFile){photoUrl=await uploadImage(photoFile);if(!photoUrl)throw new Error('تعذر رفع الصورة');}
      await currentUser.updateProfile({displayName:name,photoURL:photoUrl||null});
      const profile={uid:currentUser.uid,email:currentUser.email||'',displayName:name,gender,phone:phone?(code+phone):'',photoURL:photoUrl||'',photoUrl:photoUrl||'',createdAt:firebase.firestore.FieldValue.serverTimestamp(),profilePublic:true};
      await db.collection('users').doc(currentUser.uid).set(profile,{merge:true});
      currentUserProfile=profile;
      signupCreated=true;
      updateSignupProgress(2);
      setStatus('','');
      saveBtn.disabled=false;
    }catch(err){
      console.error(err);setStatus('تعذر حفظ بيانات الحساب. حاول مرة أخرى.','error');saveBtn.disabled=false;
    }
  });

  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('authPopup')?.classList.contains('active')){e.preventDefault();closeAuth();}},true);

  // Replace the old profile-step behavior only when the auth flow is actually in signup mode.
  const authObs=new MutationObserver(()=>{
    const popup=$('authPopup');if(!popup?.classList.contains('active'))return;
    if(signupMode && currentUser && !signupCreated && !$('aaSignupSuccessPanel')?.classList.contains('active')) updateSignupProgress(2);
  });
  authObs.observe($('authPopup'),{subtree:true,attributes:true,attributeFilter:['style','class','hidden']});

  // Existing auth state listener closes completed accounts and moves new accounts into the profile step.
  if(typeof auth!=='undefined'&&auth?.onAuthStateChanged){
    auth.onAuthStateChanged(async user=>{
      const popup=$('authPopup'); if(!popup)return;
      if(user && signupMode && !signupCreated){
        try{
          const doc=await db.collection('users').doc(user.uid).get();
          if(!doc.exists){
            updateSignupProgress(2);
            if($('profileName')&&!$('profileName').value) $('profileName').value=user.displayName||'';
            setStatus('أكمل بياناتك الشخصية لإتمام التسجيل.');
          }
        }catch(_){updateSignupProgress(2);}
      }
    });
  }

  // Keep the public login trigger used by course cards synchronized with the full page.
  document.addEventListener('click',function(e){
    const btn=e.target?.closest?.('.course-enroll-action button.btn-outline');
    if(!btn)return;
    e.preventDefault();e.stopImmediatePropagation();(window.__aaOpenAuthPopup||openAuth)();
  },true);
})();
