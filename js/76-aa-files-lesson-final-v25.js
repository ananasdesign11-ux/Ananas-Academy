(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>window.escapeHtml?escapeHtml(String(v??'')):String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
  const courseId=()=>window.activeCourseId||window.__activeCourseId||(typeof activeCourseId!=='undefined'?activeCourseId:null);
  const currentLessonId=()=>window.activeLessonId||(typeof activeLessonId!=='undefined'?activeLessonId:null);
  let lessonViewerReturn=null;
  let multiModal=null;

  async function linkedLessonFiles(cid,lid){
    if(!cid||!lid||!window.db)return [];
    try{
      const snap=await db.collection('courses').doc(cid).collection('files').get();
      return snap.docs.map(d=>({id:d.id,...(d.data()||{})})).filter(f=>!f.deleted&&f.url&&String(f.lessonId||'')===String(lid));
    }catch(e){
      console.warn('lesson files lookup',e);
      return [];
    }
  }

  function fileTypeLabel(f){
    const m=String(f?.mime||'').toLowerCase(),n=String(f?.name||'').toLowerCase();
    if(m.includes('pdf')||/\.pdf(?:$|[?#])/.test(n))return 'PDF';
    if(m.startsWith('image/')||/\.(png|jpe?g|gif|webp|bmp|svg)(?:$|[?#])/.test(n))return 'صورة';
    if(m.startsWith('text/')||/\.txt(?:$|[?#])/.test(n))return 'نص';
    if(/\.(docx?|xlsx?|pptx?)$/i.test(n))return 'مستند';
    return 'ملف';
  }
  function fileIconClass(f){
    const t=fileTypeLabel(f);
    return t==='PDF'?'fa-file-pdf':t==='صورة'?'fa-image':t==='نص'?'fa-file-lines':t==='مستند'?'fa-file-lines':'fa-file-lines';
  }
  function formatSize(n){n=Number(n)||0;if(!n)return'الحجم غير معروف';const u=['بايت','KB','MB','GB'];let i=0;while(n>=1024&&i<u.length-1){n/=1024;i++;}return `${n.toFixed(i?1:0)} ${u[i]}`}

  function ensureMultiModal(){
    if(multiModal)return multiModal;
    multiModal=document.createElement('div');
    multiModal.id='aaLessonFilesPicker';
    multiModal.className='aa-lesson-files-picker';
    multiModal.innerHTML=`<div class="aa-lesson-files-picker-card" role="dialog" aria-modal="true" aria-labelledby="aaLessonFilesPickerTitle">
      <div class="aa-lesson-files-picker-head">
        <div><span class="aa-lesson-files-picker-kicker">ملفات الحصة</span><strong id="aaLessonFilesPickerTitle">اختر الملف الذي تريد فتحه</strong></div>
        <button type="button" id="aaLessonFilesPickerClose" class="aa-lesson-files-picker-close" aria-label="إغلاق"><i class="fas fa-xmark"></i></button>
      </div>
      <div id="aaLessonFilesPickerList" class="aa-lesson-files-picker-list"></div>
    </div>`;
    document.body.appendChild(multiModal);
    $('aaLessonFilesPickerClose').onclick=()=>multiModal.classList.remove('active');
    multiModal.addEventListener('click',e=>{if(e.target===multiModal)multiModal.classList.remove('active')});
    return multiModal;
  }

  function openMultiModal(files){
    const m=ensureMultiModal(),list=$('aaLessonFilesPickerList');
    list.innerHTML=files.map(f=>`<button type="button" class="aa-lesson-file-option" data-file-id="${esc(f.id)}">
      <span class="aa-lesson-file-option-icon"><i class="fas ${fileIconClass(f)}"></i></span>
      <span class="aa-lesson-file-option-copy"><strong>${esc(f.name||'ملف')}</strong><small>${esc(fileTypeLabel(f))} · ${esc(formatSize(f.size))}</small></span>
      <i class="fas fa-angle-left aa-lesson-file-option-arrow"></i>
    </button>`).join('');
    list.querySelectorAll('[data-file-id]').forEach(btn=>btn.addEventListener('click',()=>{
      const f=files.find(x=>String(x.id)===String(btn.dataset.fileId));
      m.classList.remove('active');
      if(f)window.openCourseFileViewer?.(f);
    }));
    m.classList.add('active');
  }

  function rememberLessonReturn(){
    const cid=courseId(),lid=currentLessonId();
    if(cid&&lid)lessonViewerReturn={courseId:cid,lessonId:lid};
  }

  /* Only files-related action UI is replaced. Quiz/assignment actions remain owned by the existing renderer. */
  const previousLessonActions=window.renderLessonRelatedActions;
  if(typeof previousLessonActions==='function'&&!window.__aaLessonFilesFinalV25){
    window.__aaLessonFilesFinalV25=true;
    window.renderLessonRelatedActions=async function(cid,lid){
      await previousLessonActions.apply(this,arguments);
      const area=$('lessonRelatedActions');
      if(!area)return;
      area.querySelectorAll('[data-ananas-file-action],.ananas-generated-file-action,[data-aa-lesson-files-v25]').forEach(x=>x.remove());
      const files=await linkedLessonFiles(cid,lid);
      if(files.length){
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='related-action';
        btn.dataset.aaLessonFilesV25='1';
        btn.innerHTML=`<i class="fas fa-folder-open"></i> ملفات الحصة <span class="aa-lesson-files-count">${files.length}</span>`;
        btn.onclick=e=>{
          e.preventDefault();e.stopPropagation();
          rememberLessonReturn();
          if(files.length===1)window.openCourseFileViewer?.(files[0]);
          else openMultiModal(files);
        };
        area.appendChild(btn);
      }
      if(window.isAdmin || typeof isAdmin!=='undefined'&&isAdmin){
        const up=document.createElement('button');
        up.type='button';
        up.className='related-action';
        up.dataset.aaLessonFilesV25='upload';
        up.innerHTML='<i class="fas fa-cloud-arrow-up"></i> رفع ملف للحصة';
        up.onclick=()=>document.getElementById('lessonFilesUploadInput')?.click();
        area.appendChild(up);
      }
    };
  }

  /* Mark viewers opened from a lesson, then let the site's existing viewer do the actual opening. */
  const previousOpen=window.openCourseFileViewer;
  if(typeof previousOpen==='function'&&!window.__aaLessonViewerWrapV25){
    window.__aaLessonViewerWrapV25=true;
    window.openCourseFileViewer=function(f){
      if(typeof currentCoursePage!=='undefined'&&currentCoursePage==='lessonPlayer')rememberLessonReturn();
      return previousOpen.apply(this,arguments);
    };
    window.openFileViewer=window.openCourseFileViewer;
  }

  function resumeLessonAfterViewer(){
    const ctx=lessonViewerReturn;
    lessonViewerReturn=null;
    if(!ctx?.courseId||!ctx?.lessonId)return;
    setTimeout(()=>{
      try{window.resumeLessonFromInternalPage?.(ctx.courseId,ctx.lessonId,true);}catch(e){console.warn('resume lesson after file viewer',e)}
    },0);
  }

  /* Capture close/escape before/alongside the existing viewer close handler. */
  document.addEventListener('click',e=>{
    const close=e.target.closest?.('#aaFinalClose,#aaFinalDrawerClose');
    if(close && close.id==='aaFinalClose' && lessonViewerReturn){setTimeout(resumeLessonAfterViewer,0)}
  },true);
  document.addEventListener('keydown',e=>{
    const v=$('aaFinalViewer');
    if(e.key==='Escape'&&v?.classList.contains('active')&&lessonViewerReturn){
      const drawer=$('aaFinalDrawer');
      if(drawer?.classList.contains('open'))return;
      setTimeout(resumeLessonAfterViewer,0);
    }
  },true);

  /* 100% means fit-to-current-device width. Higher/lower zoom remains a multiplier of that fitted width. */
  function syncViewerFitWidth(){
    const sc=$('aaFinalScroll'),v=$('aaFinalViewer');
    if(!sc||!v)return;
    const mobile=window.innerWidth<=700;
    const width=Math.max(280,Math.floor(sc.clientWidth-(mobile?0:48)));
    v.style.setProperty('--aa-fit-page-width',width+'px');
  }
  function syncViewerZoom(){
    const v=$('aaFinalViewer');
    if(!v)return;
    const input=$('aaFinalZoomInput');
    const pct=Math.max(25,Math.min(400,Number(input?.value)||100));
    v.style.setProperty('--aa-user-zoom',String(pct/100));
  }
  function syncViewerScale(){syncViewerFitWidth();syncViewerZoom();}
  document.addEventListener('click',e=>{
    if(e.target.closest?.('#aaFinalZoomIn,#aaFinalZoomOut,#aaFinalZoomReset'))setTimeout(syncViewerScale,0);
  },true);
  document.addEventListener('change',e=>{
    if(e.target?.id==='aaFinalZoomInput')setTimeout(syncViewerScale,0);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.target?.id==='aaFinalZoomInput'&&e.key==='Enter')setTimeout(syncViewerScale,0);
  },true);
  window.addEventListener('resize',syncViewerScale,{passive:true});
  const viewerObserver=new MutationObserver(()=>syncViewerScale());
  viewerObserver.observe(document.body,{childList:true,subtree:true});
  syncViewerScale();
})();
