(function(){
  'use strict';
  const $=id=>document.getElementById(id);

  function ensureProfileModalsInsideProfile(){
    const host=$('aaRebuiltProfilePage');
    if(!host)return null;
    try{window.__aaEnsureSelfModals?.();}catch(e){console.warn('profile modal ensure',e);}
    const edit=$('aaProfileSelfEditModal');
    const work=$('aaProfileSelfWorkModal');
    if(edit && edit.parentElement!==host) host.appendChild(edit);
    if(work && work.parentElement!==host) host.appendChild(work);
    return {host,edit,work};
  }

  function openEdit(e){
    e?.preventDefault();
    e?.stopImmediatePropagation?.();
    const set=ensureProfileModalsInsideProfile();
    if(!currentUser)return triggerAuth?.();
    if(typeof window.__aaOpenSelfEdit==='function'){
      Promise.resolve(window.__aaOpenSelfEdit())
        .then(()=>{ const m=$('aaProfileSelfEditModal'); if(m) m.classList.add('active'); })
        .catch(err=>console.warn('open profile edit',err));
    }else if(set?.edit){
      set.edit.classList.add('active');
    }
  }

  function openWork(e){
    e?.preventDefault();
    e?.stopImmediatePropagation?.();
    const set=ensureProfileModalsInsideProfile();
    if(!currentUser)return triggerAuth?.();
    if(typeof window.__aaOpenSelfWork==='function') window.__aaOpenSelfWork();
    const m=$('aaProfileSelfWorkModal');
    if(m) m.classList.add('active');
    else if(set?.work) set.work.classList.add('active');
  }

  function bindButtons(){
    const host=$('aaRebuiltProfilePage');
    if(!host)return;
    ensureProfileModalsInsideProfile();
    const edit=$('aaProfileEdit');
    const add=$('aaProfileAddWork');
    if(edit && edit.dataset.profileModalFix!=='1'){
      edit.dataset.profileModalFix='1';
      edit.onclick=openEdit;
    }
    if(add && add.dataset.profileModalFix!=='1'){
      add.dataset.profileModalFix='1';
      add.onclick=openWork;
    }
  }

  const oldOpenProfile=window.aaOpenProfile;
  if(oldOpenProfile && !window.__profileModalLayerV2){
    window.__profileModalLayerV2=true;
    window.aaOpenProfile=async function(){
      const r=await oldOpenProfile.apply(this,arguments);
      bindButtons();
      return r;
    };
  }
  const oldOpenUser=window.openUserProfilePage;
  if(oldOpenUser && !window.__profileModalUserV2){
    window.__profileModalUserV2=true;
    window.openUserProfilePage=async function(){
      const r=await oldOpenUser.apply(this,arguments);
      bindButtons();
      return r;
    };
  }

  document.addEventListener('click',function(e){
    const edit=e.target?.closest?.('#aaProfileEdit');
    if(edit){ openEdit(e); }
    const add=e.target?.closest?.('#aaProfileAddWork');
    if(add){ openWork(e); }
  },true);

  const obs=new MutationObserver(()=>bindButtons());
  obs.observe(document.body,{subtree:true,childList:true});
  bindButtons();
})();
