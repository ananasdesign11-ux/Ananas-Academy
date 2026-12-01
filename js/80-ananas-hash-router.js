(function () {
  'use strict';
  if (window.__ANANAS_HASH_ROUTER__) return;
  window.__ANANAS_HASH_ROUTER__ = true;

  var replaying = false;
  var started = false;
  var lastRoute = '';
  var routeQueue = Promise.resolve();

  function cleanPart(value) {
    try { return decodeURIComponent(String(value || '')); }
    catch (_) { return String(value || ''); }
  }

  function readRoute() {
    var raw = (location.hash || '#/courses').replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean).map(cleanPart);
    if (!parts.length || parts[0] === 'courses') return { name: 'courses' };
    if (parts[0] === 'profile') return { name: 'profile' };
    if (parts[0] === 'course' && parts[1]) {
      return {
        name: 'course',
        courseId: parts[1],
        page: parts[2] || 'overview',
        lessonId: parts[3] || ''
      };
    }
    return { name: 'courses' };
  }

  function routeString(route) {
    if (!route || route.name === 'courses') return '#/courses';
    if (route.name === 'profile') return '#/profile';
    if (route.name === 'course') {
      var base = '#/course/' + encodeURIComponent(route.courseId);
      var page = route.page || 'overview';
      if (page === 'lessonPlayer' && route.lessonId) {
        return base + '/lessonPlayer/' + encodeURIComponent(route.lessonId);
      }
      return base + '/' + encodeURIComponent(page);
    }
    return '#/courses';
  }

  function commitRoute(route, replace) {
    var next = routeString(route);
    if (location.hash === next) { lastRoute = next; return; }
    var url = location.pathname + location.search + next;
    if (replace) history.replaceState({ ananasRoute: next }, '', url);
    else history.pushState({ ananasRoute: next }, '', url);
    lastRoute = next;
  }

  function currentCourseRoute(page) {
    var id = window.activeCourseId || '';
    if (!id) return { name: 'courses' };
    return {
      name: 'course',
      courseId: String(id),
      page: page || window.currentCoursePage || 'overview',
      lessonId: window.activeLessonId || ''
    };
  }

  function safeCall(fn, args) {
    if (typeof fn !== 'function') return;
    try { return fn.apply(window, args || []); }
    catch (error) { console.error('[Ananas Router]', error); }
  }

  async function showRoute(route) {
    if (!route) return;
    replaying = true;
    try {
      if (route.name === 'courses') {
        if (typeof window.mobileNavigate === 'function') {
          safeCall(window.mobileNavigate, ['courses']);
        } else {
          var detail = document.getElementById('courseDetailView');
          var grid = document.getElementById('coursesGridContainer');
          if (detail) detail.style.display = 'none';
          if (grid) grid.style.display = 'grid';
        }
        return;
      }

      if (route.name === 'profile') {
        if (!window.currentUser && window.auth && window.auth.currentUser) {
          // Auth state may not have finished updating the app's own user variable yet.
        }
        if (typeof window.openUserProfilePage === 'function') {
          await safeCall(window.openUserProfilePage);
        } else if (typeof window.aaOpenProfile === 'function') {
          await safeCall(window.aaOpenProfile);
        } else if (!window.currentUser) {
          safeCall(window.triggerAuth);
        }
        return;
      }

      if (route.name === 'course') {
        if (!window.currentUser && !(window.auth && window.auth.currentUser)) {
          safeCall(window.triggerAuth);
          return;
        }
        var currentId = String(window.activeCourseId || '');
        if (currentId !== String(route.courseId)) {
          if (typeof window.openCourse === 'function') {
            await safeCall(window.openCourse, [route.courseId]);
          }
        }
        if (String(window.activeCourseId || '') !== String(route.courseId)) return;

        var page = route.page || 'overview';
        if (page === 'lessonPlayer' && route.lessonId && typeof window.openLessonPlayer === 'function') {
          await safeCall(window.openLessonPlayer, [route.courseId, route.lessonId]);
        } else if (typeof window.switchCoursePage === 'function') {
          safeCall(window.switchCoursePage, [page]);
        }
      }
    } finally {
      replaying = false;
      lastRoute = location.hash || '#/courses';
    }
  }

  function queueRoute(route) {
    routeQueue = routeQueue.then(function () { return showRoute(route); })
      .catch(function (error) { console.error('[Ananas Router] Route failed:', error); });
    return routeQueue;
  }

  function onBrowserNavigation() {
    var route = readRoute();
    if (routeString(route) === lastRoute) return;
    queueRoute(route);
  }

  function bindRouter() {
    if (started) return;
    started = true;

    // Wrap the existing course navigation instead of replacing its UI logic.
    if (typeof window.switchCoursePage === 'function' && !window.switchCoursePage.__ananasRouted) {
      var oldSwitch = window.switchCoursePage;
      var routedSwitch = function (page) {
        var result = oldSwitch.apply(this, arguments);
        if (!replaying) commitRoute(currentCourseRoute(page), false);
        return result;
      };
      routedSwitch.__ananasRouted = true;
      routedSwitch.__original = oldSwitch;
      window.switchCoursePage = routedSwitch;
    }

    if (typeof window.openCourse === 'function' && !window.openCourse.__ananasRouted) {
      var oldOpenCourse = window.openCourse;
      var routedOpenCourse = async function (courseId) {
        var result = await oldOpenCourse.apply(this, arguments);
        if (!replaying && String(window.activeCourseId || '') === String(courseId)) {
          commitRoute({ name: 'course', courseId: String(courseId), page: window.currentCoursePage || 'overview' }, false);
        }
        return result;
      };
      routedOpenCourse.__ananasRouted = true;
      routedOpenCourse.__original = oldOpenCourse;
      window.openCourse = routedOpenCourse;
    }

    if (typeof window.mobileNavigate === 'function' && !window.mobileNavigate.__ananasRouted) {
      var oldMobileNavigate = window.mobileNavigate;
      var routedMobileNavigate = function (page) {
        var result = oldMobileNavigate.apply(this, arguments);
        if (!replaying) {
          if (page === 'courses') commitRoute({ name: 'courses' }, false);
          else if (window.activeCourseId) commitRoute(currentCourseRoute(page), false);
        }
        return result;
      };
      routedMobileNavigate.__ananasRouted = true;
      routedMobileNavigate.__original = oldMobileNavigate;
      window.mobileNavigate = routedMobileNavigate;
    }

    // Lesson-player navigation is handled by a dedicated function in the original app.
    // Wrap it too so opening a lesson creates a shareable URL.
    if (typeof window.openLessonPlayer === 'function' && !window.openLessonPlayer.__ananasRouted) {
      var oldOpenLesson = window.openLessonPlayer;
      var routedOpenLesson = async function (courseId, lessonId) {
        var result = await oldOpenLesson.apply(this, arguments);
        if (!replaying && window.activeCourseId) {
          commitRoute({
            name: 'course',
            courseId: String(window.activeCourseId),
            page: 'lessonPlayer',
            lessonId: String(window.activeLessonId || lessonId || '')
          }, false);
        }
        return result;
      };
      routedOpenLesson.__ananasRouted = true;
      routedOpenLesson.__original = oldOpenLesson;
      window.openLessonPlayer = routedOpenLesson;
    }

    // Profile entry points used by the account button and profile shortcuts.
    ['openUserProfilePage', 'aaOpenProfile'].forEach(function (name) {
      var oldFn = window[name];
      if (typeof oldFn !== 'function' || oldFn.__ananasRouted) return;
      var wrapped = async function () {
        var result = await oldFn.apply(this, arguments);
        if (!replaying) commitRoute({ name: 'profile' }, false);
        return result;
      };
      wrapped.__ananasRouted = true;
      wrapped.__original = oldFn;
      window[name] = wrapped;
    });

    window.addEventListener('popstate', onBrowserNavigation);
    window.addEventListener('hashchange', onBrowserNavigation);

    // Ensure internal anchors are real navigable links and do not reload the document.
    document.addEventListener('click', function (event) {
      var link = event.target && event.target.closest
        ? event.target.closest('a[data-route]')
        : null;
      if (!link) return;
      var routeName = link.getAttribute('data-route');
      if (!routeName) return;
      event.preventDefault();
      if (routeName === 'courses') safeCall(window.mobileNavigate, ['courses']);
      else if (routeName === 'profile') {
        if (window.openUserProfilePage) safeCall(window.openUserProfilePage);
        else safeCall(window.aaOpenProfile);
      }
    }, true);

    // If the app was opened with a direct URL, restore that view after Firebase auth settles.
    var initial = readRoute();
    lastRoute = location.hash || '#/courses';
    if (initial.name !== 'courses') {
      if (window.auth && typeof window.auth.onAuthStateChanged === 'function') {
        var unsubscribe = window.auth.onAuthStateChanged(function (user) {
          if (!user && initial.name === 'course') {
            safeCall(window.triggerAuth);
            return;
          }
          if (user || initial.name === 'profile') {
            if (typeof unsubscribe === 'function') unsubscribe();
            queueRoute(initial);
          }
        });
      } else {
        queueRoute(initial);
      }
    } else if (!location.hash) {
      commitRoute({ name: 'courses' }, true);
    }

    // A public helper for future pages and admin-created navigation links.
    window.ananasNavigate = function (route) {
      if (typeof route === 'string') {
        if (route === 'courses' || route === 'profile') route = { name: route };
        else route = { name: 'course', courseId: window.activeCourseId, page: route };
      }
      if (!route || !route.name) return;
      commitRoute(route, false);
      queueRoute(route);
    };
    window.ananasCurrentRoute = readRoute;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindRouter, { once: true });
  } else {
    bindRouter();
  }
})();
