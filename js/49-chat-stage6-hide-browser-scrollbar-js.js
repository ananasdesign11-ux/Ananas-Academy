(function(){
    'use strict';
    if(window.__chatStage6BrowserScrollbarFix)return;
    window.__chatStage6BrowserScrollbarFix=true;

    const html=document.documentElement;
    const body=document.body;
    const chat=document.getElementById('courseChatPage');
    const courseDetail=document.getElementById('courseDetailView');
    if(!html||!body||!chat)return;

    function lockDocumentScroll(){
        const isOpen = chat.classList.contains('active') ||
            (getComputedStyle(chat).display !== 'none' && chat.offsetParent !== null);
        const targets=[html,body,courseDetail].filter(Boolean);
        targets.forEach(el=>el.classList.toggle('chat-document-locked',isOpen));
        chat.classList.toggle('chat-document-chat-open',isOpen);
        if(isOpen){
            html.scrollTop=0;
            body.scrollTop=0;
            if(courseDetail) courseDetail.scrollTop=0;
        }
    }

    const observer=new MutationObserver(lockDocumentScroll);
    observer.observe(chat,{attributes:true,attributeFilter:['class','style']});
    if(courseDetail)observer.observe(courseDetail,{attributes:true,attributeFilter:['class','style']});
    observer.observe(body,{attributes:true,attributeFilter:['class']});

    document.addEventListener('click',()=>setTimeout(lockDocumentScroll,0),true);
    window.addEventListener('resize',lockDocumentScroll,{passive:true});
    window.addEventListener('orientationchange',()=>setTimeout(lockDocumentScroll,50),{passive:true});

    lockDocumentScroll();
})();
