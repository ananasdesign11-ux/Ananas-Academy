(function(){
  'use strict';
  const $ = id => document.getElementById(id);

  /* ================================================================
     FINAL MOBILE LAYOUT: everything stays between fixed top/bottom bars
     ================================================================ */
  const style=document.createElement('style');
  style.id='final-v10-mobile-layout-and-directory';
  style.textContent=`
  @media (max-width:768px){
    :root{
      --v10-top:var(--nav-height-mobile,70px);
      --v10-bottom:calc(var(--mobile-bottom-nav-content-height,66px) + env(safe-area-inset-bottom));
    }
    html,body{width:100%;max-width:100%;overflow-x:hidden!important;}
    body{padding-top:var(--v10-top)!important;padding-bottom:var(--v10-bottom)!important;}
    .navbar{position:fixed!important;top:0!important;left:0!important;right:0!important;height:var(--v10-top)!important;z-index:100000!important;}
    .mobile-bottom-nav{position:fixed!important;left:0!important;right:0!important;bottom:0!important;height:var(--v10-bottom)!important;z-index:100001!important;}

    /* Main pages occupy only the safe viewport between bars. */
    #coursesPage{position:relative!important;min-height:calc(100dvh - var(--v10-top) - var(--v10-bottom))!important;height:auto!important;padding-top:0!important;padding-bottom:18px!important;overflow-y:auto!important;overflow-x:hidden!important;}
    #courseDetailView{position:fixed!important;top:var(--v10-top)!important;right:0!important;bottom:var(--v10-bottom)!important;left:0!important;width:100vw!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0!important;overflow:hidden!important;z-index:900!important;}
    #courseDetailView>.course-overview,
    #courseDetailView>#courseDashboard,
    #courseDetailView>#courseLessonsPage,
    #courseDetailView>#courseLessonPlayerPage,
    #courseDetailView>#courseQuizzesPage,
    #courseDetailView>#courseAssignmentsPage,
    #courseDetailView>#courseFilesPage,
    #courseDetailView>#courseChatPage,
    #courseDetailView>#fullChatPage,
    #courseDetailView>#courseLearningView{
      height:100%!important;max-height:100%!important;min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important;
      box-sizing:border-box!important;padding:14px 12px 20px!important;
    }
    #courseDetailView>#courseLearningView{padding:0!important;}
    #courseAssignmentDetailPage{position:absolute!important;top:0!important;right:0!important;bottom:0!important;left:0!important;max-height:100%!important;overflow-y:auto!important;padding:14px 12px 20px!important;}

    /* Other full-screen interfaces must also stay inside the safe viewport. */
    #quizOverlay{position:fixed!important;top:var(--v10-top)!important;right:0!important;bottom:var(--v10-bottom)!important;left:0!important;width:auto!important;height:auto!important;padding:0!important;align-items:stretch!important;overflow:hidden!important;z-index:100500!important;}
    #quizOverlay .quiz-container{height:100%!important;max-height:100%!important;overflow-y:auto!important;border-radius:0!important;padding:16px 12px 22px!important;}
    #loadingScreen{z-index:200000!important;}

    /* Text layout: natural Arabic lines, no one-word-per-line behavior. */
    h1,h2,h3,h4,h5,h6,p,span,label,strong,small,button,.btn,
    .course-card,.course-card .course-body,.full-page-card,.assignment-work-card,
    .aa-profile-row,.aa-profile-directory-copy,.aa-profile-section-head,
    .assignment-submitter,.assignment-submitter-name,.assignment-submitter-status{
      word-break:normal!important;overflow-wrap:break-word!important;white-space:normal!important;line-height:1.65!important;
    }
    .course-card .course-body h3{line-height:1.45!important;}
    .course-card .course-body p{line-height:1.75!important;}
    .page-title h2{font-size:1.16rem!important;line-height:1.5!important;}
    .page-title p{font-size:.82rem!important;line-height:1.7!important;}
    .aa-profile-directory-copy strong{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;}
    .aa-profile-head-copy h1{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;}

    /* Profile safe viewport. */
    #aaRebuiltProfilePage{position:fixed!important;top:var(--v10-top)!important;right:0!important;bottom:var(--v10-bottom)!important;left:0!important;width:100vw!important;height:auto!important;min-height:0!important;max-height:none!important;padding:10px!important;overflow-y:auto!important;overflow-x:hidden!important;box-sizing:border-box!important;z-index:100400!important;}
    #aaRebuiltProfilePage .aa-profile-shell{width:100%!important;max-width:none!important;}
    #aaRebuiltProfilePage .aa-profile-hero{grid-template-columns:1fr!important;text-align:center!important;gap:10px!important;padding:14px!important;}
    #aaRebuiltProfilePage .aa-profile-avatar{margin:0 auto;width:82px!important;height:82px!important;border-radius:22px!important;font-size:2rem!important;}
    #aaRebuiltProfilePage .aa-profile-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px!important;justify-content:stretch!important;}
    #aaRebuiltProfilePage .aa-profile-btn{width:100%!important;min-height:42px!important;padding:8px!important;font-size:.76rem!important;}
    #aaRebuiltProfilePage .aa-profile-stats{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;}
    #aaRebuiltProfilePage .aa-profile-grid{grid-template-columns:1fr!important;gap:10px!important;}
    #aaRebuiltProfilePage .aa-profile-panel.full{grid-column:auto!important;}
    #aaRebuiltProfilePage .aa-profile-gallery{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;}
    #aaRebuiltProfilePage .aa-profile-directory{grid-template-columns:1fr!important;gap:8px!important;}
    #aaRebuiltProfilePage .aa-profile-directory-controls .aa-dir-filter-row{grid-template-columns:1fr!important;}
    #aaRebuiltProfilePage .aa-profile-directory-card{padding:10px!important;}

    .profile-self-modal{position:fixed!important;top:var(--v10-top)!important;right:0!important;bottom:var(--v10-bottom)!important;left:0!important;inset-inline:0!important;align-items:flex-start!important;padding:10px!important;overflow-y:auto!important;}
    .profile-self-card{width:100%!important;max-width:none!important;max-height:none!important;margin:0!important;}
    .profile-self-grid{grid-template-columns:1fr!important;}

    .assignment-work-grid{grid-template-columns:1fr!important;}
    .assignment-work-card{padding:9px!important;}
    .assignment-work-card img{height:auto!important;max-height:320px!important;}
    .assignment-submitter{align-items:center!important;}
    #courseFilesPage .course-files-upload-grid{grid-template-columns:1fr!important;}

    /* Keep buttons themselves compact while text inside them can wrap naturally. */
    .page-title .full-page-actions{width:100%;display:flex;flex-wrap:wrap;align-items:center;gap:7px!important;}
  }

  /* ===== FINAL ADMIN DIRECTORY ===== */
  .aa-profile-directory-controls{margin:0 0 12px;padding:12px;border:1px solid var(--border);border-radius:17px;background:var(--bg-secondary);}
  .aa-dir-filter-row{display:grid;grid-template-columns:1fr 1fr 1.35fr;gap:9px;align-items:end;}
  .aa-dir-field{display:flex;flex-direction:column;gap:5px;min-width:0;}
  .aa-dir-field span{font-size:.76rem;color:var(--text-muted);font-weight:800;}
  .aa-dir-field select,.aa-dir-field input{width:100%;min-height:42px;padding:9px 11px;border:1px solid var(--border);border-radius:12px;background:var(--bg-card);color:var(--text-primary);font:inherit;outline:none;box-sizing:border-box;}
  .aa-dir-field select:focus,.aa-dir-field input:focus{border-color:var(--accent1);box-shadow:0 0 0 3px rgba(108,92,231,.1);}
  .aa-dir-course-note{margin-top:7px;color:var(--text-muted);font-size:.74rem;line-height:1.6;}
  `;
  document.head.appendChild(style);

  /* ================================================================
     FINAL ADMIN DIRECTORY: one renderer + robust filters + live search
     ================================================================ */
  const dirState={users:[],courses:[],ready:false,loading:false,token:0};

  function escapeHtml(v){
    try{return String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));}catch(_){return ''}
  }
  function normalizeArabic(v){
    return String(v||'').toLocaleLowerCase('ar').replace(/[إأآا]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
  }
  function getUserName(u){return u.displayName||u.name||u.fullName||u.email||'مستخدم';}
  function getUserPhoto(u){return u.photoURL||u.photoUrl||u.photo||u.avatarUrl||'';}

  function ensureDirectoryControls(){
    const panel=$('aaProfileDirectoryPanel'),box=$('aaProfileDirectory');
    if(!panel||!box||!isAdmin)return;
    const head=panel.querySelector('.aa-profile-section-head');
    if(!head)return;
    let controls=$('aaProfileDirectoryControls');
    if(!controls){
      controls=document.createElement('div');
      controls.id='aaProfileDirectoryControls';
      controls.className='aa-profile-directory-controls';
      controls.innerHTML=`
        <div class="aa-dir-filter-row">
          <label class="aa-dir-field"><span>حالة الاشتراك</span>
            <select id="aaDirMembershipFilter">
              <option value="all">جميع الحسابات</option>
              <option value="none">غير مشتركة في أي دورة</option>
              <option value="enrolled">المشتركة في الدورات</option>
            </select>
          </label>
          <label class="aa-dir-field"><span>الدورة المحددة</span>
            <select id="aaDirCourseFilter"><option value="all">جميع الدورات</option></select>
          </label>
          <label class="aa-dir-field"><span>البحث عن حساب بالاسم</span>
            <input id="aaDirNameSearch" type="search" inputmode="search" autocomplete="off" placeholder="اكتب اسم الحساب...">
          </label>
        </div>
        <div class="aa-dir-course-note">عند اختيار دورة محددة ستظهر الحسابات المشتركة في هذه الدورة فقط. ويمكن دمج ذلك مع البحث بالاسم.</div>`;
      head.insertAdjacentElement('afterend',controls);
    }
    bindDirectoryEvents();
    populateCourseFilter();
  }

  let boundDirEvents=false;
  function bindDirectoryEvents(){
    if(boundDirEvents)return;
    ['aaDirMembershipFilter','aaDirCourseFilter','aaDirNameSearch'].forEach(id=>{
      const el=$(id); if(!el)return;
      const handler=()=>renderFinalDirectory();
      el.addEventListener('input',handler);
      el.addEventListener('change',handler);
      if(id==='aaDirNameSearch')el.addEventListener('keyup',handler);
    });
    boundDirEvents=true;
  }

  async function populateCourseFilter(){
    const select=$('aaDirCourseFilter');
    if(!select || select.dataset.loaded==='1')return;
    select.dataset.loaded='loading';
    try{
      const snap=await db.collection('courses').get();
      dirState.courses=snap.docs.map(d=>({id:d.id,...(d.data()||{})})).sort((a,b)=>normalizeArabic(a.titleAr||a.title).localeCompare(normalizeArabic(b.titleAr||b.title),'ar'));
      select.innerHTML='<option value="all">جميع الدورات</option>'+dirState.courses.map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.titleAr||c.title||'دورة')}</option>`).join('');
      select.dataset.loaded='1';
      renderFinalDirectory();
    }catch(e){
      console.warn('final directory courses',e);
      select.dataset.loaded='error';
    }
  }

  async function fetchDirectoryUsers(){
    const token=++dirState.token;
    dirState.loading=true;
    try{
      /*
       * Load the account documents first and render them immediately.
       * The previous implementation waited for an enrolledCourses read
       * for every account before rendering anything, so one slow/denied
       * subcollection read could leave the whole directory stuck on
       * "جاري تحميل الحسابات..." even though users.get() had succeeded.
       */
      const snap=await db.collection('users').get();
      if(token!==dirState.token)return;

      const rows=snap.docs
        .map(d=>{
          const u={id:d.id,...(d.data()||{})};
          const fallback=Array.isArray(u.enrolledCourses)
            ? u.enrolledCourses.map(x=>String(x?.id||x)).filter(Boolean)
            : [...new Set([...(u.enrolledCourseIds||[]).map(String),...(u.courseIds||[]).map(String)])];
          return {...u,enrolledCourseIds:[...new Set(fallback)]};
        })
        .filter(u=>String(u.id)!==String(currentUser?.uid));

      dirState.users=rows;
      dirState.ready=true;
      dirState.loading=false;
      renderFinalDirectory();

      /* Reconcile each card with the same live subscription rules used by the profile page. */
      const enrichments=rows.map(async u=>{
        try{
          const en=await db.collection('users').doc(u.id).collection('enrolledCourses').get();
          const liveIds=[];
          for(const enrollmentDoc of en.docs){
            if(token!==dirState.token)return;
            const e=enrollmentDoc.data()||{};
            if(e.enrollmentActive===false || e.active===false)continue;
            const courseSnap=await db.collection('courses').doc(enrollmentDoc.id).get().catch(()=>null);
            if(!courseSnap?.exists || courseSnap.data()?.deleted===true)continue;
            let codeId=String(e.codeId||'');
            if(!codeId && e.codeUsed){
              const legacy=await courseSnap.ref.collection('codes').where('code','==',String(e.codeUsed)).limit(1).get().catch(()=>null);
              if(legacy && !legacy.empty)codeId=legacy.docs[0].id;
              else if(legacy && legacy.empty)continue;
            }
            let active=true;
            if(codeId){
              const codeSnap=await courseSnap.ref.collection('codes').doc(codeId).get().catch(()=>null);
              if(!codeSnap?.exists)active=false;
              else{
                const c=codeSnap.data()||{},now=Date.now();
                const endDate=c.endTime?.toDate?c.endTime.toDate():(c.endTime?new Date(c.endTime):null);
                const end=Number.isFinite(endDate?.getTime?.())?endDate.getTime():0;
                const until=c.suspendedUntil?.toDate?c.suspendedUntil.toDate().getTime():new Date(c.suspendedUntil||0).getTime();
                if(end>0&&end<=now)active=false;
                if(c.disabled===true && (!Number.isFinite(until)||until<=now))active=false;
                if(c.disabled===true && Number.isFinite(until)&&until>now)active=false;
              }
            }
            if(active)liveIds.push(String(enrollmentDoc.id));
          }
          if(token!==dirState.token)return;
          u.enrolledCourseIds=[...new Set(liveIds)];
        }catch(_){
          /* Keep the lightweight fallback already shown if live reconciliation fails. */
        }
      });

      await Promise.allSettled(enrichments);
      if(token===dirState.token)renderFinalDirectory();
    }catch(e){
      console.error('final directory users',e);
      if(token!==dirState.token)return;
      dirState.users=[];
      dirState.ready=false;
      dirState.loading=false;
      const box=$('aaProfileDirectory');
      if(box)box.innerHTML='<div class="aa-profile-empty">تعذر تحميل الحسابات.</div>';
    }
  }

  function renderFinalDirectory(){
    const panel=$('aaProfileDirectoryPanel'),box=$('aaProfileDirectory');
    if(!panel||!box)return;
    if(!isAdmin){panel.style.display='none';return;}
    panel.style.display='block';
    ensureDirectoryControls();
    if(!dirState.ready && !dirState.loading){box.innerHTML='<div class="aa-profile-empty">جاري تحميل الحسابات...</div>';fetchDirectoryUsers();return;}
    if(dirState.loading && !dirState.users.length){box.innerHTML='<div class="aa-profile-empty">جاري تحميل الحسابات...</div>';return;}
    const membership=$('aaDirMembershipFilter')?.value||'all';
    const courseId=$('aaDirCourseFilter')?.value||'all';
    const query=normalizeArabic($('aaDirNameSearch')?.value||'').trim();
    let users=dirState.users.slice();
    if(membership==='none')users=users.filter(u=>!u.enrolledCourseIds.length);
    if(membership==='enrolled')users=users.filter(u=>u.enrolledCourseIds.length>0);
    if(courseId!=='all')users=users.filter(u=>u.enrolledCourseIds.includes(String(courseId)));
    if(query)users=users.filter(u=>normalizeArabic(getUserName(u)).includes(query));
    const viewedUid=String(window.__aaViewedProfileUid||window.profileState?.uid||'');
    users=users.filter(u=>String(u.id)!==String(currentUser?.uid)&&String(u.id)!==viewedUid);
    users.sort((a,b)=>normalizeArabic(getUserName(a)).localeCompare(normalizeArabic(getUserName(b)),'ar'));
    const count=$('aaProfileDirectoryCount');if(count)count.textContent=`${users.length} حساب`;
    if(!users.length){box.innerHTML='<div class="aa-profile-empty">لا توجد حسابات مطابقة للفلاتر الحالية.</div>';return;}
    const used=new Map();
    box.innerHTML=users.map(u=>{
      const name=getUserName(u),photo=getUserPhoto(u),uid=escapeHtml(u.id);
      let avatar='';
      if(photo)avatar=`<img src="${escapeHtml(photo)}" alt="" loading="lazy">`;
      else avatar=escapeHtml(name.trim().slice(0,1)||'م');
      const courseCount=u.enrolledCourseIds.length;
      return `<button type="button" class="aa-profile-directory-card" data-aa-v10-uid="${uid}">
        <span class="aa-profile-directory-avatar">${avatar}</span>
        <span class="aa-profile-directory-copy">
          <strong>${escapeHtml(name)}</strong>
          <small>${u.profilePublic===false?'حساب خاص':'حساب عام'} · ${courseCount?`مشترك في ${courseCount} دورة`:'غير مشترك في أي دورة'}</small>
        </span>
        <i class="fas fa-chevron-left"></i>
      </button>`;
    }).join('');
    box.querySelectorAll('[data-aa-v10-uid]').forEach(btn=>{
      btn.addEventListener('click',e=>{
        e.preventDefault();
        const uid=btn.dataset.aaV10Uid;
        window.__aaViewedProfileUid=uid;
        if(typeof window.aaOpenProfile==='function')window.aaOpenProfile(uid,{kind:'admin-directory'});
      });
    });
  }

  async function loadFinalDirectory(){
    const panel=$('aaProfileDirectoryPanel');
    if(!panel)return;
    if(!isAdmin){panel.style.display='none';return;}
    panel.style.display='block';
    ensureDirectoryControls();
    if(!dirState.ready){await fetchDirectoryUsers();}
    renderFinalDirectory();
  }

  window.__v10LoadDirectory=loadFinalDirectory;
  window.loadDirectory=loadFinalDirectory;
  window.__aaFinalDirectoryV10=dirState;

  const originalProfileOpen=window.aaOpenProfile;
  if(originalProfileOpen && !window.__v10WrappedOpen){
    window.__v10WrappedOpen=true;
    window.aaOpenProfile=async function(uid,source){
      const r=await originalProfileOpen.apply(this,arguments);
      if(isAdmin)renderFinalDirectory();
      return r;
    };
  }

  /* On every visibility tick, admin-only directory + filters stay consistent. */
  setInterval(()=>{
    const panel=$('aaProfileDirectoryPanel');
    if(panel)panel.style.display=isAdmin?'block':'none';
    if(isAdmin && panel?.offsetParent!==null)ensureDirectoryControls();
  },1200);

  /* Refresh directory after profile return to admin. */
  document.addEventListener('click',e=>{
    const back=e.target.closest?.('#aaProfileBack');
    if(back)setTimeout(()=>{if(isAdmin)loadFinalDirectory();},250);
  },true);
})();
