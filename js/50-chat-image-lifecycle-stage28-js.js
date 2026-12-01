(function(){
'use strict';
if(window.__aaChatImageLifecycleStage28)return;window.__aaChatImageLifecycleStage28=true;
const fileInput=document.getElementById('fullChatPageFileInput'),input=document.getElementById('fullChatPageInput');
if(!fileInput||!input)return;
let files=[];let urls=[];let modal=null;let captionEl=null;let sendBtn=null;let closeBtn=null;let stageImage=null;let thumbs=null;let addBtn=null;let counter=null;let prevBtn=null;let nextBtn=null;let emojiBtn=null;let emojiPopover=null;let sending=false;let currentIndex=0;let dragStartX=0;let dragScrollLeft=0;let dragging=false;let dragMoved=false;
const previewEmojis=['😀','😂','😍','🥰','😎','😭','😡','👍','👏','🔥','❤️','🎉','✨','💯','🙏','🤍','🤣','😅','🤔','👀','💪','🙌','🌟','🎯','📚','✏️','🚀','😊','😮','😢','❤️‍🔥','💙','😄','😁','😇','😉','😌','😘','😋','😛','😜','🤪','🤨','🤓','😏','🙄','😬','😴','🥳','🤩','🥺','😱','🤗','🤭','🤫','🫡','😶','😐','😯','😲','🥱','😵','🤯','😈','💀','👻','🤖','🐶','🐱','🦊','🐻','🐼','🐨','🐯','🦁','🦄','🐝','🦋','🌸','🌹','🌺','🌻','🌷','🌱','🌿','🍀','🍎','🍓','🍉','🍕','🍔','🍟','🍩','🍪','☕','🎂','⚽','🏆','🎮','🎵','🎶','🚀','⭐','🌈','☀️','🌙','🧡','💛','💚','💙','💜','🖤','🤎','💔','💕','💞','💓','💗','💖','💘','💝','✅','❌','❗','❓','✔️','➕','➖','🔔','📌','📎','🎁','💡','📝','🔒'];
function cleanupUrls(){urls.forEach(u=>{try{URL.revokeObjectURL(u)}catch(_){}});urls=[];}
function closeModal(clear=true){if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');emojiPopover?.classList.remove('open');document.body.classList.remove('aa-chat-image-modal-open');if(clear){files=[];cleanupUrls();currentIndex=0;if(fileInput)fileInput.value='';}}
function insertCaptionEmoji(em){if(!captionEl)return;const a=captionEl.selectionStart??captionEl.value.length,z=captionEl.selectionEnd??captionEl.value.length;captionEl.value=captionEl.value.slice(0,a)+em+captionEl.value.slice(z);const pos=a+em.length;captionEl.selectionStart=captionEl.selectionEnd=pos;captionEl.focus();}
function ensureModal(){
 if(modal?.isConnected)return modal;
 modal=document.createElement('div');modal.id='aaChatImagePreviewModal';modal.setAttribute('aria-hidden','true');
 modal.innerHTML='<div class="aa-chat-image-preview-panel" role="dialog" aria-modal="true" aria-label="معاينة الصور قبل الإرسال"><div class="aa-chat-image-preview-head"><strong>معاينة الصور قبل الإرسال</strong><button type="button" class="aa-chat-image-preview-close" aria-label="إغلاق">&times;</button></div><div class="aa-chat-image-preview-stage"><button type="button" class="aa-chat-preview-nav prev" aria-label="الصورة السابقة"><i class="fas fa-chevron-left"></i></button><img class="aa-chat-preview-main-image" alt="معاينة"><div class="aa-chat-preview-loading"><span class="aa-chat-preview-spinner"></span></div><div class="aa-chat-preview-counter"></div><button type="button" class="aa-chat-preview-nav next" aria-label="الصورة التالية"><i class="fas fa-chevron-right"></i></button></div><div class="aa-chat-preview-caption-wrap"><div class="aa-chat-preview-composer"><button type="button" class="aa-chat-preview-emoji-btn" aria-label="اختيار رمز تعبيري"><i class="far fa-smile"></i></button><textarea id="aaChatImagePreviewCaption" rows="1" placeholder="رسالة مرفقة (اختياري)"></textarea><button type="button" class="aa-chat-preview-send-btn" aria-label="إرسال"><i class="fas fa-paper-plane"></i></button></div></div><div class="aa-chat-preview-thumbs-wrap"><div class="aa-chat-preview-thumbs" aria-label="الصور المرفقة"></div><button type="button" class="aa-chat-preview-add" aria-label="إضافة صور" title="إضافة صور"><i class="fas fa-plus"></i></button></div><div class="aa-chat-preview-emoji-popover" aria-hidden="true"></div></div>';
 document.body.appendChild(modal);stageImage=modal.querySelector('.aa-chat-preview-main-image');captionEl=modal.querySelector('#aaChatImagePreviewCaption');sendBtn=modal.querySelector('.aa-chat-preview-send-btn');closeBtn=modal.querySelector('.aa-chat-image-preview-close');thumbs=modal.querySelector('.aa-chat-preview-thumbs');addBtn=modal.querySelector('.aa-chat-preview-add');counter=modal.querySelector('.aa-chat-preview-counter');prevBtn=modal.querySelector('.aa-chat-preview-nav.prev');nextBtn=modal.querySelector('.aa-chat-preview-nav.next');emojiBtn=modal.querySelector('.aa-chat-preview-emoji-btn');emojiPopover=modal.querySelector('.aa-chat-preview-emoji-popover');
 previewEmojis.forEach(em=>{const b=document.createElement('button');b.type='button';b.textContent=em;b.title=em;b.addEventListener('click',()=>insertCaptionEmoji(em));emojiPopover.appendChild(b);});
 modal.addEventListener('click',e=>{if(e.target===modal&&!sending)closeModal();});closeBtn.addEventListener('click',()=>{if(!sending)closeModal();});sendBtn.addEventListener('click',sendImages);prevBtn.addEventListener('click',()=>showIndex(currentIndex+1));nextBtn.addEventListener('click',()=>showIndex(currentIndex-1));addBtn?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!sending)fileInput.click();});emojiBtn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();emojiPopover.classList.toggle('open');emojiPopover.setAttribute('aria-hidden',emojiPopover.classList.contains('open')?'false':'true');});
 document.addEventListener('click',e=>{if(!modal?.classList.contains('open')||!emojiPopover?.classList.contains('open'))return;if(!emojiPopover.contains(e.target)&&!emojiBtn.contains(e.target)){emojiPopover.classList.remove('open');emojiPopover.setAttribute('aria-hidden','true');}});
 thumbs.addEventListener('scroll',syncIndexFromThumbs,{passive:true});
 thumbs.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;dragging=true;dragMoved=false;dragStartX=e.clientX;dragScrollLeft=thumbs.scrollLeft;});
 thumbs.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-dragStartX;if(Math.abs(dx)>6)dragMoved=true;if(dragMoved){e.preventDefault();thumbs.scrollLeft=dragScrollLeft-dx;syncIndexFromThumbs();}});
 thumbs.addEventListener('click',e=>{const b=e.target.closest?.('.aa-chat-preview-thumb');if(!b||dragMoved)return;const index=Number(b.dataset.index);if(Number.isFinite(index))showIndex(index,true);});
 const stopDrag=e=>{if(!dragging)return;dragging=false;try{thumbs.releasePointerCapture?.(e.pointerId)}catch(_){}if(dragMoved){snapThumbsToIndex();setTimeout(()=>{dragMoved=false;},0);}};
 thumbs.addEventListener('pointerup',stopDrag);thumbs.addEventListener('pointercancel',stopDrag);thumbs.addEventListener('pointerleave',e=>{if(e.buttons===0)stopDrag(e);});
 return modal;
}
function renderThumbs(){if(!thumbs)return;thumbs.innerHTML='';files.forEach((file,index)=>{const url=urls[index];const b=document.createElement('button');b.type='button';b.className='aa-chat-preview-thumb';b.dataset.index=String(index);b.innerHTML='<img alt="">';b.querySelector('img').src=url;thumbs.appendChild(b);});}
function setLoading(v){modal?.querySelector('.aa-chat-preview-loading')?.classList.toggle('open',!!v);stageImage?.classList.toggle('is-loading',!!v);}
function updateNav(){const many=files.length>1;if(prevBtn)prevBtn.disabled=!many;if(nextBtn)nextBtn.disabled=!many;if(prevBtn)prevBtn.style.opacity=many?'1':'0';if(nextBtn)nextBtn.style.opacity=many?'1':'0';if(counter)counter.textContent=many?`${currentIndex+1} / ${files.length}`:'';}
function centerThumb(index,behavior='smooth'){const b=thumbs?.querySelector(`[data-index="${index}"]`);if(!b||!thumbs)return;const left=b.offsetLeft-(thumbs.clientWidth-b.offsetWidth)/2;thumbs.scrollTo({left:Math.max(0,left),behavior});}
function snapThumbsToIndex(){centerThumb(currentIndex,'smooth');}
function syncIndexFromThumbs(){if(!files.length||!thumbs)return;const center=thumbs.scrollLeft+thumbs.clientWidth/2;let best=0,bestDist=Infinity;[...thumbs.children].forEach((b,i)=>{const c=b.offsetLeft+b.offsetWidth/2,d=Math.abs(c-center);if(d<bestDist){bestDist=d;best=i;}});if(best!==currentIndex){currentIndex=best;updateMainImage(false);}}
function showIndex(index,focusThumb=true){if(!files.length)return;currentIndex=(index+files.length)%files.length;updateMainImage(true);if(focusThumb)centerThumb(currentIndex,'smooth');}
function updateMainImage(withLoading=true){const file=files[currentIndex],url=urls[currentIndex];if(!file||!url)return;setLoading(!!withLoading);stageImage.alt=file.name||'معاينة الصورة';stageImage.onload=()=>setLoading(false);stageImage.onerror=()=>setLoading(false);stageImage.src='';requestAnimationFrame(()=>{stageImage.src=url;});updateNav();[...thumbs?.children||[]].forEach((b,i)=>b.classList.toggle('active',i===currentIndex));}
function openModal(list){
 ensureModal(); files=[...list]; cleanupUrls(); urls=files.map(f=>URL.createObjectURL(f));currentIndex=0;renderThumbs();captionEl.value='';modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('aa-chat-image-modal-open');showIndex(0,false);requestAnimationFrame(()=>{centerThumb(0,'auto');captionEl?.focus();});
}
function addImages(list){
 const incoming=[...list].filter(f=>/^image\//i.test(f.type));
 if(!incoming.length)return;
 const seen=new Set(files.map(f=>`${f.name}|${f.size}|${f.lastModified}`));
 const fresh=incoming.filter(f=>{const key=`${f.name}|${f.size}|${f.lastModified}`;if(seen.has(key))return false;seen.add(key);return true;});
 if(!fresh.length)return;
 const keepIndex=currentIndex; files.push(...fresh); urls.push(...fresh.map(f=>URL.createObjectURL(f))); renderThumbs(); updateMainImage(false); centerThumb(keepIndex,'auto');
}
function loadImage(file){return new Promise((resolve,reject)=>{const src=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(src);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(src);reject(new Error('image-load'));};img.src=src;});}
async function processImage(file){
 try{
  const img=await loadImage(file),w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;const ratio=w/Math.max(1,h);let targetRatio=ratio;
  if(ratio<.62)targetRatio=.75;else if(ratio>1.9)targetRatio=16/9;
  let sx=0,sy=0,sw=w,sh=h;if(Math.abs(targetRatio-ratio)>.02){if(ratio>targetRatio){sw=Math.round(h*targetRatio);sx=Math.round((w-sw)/2);}else{sh=Math.round(w/targetRatio);sy=Math.round((h-sh)/2);}}
  const maxSide=1800,scale=Math.min(1,maxSide/Math.max(sw,sh)),cw=Math.max(1,Math.round(sw*scale)),ch=Math.max(1,Math.round(sh*scale));const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw new Error('canvas-context');
  ctx.drawImage(img,sx,sy,sw,sh,0,0,cw,ch);
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('image-encode')),'image/jpeg',.9));
  return new File([blob],(file.name||'image').replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg',lastModified:Date.now()});
 }catch(error){
  console.warn('تعذر تجهيز الصورة محلياً، سيتم رفع الملف الأصلي:',error);
  return file;
 }
}
async function sendImages(){
 if(sending||!files.length||!activeCourseId||!currentUser)return;if(currentChatLock?.locked&&!isAdmin)return showCustomAlert('الدردشة مقفلة',currentChatLock.reason||'الدردشة مقفلة حالياً.');sending=true;sendBtn.disabled=true;closeBtn.disabled=true;captionEl.disabled=true;prevBtn.disabled=true;nextBtn.disabled=true;emojiBtn.disabled=true;setLoading(true);
 try{const processed=[];for(const f of files)processed.push(await processImage(f));const imageUrls=[];for(let i=0;i<processed.length;i++){const url=await uploadImage(processed[i]);if(!url)throw new Error('upload');imageUrls.push(url);}const caption=captionEl.value.trim();const data={userId:currentUser.uid,userName:currentUser.displayName||'طالب',message:'',createdAt:firebase.firestore.FieldValue.serverTimestamp(),imageUrls,imageUrl:imageUrls[0]};if(caption)data.imageCaption=caption;if(replyToMsgId){data.replyToId=replyToMsgId;data.replyToName=replyToUser;data.replyToText=replyToMsgText;}await db.collection('courses').doc(activeCourseId).collection('chat').add(data);if(input)input.value='';chatSelectedFiles=[];fileInput.value='';cancelReply();closeModal();}
 catch(err){console.error('chat image lifecycle',err);setLoading(false);showCustomAlert('خطأ','فشل رفع إحدى الصور.');}
 finally{sending=false;if(sendBtn)sendBtn.disabled=false;if(closeBtn)closeBtn.disabled=false;if(captionEl)captionEl.disabled=false;if(prevBtn)prevBtn.disabled=false;if(nextBtn)nextBtn.disabled=false;if(emojiBtn)emojiBtn.disabled=false;}
}
fileInput.addEventListener('change',e=>{e.preventDefault();e.stopImmediatePropagation();const chosen=[...(e.target.files||[])].filter(f=>/^image\//i.test(f.type));if(!chosen.length){fileInput.value='';return;}if(modal?.classList.contains('open')){addImages(chosen);}else{openModal(chosen);}fileInput.value='';},{capture:true});
document.addEventListener('keydown',e=>{if(!modal?.classList.contains('open'))return;if(e.key==='Escape'&&!sending){e.preventDefault();closeModal();return;}if(e.key==='ArrowLeft'&&!sending){e.preventDefault();showIndex(currentIndex+1);}if(e.key==='ArrowRight'&&!sending){e.preventDefault();showIndex(currentIndex-1);}});
window.__aaOpenChatImagePreview=openModal;
})();
