(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=x=>window.escapeHtml?escapeHtml(String(x??'')):String(x??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','\"':'&quot;'}[c]));
let allFiles=[], current=null, pdfDoc=null, pdfLib=null, pdfScale=1, activePage=1, renderToken=0, viewerEl=null;
let pdfBaseRenderScale=1, pdfRerenderTimer=0, pdfLazyObserver=null;
let pdfRenderedPageCache=new Map(), pdfScrollRaf=0, pdfPageHolders=[];
const AA_PDF_CACHE_DB='ananas-file-viewer-cache-v2';
const AA_PDF_CACHE_STORE='pdfs';
const AA_PDF_MEM_CACHE=new Map();
const courseId=()=>window.activeCourseId||window.__activeCourseId||(typeof activeCourseId!=='undefined'?activeCourseId:null);
const fileName=f=>String(f?.name||f?.originalName||'ملف بدون اسم');
const fileMime=f=>String(f?.mime||f?.resourceType||'').toLowerCase();
function fileType(f){const m=fileMime(f),n=fileName(f).toLowerCase();if(m.includes('pdf')||/\.pdf(?:$|[?#])/.test(n))return'pdf';if(m.startsWith('image/')||/\.(png|jpe?g|gif|webp|bmp|svg)(?:$|[?#])/.test(n))return'image';if(m.startsWith('text/')||/\.txt(?:$|[?#])/.test(n))return'text';return'other'}
function fileIcon(t){return t==='pdf'?'fa-file-pdf':t==='image'?'fa-image':t==='text'?'fa-file-lines':'fa-file-lines'}
function fileLabel(t){return t==='pdf'?'PDF':t==='image'?'صورة':t==='text'?'نص':'ملف'}
function fileSize(n){n=Number(n)||0;if(!n)return'غير معروف';const u=['بايت','KB','MB','GB'];let i=0;while(n>=1024&&i<u.length-1){n/=1024;i++}return `${n.toFixed(i?1:0)} ${u[i]}`}
function fileDate(v){try{if(!v)return'غير معروف';if(v.toDate)return v.toDate().toLocaleDateString('ar-SA');return new Date(v).toLocaleDateString('ar-SA')}catch(_){return'غير معروف'}}
function ensureShell(){const p=$('courseFilesPage');if(!p||p.dataset.finalReady==='1')return;if(!p.dataset.finalReady){p.dataset.finalReady='1';p.classList.add('aa-files-final');p.removeAttribute('hidden');p.innerHTML=`
<div class="aa-files-final-shell">
<header class="aa-files-final-head"><div class="aa-files-final-brand"><div class="aa-files-final-brand-icon"><i class="fas fa-folder-open"></i></div><div><h2>مكتبة الملفات</h2><p>عرض منظم وسريع لجميع ملفات الدورة.</p></div></div><div class="aa-files-final-head-actions"><button type="button" class="aa-files-final-btn" id="aaFilesBack"><i class="fas fa-arrow-right"></i> العودة</button><button type="button" class="aa-files-final-btn primary admin-only" id="aaFilesUpload"><i class="fas fa-cloud-arrow-up"></i> رفع ملف</button></div></header>
<section class="aa-files-final-stats"><div class="aa-files-final-stat"><i class="fas fa-layer-group"></i><div><b id="aaFilesTotal">0</b><span>إجمالي الملفات</span></div></div><div class="aa-files-final-stat"><i class="fas fa-file-pdf"></i><div><b id="aaFilesPdf">0</b><span>ملفات PDF</span></div></div><div class="aa-files-final-stat"><i class="fas fa-images"></i><div><b id="aaFilesImages">0</b><span>صور</span></div></div><div class="aa-files-final-stat"><i class="fas fa-link"></i><div><b id="aaFilesLinked">0</b><span>مرتبطة بحصص</span></div></div></section>
<section class="aa-files-final-tools"><label class="aa-files-final-search"><i class="fas fa-magnifying-glass"></i><input id="aaFilesSearch" type="search" placeholder="ابحث باسم الملف أو الحصة..." autocomplete="off"><button id="aaFilesSearchClear" type="button" hidden><i class="fas fa-xmark"></i></button></label><div class="aa-files-final-filters"><label class="aa-files-final-filter"><span>نوع الملف</span><select id="aaFilesType"><option value="all">كل الأنواع</option><option value="pdf">PDF</option><option value="image">صور</option><option value="text">نصوص</option><option value="other">أخرى</option></select></label><label class="aa-files-final-filter"><span>الحصة</span><select id="aaFilesLesson"><option value="all">كل الحصص</option><option value="">ملفات عامة فقط</option></select></label><label class="aa-files-final-filter"><span>الترتيب</span><select id="aaFilesSort"><option value="newest">الأحدث أولاً</option><option value="oldest">الأقدم أولاً</option><option value="name">الاسم</option><option value="size">الحجم</option></select></label></div></section>
<div class="aa-files-final-result"><span id="aaFilesCount">0 ملف</span><button type="button" class="aa-files-final-reset" id="aaFilesReset"><i class="fas fa-rotate-left"></i> إعادة ضبط</button></div>
<main id="courseFilesPageGrid" class="aa-files-final-grid" aria-live="polite"></main></div>`;
$('aaFilesBack').onclick=()=>{const ctx=window.__lessonReturnContext;if(ctx?.courseId&&ctx?.lessonId){window.__lessonReturnContext=null;return window.resumeLessonFromInternalPage?.(ctx.courseId,ctx.lessonId,true)}window.switchCoursePage?.('dashboard')};
$('aaFilesUpload').onclick=()=>openUpload('');
['aaFilesSearch','aaFilesType','aaFilesLesson','aaFilesSort'].forEach(id=>$(id).addEventListener(id==='aaFilesSearch'?'input':'change',renderFiles));
$('aaFilesSearchClear').onclick=()=>{$('aaFilesSearch').value='';renderFiles()};
$('aaFilesReset').onclick=()=>{$('aaFilesSearch').value='';$('aaFilesType').value='all';$('aaFilesLesson').value='all';$('aaFilesSort').value='newest';renderFiles()};
$('courseFilesPageGrid').addEventListener('click',async e=>{const v=e.target.closest('[data-aa-view]');if(v){const f=allFiles.find(x=>x.id===v.dataset.aaView);if(f)openViewer(f);return}const d=e.target.closest('[data-aa-download]');if(d){const f=allFiles.find(x=>x.id===d.dataset.aaDownload);if(f&&f.allowDownload!==false)downloadFile(f);return}const del=e.target.closest('[data-aa-delete]');if(del)window.deleteCourseFile?.(del.dataset.aaDelete)})}}
function updateStats(){const t=allFiles.filter(f=>!f.deleted);$('aaFilesTotal').textContent=t.length;$('aaFilesPdf').textContent=t.filter(f=>fileType(f)==='pdf').length;$('aaFilesImages').textContent=t.filter(f=>fileType(f)==='image').length;$('aaFilesLinked').textContent=t.filter(f=>String(f.lessonId||'')!=='').length}
async function fillLessons(){const s=$('aaFilesLesson');if(!s||s.dataset.loaded==='1')return;s.dataset.loaded='1';const id=courseId();if(!id)return;try{const snap=await db.collection('courses').doc(id).collection('lessons').orderBy('order','asc').get();snap.forEach(d=>{const o=document.createElement('option');o.value=d.id;o.textContent=d.data()?.titleAr||'حصة';s.appendChild(o)})}catch(_){} }
function filtered(){const q=$('aaFilesSearch').value.trim().toLowerCase(),t=$('aaFilesType').value,l=$('aaFilesLesson').value,sort=$('aaFilesSort').value;let a=allFiles.filter(f=>!f.deleted&&f.url);if(q)a=a.filter(f=>`${fileName(f)} ${f.lessonTitle||''}`.toLowerCase().includes(q));if(t!=='all')a=a.filter(f=>fileType(f)===t);if(l!=='all')a=a.filter(f=>String(f.lessonId||'')===String(l));a.sort((x,y)=>{if(sort==='name')return fileName(x).localeCompare(fileName(y),'ar');if(sort==='size')return (Number(y.size)||0)-(Number(x.size)||0);const dx=(x.uploadedAt?.seconds?x.uploadedAt.seconds:Date.parse(x.uploadedAt)||0),dy=(y.uploadedAt?.seconds?y.uploadedAt.seconds:Date.parse(y.uploadedAt)||0);return sort==='oldest'?dx-dy:dy-dx});return a}
function renderFiles(){const box=$('courseFilesPageGrid');if(!box)return;const a=filtered();$('aaFilesCount').textContent=`${a.length.toLocaleString('ar-SA')} ملف`;$('aaFilesSearchClear').hidden=!$('aaFilesSearch').value.trim();if(!a.length){box.innerHTML=`<div class="aa-files-final-empty"><i class="fas fa-folder-open"></i><strong>${allFiles.length?'لا توجد نتائج مطابقة':'لا توجد ملفات بعد'}</strong><span>${allFiles.length?'عدّل البحث أو الفلاتر للوصول إلى الملفات.':'ابدأ برفع أول ملف إلى مكتبة الدورة.'}</span></div>`;return}box.innerHTML=a.map(f=>{const t=fileType(f),can=f.allowDownload!==false,lesson=f.lessonTitle||'ملف عام للدورة';return `<article class="aa-file-card-final"><div class="aa-file-card-top"><div class="aa-file-icon-final ${t}"><i class="fas ${fileIcon(t)}"></i></div><div class="aa-file-copy-final"><div class="aa-file-name-final">${esc(fileName(f))}</div><span class="aa-file-tag-final"><i class="fas ${fileIcon(t)}"></i>${esc(fileLabel(t))}</span></div></div><div class="aa-file-meta-final"><div><strong>الحصة</strong><span title="${esc(lesson)}">${esc(lesson)}</span></div><div><strong>الحجم</strong><span>${esc(fileSize(f.size))}</span></div></div><div class="aa-file-access-final"><i class="fas ${can?'fa-download':'fa-eye'}"></i><span>${can?'متاح للتنزيل':'المشاهدة فقط'}</span><span>· ${esc(fileDate(f.uploadedAt))}</span></div><div class="aa-file-actions-final"><button type="button" class="view" data-aa-view="${esc(f.id)}"><i class="fas fa-eye"></i> عرض</button>${can?`<button type="button" data-aa-download="${esc(f.id)}"><i class="fas fa-download"></i> تنزيل</button>`:''}${isAdmin?`<button type="button" class="delete" data-aa-delete="${esc(f.id)}"><i class="fas fa-trash"></i> حذف الملف</button>`:''}</div></article>`}).join('')}
async function loadFiles(){ensureShell();const id=courseId(),box=$('courseFilesPageGrid');if(!id||!box)return;box.innerHTML='<div class="aa-files-final-empty"><i class="fas fa-spinner fa-spin"></i><strong>جاري تحميل الملفات...</strong><span>يتم تحديث المكتبة.</span></div>';try{const snap=await db.collection('courses').doc(id).collection('files').get();allFiles=snap.docs.map(d=>({id:d.id,...(d.data()||{})})).filter(f=>!f.deleted&&f.url);await fillLessons();updateStats();renderFiles()}catch(e){console.error('final files load',e);box.innerHTML=`<div class="aa-files-final-empty"><i class="fas fa-triangle-exclamation"></i><strong>تعذر تحميل الملفات</strong><span>${esc(e?.message||'تحقق من الاتصال والصلاحيات.')}</span></div>`}}
async function openUpload(preLesson=''){if(!isAdmin||!courseId())return;let m=$('aaFinalUpload');if(!m){m=document.createElement('div');m.id='aaFinalUpload';m.innerHTML=`<div class="aa-final-upload-card"><div class="aa-final-upload-head"><div class="aa-final-upload-heading"><div class="aa-final-upload-icon"><i class="fas fa-cloud-arrow-up"></i></div><div><h3>رفع ملف جديد</h3><p>اختر الملفات ثم حدد اسمها والحصة وصلاحية تنزيلها.</p></div></div><button type="button" class="aa-final-upload-close" id="aaFinalUploadClose"><i class="fas fa-xmark"></i></button></div><label class="aa-final-drop" for="aaFinalInput"><i class="fas fa-paperclip"></i><div><strong id="aaFinalPickText">اختر الملفات</strong><span>صور · PDF · مستندات · ملفات متعددة</span></div><input id="aaFinalInput" type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"></label><div class="aa-final-upload-grid"><label class="aa-final-field"><span>اسم الملف / العنوان</span><input id="aaFinalName" type="text" placeholder="اتركه فارغًا لاستخدام اسم الملف الأصلي"></label><label class="aa-final-field"><span>ربط الملف بحصة</span><select id="aaFinalLesson"><option value="">ملف عام للدورة</option></select></label></div><label class="aa-final-toggle"><span class="aa-final-toggle-copy"><strong>السماح للطلاب بالتنزيل</strong><small>عند الإلغاء، ستبقى المعاينة داخل الموقع فقط ولن يظهر أي زر تنزيل.</small></span><span><input id="aaFinalAllow" type="checkbox" checked><span class="aa-final-switch"></span></span></label><div class="aa-final-upload-status" id="aaFinalStatus"></div><div class="aa-final-upload-actions"><button type="button" class="cancel" id="aaFinalCancel">إلغاء</button><button type="button" class="save" id="aaFinalSave"><i class="fas fa-cloud-arrow-up"></i> رفع الملفات</button></div></div>`;document.body.appendChild(m);$('aaFinalUploadClose').onclick=()=>m.classList.remove('active');$('aaFinalCancel').onclick=()=>m.classList.remove('active');$('aaFinalInput').onchange=()=>{$('aaFinalPickText').textContent=$('aaFinalInput').files?.length?`تم اختيار ${$('aaFinalInput').files.length} ملف`:'اختر الملفات'};$('aaFinalSave').onclick=async()=>{const input=$('aaFinalInput'),btn=$('aaFinalSave'),status=$('aaFinalStatus'),files=[...input.files||[]],lesson=$('aaFinalLesson').value,name=$('aaFinalName').value.trim(),allow=$('aaFinalAllow').checked;if(!files.length)return showCustomAlert('تنبيه','اختر ملفًا واحدًا على الأقل.');btn.disabled=true;status.textContent=`جاري تجهيز ${files.length} ملف...`;try{let lessonTitle='';if(lesson){const s=await db.collection('courses').doc(courseId()).collection('lessons').doc(lesson).get();lessonTitle=s.exists?s.data()?.titleAr||'حصة':''}for(let i=0;i<files.length;i++){const file=files[i];const bad=/\.(exe|js|html?|php|sh|bat|cmd|msi|apk|dmg)$/i.test(file.name);if(bad)throw Error(`نوع غير مسموح: ${file.name}`);if(file.size>25*1024*1024)throw Error(`الملف أكبر من 25MB: ${file.name}`);const url=await uploadImage(file);if(!url)throw Error(`تعذر رفع ${file.name}`);await db.collection('courses').doc(courseId()).collection('files').add({name:name||(file.name||'ملف'),url,mime:file.type||'',size:file.size||0,lessonId:lesson||'',lessonTitle,allowDownload:allow,uploadedAt:firebase.firestore.FieldValue.serverTimestamp(),uploadedBy:currentUser?.uid||'',deleted:false,storageProvider:'cloudinary'});status.textContent=`تم رفع ${i+1} من ${files.length}`}$('aaFinalUploadInput');input.value='';$('aaFinalName').value='';$('aaFinalPickText').textContent='اختر الملفات';m.classList.remove('active');await loadFiles();showCustomAlert('تم الرفع','تمت إضافة الملفات إلى مكتبة الدورة بنجاح.')}catch(e){console.error('final upload',e);status.textContent=e?.message||'تعذر رفع الملفات.'}finally{btn.disabled=false}};}
const sel=$('aaFinalLesson');sel.innerHTML='<option value="">ملف عام للدورة</option>';try{const snap=await db.collection('courses').doc(courseId()).collection('lessons').orderBy('order','asc').get();snap.forEach(d=>{const o=document.createElement('option');o.value=d.id;o.textContent=d.data()?.titleAr||'حصة';if(String(d.id)===String(preLesson))o.selected=true;sel.appendChild(o)})}catch(_){}$('aaFinalName').value='';$('aaFinalInput').value='';$('aaFinalAllow').checked=true;$('aaFinalPickText').textContent='اختر الملفات';$('aaFinalStatus').textContent='';m.classList.add('active')}
function viewerMarkup(){if(viewerEl)return viewerEl;viewerEl=document.createElement('section');viewerEl.id='aaFinalViewer';viewerEl.setAttribute('aria-label','عارض الملفات');viewerEl.innerHTML=`<header class="aa-final-viewer-top"><div class="aa-final-viewer-side end"><button type="button" class="aa-final-icon-btn" id="aaFinalThumbs" aria-label="صفحات الملف" title="صفحات الملف"><i class="fas fa-list"></i></button><div class="aa-final-zoom-box" id="aaFinalZoomGroup"><button type="button" class="aa-final-icon-btn" id="aaFinalZoomOut" aria-label="تصغير" title="تصغير"><i class="fas fa-minus"></i></button><div class="aa-final-zoom-edit"><input id="aaFinalZoomInput" type="number" min="25" max="400" step="5" value="100" inputmode="numeric" aria-label="نسبة التكبير"><span>%</span></div><button type="button" class="aa-final-icon-btn" id="aaFinalZoomReset" aria-label="الحجم 100%" title="إعادة الحجم إلى 100%"><i class="fas fa-compress"></i></button><button type="button" class="aa-final-icon-btn" id="aaFinalZoomIn" aria-label="تكبير" title="تكبير"><i class="fas fa-plus"></i></button></div></div><div class="aa-final-viewer-title"><strong id="aaFinalTitle"></strong><small id="aaFinalSub"></small></div><div class="aa-final-viewer-side start"><div class="aa-final-page-box" id="aaFinalPageBox"><input id="aaFinalPageInput" type="number" min="1" inputmode="numeric" aria-label="رقم الصفحة"><span id="aaFinalPageTotal">/ 0</span></div><button type="button" class="aa-final-icon-btn primary" id="aaFinalDownload" aria-label="تنزيل" title="تنزيل"><i class="fas fa-download"></i></button><button type="button" class="aa-final-icon-btn" id="aaFinalClose" aria-label="خروج" title="خروج"><i class="fas fa-xmark"></i></button></div></header><div class="aa-final-viewer-body"><div id="aaFinalScroll" class="aa-final-pages-scroll"><div id="aaFinalPages" class="aa-final-pages"></div></div><div id="aaFinalDrawerOverlay" class="aa-final-drawer-overlay"></div><aside id="aaFinalDrawer" class="aa-final-drawer"><div class="aa-final-drawer-head"><div class="aa-final-drawer-title"><i class="fas fa-images"></i><div><strong>صفحات الملف</strong><small id="aaFinalDrawerCount">0 صفحة</small></div></div><button type="button" class="aa-final-icon-btn" id="aaFinalDrawerClose" aria-label="إغلاق القائمة"><i class="fas fa-xmark"></i></button></div><div id="aaFinalDrawerList" class="aa-final-drawer-list"></div></aside><div class="aa-final-viewer-progress"><span id="aaFinalProgress"></span></div></div>`;document.body.appendChild(viewerEl);$('aaFinalThumbs').onclick=()=>toggleDrawer();$('aaFinalDrawerClose').onclick=()=>toggleDrawer(false);$('aaFinalDrawerOverlay').onclick=()=>toggleDrawer(false);$('aaFinalClose').onclick=closeViewer;$('aaFinalDownload').onclick=()=>current&&downloadFile(current);$('aaFinalZoomOut').onclick=()=>changeZoom(-10);$('aaFinalZoomIn').onclick=()=>changeZoom(10);$('aaFinalZoomReset').onclick=()=>setZoom(100);$('aaFinalZoomInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();setZoom(e.currentTarget.value)}});$('aaFinalZoomInput').addEventListener('change',e=>setZoom(e.currentTarget.value));$('aaFinalPageInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();gotoPage(e.currentTarget.value,true)}});$('aaFinalPageInput').addEventListener('change',e=>gotoPage(e.currentTarget.value,true));$('aaFinalScroll').addEventListener('scroll',updateViewerScroll,{passive:true});
  const pdfScroll=$('aaFinalScroll');
  if(pdfScroll&&!pdfScroll.dataset.viewerGesturesBound){
    pdfScroll.dataset.viewerGesturesBound='1';
    let pinchStartDistance=0,pinchStartZoom=1,pinchRAF=0,queuedZoom=null;
    const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    const applyQueuedZoom=()=>{pinchRAF=0;if(queuedZoom==null)return;const z=queuedZoom;queuedZoom=null;setGestureZoom(z)};
    pdfScroll.addEventListener('wheel',e=>{
      if(!pdfDoc||!e.ctrlKey)return;
      e.preventDefault();
      const next=Math.max(50,Math.min(250,(pdfScale*100)+(e.deltaY<0?6:-6)));
      queuedZoom=next;
      if(!pinchRAF)pinchRAF=requestAnimationFrame(applyQueuedZoom);
    },{passive:false});
    pdfScroll.addEventListener('touchstart',e=>{
      if(!pdfDoc||e.touches.length!==2)return;
      pinchStartDistance=distance(e.touches[0],e.touches[1]);
      pinchStartZoom=pdfScale||1;
    },{passive:true});
    pdfScroll.addEventListener('touchmove',e=>{
      if(!pdfDoc||e.touches.length!==2||!pinchStartDistance)return;
      const d=distance(e.touches[0],e.touches[1]);
      if(d<=0)return;
      const next=Math.max(.5,Math.min(2.15,pinchStartZoom*(d/pinchStartDistance)));
      e.preventDefault();
      queuedZoom=next*100;
      if(!pinchRAF)pinchRAF=requestAnimationFrame(applyQueuedZoom);
    },{passive:false});
    const finishPinch=()=>{
      if(!pinchStartDistance)return;
      pinchStartDistance=0;
      const finalZoom=queuedZoom;
      queuedZoom=null;
      if(pinchRAF){cancelAnimationFrame(pinchRAF);pinchRAF=0;}
      if(finalZoom!=null){setZoom(finalZoom,false);}
      clearGestureZoom();
    };
    pdfScroll.addEventListener('touchend',finishPinch,{passive:true});
    pdfScroll.addEventListener('touchcancel',finishPinch,{passive:true});
  }
  document.addEventListener('keydown',e=>{if(!viewerEl?.classList.contains('active'))return;if(e.key==='Escape'){if($('aaFinalDrawer').classList.contains('open'))toggleDrawer(false);else closeViewer()}});let resizeTimer=0,lastViewerWidth=0;window.addEventListener('resize',()=>{if(!pdfDoc)return;const w=window.innerWidth;if(Math.abs(w-lastViewerWidth)<18)return;lastViewerWidth=w;clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(pdfDoc)rerenderPdf()},180)},{passive:true});return viewerEl}
function toggleDrawer(force){const open=typeof force==='boolean'?force:!$('aaFinalDrawer').classList.contains('open');$('aaFinalDrawer').classList.toggle('open',open);$('aaFinalDrawerOverlay').classList.toggle('open',open);if(open){requestAnimationFrame(()=>{const list=$('aaFinalDrawerList');list?.querySelectorAll('.aa-final-thumb').forEach((b,i)=>{if(i<3)renderThumb(Number(b.dataset.page)).catch(()=>{})})})}}
function setViewerHeader(f,t){$('aaFinalTitle').textContent=fileName(f);$('aaFinalSub').textContent=f.lessonTitle||'ملف عام للدورة';const pdf=t==='pdf';$('aaFinalPageBox').style.display=pdf?'inline-flex':'none';$('aaFinalZoomGroup').style.display=pdf?'inline-flex':'none';$('aaFinalThumbs').style.display=pdf?'inline-grid':'none';$('aaFinalDownload').style.display=f.allowDownload===false?'none':'inline-grid'}
function resetViewer(){pdfDoc=null;activePage=1;pdfScale=window.matchMedia?.('(max-width:650px)').matches?.85:1;renderToken++;pdfRenderedPageCache.clear();pdfPageHolders=[];$('aaFinalPageInput').value='1';$('aaFinalPageTotal').textContent='/ 0';$('aaFinalDrawerCount').textContent='0 صفحة';$('aaFinalZoomInput').value=String(Math.round(pdfScale*100));$('aaFinalProgress').style.width='0';$('aaFinalPages').innerHTML='';$('aaFinalDrawerList').innerHTML=''}
function cloudinaryAttachmentUrl(u,name,isPdf=false){try{const raw=String(u||'');if(!raw)return '';const x=new URL(raw);if(isPdf&&/\/auto\/upload\//i.test(x.pathname))x.pathname=x.pathname.replace(/\/auto\/upload\//i,'/image/upload/');if(!/\/upload\//i.test(x.pathname))return x.toString();const parts=x.pathname.split('/');const i=parts.findIndex(v=>v.toLowerCase()==='upload');if(i<0)return x.toString();while(parts[i+1]&&/^(?:fl_attachment(?::.*)?|fl_inline)$/i.test(decodeURIComponent(parts[i+1]))){parts.splice(i+1,1);}parts.splice(i+1,0,'fl_attachment');x.pathname=parts.join('/');return x.toString()}catch(_){return String(u||'')}}
function downloadFile(f){
 if(!f||f.allowDownload===false||!f.url)return;
 const btn=$('aaFinalDownload'),old=btn?.innerHTML;
 if(btn){btn.disabled=true;btn.innerHTML='<i class="fas fa-spinner fa-spin"></i>';}
 const target=cloudinaryAttachmentUrl(f.url,fileName(f),fileType(f)==='pdf');
 if(!target){if(btn){btn.disabled=false;btn.innerHTML=old||'<i class="fas fa-download"></i>';}return;}
 /* Cloudinary's fl_attachment response sets Content-Disposition, so navigating to
    the URL starts a real browser download without opening a PDF viewer. */
 try{window.location.href=target;}catch(e){console.warn('file attachment download',e);window.open(target,'_self');}
 setTimeout(()=>{if(btn){btn.disabled=false;btn.innerHTML=old||'<i class="fas fa-download"></i>'; }},1800);
}
async function ensurePdf(){if(pdfLib)return pdfLib;if(window.pdfjsLib)return window.pdfjsLib;pdfLib=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build/pdf.min.mjs');pdfLib=pdfLib?.default||pdfLib;try{pdfLib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build/pdf.worker.min.mjs'}catch(_){}return pdfLib}
function sourceForPdf(f){const u=String(f?.url||'');if(/\.pdf(?:[?#]|$)/i.test(u))return u;return u}
function cacheKeyForPdf(url){try{return new URL(url,location.href).href}catch(_){return String(url||'')}}
function openPdfCacheDb(){return new Promise((resolve,reject)=>{try{const req=indexedDB.open(AA_PDF_CACHE_DB,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(AA_PDF_CACHE_STORE))db.createObjectStore(AA_PDF_CACHE_STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('indexeddb-open'))}catch(e){reject(e)}})}
async function getCachedPdfBytes(url){
  const key=cacheKeyForPdf(url);
  if(AA_PDF_MEM_CACHE.has(key))return AA_PDF_MEM_CACHE.get(key);
  try{const db=await openPdfCacheDb();const value=await new Promise((resolve,reject)=>{const tx=db.transaction(AA_PDF_CACHE_STORE,'readonly'),req=tx.objectStore(AA_PDF_CACHE_STORE).get(key);req.onsuccess=()=>resolve(req.result?.bytes||null);req.onerror=()=>reject(req.error)});db.close();if(value){const bytes=value instanceof ArrayBuffer?new Uint8Array(value):new Uint8Array(value);AA_PDF_MEM_CACHE.set(key,bytes);return bytes}}catch(_){}
  return null;
}
async function putCachedPdfBytes(url,bytes){
  const key=cacheKeyForPdf(url);
  try{AA_PDF_MEM_CACHE.set(key,bytes);const db=await openPdfCacheDb();await new Promise((resolve,reject)=>{const tx=db.transaction(AA_PDF_CACHE_STORE,'readwrite');tx.objectStore(AA_PDF_CACHE_STORE).put({bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),savedAt:Date.now()},key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()}catch(_){}
}
async function loadPdfBytesCached(url){
  const cached=await getCachedPdfBytes(url);if(cached)return cached;
  /* Cache Storage acts like the browser's normal resource cache and survives
     closing/reopening the viewer. IndexedDB remains the reliable fallback. */
  const cacheName='ananas-file-viewer-http-v1';
  try{
    if('caches' in window){
      const cache=await caches.open(cacheName);
      const hit=await cache.match(url);
      if(hit){const bytes=new Uint8Array(await hit.arrayBuffer());if(bytes.byteLength){putCachedPdfBytes(url,bytes);return bytes}}
    }
  }catch(_){}
  const res=await fetch(url,{mode:'cors',credentials:'omit',cache:'force-cache'});if(!res.ok)throw new Error('pdf-fetch-'+res.status);
  const clone=res.clone();
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(bytes.byteLength){putCachedPdfBytes(url,bytes);try{if('caches' in window)await (await caches.open(cacheName)).put(url,clone)}catch(_){} }
  return bytes;
}
async function openViewer(f){if(!f?.url||f.deleted)return;current=f;const v=viewerMarkup();resetViewer();setViewerHeader(f,fileType(f));toggleDrawer(false);v.classList.add('active');document.body.style.overflow='hidden';const t=fileType(f);if(t==='pdf'){await openPdf(f);return}if(t==='image'){$('aaFinalPages').innerHTML=`<div class="aa-final-image-wrap"><img src="${esc(f.url)}" alt="${esc(fileName(f))}"></div>`;return}if(t==='text'){try{const r=await fetch(f.url,{mode:'cors'});if(!r.ok)throw Error();$('aaFinalPages').innerHTML=`<div class="aa-final-text-wrap">${esc(await r.text())}</div>`}catch(_){showGeneric('تعذر عرض الملف','لا يمكن قراءة محتوى هذا الملف داخل الموقع.')}return}showGeneric('المعاينة الداخلية غير متاحة','هذا النوع من الملفات لا يملك عارضًا داخليًا مخصصًا داخل الموقع.')}
async function openPdf(f){
  const pages=$('aaFinalPages');
  pages.innerHTML='<div class="aa-final-page-loading"><div class="aa-final-page-loading-inner"><i class="fas fa-spinner fa-spin"></i><strong>جاري تجهيز الصفحات...</strong></div></div>';
  try{
    const lib=await ensurePdf();
    const source=sourceForPdf(f);
    let task,pdfReady=false;
    if(window.innerWidth<=700){
      try{
        task=lib.getDocument({url:source,disableAutoFetch:false,disableStream:false,disableRange:false,disableFontFace:false});
        pdfDoc=await task.promise;
        pdfReady=true;
      }catch(_){
        try{task?.destroy?.()}catch(__){}
      }
    }
    if(!pdfReady){
      let data=null;
      try{data=await loadPdfBytesCached(source)}catch(_){data=null}
      task=data?lib.getDocument({data,disableAutoFetch:true,disableStream:true,disableFontFace:false}):lib.getDocument({url:source,disableAutoFetch:false,disableStream:false});
      pdfDoc=await task.promise;
    }
    pdfBaseRenderScale=1;
    const token=++renderToken;
    $('aaFinalPageTotal').textContent=`/ ${pdfDoc.numPages}`;
    $('aaFinalDrawerCount').textContent=`${pdfDoc.numPages} صفحة`;
    pages.innerHTML='';
    const frag=document.createDocumentFragment();
    for(let i=1;i<=pdfDoc.numPages;i++){
      const node=document.createElement('section');
      node.className='aa-final-pdf-page';
      node.id=`aaFinalPage_${i}`;
      node.dataset.page=String(i);
      node.innerHTML='<div class="aa-final-page-loading"><div class="aa-final-page-loading-inner"><i class="fas fa-spinner fa-spin"></i><span>جاري تجهيز الصفحة...</span></div></div>';
      frag.appendChild(node);
    }
    pages.appendChild(frag);
    pdfPageHolders=Array.from(pages.querySelectorAll('.aa-final-pdf-page'));
    buildThumbs();
    bindPdfLazyRendering(token);
    await renderPage(1,token);
    renderNeighborPages(1,token);
    updateThumbs(1);
    updateViewerScroll();
  }catch(e){
    console.error('final pdf viewer',e);
    showGeneric('تعذر عرض ملف PDF','تعذر قراءة ملف PDF من الرابط الحالي. تأكد من أن الملف متاح من الرابط الحالي.');
  }
}

function getPageWidth(){const sc=$('aaFinalScroll');return Math.max(280,Math.min(860,sc.clientWidth-(window.innerWidth<=700?18:50)))}
function devicePixelRatioSafe(){return Math.min(window.devicePixelRatio||1,1.35)}
function gestureVisualScale(){return Math.max(.5,Math.min(2.15,pdfScale||1))}
function setGestureZoom(pct){
  if(!pdfDoc)return;
  const z=Math.max(.5,Math.min(2.15,(Number(pct)||100)/100));
  const v=$('aaFinalViewer');
  if(!v)return;
  v.style.setProperty('--aa-gesture-zoom',String(z));
  v.classList.add('aa-gesture-zooming','aa-final-gesture-live');
  const input=$('aaFinalZoomInput');if(input)input.value=String(Math.round(z*100));
}
function clearGestureZoom(){const v=$('aaFinalViewer');if(v)v.classList.remove('aa-gesture-zooming','aa-final-gesture-live')}

function buildThumbs(){
  const list=$('aaFinalDrawerList');
  if(!list||!pdfDoc)return;
  list.innerHTML='';
  const frag=document.createDocumentFragment();
  for(let n=1;n<=pdfDoc.numPages;n++){
    const b=document.createElement('button');
    b.type='button'; b.className='aa-final-thumb'; b.dataset.page=String(n);
    b.innerHTML='<div class="aa-final-thumb-media" style="min-height:96px;display:grid;place-items:center;border-radius:8px;background:#f1f4f8;color:#8a94a6"><i class="fas fa-file"></i></div><span>صفحة '+n+'</span>';
    b.addEventListener('click',()=>{gotoPage(n,true);toggleDrawer(false)});
    frag.appendChild(b);
  }
  list.appendChild(frag);
  updateThumbs(activePage||1);
  if(list._aaThumbObserver)try{list._aaThumbObserver.disconnect()}catch(_){}
  if(window.IntersectionObserver){
    list._aaThumbObserver=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        const n=Number(entry.target.dataset.page)||1;
        renderThumb(n).catch(()=>{});
      }
    },{root:list,rootMargin:'180px 0px',threshold:.01});
    list.querySelectorAll('.aa-final-thumb').forEach(b=>list._aaThumbObserver.observe(b));
  }
}
async function renderThumb(n,existingPage){
  if(!pdfDoc)return;
  const holder=$('aaFinalDrawerList')?.querySelector(`.aa-final-thumb[data-page="${n}"]`);
  if(!holder||holder.dataset.rendered==='1'||holder.dataset.rendering==='1')return;
  holder.dataset.rendering='1';
  try{
    const pg=existingPage||await pdfDoc.getPage(n);
    const base=pg.getViewport({scale:1});
    const scale=Math.max(.08,Math.min(.18,118/base.width));
    const vp=pg.getViewport({scale});
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.ceil(vp.width));c.height=Math.max(1,Math.ceil(vp.height));
    c.style.width=vp.width+'px';c.style.height=vp.height+'px';c.setAttribute('aria-hidden','true');
    const ctx=c.getContext('2d',{alpha:false,desynchronized:true});
    if(!ctx)throw new Error('thumb-context');
    await pg.render({canvasContext:ctx,viewport:vp,background:'#ffffff'}).promise;
    const media=holder.querySelector('.aa-final-thumb-media');
    if(media){media.innerHTML='';media.appendChild(c)}
    holder.dataset.rendered='1';
  }finally{holder.dataset.rendering='0'}
}
function updateThumbs(n){
  const list=$('aaFinalDrawerList');if(!list)return;
  list.querySelectorAll('.aa-final-thumb').forEach(b=>b.classList.toggle('active',Number(b.dataset.page)===Number(n)));
}
function bindPdfLazyRendering(token){
  try{pdfLazyObserver?.disconnect()}catch(_){}
  const root=$('aaFinalScroll');
  if(!root||!window.IntersectionObserver||!pdfDoc)return;
  const mobile=window.innerWidth<=700;
  pdfLazyObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const n=Number(entry.target.dataset.page)||1;
      renderPage(n,token);
      if(n<pdfDoc.numPages)renderPage(n+1,token);
      if(!mobile&&n>1)renderPage(n-1,token);
    }
  },{root,rootMargin:mobile?'220px 0px':'520px 0px',threshold:.01});
  document.querySelectorAll('#aaFinalPages .aa-final-pdf-page').forEach(el=>pdfLazyObserver.observe(el));
}

function renderNeighborPages(n,token){const mobile=window.innerWidth<=700;const targets=mobile?[n,n+1]:[n-1,n,n+1];targets.forEach(x=>{if(x>=1&&x<=pdfDoc.numPages)renderPage(x,token)})}
async function renderPage(n,token){
  if(!pdfDoc||token!==renderToken)return;
  const holder=$(`aaFinalPage_${n}`);
  if(!holder||holder.dataset.rendering==='1'||holder.dataset.rendered==='1')return;
  const cached=pdfRenderedPageCache.get(n);
  if(cached){
    holder.replaceChildren(cached);
    holder.dataset.rendered='1';
    holder.style.width=cached.dataset.baseWidth+'px';
    holder.style.minWidth=cached.dataset.baseWidth+'px';
    return;
  }
  holder.dataset.rendering='1';
  try{
    const p=await pdfDoc.getPage(n);
    if(token!==renderToken)return;
    const base=p.getViewport({scale:1});
    const targetWidth=Math.min(window.innerWidth<=700?740:860,getPageWidth());
    const scale=Math.max(window.innerWidth<=700?.30:.35,Math.min(window.innerWidth<=700?1.0:1.2,targetWidth/base.width));
    pdfBaseRenderScale=scale;
    const vp=p.getViewport({scale});
    const dpr=window.innerWidth<=700?Math.min(devicePixelRatioSafe(),1.15):devicePixelRatioSafe();
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(vp.width*dpr);
    canvas.height=Math.ceil(vp.height*dpr);
    canvas.dataset.baseWidth=String(vp.width);
    canvas.dataset.baseHeight=String(vp.height);
    canvas.style.width=vp.width+'px';
    canvas.style.height=vp.height+'px';
    canvas.style.maxWidth='none';
    const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
    if(!ctx)throw new Error('canvas-context');
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='medium';
    await p.render({canvasContext:ctx,viewport:p.getViewport({scale:scale*dpr}),background:'#ffffff'}).promise;
    if(token!==renderToken)return;
    canvas.dataset.baseWidth=String(vp.width);
    canvas.dataset.baseHeight=String(vp.height);
    holder.replaceChildren(canvas);
    holder.dataset.rendered='1';
    holder.dataset.renderedScale=String(scale);
    holder.style.width=vp.width+'px';
    holder.style.minWidth=vp.width+'px';
    /* Keep the last rendered canvas in memory. It is intentionally bounded so long
       documents do not exhaust mobile memory. */
    if(window.innerWidth<=700){
      pdfRenderedPageCache.set(n,canvas);
      while(pdfRenderedPageCache.size>6){const first=pdfRenderedPageCache.keys().next().value;pdfRenderedPageCache.delete(first);}
    }
  }catch(e){
    if(token!==renderToken)return;
    holder.innerHTML='<div class="aa-final-page-loading"><div class="aa-final-page-loading-inner"><i class="fas fa-triangle-exclamation"></i><span>تعذر عرض الصفحة</span></div></div>';
  }finally{holder.dataset.rendering='0'}
}
function releaseFarPages(center){
  if(!pdfDoc||pdfDoc.numPages<18)return;
  const keep=window.innerWidth<=700?6:4;
  document.querySelectorAll('#aaFinalPages .aa-final-pdf-page[data-page]').forEach(holder=>{
    const n=Number(holder.dataset.page);
    if(Math.abs(n-center)<=keep)return;
    if(holder.dataset.rendered==='1'){
      holder.replaceChildren();
      holder.dataset.rendered='';
      holder.dataset.renderedScale='';
      holder.dataset.rendering='';
      holder.innerHTML='<div class="aa-final-page-loading"><div class="aa-final-page-loading-inner"><i class="fas fa-file"></i><span>سيتم تجهيزها عند الاقتراب منها</span></div></div>';
    }
  });
}
function updateViewerScroll(){
  if(!pdfDoc)return;
  if(pdfScrollRaf)return;
  pdfScrollRaf=requestAnimationFrame(()=>{
    pdfScrollRaf=0;
    const sc=$('aaFinalScroll');if(!sc)return;
    const marker=sc.scrollTop+sc.clientHeight*.22;
    const holders=pdfPageHolders;
    let best=activePage||1;
    if(holders.length){
      let lo=0,hi=holders.length-1;
      while(lo<hi){const mid=(lo+hi)>>1;if(holders[mid].offsetTop<marker)lo=mid+1;else hi=mid;}
      let idx=lo;
      if(idx>0&&Math.abs(holders[idx-1].offsetTop-marker)<Math.abs(holders[idx].offsetTop-marker))idx--;
      best=Number(holders[idx]?.dataset.page)||best;
    }
    activePage=best;
    $('aaFinalPageInput').value=String(best);
    updateThumbs(best);
    const max=sc.scrollHeight-sc.clientHeight;
    $('aaFinalProgress').style.width=(max>0?Math.min(100,Math.max(0,sc.scrollTop/max*100)):100)+'%';
    if(pdfDoc.numPages>=18&&window.innerWidth>700)releaseFarPages(best);
  });
}
function schedulePdfQualityRerender(){
  clearTimeout(pdfRerenderTimer);
  pdfRerenderTimer=setTimeout(async()=>{
    if(!pdfDoc)return;
    const token=++renderToken;
    const center=activePage||1;
    const targets=[center-1,center,center+1].filter(n=>n>=1&&n<=pdfDoc.numPages);
    for(const n of targets){
      const h=$(`aaFinalPage_${n}`);
      if(h){h.dataset.rendered='';h.dataset.rendering='';h.replaceChildren();h.innerHTML='<div class="aa-final-page-loading"><div class="aa-final-page-loading-inner"><i class="fas fa-spinner fa-spin"></i><span>جاري تحسين الدقة...</span></div></div>';}
    }
    for(const n of targets)await renderPage(n,token);
  },220);
}
async function rerenderPdf(){
  if(!pdfDoc)return;
  const keep=activePage||1;
  const token=++renderToken;
  document.querySelectorAll('#aaFinalPages .aa-final-pdf-page').forEach(h=>{
    h.dataset.rendered='';h.dataset.rendering='';
    const n=Number(h.dataset.page);
    if(Math.abs(n-keep)<=2)h.replaceChildren();
    if(Math.abs(n-keep)<=2)h.innerHTML='<div class="aa-final-page-loading"><div class="aa-final-page-loading-inner"><i class="fas fa-spinner fa-spin"></i><span>جاري تحديث الصفحة...</span></div></div>';
  });
  bindPdfLazyRendering(token);
  await renderPage(keep,token);
  renderNeighborPages(keep,token);
}
async function setZoom(value,quality=true){
  if(!pdfDoc)return;
  let pct=Math.round(Number(value)||100);
  pct=Math.max(50,Math.min(215,pct));
  pdfScale=pct/100;
  $('aaFinalZoomInput').value=String(pct);
  const v=$('aaFinalViewer');if(v)v.style.setProperty('--aa-user-zoom',String(pdfScale));
  updatePdfVisualZoom();
  /* On touch devices keep zoom interaction GPU-only. A PDF quality rerender during
     a button tap/pinch is expensive and is the main source of UI stalls. */
  if(quality && window.innerWidth>700)schedulePdfQualityRerender();
}
function changeZoom(delta){if(!pdfDoc)return;return setZoom(Math.round(pdfScale*100)+delta)}
function updatePdfVisualZoom(){
  const v=$('aaFinalViewer');
  if(!v)return;
  v.style.setProperty('--aa-user-zoom',String(Math.max(.5,Math.min(2.15,pdfScale||1))));
  requestAnimationFrame(()=>{document.querySelectorAll('#aaFinalPages .aa-final-pdf-page[data-rendered=\"1\"] canvas').forEach(c=>{const h=c.parentElement;const bw=Number(c.dataset.baseWidth)||parseFloat(c.style.width)||1;const bh=Number(c.dataset.baseHeight)||parseFloat(c.style.height)||1;const z=Math.max(.5,Math.min(2.15,pdfScale||1));c.style.width=(bw*z)+'px';c.style.height=(bh*z)+'px';h.style.width=(bw*z)+'px';h.style.minWidth=(bw*z)+'px'})});
}
function showGeneric(title,msg){$('aaFinalPageBox').style.display='none';$('aaFinalZoomGroup').style.display='none';$('aaFinalThumbs').style.display='none';$('aaFinalPages').innerHTML=`<div class="aa-final-generic"><i class="fas fa-file-circle-xmark"></i><h3>${esc(title)}</h3><p>${esc(msg)}</p></div>`}
function closeViewer(){if(!viewerEl)return;viewerEl.classList.remove('active');toggleDrawer(false);document.body.style.overflow='';try{pdfLazyObserver?.disconnect()}catch(_){}try{pdfDoc?.destroy?.()}catch(_){}pdfDoc=null;current=null;pdfRenderedPageCache.clear();pdfPageHolders=[];clearGestureZoom()}
window.openCourseFileViewer=openViewer;window.openFileViewer=openViewer;window.renderFilesGrid=(files,box)=>{if(box?.id==='courseFilesPageGrid'){allFiles=(files||[]).filter(f=>!f.deleted&&f.url);ensureShell();updateStats();fillLessons().then(renderFiles);return}if(box){const old=allFiles;allFiles=(files||[]).filter(f=>!f.deleted&&f.url);renderFiles();allFiles=old}};
window.loadCourseFilesPage=loadFiles;window.openCourseFileUploadModal=openUpload;
window.uploadCourseFile=async(file,lessonId='')=>{if(!courseId()||!file)return;const bad=/\.(exe|js|html?|php|sh|bat|cmd|msi|apk|dmg)$/i.test(file.name);if(bad)throw Error('نوع ملف غير مسموح');if(file.size>25*1024*1024)throw Error('الحد الأقصى 25 ميجابايت');const url=await uploadImage(file);if(!url)throw Error('تعذر الرفع');let lessonTitle='';if(lessonId){const s=await db.collection('courses').doc(courseId()).collection('lessons').doc(lessonId).get();if(s.exists)lessonTitle=s.data()?.titleAr||'حصة'}const data={name:file.name,url,mime:file.type||'',size:file.size||0,lessonId:lessonId||'',lessonTitle,allowDownload:true,uploadedAt:firebase.firestore.FieldValue.serverTimestamp(),uploadedBy:currentUser?.uid||'',deleted:false,storageProvider:'cloudinary'};await db.collection('courses').doc(courseId()).collection('files').add(data);return data};
window.deleteCourseFile=async id=>{if(!isAdmin)return showCustomAlert('غير مسموح','حذف الملفات متاح للمشرف فقط.');const ref=db.collection('courses').doc(courseId()).collection('files').doc(id);const snap=await ref.get();if(!snap.exists)return;showCustomConfirm('حذف الملف','سيختفي الملف من المكتبة ولن يظهر للطلاب. هل تريد المتابعة؟',async()=>{await ref.update({deleted:true,deletedAt:firebase.firestore.FieldValue.serverTimestamp(),deletedBy:currentUser?.uid||''});await loadFiles()});};
const oldSwitch=window.switchCoursePage;window.switchCoursePage=function(page){if(page==='files'){const id=courseId();if(!id)return;if(typeof currentCoursePage!=='undefined'&&currentCoursePage==='lessonPlayer'){window.__lessonReturnContext={courseId:id,lessonId:window.activeLessonId||activeLessonId};try{pauseLessonForInternalNavigation()}catch(_){} }if(typeof currentCoursePage!=='undefined')currentCoursePage='files';document.querySelectorAll('#courseDetailView>*').forEach(x=>{if(x.id&&x.id!=='courseFilesPage'){x.classList.remove('active');if(['courseOverviewContainer','courseDashboard','courseQuizzesPage','courseAssignmentsPage','courseAssignmentDetailPage','courseChatPage'].includes(x.id))x.style.display='none'}});ensureShell();const fp=$('courseFilesPage');fp.style.display='block';fp.classList.add('active');loadFiles();return}const fp=$('courseFilesPage');if(fp){fp.classList.remove('active');fp.style.display='none'}return oldSwitch?oldSwitch(page):undefined};
ensureShell();
})();
