(function(){
  'use strict';
  if(window.__ananasModalStackClickHook)return;
  window.__ananasModalStackClickHook=true;
  document.addEventListener('click',function(){
    requestAnimationFrame(()=>window.__ananasModalStackSync?.());
    setTimeout(()=>window.__ananasModalStackSync?.(),50);
  },true);
})();
