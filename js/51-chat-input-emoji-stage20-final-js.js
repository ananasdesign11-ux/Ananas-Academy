(function(){
'use strict';
const input=document.getElementById('fullChatPageInput');
const emojiBtn=document.getElementById('chatEmojiBtnPage');
const imageBtn=document.getElementById('chatImageBtnPage');
const fileInput=document.getElementById('fullChatPageFileInput');
if(!input||!emojiBtn)return;
const emojiList=['😀','😂','😍','🥰','😎','😭','😡','👍','👏','🔥','❤️','🎉','✨','💯','🙏','🤍','🤣','😅','🤔','👀','💪','🙌','🌟','🎯','📚','✏️','🚀','😊','😮','😢','❤️‍🔥','💙','😄','😁','😆','😇','🙂','🙃','😉','😌','😘','😗','😙','😚','😋','😛','😝','😜','🤪','🤨','🧐','🤓','😏','😒','🙄','😬','🤐','😴','🤤','😷','🤒','🤕','🤢','🤮','🤧','🥳','🤠','🤡','🤩','🥺','😱','😨','😰','😥','😓','🤗','🤭','🤫','🫡','🤥','😶','😐','😑','😶‍🌫️','😯','😲','🥱','😴','🤤','😪','😵','🤯','😈','👿','💀','☠️','👻','👽','🤖','💩','🎃','🐶','🐱','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉','🙊','🐔','🐧','🐦','🦄','🐝','🦋','🌸','🌹','🌺','🌻','🌷','🌱','🌿','🍀','🍎','🍓','🍉','🍕','🍔','🍟','🍩','🍪','☕','🎂','⚽','🏆','🎮','🎵','🎶','🚀','⭐','🌟','💫','🌈','☀️','🌙','❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟','✅','❌','❗','❓','‼️','⁉️','✔️','➕','➖','🔔','📌','📎','🎁','💡','📝','🔒','🔓'];
let picker=null;
let raf=0;
function syncHeight(){
  const cs=getComputedStyle(input),lh=Math.max(1,parseFloat(cs.lineHeight)||22),py=(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0);
  const min=Math.max(42,Math.ceil(lh+py)),max=Math.ceil(lh*5+py);
  const group=document.getElementById('chatComposerControls');
  input.style.setProperty('height','auto','important');
  const natural=Math.max(min,input.scrollHeight);
  const height=Math.min(natural,max);
  input.style.setProperty('height',height+'px','important');
  const multiline=height>min+2 || input.scrollHeight>min+2;
  group?.classList.toggle('chat-input-multiline',multiline);
  input.style.setProperty('overflow-y',input.scrollHeight>max+1?'auto':'hidden','important');
}
function ensurePicker(){
  if(picker?.isConnected)return picker;
  picker=document.getElementById('chatEmojiPickerPage');
  if(picker)picker.remove();
  picker=document.createElement('div');
  picker.id='chatEmojiPickerPage'; picker.className='chat-emoji-rebuilt'; picker.setAttribute('role','dialog'); picker.setAttribute('aria-label','اختيار رمز تعبيري'); picker.setAttribute('aria-hidden','true');
  const frag=document.createDocumentFragment();
  for(const em of emojiList){
    const b=document.createElement('button'); b.type='button'; b.className='emoji-item'; b.textContent=em; b.title=em; b.addEventListener('mousedown',e=>e.preventDefault());
    b.addEventListener('click',()=>{const a=input.selectionStart??input.value.length,z=input.selectionEnd??input.value.length;input.value=input.value.slice(0,a)+em+input.value.slice(z);input.selectionStart=input.selectionEnd=a+em.length;syncHeight();input.focus();});
    frag.appendChild(b);
  }
  picker.appendChild(frag); document.body.appendChild(picker); return picker;
}
function positionPicker(){
  if(!picker?.classList.contains('active'))return;
  const r=emojiBtn.getBoundingClientRect(),vw=innerWidth,vh=innerHeight,mobile=vw<=700;
  const w=Math.min(mobile?286:320,Math.max(180,vw-16));
  let left=Math.max(8,r.left);
  if(left+w>vw-8)left=Math.max(8,vw-w-8);
  const bottom=Math.max(8,Math.round(vh-r.top+8));
  picker.style.setProperty('left',Math.round(left)+'px','important');
  picker.style.setProperty('width',w+'px','important');
  picker.style.setProperty('bottom',bottom+'px','important');
  picker.style.setProperty('top','auto','important');
  picker.style.setProperty('right','auto','important');
}
function openPicker(){
  picker=ensurePicker();
  picker.classList.add('active'); picker.setAttribute('aria-hidden','false');
  positionPicker();
}
function closePicker(){if(!picker)return;picker.classList.remove('active');picker.setAttribute('aria-hidden','true');}
function togglePicker(){if(picker?.classList.contains('active'))closePicker();else openPicker();}
emojiBtn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!emojiBtn.disabled)togglePicker();});
if(imageBtn&&fileInput){imageBtn.addEventListener('click',e=>{if(e.target===fileInput)return;e.preventDefault();e.stopPropagation();if(!imageBtn.disabled)fileInput.click();});}
document.addEventListener('click',e=>{if(!picker?.classList.contains('active'))return;if(picker.contains(e.target)||emojiBtn.contains(e.target))return;closePicker();},true);
input.addEventListener('input',syncHeight,{passive:true});
input.addEventListener('focus',syncHeight,{passive:true});
addEventListener('resize',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{syncHeight();positionPicker();});},{passive:true});
addEventListener('scroll',positionPicker,{passive:true,capture:true});
syncHeight();
})();
