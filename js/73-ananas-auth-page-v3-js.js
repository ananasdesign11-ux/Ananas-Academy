(function(){
  'use strict';
  if(window.__ananasAuthPageV3)return;
  window.__ananasAuthPageV3=true;
  const $=id=>document.getElementById(id);
  let signupMode=false;
  let signupCreated=false;
  let pendingEmail='';
  let pendingPassword='';
  let googlePending=false;
  let finalizing=false;

  const FALLBACK_COUNTRIES=[
    ['SA','+966'],['AE','+971'],['KW','+965'],['QA','+974'],['BH','+973'],['OM','+968'],['EG','+20'],['US','+1'],['GB','+44'],['IN','+91'],['PK','+92'],['JO','+962'],['IQ','+964'],['LB','+961'],['SY','+963'],['YE','+967'],['TR','+90'],['DE','+49'],['FR','+33'],['IT','+39'],['ES','+34'],['NL','+31'],['BE','+32'],['CH','+41'],['AT','+43'],['SE','+46'],['NO','+47'],['DK','+45'],['FI','+358'],['IE','+353'],['PT','+351'],['GR','+30'],['RU','+7'],['UA','+380'],['PL','+48'],['CZ','+420'],['SK','+421'],['HU','+36'],['RO','+40'],['BG','+359'],['RS','+381'],['HR','+385'],['SI','+386'],['BA','+387'],['AL','+355'],['MK','+389'],['ME','+382'],['XK','+383'],['IS','+354'],['EE','+372'],['LV','+371'],['LT','+370'],['CY','+357'],['MT','+356'],['LU','+352'],['LI','+423'],['MC','+377'],['SM','+378'],['VA','+39'],['CA','+1'],['MX','+52'],['BR','+55'],['AR','+54'],['CL','+56'],['CO','+57'],['PE','+51'],['VE','+58'],['EC','+593'],['BO','+591'],['PY','+595'],['UY','+598'],['CR','+506'],['PA','+507'],['GT','+502'],['HN','+504'],['SV','+503'],['NI','+505'],['DO','+1'],['JM','+1'],['CU','+53'],['HT','+509'],['CN','+86'],['JP','+81'],['KR','+82'],['TW','+886'],['HK','+852'],['MO','+853'],['SG','+65'],['MY','+60'],['ID','+62'],['TH','+66'],['VN','+84'],['PH','+63'],['BN','+673'],['KH','+855'],['LA','+856'],['MM','+95'],['BD','+880'],['LK','+94'],['NP','+977'],['BT','+975'],['MN','+976'],['KZ','+7'],['UZ','+998'],['KG','+996'],['TJ','+992'],['TM','+993'],['AF','+93'],['IR','+98'],['IL','+972'],['AZ','+994'],['AM','+374'],['GE','+995'],['MV','+960'],['BH','+973'],['PS','+970'],['ZA','+27'],['NG','+234'],['GH','+233'],['KE','+254'],['UG','+256'],['TZ','+255'],['RW','+250'],['ET','+251'],['SO','+252'],['DJ','+253'],['ER','+291'],['SD','+249'],['SS','+211'],['LY','+218'],['TN','+216'],['DZ','+213'],['MA','+212'],['MR','+222'],['ML','+223'],['SN','+221'],['GM','+220'],['GN','+224'],['GW','+245'],['SL','+232'],['LR','+231'],['CI','+225'],['BF','+226'],['NE','+227'],['TG','+228'],['BJ','+229'],['CV','+238'],['CM','+237'],['CF','+236'],['TD','+235'],['GQ','+240'],['GA','+241'],['CG','+242'],['CD','+243'],['AO','+244'],['NA','+264'],['BW','+267'],['SZ','+268'],['LS','+266'],['MZ','+258'],['ZM','+260'],['ZW','+263'],['MW','+265'],['MU','+230'],['MG','+261'],['SC','+248'],['KM','+269'],['MG','+261'],['AU','+61'],['NZ','+64'],['FJ','+679'],['PG','+675'],['SB','+677'],['VU','+678'],['WS','+685'],['TO','+676'],['TV','+688'],['NR','+674'],['KI','+686'],['MH','+692'],['FM','+691'],['PW','+680'],['GU','+1'],['AS','+1'],['MP','+1'],['VI','+1'],['PR','+1'],['DO','+1'],['AG','+1'],['AI','+1'],['AW','+297'],['BS','+1'],['BB','+1'],['BM','+1'],['BQ','+599'],['VG','+1'],['KY','+1'],['CW','+599'],['DM','+1'],['GD','+1'],['GP','+590'],['MQ','+596'],['MS','+1'],['KN','+1'],['LC','+1'],['MF','+590'],['SX','+1'],['VC','+1'],['TT','+1'],['TC','+1'],['BZ','+501'],['SR','+597'],['GY','+592'],['GF','+594'],['PF','+689'],['NC','+687'],['CK','+682'],['NU','+683'],['TK','+690'],['WF','+681'],['AQ','+672'],['FK','+500'],['GI','+350'],['IM','+44'],['JE','+44'],['GG','+44'],['FO','+298'],['GL','+299'],['AX','+358'],['RE','+262'],['YT','+262'],['TF','+262'],['CC','+61'],['CX','+61'],['NF','+672'],['EH','+212']
  ];
  function flag(iso){return String(iso||'').toUpperCase().replace(/[^A-Z]/g,'').replace(/([A-Z])/g,c=>String.fromCodePoint(127397+c.charCodeAt(0)));}
  function countryName(iso){
    try{const d=new Intl.DisplayNames(['ar'],{type:'region'});return d.of(iso)||iso;}catch(_){return iso;}
  }
  function populateCountries(list){
    const sel=$('countryCode');if(!sel)return;
    const current=sel.value||'+966';
    const unique=[];const seen=new Set();
    for(const [iso,code] of list){const key=iso+code;if(seen.has(key))continue;seen.add(key);unique.push([iso,code]);}
    unique.sort((a,b)=>countryName(a[0]).localeCompare(countryName(b[0],'ar')));
    sel.innerHTML=unique.map(([iso,code])=>`<option value="${code}">${flag(iso)} ${countryName(iso)} (${code})</option>`).join('');
    if([...sel.options].some(o=>o.value===current))sel.value=current;else sel.value='+966';
  }
  async function loadCountries(){
    populateCountries(FALLBACK_COUNTRIES);
    try{
      const r=await fetch('https://restcountries.com/v3.1/all?fields=cca2,idd');
      if(!r.ok)throw new Error('country list unavailable');
      const data=await r.json();
      const list=[];
      for(const x of data){const iso=x?.cca2,root=x?.idd?.root;if(iso&&root)list.push([iso,root]);}
      if(list.length>100)populateCountries(list);
    }catch(e){console.warn('Country calling-code list fallback used',e);}
  }
  loadCountries();

  function setStatus(message,type){
    const ids=signupMode?['aaSignupStatus','authStatus']:['authStatus','aaSignupStatus'];
    ids.forEach(id=>{const el=$(id);if(el){el.textContent=message||'';el.classList.toggle('error',type==='error');el.classList.toggle('success',type==='success');}});
  }
  function syncBrand(view){
    const copy=document.querySelector('#authPopup .aa-auth-brand-copy');
    const kicker=$('aaAuthBrandKicker');
    const loginDesc=$('aaAuthBrandDescriptionLogin');
    const signupDesc=$('aaAuthBrandDescriptionSignup');
    if(!copy||!kicker||!loginDesc||!signupDesc)return;
    const isSignup=view==='signup';
    copy.classList.toggle('brand-signup',isSignup);
    kicker.textContent=isSignup?'أنشئ • أكمل • ابدأ':'تعلم • أنجز • تطور';
    loginDesc.textContent='سجّل دخولك إلى حسابك لمتابعة دوراتك وإنجازاتك وتقدمك التعليمي من مكان واحد.';
    signupDesc.textContent='أنشئ حسابك الجديد وأكمل بياناتك الأساسية، ثم ابدأ رحلتك التعليمية بثقة.';
  }
  function setView(view){
    $('authLoginPanel')?.classList.toggle('active',view==='login');
    $('authSignupPanel')?.classList.toggle('active',view==='signup');
    syncBrand(view);
  }
  function updateSignupProgress(step, success=false){
    const safe=Math.max(1,Math.min(2,Number(step)||1));
    const pct=safe===2?100:50;
    const t=$('aaSignupProgressText');if(t)t.textContent=`الخطوة ${safe} من 2`;
    const p=$('aaSignupProgressPercent');if(p)p.textContent=`${pct}%`;
    const f=$('aaSignupProgressFill');if(f)f.style.width=pct+'%';
    document.querySelectorAll('#authSignupPanel .aa-signup-step-labels span').forEach((el,i)=>el.classList.toggle('active',i<safe));
    $('authStep1')?.classList.toggle('active',safe===1&&!success);
    $('authStep2')?.classList.toggle('active',safe===2&&!success);
    $('authStep1')?.setAttribute('aria-hidden',safe===1&&!success?'false':'true');
    $('authStep2')?.setAttribute('aria-hidden',safe===2&&!success?'false':'true');
    const ok=$('aaSignupSuccessPanel');if(ok){ok.classList.toggle('active',success);ok.setAttribute('aria-hidden',success?'false':'true');}
    const back=$('backToLoginBtn');if(back)back.style.display=success?'none':'';
  }
  function prepareSignupStep2(user){
    signupMode=true;signupCreated=false;googlePending=!!user && !pendingEmail;
    setView('signup');updateSignupProgress(2,false);setStatus('أكمل بياناتك الأساسية حتى يكتمل إنشاء حسابك.');
    if(user){
      const n=$('profileName');if(n&&!n.value)n.value=user.displayName||'';
      const prev=$('profilePhotoPreview');
      const photo=user.photoURL||'';
      if(prev&&photo)prev.innerHTML=`<img src="${String(photo).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}" alt="">`;
    }
  }
  function clearLoginDraft(){
    ['emailInput','passInput'].forEach(id=>{const el=$(id);if(el)el.value='';});
  }
  function clearSignupDraft(){
    ['signupEmailInput','signupPassInput','profileName','profilePhone'].forEach(id=>{const el=$(id);if(el)el.value='';});
    const photo=$('profilePhotoInput');if(photo)photo.value='';
    const prev=$('profilePhotoPreview');if(prev)prev.innerHTML='<i class="fas fa-user"></i>';
  }
  function openLogin(prefillEmail='',prefillPassword=''){
    const popup=$('authPopup');if(!popup)return;
    document.body.classList.remove('aa-chat-signing-out');
    popup.classList.add('active');popup.setAttribute('aria-hidden','false');
    signupMode=false;signupCreated=false;googlePending=false;pendingEmail='';pendingPassword='';
    clearLoginDraft();
    setView('login');updateSignupProgress(1,false);setStatus('');
    if(prefillEmail)$('emailInput').value=prefillEmail;
    if(prefillPassword)$('passInput').value=prefillPassword;
    // لا نعمل focus تلقائيًا حتى لا يعيد المتصفح تعبئة بيانات اعتماد محفوظة عند فتح الصفحة.
    window.__ananasModalStackSync?.();
  }
  async function closeAuth(){
    const popup=$('authPopup');if(!popup)return;
    popup.classList.remove('active');popup.setAttribute('aria-hidden','true');
    document.body.classList.remove('aa-chat-signing-out');
    // Google-created auth identities are not platform accounts until Firestore profile is completed.
    if(signupMode&&!signupCreated&&currentUser){
      try{const doc=await db.collection('users').doc(currentUser.uid).get();if(!doc.exists)await auth.signOut();}catch(_){try{await auth.signOut();}catch(__){}}
    }
    googlePending=false;pendingEmail='';pendingPassword='';signupMode=false;
    clearLoginDraft();clearSignupDraft();
    window.__ananasModalStackSync?.();
  }
  function openSignup(email='',password=''){
    const popup=$('authPopup');if(!popup)return;
    document.body.classList.remove('aa-chat-signing-out');
    popup.classList.add('active');popup.setAttribute('aria-hidden','false');
    signupMode=true;signupCreated=false;googlePending=false;
    setView('signup');updateSignupProgress(1,false);setStatus('');
    if(email)$('signupEmailInput').value=email;
    if(password)$('signupPassInput').value=password;
  }
  window.triggerAuth=openLogin;
  window.__aaOpenAuthPopup=openLogin;
  window.__aaCloseAuthPopup=closeAuth;

  // Remove older handlers from auth controls, then own them here.
  const ids=['authCloseBtn','openSignupBtn','backToLoginBtn','aaSuccessContinueBtn','googleSignInBtn','googleSignupBtn','emailSignInBtn','signupNextBtn','saveProfileBtn'];
  for(const id of ids){const old=$(id);if(old){const clone=old.cloneNode(true);old.replaceWith(clone);}}

  $('authCloseBtn')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();closeAuth();});
  $('openSignupBtn')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openSignup();});
  $('backToLoginBtn')?.addEventListener('click',async e=>{e.preventDefault();e.stopPropagation();if(signupMode&&!signupCreated&&currentUser){try{const doc=await db.collection('users').doc(currentUser.uid).get();if(!doc.exists)await auth.signOut();}catch(_){try{await auth.signOut();}catch(__){}}}openLogin();});
  $('aaSuccessContinueBtn')?.addEventListener('click',()=>{closeAuth();window.mobileNavigate?.('courses');});

  let googleFlowBusy=false;
  async function runGoogleAuth(isSignup){
    const btn=$(isSignup?'googleSignupBtn':'googleSignInBtn');
    if(!btn||googleFlowBusy)return;
    if(typeof firebase==='undefined'||!firebase.auth)return setStatus('تعذر تشغيل تسجيل الدخول بحساب Google حاليًا.','error');
    googleFlowBusy=true;
    btn.disabled=true;
    setStatus(isSignup?'جاري إنشاء حسابك عبر Google...':'جاري فتح تسجيل الدخول بحساب Google...');
    try{
      const googleProvider=new firebase.auth.GoogleAuthProvider();
      googleProvider.setCustomParameters?.({prompt:'select_account'});
      const authInstance=firebase.auth();
      const result=await authInstance.signInWithPopup(googleProvider);
      const user=result?.user;
      if(isSignup&&user){signupMode=true;googlePending=true;prepareSignupStep2(user);}
    }catch(err){
      console.error('Google authentication',err);
      const code=err?.code||'';
      const message=code==='auth/popup-blocked'?'يرجى السماح بالنوافذ المنبثقة للموقع ثم المحاولة مرة أخرى.':
        code==='auth/popup-closed-by-user'?'أُغلقت نافذة Google قبل إكمال تسجيل الدخول.':
        code==='auth/cancelled-popup-request'?'هناك طلب تسجيل دخول Google آخر قيد التشغيل. حاول مرة أخرى.':
        (err?.message||'تعذر تسجيل الدخول بحساب Google. حاول مرة أخرى.');
      setStatus(message,'error');
    }finally{
      googleFlowBusy=false;
      btn.disabled=false;
    }
  }
  $('googleSignInBtn')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();runGoogleAuth(false);});
  $('googleSignupBtn')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();runGoogleAuth(true);});

  $('emailSignInBtn')?.addEventListener('click',async()=>{
    const email=($('emailInput')?.value||'').trim();const pass=($('passInput')?.value||'').trim();
    if(!email||!pass)return setStatus('أدخل البريد الإلكتروني وكلمة المرور أولًا.','error');
    if(pass.length<6)return setStatus('كلمة المرور يجب أن تكون 6 أحرف على الأقل.','error');
    const btn=$('emailSignInBtn');btn.disabled=true;setStatus('جاري التحقق من الحساب...');
    try{
      await auth.signInWithEmailAndPassword(email,pass);
      btn.disabled=false;
    }catch(error){
      console.error(error);btn.disabled=false;
      if(error?.code==='auth/user-not-found'){
        pendingEmail=email;pendingPassword=pass;openSignup(email,pass);
        setStatus('هذا البريد غير مسجل. جهزنا لك بياناتك، أكمل بقية الخطوات لإنشاء الحساب.');
      }else if(error?.code==='auth/invalid-credential'||error?.code==='auth/wrong-password'){
        let methods=[];
        try{methods=await auth.fetchSignInMethodsForEmail(email);}catch(_){methods=[];}
        if(Array.isArray(methods)&&methods.length===0){
          pendingEmail=email;pendingPassword=pass;openSignup(email,pass);
          setStatus('هذا البريد غير مسجل. جهزنا لك بياناتك، أكمل بقية الخطوات لإنشاء الحساب.');
        }else{
          setStatus('البريد الإلكتروني أو كلمة المرور غير صحيحة.','error');
        }
      }else setStatus('تعذر تسجيل الدخول حاليًا. حاول مرة أخرى.','error');
    }
  });

  $('signupNextBtn')?.addEventListener('click',e=>{
    e.preventDefault();
    const email=($('signupEmailInput')?.value||'').trim();const pass=($('signupPassInput')?.value||'').trim();
    if(!email)return setStatus('اكتب بريدك الإلكتروني أولًا.','error');
    if(pass.length<6)return setStatus('كلمة المرور يجب أن تكون 6 أحرف على الأقل.','error');
    pendingEmail=email;pendingPassword=pass;googlePending=false;updateSignupProgress(2,false);setStatus('أكمل بياناتك الشخصية: الاسم والجنس مطلوبان، والصورة ورقم الواتساب اختياريان.');
  });

  $('profilePhotoInput')?.addEventListener('change',e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!file.type.startsWith('image/')){setStatus('اختر ملف صورة صالحًا.','error');e.target.value='';return;}
    const prev=$('profilePhotoPreview');if(prev){const url=URL.createObjectURL(file);prev.innerHTML=`<img src="${url}" alt="">`;}
  });

  $('saveProfileBtn')?.addEventListener('click',async()=>{
    if(finalizing)return;
    const name=($('profileName')?.value||'').trim();const gender=$('profileGender')?.value||'';const code=$('countryCode')?.value||'+966';const phone=($('profilePhone')?.value||'').trim();
    if(!name)return setStatus('الاسم مطلوب لإكمال التسجيل.','error');
    if(!gender)return setStatus('اختر الجنس لإكمال التسجيل.','error');
    if(!currentUser && (!pendingEmail||pendingPassword.length<6))return setStatus('ابدأ من خطوة الحساب أولًا.','error');
    finalizing=true;const btn=$('saveProfileBtn');if(btn)btn.disabled=true;setStatus('جاري حفظ بياناتك وإنشاء الحساب...');
    try{
      let user=currentUser;
      if(!user){
        const cred=await auth.createUserWithEmailAndPassword(pendingEmail,pendingPassword);user=cred.user;
      }
      let photoUrl=user.photoURL||'';const file=$('profilePhotoInput')?.files?.[0];if(file){photoUrl=await uploadImage(file);if(!photoUrl)throw new Error('photo-upload-failed');}
      await user.updateProfile({displayName:name,photoURL:photoUrl||null});
      const profile={uid:user.uid,email:user.email||pendingEmail||'',displayName:name,gender,phone:phone?(code+phone):'',photoURL:photoUrl||'',photoUrl:photoUrl||'',createdAt:firebase.firestore.FieldValue.serverTimestamp(),profilePublic:true};
      await db.collection('users').doc(user.uid).set(profile,{merge:true});
      currentUserProfile={...(currentUserProfile||{}),...profile};
      signupCreated=true;googlePending=false;pendingEmail='';pendingPassword='';
      updateSignupProgress(2,true);setStatus('','success');
      if(btn)btn.disabled=false;finalizing=false;
    }catch(err){
      console.error('auth signup finalization',err);
      setStatus(err?.code==='auth/email-already-in-use'?'هذا البريد مستخدم بالفعل. سجّل الدخول بالحساب الموجود أو استخدم بريدًا آخر.':'تعذر إكمال إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.','error');
      if(btn)btn.disabled=false;finalizing=false;
    }
  });

  // Auth state is the single source of truth for existing/incomplete accounts.
  if(typeof auth!=='undefined'&&auth?.onAuthStateChanged){
    auth.onAuthStateChanged(async user=>{
      try{
        if(!user)return;
        const snap=await db.collection('users').doc(user.uid).get();
        const hasProfile=snap.exists;
        if(signupCreated)return;
        if(hasProfile){
          currentUserProfile=snap.data()||{};
          $('authPopup')?.classList.remove('active');$('authPopup')?.setAttribute('aria-hidden','true');
          return;
        }
        // New Google accounts and legacy incomplete Auth users both go directly to the profile step.
        googlePending=true;signupMode=true;
        prepareSignupStep2(user);
      }catch(err){console.warn('auth state v3',err);}
    });
  }

  // Account button: if logged in, existing profile page; otherwise auth page.
  document.addEventListener('click',e=>{
    const t=e.target?.closest?.('#authToggleBtn');if(!t)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(currentUser)window.openUserProfilePage?.()||window.aaOpenProfile?.(currentUser.uid,{kind:'self'});else (window.__aaOpenAuthPopup||openLogin)();
  },true);

  // Course-card login button: one delegated path, resilient to re-rendering.
  document.addEventListener('click',e=>{
    const b=e.target?.closest?.('.course-enroll-action button.btn-outline');if(!b)return;
    e.preventDefault();e.stopImmediatePropagation();(window.__aaOpenAuthPopup||openLogin)();
  },true);

  // Escape always closes the full-screen auth page safely.
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('authPopup')?.classList.contains('active')){e.preventDefault();closeAuth();}},true);

  // Keep dark/light mode reactive even while the full-screen auth page is open.
  const themeBtn=$('themeToggle');if(themeBtn&&!themeBtn.dataset.authV3ThemeHook){themeBtn.dataset.authV3ThemeHook='1';themeBtn.addEventListener('click',()=>requestAnimationFrame(()=>syncBrand($('authSignupPanel')?.classList.contains('active')?'signup':'login')));}
})();
