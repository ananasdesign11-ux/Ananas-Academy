// موجّه بالهاش (يناسب GitHub Pages تحت أي مسار فرعي)
import { h, clear, skeleton, empty, errMsg, link } from './ui.js';
import { state, is, role, ROLES } from './session.js';

const routes = [];
let outlet, onNav = () => {}, cleanups = [], seq = 0;

/** route('course/:id', handler, {auth:true, roles:[...], inner:true, title}) */
export function route(path, handler, opts = {}) {
  const keys = [];
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
  routes.push({ re, keys, handler, opts, path });
}
export const current = () => {
  const [p, qs] = location.hash.replace(/^#\/?/, '').split('?');
  return { path: p.replace(/\/$/, ''), query: Object.fromEntries(new URLSearchParams(qs || '')) };
};
export const go = (to) => { if (location.hash === '#/' + to) render(); else location.hash = '#/' + to; };
export const onCleanup = (fn) => cleanups.push(fn);

const scrolls = new Map();
let shown = '', popped = false, bar, decorate = () => null, stale = false;
export const setDecorator = (fn) => (decorate = fn);
let currentOpts = {};

function loading(on) {
  if (!bar) { bar = h('div', { class: 'loadbar', 'aria-hidden': 'true' }); document.body.append(bar); }
  bar.classList.toggle('on', on);
}

/** soft = تحديث حي للصفحة نفسها: دون وميض ولا تغيير للموضع */
export async function render({ soft = false } = {}) {
  const my = ++seq;
  const hash = location.hash.slice(2);
  const same = soft || hash === shown;
  if (shown && !same) scrolls.set(shown, window.scrollY);
  stale = false; document.querySelector('.fresh')?.remove();
  const { path, query } = current();
  let params = {}, r;
  for (const x of routes) {
    const m = path.match(x.re);
    if (m) { r = x; x.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1]))); break; }
  }
  currentOpts = r?.opts || {};
  onNav(path, currentOpts);
  if (!soft) loading(true);
  // تبقى الصفحة السابقة ظاهرة حتى تجهز التالية، والهيكل المؤقت للانتظار الطويل فقط
  const slow = !same && setTimeout(() => { if (my === seq) { clear(outlet, skeleton()); window.scrollTo(0, 0); } }, shown ? 700 : 0);
  const el = h('div', { class: 'page' });
  const old = cleanups; cleanups = [];
  try {
    let content;
    if (!r) content = empty('هذه الصفحة غير موجودة.', link('الرئيسية', '#/'), 'search');
    else if ((r.opts.auth || r.opts.roles) && !state.user) {
      content = empty('سجّل الدخول للمتابعة.', h('a', { class: 'btn', href: '#/login?next=' + encodeURIComponent(location.hash.slice(2)) }, 'دخول'), 'lock');
    } else if (r.opts.roles && !is(...r.opts.roles)) {
      content = empty(`هذه الصفحة غير متاحة لدورك الحالي (${ROLES[role()] || 'زائر'}).`, link('الرئيسية', '#/'), 'lock');
    } else content = await r.handler({ ...params, query });
    if (my !== seq) { old.forEach((f) => f()); return; }
    clear(el, await decorate(params, path), content);
  } catch (e) {
    console.error(e);
    if (my !== seq) return;
    clear(el, empty(errMsg(e), h('button', { class: 'btn', onclick: () => render() }, 'إعادة المحاولة'), 'warning'));
  }
  if (my !== seq) return;
  clearTimeout(slow);
  old.forEach((f) => f());
  const y = same ? window.scrollY : popped ? scrolls.get(hash) || 0 : 0;
  const swap = () => {
    if (!same) document.querySelectorAll('dialog').forEach((d) => d.remove());
    if (same) el.classList.add('still');
    clear(outlet, el);
    window.scrollTo(0, y);
  };
  if (!same && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) await document.startViewTransition(swap).updateCallbackDone;
  else swap();
  shown = hash; popped = false;
  loading(false);
  const t = el.querySelector('h1')?.textContent;
  document.title = t ? `${t} — أناناس أكاديمي` : 'أناناس أكاديمي';
}

/** يُستدعى عند وصول تغيير من الخادم: يحدّث فوراً إن لم يكن المستخدم مشغولاً، وإلا يعرض زر تحديث */
export function refresh() {
  const busy = currentOpts.live === false || document.querySelector('dialog[open]')
    || outlet.querySelector('input:focus, textarea:focus, select:focus')
    || [...outlet.querySelectorAll('textarea, input:not([type=search]):not([type=checkbox]):not([type=radio]):not([type=file])')].some((i) => i.value !== i.defaultValue)
    || [...outlet.querySelectorAll('video, audio')].some((v) => !v.paused) || outlet.querySelector('iframe');
  if (!busy) return render({ soft: true });
  if (stale) return;
  stale = true;
  document.body.append(h('button', { class: 'btn fresh', type: 'button', onclick: () => render({ soft: true }) }, 'توجد تحديثات جديدة — اعرضها'));
}
export function startRouter(el, navHook) {
  outlet = el; onNav = navHook;
  window.addEventListener('popstate', () => (popped = true));
  window.addEventListener('hashchange', () => render());
  return render();
}
