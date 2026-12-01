(function(){
  'use strict';
  /* Lightweight course-subcollection cache.
     - Deduplicates concurrent reads (the main cause of repeated page-open latency).
     - Keeps a very short 2.5s freshness window so repeated navigation feels instant
       without turning the UI into a stale cache.
  */
  const TTL=2500;
  const store=window.__aaCourseReadCache=window.__aaCourseReadCache||new Map();
  function key(courseId,collection){return `${String(courseId)}::${collection}`;}
  window.__aaInvalidateCourseReadCache=function(courseId,collection){
    if(courseId==null)return;
    if(collection)store.delete(key(courseId,collection));
    else ['lessons','quizzes','assignments'].forEach(c=>store.delete(key(courseId,c)));
  };
  window.__aaGetCourseCollectionSnapshot=function(courseId,collection,force=false){
    const k=key(courseId,collection), now=Date.now(), hit=store.get(k);
    if(!force && hit){
      if(hit.promise)return hit.promise;
      if(hit.snap && now-hit.time<TTL)return Promise.resolve(hit.snap);
    }
    const ref=db.collection('courses').doc(String(courseId)).collection(collection);
    const promise=ref.get().then(snap=>{
      store.set(k,{snap,time:Date.now()});
      return snap;
    }).catch(err=>{store.delete(k);throw err;});
    store.set(k,{promise,time:now});
    return promise;
  };

})();
