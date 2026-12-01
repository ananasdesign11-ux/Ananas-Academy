(function(){
'use strict';
const oldPersist=window.persistCourseState;
window.persistCourseState=function(){
  try{
    const st={uid:currentUser?.uid||'guest',courseId:activeCourseId||null,lessonId:activeLessonId||null,page:currentCoursePage||null,quizId:activeQuizId||null,assignmentId:window.activeAssignmentDetailId||null,theme:document.body.classList.contains('light-mode')?'light':'dark',savedAt:Date.now()};
    localStorage.setItem('ananas.lastCourseState',JSON.stringify(st));
  }catch(e){}
  try{return typeof oldPersist==='function'?oldPersist.apply(this,arguments):Promise.resolve();}catch(e){return Promise.resolve();}
};
const oldSwitch=window.switchCoursePage;
if(typeof oldSwitch==='function'&&!window.__ananasFinalSwitch){
  window.switchCoursePage=function(page){
    const r=oldSwitch.apply(this,arguments);
    try{currentCoursePage=page;}catch(e){}
    setTimeout(()=>window.persistCourseState?.(),20);
    return r;
  };
  window.__ananasFinalSwitch=true;
}
const st=document.createElement('style');
st.textContent=`
.lesson-external-fallback{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:30px;text-align:center;background:radial-gradient(circle at 50% 35%,rgba(108,92,231,.15),transparent 50%),#05070b;color:#fff}
.lesson-external-fallback i{font-size:2rem;color:#6c5ce7}.lesson-external-fallback strong{font-size:1.05rem}.lesson-external-fallback span{max-width:520px;color:rgba(255,255,255,.68);font-size:.86rem}.lesson-external-fallback a{margin-top:6px;padding:9px 16px;border-radius:999px;background:#6c5ce7;color:#fff;text-decoration:none;font-weight:800}
@media(max-width:700px){.lesson-platform-controls{padding:20px 10px 8px!important}.lesson-volume-wrap{display:none!important}.lesson-platform-controls .controls-btn{width:34px;height:34px;min-width:34px;flex:0 0 34px;border-radius:10px}.lesson-platform-controls .controls-left{gap:5px;min-width:0;flex:0 0 auto}.lesson-platform-controls .controls-right{display:flex!important;gap:6px;min-width:0;flex:0 0 auto;position:relative}.lesson-platform-controls #lessonSpeedBtn{display:inline-flex!important;align-items:center;justify-content:center;min-width:42px;width:auto;padding:0 8px!important;white-space:nowrap}.lesson-platform-controls .controls-row{gap:6px;flex-wrap:nowrap}.lesson-platform-controls .controls-timer{font-size:.72rem;min-width:54px;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lesson-platform-controls .settings-dropdown{min-width:112px;max-width:calc(100vw - 16px);max-height:42vh;overflow-y:auto;overflow-x:hidden}.lesson-player-brand{top:9px;left:9px;font-size:.65rem}.lesson-resume-indicator{top:9px;right:9px;font-size:.63rem}.lesson-video-center-play{width:56px;height:56px}}
`;
document.head.appendChild(st);
})();
