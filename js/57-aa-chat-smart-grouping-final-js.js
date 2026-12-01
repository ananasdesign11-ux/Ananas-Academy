(function(){
    'use strict';
    if(window.__aaChatSmartGroupingFinal)return;
    window.__aaChatSmartGroupingFinal=true;
    const chatPage=document.getElementById('courseChatPage');
    const chatList=document.getElementById('chatPageMessagesList');
    if(!chatPage||!chatList)return;

    async function hideFromAccount(courseId,msgId){
        const cid=String(courseId||''),id=String(msgId||'');
        if(!cid||!id)return;
        const loaded=await (window.__aaLoadHiddenChatIds?.(cid)||Promise.resolve(new Set()));
        const set=loaded instanceof Set?new Set(loaded):new Set(loaded||[]);
        set.add(id);
        try{
            await window.__aaSaveHiddenChatIds?.(cid,set);
            await window.__aaRefreshHiddenChat?.(cid);
            window.showCopyToast?.('تم حذف الرسالة من حسابك');
        }catch(err){
            console.error(err);
            window.showCustomAlert?.('خطأ','تعذر حذف الرسالة من حسابك.');
        }
    }
    window.hideChatMessageFromAccount=hideFromAccount;

    function isChatOpen(){
        return getComputedStyle(chatPage).display!=='none' && chatPage.offsetParent!==null;
    }

    document.addEventListener('click',function(e){
        if(!isChatOpen())return;

        const replyBlock=e.target.closest?.('#courseChatPage .reply-block[data-reply-to-id]');
        if(replyBlock?.dataset.replyDeleted==='1'){
            e.preventDefault();
            e.stopImmediatePropagation();
            window.showCopyToast?.('هذه الرسالة محذوفة');
            return;
        }

        const alertModal=e.target.closest?.('#customAlertModal.active,#customConfirmModal.active');
        if(alertModal&&e.target===alertModal){
            e.preventDefault();
            e.stopImmediatePropagation();
            alertModal.classList.remove('active');
            return;
        }

        for(const id of ['chatEditMessageModal','chatLockModal']){
            const modal=document.getElementById(id);
            if(!modal||!modal.classList.contains('active')||modal.contains(e.target))continue;
            e.preventDefault();
            e.stopImmediatePropagation();
            modal.classList.remove('active');
            if(id==='chatEditMessageModal'){
                try{window.closeChatEditModal?.();}catch(_){}
            }else{
                try{window.closeChatLockModal?.();}catch(_){}
            }
            return;
        }
    },true);
})();
