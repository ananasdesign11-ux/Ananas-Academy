(function(){
  'use strict';
  const root=document.getElementById('courseChatPage');
  if(!root || root.dataset.chatGalleryOrientationBound==='1') return;
  root.dataset.chatGalleryOrientationBound='1';

  function kind(img){
    const w=Number(img?.naturalWidth||0), h=Number(img?.naturalHeight||0);
    if(!w||!h) return 'unknown';
    const r=w/h;
    if(Math.abs(r-1)<0.12) return 'square';
    return r>1.12 ? 'landscape' : (r<0.89 ? 'portrait' : 'square');
  }

  function applyGallery(g){
    if(!g || g.dataset.imageCount==='4' || Number(g.dataset.imageCount||0)>4) return;
    const imgs=[...g.querySelectorAll('.chat-media-item img')];
    if(!imgs.length) return;
    const ready=imgs.every(img=>img.complete && img.naturalWidth && img.naturalHeight);
    if(!ready) return;
    const count=imgs.length;
    const kinds=imgs.map(kind);
    g.removeAttribute('data-image-layout');
    if(count===1){
      let k=kinds[0];
      if(k==='unknown') return;
      if(k==='square') k='square';
      const ratio=Math.min(1.8,Math.max(.56,imgs[0].naturalWidth/imgs[0].naturalHeight));
      g.dataset.imageLayout='single-'+k;
      g.style.setProperty('--chat-gallery-ratio',String(ratio));
    }else if(count===2){
      if(kinds[0]==='portrait' && kinds[1]==='portrait') g.dataset.imageLayout='two-portrait';
      else if(kinds[0]==='landscape' && kinds[1]==='landscape') g.dataset.imageLayout='two-landscape';
      else g.dataset.imageLayout='two-mixed';
    }else if(count===3){
      g.dataset.imageLayout=(kinds[0]==='portrait')?'three-first-portrait':'three-first-landscape';
    }
  }

  function watchGallery(g){
    if(!g || g.dataset.orientationBound==='1') return;
    g.dataset.orientationBound='1';
    g.querySelectorAll('img').forEach(img=>{
      if(img.complete && img.naturalWidth) requestAnimationFrame(()=>applyGallery(g));
      else img.addEventListener('load',()=>applyGallery(g),{once:true,passive:true});
      img.addEventListener('error',()=>{}, {once:true,passive:true});
    });
    requestAnimationFrame(()=>applyGallery(g));
  }

  root.querySelectorAll('.message-gallery').forEach(watchGallery);
  const observer=new MutationObserver(mutations=>{
    for(const m of mutations){
      m.addedNodes.forEach(node=>{
        if(node.nodeType!==1) return;
        if(node.matches?.('.message-gallery')) watchGallery(node);
        node.querySelectorAll?.('.message-gallery').forEach(watchGallery);
      });
    }
  });
  observer.observe(root,{subtree:true,childList:true});
})();
