(function(){
'use strict';
if(window.__aaChatStage14Installed)return;window.__aaChatStage14Installed=true;
const $=id=>document.getElementById(id);
const chat=document.getElementById('courseChatPage'),root=$('chatAdminRoot'),list=$('chatPageMessagesList');
if(!chat||!root||!list)return;
const account=()=>{try{return typeof currentUser!=='undefined'&&currentUser?currentUser:(window.currentUser||null)}catch(_){return window.currentUser||null}};
const admin=()=>{try{return typeof isAdmin!=='undefined'&&!!isAdmin}catch(_){return !!window.isAdmin}};
const cid=()=>{try{return typeof activeCourseId!=='undefined'&&activeCourseId?String(activeCourseId):String(window.activeCourseId||'')}catch(_){return String(window.activeCourseId||'')}};
const bgKey=(u,c)=>`ananas.chat.background.v1.${String(u||'')}.${String(c||'')}`;
let editorState=null,editorBlobUrl='';

function injectOwnHeaders(){
  const u=account()?.uid;if(!u)return;
  list.querySelectorAll('.chat-msg.sent[data-user-id]').forEach(node=>{
    if(String(node.dataset.userId||'')!==String(u))return;
    if(node.querySelector('.msg-header.chat-self-header,.msg-header.chat-admin-sender-header')){node.querySelector('.msg-header.chat-admin-sender-header')?.classList.add('chat-self-header');return;}
    const nameNode=node.querySelector('.chat-profile-name.chat-profile-name-trigger');
    const name=(nameNode?.textContent||account()?.displayName||'أنت').trim();
    const h=document.createElement('div');h.className='msg-header chat-self-header';
    const safeName=(window.escapeHtml?window.escapeHtml(name):name.replace(/[&<>\"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])));
    h.innerHTML=`<span class="chat-profile-name chat-profile-name-trigger" data-profile-uid="${u}">${safeName}</span>${admin()?'<span class="chat-admin-badge" aria-label="المشرف"><i class="fas fa-shield-halved"></i><span>مشرف</span></span>':''}`;
    node.prepend(h);
  });
}
const observer=new MutationObserver(()=>injectOwnHeaders());observer.observe(list,{childList:true,subtree:true});
injectOwnHeaders();

function closeEditor(){
  $('chatStage14BgModal')?.classList.remove('open');
  if(editorBlobUrl){try{URL.revokeObjectURL(editorBlobUrl)}catch(_){} editorBlobUrl='';}
  editorState=null;
}
function ensureEditor(){
  let modal=$('chatStage14BgModal');if(modal)return modal;
  modal=document.createElement('div');modal.id='chatStage14BgModal';modal.className='chat-student-bg-editor-modal';
  modal.innerHTML=`<div class="chat-student-bg-editor-card" role="dialog" aria-modal="true" aria-labelledby="chatStage14BgTitle">
    <div class="chat-student-bg-editor-head"><span class="chat-student-settings-icon"><i class="fas fa-image"></i></span><div><h3 id="chatStage14BgTitle">تعديل خلفية الدردشة</h3><p>اختر ما يظهر في الخلفية واضبط الصورة قبل حفظها.</p></div><button type="button" class="chat-student-bg-editor-close" id="chatStage14BgClose" aria-label="إغلاق"><i class="fas fa-xmark"></i></button></div>
    <div class="chat-student-bg-editor-stage" id="chatStage14BgStage"><img id="chatStage14BgImage" alt="معاينة الخلفية"><div class="chat-student-bg-editor-grid"></div><div class="chat-student-bg-editor-vignette"></div></div>
    <div class="chat-student-bg-editor-toolbar">
      <button type="button" class="chat-student-bg-editor-tool" id="chatStage14BgPick"><i class="fas fa-image"></i> تغيير الصورة</button>
      <button type="button" class="chat-student-bg-editor-tool" id="chatStage14BgRotate"><i class="fas fa-rotate-right"></i> تدوير</button>
      <button type="button" class="chat-student-bg-editor-tool" id="chatStage14BgCenter"><i class="fas fa-expand"></i> ضبط تلقائي</button>
      <button type="button" class="chat-student-bg-editor-tool" id="chatStage14BgReset"><i class="fas fa-arrow-rotate-left"></i> إعادة الضبط</button>
    </div>
    <div class="chat-student-bg-editor-zoom"><span>تصغير</span><input id="chatStage14BgZoom" type="range" min="1" max="3.5" step="0.01" value="1"><span>تكبير</span></div>
    <input id="chatStage14BgInput" type="file" accept="image/*" hidden>
    <div class="chat-student-bg-editor-actions"><button type="button" id="chatStage14BgRemove" class="danger"><i class="fas fa-trash-can"></i> إزالة الخلفية</button><button type="button" id="chatStage14BgCancel">إلغاء</button><button type="button" class="primary" id="chatStage14BgSave"><i class="fas fa-check"></i> تطبيق الخلفية</button></div>
    <div class="chat-student-bg-editor-note">اسحب الصورة داخل الإطار لتحديد الجزء الذي سيظهر في الدردشة. يمكنك تكبيرها أو تصغيرها وتدويرها ثم تطبيق النسخة النهائية.</div>
  </div>`;
  chat.appendChild(modal);
  $('chatStage14BgClose').onclick=closeEditor;$('chatStage14BgCancel').onclick=closeEditor;
  $('chatStage14BgRemove').onclick=removeBackground;
  modal.addEventListener('click',e=>{if(e.target===modal)closeEditor();});
  $('chatStage14BgPick').onclick=()=>$('chatStage14BgInput')?.click();
  $('chatStage14BgInput').addEventListener('change',e=>loadEditorFile(e.target.files?.[0]||null));
  $('chatStage14BgRotate').onclick=()=>{if(!editorState)return;editorState.rotation=(editorState.rotation+90)%360;renderEditor();};
  $('chatStage14BgCenter').onclick=()=>{if(!editorState)return;editorState.x=0;editorState.y=0;editorState.zoom=1;editorState.rotation=0;syncZoom();renderEditor();};
  $('chatStage14BgReset').onclick=()=>{if(!editorState)return;editorState.x=0;editorState.y=0;editorState.zoom=1;editorState.rotation=0;syncZoom();renderEditor();};
  $('chatStage14BgZoom').addEventListener('input',e=>{if(!editorState)return;editorState.zoom=Number(e.target.value)||1;renderEditor();});
  let dragging=false,lastX=0,lastY=0;
  const stage=$('chatStage14BgStage');
  const begin=e=>{if(!editorState)return;dragging=true;lastX=e.clientX;lastY=e.clientY;stage.setPointerCapture?.(e.pointerId);};
  const move=e=>{if(!dragging||!editorState)return;const sx=stage.clientWidth,sy=stage.clientHeight;editorState.x+=((e.clientX-lastX)/Math.max(1,sx));editorState.y+=((e.clientY-lastY)/Math.max(1,sy));lastX=e.clientX;lastY=e.clientY;renderEditor();};
  const end=e=>{dragging=false;try{stage.releasePointerCapture?.(e.pointerId)}catch(_){} };
  stage.addEventListener('pointerdown',begin);stage.addEventListener('pointermove',move);stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);
  $('chatStage14BgSave').onclick=saveEditor;
  return modal;
}
function syncZoom(){const z=$('chatStage14BgZoom');if(z&&editorState)z.value=String(editorState.zoom);}
function fitBase(){
  const st=$('chatStage14BgStage'),im=$('chatStage14BgImage');if(!st||!im||!editorState||!im.naturalWidth)return;
  const sw=st.clientWidth||360,sh=st.clientHeight||220,nw=im.naturalWidth,nh=im.naturalHeight;
  editorState.base=Math.max(sw/nw,sh/nh);
}
function renderEditor(){
  const st=$('chatStage14BgStage'),im=$('chatStage14BgImage');if(!st||!im||!editorState||!im.naturalWidth)return;
  fitBase();
  const sw=st.clientWidth,sh=st.clientHeight;
  const w=im.naturalWidth*editorState.base*editorState.zoom,h=im.naturalHeight*editorState.base*editorState.zoom;
  const left=(sw-w)/2+editorState.x*sw,top=(sh-h)/2+editorState.y*sh;
  im.style.width=w+'px';im.style.height=h+'px';im.style.left=left+'px';im.style.top=top+'px';im.style.transform=`rotate(${editorState.rotation}deg)`;
}
function loadEditorFile(file){
  if(!file)return;if(!file.type.startsWith('image/'))return showCustomAlert?.('تنبيه','اختر صورة فقط.');
  if(file.size>15*1024*1024)return showCustomAlert?.('الصورة كبيرة','الحد الأقصى للصورة هو 15 ميجابايت.');
  if(editorBlobUrl){try{URL.revokeObjectURL(editorBlobUrl)}catch(_){} }
  editorBlobUrl=URL.createObjectURL(file);
  const im=$('chatStage14BgImage');if(!im)return;
  im.onload=()=>{editorState={file,src:editorBlobUrl,x:0,y:0,zoom:1,rotation:0,base:1};syncZoom();renderEditor();};
  im.src=editorBlobUrl;
}
async function removeBackground(){
  const u=account(),c=cid();
  if(admin()||!u?.uid||!c)return;
  const ok=typeof window.showCustomConfirm==='function'
    ? await new Promise(resolve=>window.showCustomConfirm('إزالة خلفية الدردشة','سيتم حذف الخلفية الحالية من حسابك في هذه الدورة فقط. هل تريد المتابعة؟',()=>resolve(true),()=>resolve(false)))
    : window.confirm('إزالة خلفية الدردشة؟');
  if(!ok)return;
  try{
    await db.collection('users').doc(u.uid).collection('chatBackgrounds').doc(c).delete();
    try{localStorage.removeItem(bgKey(u.uid,c));}catch(_){}
    const shell=chat.querySelector('.chat-rebuilt-shell');
    if(shell){shell.style.removeProperty('--aa-chat-user-bg-image');shell.style.removeProperty('--aa-chat-user-bg-overlay');}
    list.style.removeProperty('background-image');
    list.style.removeProperty('background-size');
    list.style.removeProperty('background-position');
    list.style.removeProperty('background-repeat');
    list.style.removeProperty('background-attachment');
    closeEditor();
    showCopyToast('تمت إزالة خلفية الدردشة');
  }catch(err){
    console.error('stage14 background remove failed',err);
    showCustomAlert?.('خطأ','تعذر إزالة خلفية الدردشة.');
  }
}

function openBackgroundEditor(){
  if(admin()||!account()?.uid||!cid())return;
  const modal=ensureEditor(),input=$('chatStage14BgInput');
  if(input)input.value='';
  const existing=(()=>{try{return localStorage.getItem(bgKey(account().uid,cid()))||''}catch(_){return ''}})();
  if(existing){
    editorState={file:null,src:existing,x:0,y:0,zoom:1,rotation:0,base:1};
    const im=$('chatStage14BgImage');im.onload=()=>{fitBase();renderEditor();};im.src=existing;
  }else{editorState=null;$('chatStage14BgImage').removeAttribute('src');}
  modal.classList.add('open');
}
async function canvasFileFromEditor(){
  const st=$('chatStage14BgStage'),im=$('chatStage14BgImage');if(!st||!im||!editorState)return null;
  let bitmap=null;
  try{
    let source=null,sourceWidth=0,sourceHeight=0;
    if(editorState.file){
      const dataUrl=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result||''));
        reader.onerror=()=>reject(new Error('تعذر قراءة ملف الصورة.'));
        reader.readAsDataURL(editorState.file);
      });
      const safeImage=await new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);
        img.onerror=()=>reject(new Error('تعذر تحميل الصورة المختارة.'));
        img.src=dataUrl;
      });
      source=safeImage;sourceWidth=safeImage.naturalWidth;sourceHeight=safeImage.naturalHeight;
    }else{
      // Existing remote backgrounds may not allow canvas export because of CORS.
      // Keep them untouched when no new local source was selected; a new image can still be edited safely.
      if(!editorState.src||!im.naturalWidth||!im.naturalHeight)return null;
      return null;
    }
    const out=document.createElement('canvas'),W=1600,H=Math.max(900,Math.round(W*(st.clientHeight/Math.max(1,st.clientWidth))));
    out.width=W;out.height=H;
    const ctx=out.getContext('2d');if(!ctx)throw new Error('تعذر إنشاء مساحة معالجة الصورة.');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.fillStyle='#111';ctx.fillRect(0,0,W,H);
    const sx=st.clientWidth,sy=st.clientHeight,scaleX=W/sx,scaleY=H/sy;
    const base=editorState.base||Math.max(sx/sourceWidth,sy/sourceHeight),z=editorState.zoom||1;
    const dw=sourceWidth*base*z,dh=sourceHeight*base*z;
    const left=(sx-dw)/2+editorState.x*sx,top=(sy-dh)/2+editorState.y*sy;
    ctx.save();
    ctx.translate((left+dw/2)*scaleX,(top+dh/2)*scaleY);
    ctx.rotate((editorState.rotation||0)*Math.PI/180);
    ctx.drawImage(source,-dw/2*scaleX,-dh/2*scaleY,dw*scaleX,dh*scaleY);
    ctx.restore();
    return await new Promise((resolve,reject)=>{
      out.toBlob(blob=>blob?resolve(new File([blob],'chat-background.jpg',{type:'image/jpeg',lastModified:Date.now()})):reject(new Error('تعذر تجهيز صورة الخلفية.')),'image/jpeg',.9);
    });
  }catch(err){
    bitmap?.close?.();
    throw err;
  }
}

async function saveEditor(){
  const u=account(),c=cid();if(admin()||!u?.uid||!c||!editorState)return;
  const btn=$('chatStage14BgSave');if(btn)btn.disabled=true;
  try{
    let url='';
    if(editorState.file){
      const file=await canvasFileFromEditor();if(!file)throw Error('crop');
      url=await uploadImage(file);if(!url)throw Error('upload');
    }else if(editorState.src){
      url=editorState.src;
    }else{
      throw Error('crop');
    }
    await db.collection('users').doc(u.uid).collection('chatBackgrounds').doc(c).set({url,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
    try{localStorage.setItem(bgKey(u.uid,c),url)}catch(_){ }
    const shell=chat.querySelector('.chat-rebuilt-shell');
    if(shell){
      const safeUrl=url.replace(/"/g,'%22');
      shell.style.setProperty('--aa-chat-user-bg-image',`url("${safeUrl}")`);
      shell.style.setProperty('--aa-chat-user-bg-overlay','linear-gradient(rgba(0,0,0,.08),rgba(0,0,0,.08))');
    }
    list.style.removeProperty('background-image');list.style.removeProperty('background-size');list.style.removeProperty('background-position');list.style.removeProperty('background-repeat');list.style.removeProperty('background-attachment');
    closeEditor();showCopyToast('تم تطبيق خلفية الدردشة');
  }catch(err){console.error('stage14 background save failed',err);const detail=String(err?.message||'').trim();showCustomAlert?.('خطأ',detail?`تعذر تطبيق خلفية الدردشة: ${detail}`:'تعذر تطبيق خلفية الدردشة.');}
  finally{if(btn)btn.disabled=false;}
}

/* Capture the existing student menu action before the old Stage 13 handler can run. */
document.addEventListener('click',e=>{
  const b=e.target.closest?.('#chatStudentBackgroundBtn');if(!b||admin())return;
  e.preventDefault();e.stopImmediatePropagation();
  document.getElementById('chatStudentMenu')?.classList.remove('open');
  document.getElementById('chatStudentMenuBtn')?.setAttribute('aria-expanded','false');
  openBackgroundEditor();
},true);

/* Recreate student menu if the admin lifecycle replaces its root. */
const menuSync=new MutationObserver(()=>{
  if(admin()||!account()?.uid||!cid())return;
  const b=$('chatStudentMenuBtn');if(b)return;
  const old=$('chatAdminMenuBtn');if(old&&root.querySelector('#chatAdminMenu'))return;
  /* Stage 13's own sync will create the menu; this observer only waits for it. */
});
menuSync.observe(root,{childList:true,subtree:true});

const originalSwitch=window.switchCoursePage;if(typeof originalSwitch==='function'&&!originalSwitch.__aaStage14Wrapped){
  const wrapped=function(page){const r=originalSwitch.apply(this,arguments);setTimeout(()=>{if(page==='chat'){injectOwnHeaders();}else if(page!=='chat'){closeEditor();}},0);return r;};wrapped.__aaStage14Wrapped=true;wrapped.__original=originalSwitch;window.switchCoursePage=wrapped;
}
window.__aaChatStage14OpenBackgroundEditor=openBackgroundEditor;
})();
