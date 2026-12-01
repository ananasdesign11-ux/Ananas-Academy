(function(){
'use strict';
const chat=document.getElementById('courseChatPage');
function targetForReply(block){
  const id=block?.dataset?.replyToId;
  if(!id||!chat)return null;
  try{return chat.querySelector(`.chat-msg[data-message-id="${CSS.escape(String(id))}"]`);}catch(_){
    return [...chat.querySelectorAll('.chat-msg')].find(n=>String(n.dataset.messageId)===String(id))||null;
  }
}
function syncReplyNames(){
  if(!chat)return;
  chat.querySelectorAll('.reply-block[data-reply-to-id]').forEach(block=>{
    const target=targetForReply(block);
    const name=block.querySelector('.ru');
    if(!name||!target)return;
    if(target.classList.contains('sent')) name.textContent='أنت';
    else{
      const targetName=target.querySelector('.chat-profile-name')?.textContent?.trim();
      if(targetName) name.textContent=targetName;
    }
  });
}
const oldReplyTo=window.replyTo;
if(typeof oldReplyTo==='function'&&!oldReplyTo.__aaSelfReplyNameFix){
  const wrapped=function(msgId,userName,msgText){
    let effectiveName=userName;
    try{
      const target=targetForReply({dataset:{replyToId:msgId}});
      if(target?.classList.contains('sent')) effectiveName='أنت';
    }catch(_){ }
    return oldReplyTo.call(this,msgId,effectiveName,msgText);
  };
  wrapped.__aaSelfReplyNameFix=true;
  wrapped.__original=oldReplyTo;
  window.replyTo=wrapped;
}
if(chat){
  requestAnimationFrame(syncReplyNames);
  window.addEventListener('load',syncReplyNames,{once:true});
}
const nameInput=document.getElementById('aaProfileEditName');
if(nameInput&&!nameInput.dataset.aaNameLimitBound){
  nameInput.dataset.aaNameLimitBound='1';
  nameInput.addEventListener('input',()=>{
    const chars=Array.from(nameInput.value);
    if(chars.length>20){
      nameInput.value=chars.slice(0,20).join('');
    }
  });
}
})();
