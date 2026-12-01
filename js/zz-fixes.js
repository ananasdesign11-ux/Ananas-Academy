/* Ananas Academy — verified fixes (loaded last, never changes existing behavior otherwise)
   1) clearCourseForm(): the "x" button of the Add/Edit Course modal calls this function,
      but it was never defined anywhere in the original (ReferenceError + stale edit state). */
(function () {
  'use strict';
  if (typeof window.clearCourseForm === 'function') return;
  window.clearCourseForm = function clearCourseForm() {
    try { editingCourseId = null; } catch (e) { /* editingCourseId is a global let in the original */ }
    ['addCourseTitleAr', 'addCourseTitleEn', 'addCourseDescAr', 'addCourseDescEn', 'addCoursePrice', 'addCourseImg'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.value = '';
    });
  };
})();
