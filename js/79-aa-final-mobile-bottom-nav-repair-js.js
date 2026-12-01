(function(){
  'use strict';
  function buildMobileBottomNav(){
    if(document.getElementById('mobileBottomNav')) return document.getElementById('mobileBottomNav');
    const nav=document.createElement('nav');
    nav.id='mobileBottomNav';
    nav.setAttribute('aria-label','التنقل');
    nav.innerHTML = [
      ['courses','الدورات','fas fa-graduation-cap']
    ].map(([page,label,icon])=>
      `<button type="button" class="mobile-nav-item" data-page="${page}" aria-label="${label}">
        <i class="${icon}" aria-hidden="true"></i>
        <span>${label}</span>
      </button>`
    ).join('');
    document.body.appendChild(nav);
    nav.querySelectorAll('.mobile-nav-item').forEach(btn=>{
      btn.addEventListener('click',function(e){
        e.preventDefault();
        const page=this.dataset.page;
        if(typeof window.mobileNavigate==='function') window.mobileNavigate(page);
        else if(typeof mobileNavigate==='function') mobileNavigate(page);
        nav.querySelectorAll('.mobile-nav-item').forEach(x=>x.classList.toggle('active',x===this));
      },{passive:false});
    });
    return nav;
  }
  function sync(){
    const nav=buildMobileBottomNav();
    const active=(typeof window.currentCoursePage!=='undefined' && window.currentCoursePage) ||
                 (typeof currentCoursePage!=='undefined' && currentCoursePage) ||
                 (document.querySelector('#courseLearningView.active')?'learning':'courses');
    const mapped=active==='lessonPlayer'?'learning':active;
    nav.querySelectorAll('.mobile-nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===mapped));
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',sync,{once:true});
  else sync();
  window.addEventListener('resize',sync,{passive:true});
  window.addEventListener('orientationchange',()=>setTimeout(sync,40),{passive:true});
})();
