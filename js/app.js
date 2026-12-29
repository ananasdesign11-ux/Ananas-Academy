import { isConfigured } from './config.js';
import { initFirebase, tryGet } from './core/db.js';
import { startSession, onSession, state } from './core/session.js';
import { startRouter, render } from './core/router.js';
import { buildShell, paint, watchNotifications } from './core/shell.js';
import { startSync } from './core/sync.js';
import { h, clear, empty, errMsg } from './core/ui.js';
import './pages/public.js';
import './pages/account.js';
import './pages/learn.js';
import './pages/assess.js';
import './pages/work.js';
import './pages/growth.js';
import './pages/identity.js';
import './pages/community.js';
import './pages/teach.js';
import './pages/admin.js';
import { courseBar } from './pages/hub.js';
import { setDecorator } from './core/router.js';

const root = document.getElementById('app');

async function main() {
  if (!isConfigured()) {
    clear(root, h('main', { class: 'narrow' }, h('h1', {}, 'خطوة أخيرة: اربط المنصة'),
      h('p', {}, 'لم تُضف إعدادات Firebase بعد. افتح الملف js/config.js وضع فيه إعدادات مشروعك وإعدادات Cloudinary، ثم ارفع التغيير.'),
      h('p', { class: 'muted' }, 'الخطوات كاملة في ملف README.md.')));
    return;
  }
  try {
    await initFirebase();
    await startSession();
    state.settings = (await tryGet('settings/global')) || {};
    const outlet = buildShell(root);
    setDecorator(courseBar);
    onSession(() => { watchNotifications(); startSync(); paint(); render(); });
    watchNotifications();
    await startRouter(outlet, paint);
    startSync();
  } catch (e) {
    console.error(e);
    clear(root, empty(`تعذر تشغيل المنصة. ${errMsg(e)}`, h('button', { class: 'btn', onclick: () => location.reload() }, 'إعادة المحاولة'), 'wifi-off'));
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('offline', () => import('./core/ui.js').then((u) => u.toast('انقطع الاتصال. قد تظهر بيانات مخزنة.', 'err')));
window.addEventListener('online', () => import('./core/ui.js').then((u) => u.toast('عاد الاتصال')));
main();
