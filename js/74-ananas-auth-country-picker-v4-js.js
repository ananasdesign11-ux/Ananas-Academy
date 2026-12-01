(function(){
  'use strict';
  if(window.__ananasAuthCountryPickerV4)return;
  window.__ananasAuthCountryPickerV4=true;
  const $=id=>document.getElementById(id);
  const trigger=$('aaCountryTrigger'), menu=$('aaCountryMenu'), search=$('aaCountrySearch'), list=$('aaCountryList'), empty=$('aaCountryEmpty'), hidden=$('countryCode'), flag=$('aaCountrySelectedFlag'), code=$('aaCountrySelectedCode');
  if(!trigger||!menu||!search||!list||!hidden)return;
  let countries=[];
  let loading=false;

  function esc(v){return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[m]));}
  function flagFromIso(iso){return [...String(iso||'').toUpperCase()].map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('')||'🌐';}
  function normalize(s){return String(s||'').toLocaleLowerCase('ar').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ًٌٍَُِّْـ]/g,'').replace(/[+\s()-]/g,'');}
  function arabicName(iso,fallback){
    try{
      const dn=new Intl.DisplayNames(['ar'],{type:'region'});
      return dn.of(iso)||fallback||iso;
    }catch(_){return fallback||iso;}
  }
  function uniqueCodes(phone){return Array.from(new Set((Array.isArray(phone)?phone:[phone]).filter(Boolean).map(x=>'+'+String(x))))}
  function closeMenu(){menu.classList.remove('open');menu.setAttribute('aria-hidden','true');trigger.setAttribute('aria-expanded','false');}
  function openMenu(){
    menu.classList.add('open');menu.setAttribute('aria-hidden','false');trigger.setAttribute('aria-expanded','true');
    render(search.value||'');
    requestAnimationFrame(()=>search.focus({preventScroll:true}));
  }
  function selectCountry(item){
    const first=item.codes[0]||'';hidden.value=first;flag.textContent=item.flag;code.textContent=first;
    render(search.value||'');closeMenu();
  }
  function render(query){
    const q=normalize(query);
    const filtered=countries.filter(c=>!q||normalize(c.name).includes(q)||normalize(c.english).includes(q)||c.codes.some(x=>normalize(x).includes(q)));
    if(empty)empty.hidden=filtered.length!==0;
    list.innerHTML=filtered.map(c=>{
      const selected=c.codes.includes(hidden.value);
      return `<button type="button" class="aa-country-option${selected?' is-selected':''}" data-country-code="${esc(c.codes[0]||'')}"><span class="aa-country-option-flag">${c.flag}</span><span class="aa-country-option-name">${esc(c.name)}</span><span class="aa-country-option-code">${esc(c.codes.join(' / '))}</span></button>`;
    }).join('');
  }
  function installData(){
    if(!window.Countries?.countries)return false;
    const seen=new Set();countries=[];
    Object.entries(window.Countries.countries).forEach(([iso,data])=>{
      const codes=uniqueCodes(data?.phone);if(!codes.length)return;
      const key=iso+'|'+codes.join(',');if(seen.has(key))return;seen.add(key);
      countries.push({iso,flag:flagFromIso(iso),name:arabicName(iso,data?.native||data?.name),english:data?.name||'',codes});
    });
    countries.sort((a,b)=>a.name.localeCompare(b.name,'ar'));
    const current=countries.find(c=>c.codes.includes(hidden.value));
    if(current){flag.textContent=current.flag;code.textContent=current.codes[0];}
    render('');
    return true;
  }
  function loadData(){
    if(installData())return;
    if(loading)return;loading=true;
    const s=document.createElement('script');s.src='https://unpkg.com/countries-list@3.3.0/index.iife.js';s.async=true;
    s.onload=()=>{loading=false;installData();};
    s.onerror=()=>{loading=false;countries=[{iso:'SA',flag:'🇸🇦',name:'المملكة العربية السعودية',english:'Saudi Arabia',codes:['+966']},{iso:'AE',flag:'🇦🇪',name:'الإمارات العربية المتحدة',english:'United Arab Emirates',codes:['+971']},{iso:'EG',flag:'🇪🇬',name:'مصر',english:'Egypt',codes:['+20']},{iso:'KW',flag:'🇰🇼',name:'الكويت',english:'Kuwait',codes:['+965']},{iso:'QA',flag:'🇶🇦',name:'قطر',english:'Qatar',codes:['+974']},{iso:'BH',flag:'🇧🇭',name:'البحرين',english:'Bahrain',codes:['+973']},{iso:'OM',flag:'🇴🇲',name:'عُمان',english:'Oman',codes:['+968']},{iso:'US',flag:'🇺🇸',name:'الولايات المتحدة',english:'United States',codes:['+1']}];render('');};
    document.head.appendChild(s);
  }
  trigger.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(menu.classList.contains('open'))closeMenu();else{openMenu();loadData();}});
  search.addEventListener('input',()=>render(search.value));
  list.addEventListener('click',e=>{const b=e.target.closest('.aa-country-option');if(!b)return;const c=countries.find(x=>x.codes[0]===b.dataset.countryCode);if(c)selectCountry(c);});
  document.addEventListener('click',e=>{if(!e.target.closest('#aaCountryPicker'))closeMenu();},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){e.preventDefault();closeMenu();}});

  function clearAuthDraft(){
    ['signupEmailInput','signupPassInput','emailInput','passInput','profileName','profilePhone'].forEach(id=>{const el=$(id);if(el)el.value='';});
    const photo=$('profilePhotoInput');if(photo)photo.value='';
    const preview=$('profilePhotoPreview');if(preview)preview.innerHTML='<i class="fas fa-user"></i>';
    hidden.value='+966';flag.textContent='🇸🇦';code.textContent='+966';search.value='';closeMenu();
  }
  // Abandoned signup data lives only in memory for the active flow; never persist it locally.
  $('authCloseBtn')?.addEventListener('click',()=>setTimeout(clearAuthDraft,0),true);
  $('openSignupBtn')?.addEventListener('click',()=>setTimeout(()=>{['signupEmailInput','signupPassInput'].forEach(id=>{const el=$(id);if(el)el.value='';});search.value='';closeMenu();},0),true);
  $('backToLoginBtn')?.addEventListener('click',()=>setTimeout(()=>{['signupEmailInput','signupPassInput'].forEach(id=>{const el=$(id);if(el)el.value='';});search.value='';closeMenu();},0),true);
  $('aaSuccessContinueBtn')?.addEventListener('click',()=>setTimeout(clearAuthDraft,0),true);
  // On an explicit fresh login open, do not resurrect a previous abandoned draft from the DOM.
  document.addEventListener('click',e=>{
    const t=e.target?.closest?.('#authToggleBtn');if(!t||window.currentUser)return;
    setTimeout(()=>{const p=$('authPopup');if(p?.classList.contains('active')&&$('authLoginPanel')?.classList.contains('active')){
      ['emailInput','passInput'].forEach(id=>{const el=$(id);if(el)el.value='';});
      search.value='';closeMenu();
    }},0);
  },true);
  loadData();
})();
