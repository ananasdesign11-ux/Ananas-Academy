(function(){
  'use strict';
  if(window.__aaChatUnifiedMessageHighlight)return;
  window.__aaChatUnifiedMessageHighlight=true;
  let timer=0;
  function findMessage(id){
    if(!id)return null;
    try{return document.querySelector('#courseChatPage .chat-msg[data-message-id="'+CSS.escape(String(id))+'"]')||null;}
    catch(_){return [...document.querySelectorAll('#courseChatPage .chat-msg')].find(x=>String(x.dataset.messageId)===String(id))||null;}
  }
  function clear(){
    document.querySelectorAll('#courseChatPage .chat-msg.aa-chat-message-target').forEach(el=>el.classList.remove('aa-chat-message-target'));
  }
  function scrollPrecisely(el,behavior='smooth'){
    const list=document.getElementById('chatPageMessagesList');
    if(!list||!el)return;
    const targetTop=el.offsetTop-Math.max(16,(list.clientHeight-el.offsetHeight)/2);
    const maxTop=Math.max(0,list.scrollHeight-list.clientHeight);
    list.scrollTo({top:Math.max(0,Math.min(maxTop,targetTop)),behavior});
  }
  window.__aaScrollToChatMessagePrecisely=function(id,behavior='smooth'){
    const el=findMessage(id);
    if(!el)return false;
    scrollPrecisely(el,behavior);
    return true;
  };
  window.__aaHighlightChatMessage=function(id){
    const el=findMessage(id);
    if(!el)return false;
    clear();
    scrollPrecisely(el,'smooth');
    requestAnimationFrame(()=>{
      el.classList.add('aa-chat-message-target');
      clearTimeout(timer);
      timer=setTimeout(()=>el.classList.remove('aa-chat-message-target'),1700);
    });
    return true;
  };
  window.__aaClearChatMessageHighlight=clear;
})();
