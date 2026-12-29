// الإطار الواحد لكل الصفحات وكل الأدوار
import * as db from './db.js';
import { h, clear, icon, confirmBox, toast, errMsg } from './ui.js';
import { state, is, signOut, myName, role, ROLES, resendVerification } from './session.js';
import { go, current } from './router.js';
import { openPalette } from './palette.js';
import { openAssistant } from './ai.js';

const MAIN = [['', 'الرئيسية', 'home'], ['courses', 'الدورات', 'book-open'], ['programs', 'المسارات', 'layers'], ['instructors', 'المدربون', 'users'], ['events', 'الفعاليات', 'calendar'], ['community', 'المجتمع', 'chat'], ['opportunities', 'الفرص', 'rocket']];
export const workspace = () => (is('admin', 'supervisor', 'content', 'support') ? 'admin' : is('instructor', 'assistant') ? 'teach' : is('org') ? 'org' : 'app');

const SUB = {
  app: () => [['app', 'لوحتي', 'home'], ['app/courses', 'دوراتي', 'book-open'], ['app/programs', 'برامجي', 'layers'], ['app/assessments', 'الاختبارات', 'quiz'], ['app/assignments', 'الواجبات', 'assignment'], ['app/projects', 'المشروعات', 'rocket'], ['app/analytics', 'تقدمي', 'trending'], ['app/assistant', 'المساعد الذكي', 'chat'], ['app/certificates', 'شهاداتي', 'certificate'], ['app/skills', 'مهاراتي', 'target'], ['app/achievements', 'إنجازاتي', 'trophy'], ['app/plan', 'خطتي', 'check'], ['app/calendar', 'تقويمي', 'calendar'], ['app/notes', 'ملاحظاتي', 'pen-tool'], ['app/favorites', 'المفضلة', 'bookmark'], ['app/library', 'مكتبتي', 'folder'], ['app/portfolio', 'ملف الأعمال', 'folder'], ['app/identity', 'هويتي', 'qr-code'], ['app/billing', 'اشتراكاتي', 'star'], ['app/support', 'الدعم', 'help']],
  teach: () => [['teach', 'لوحة المدرب', 'home'], ['teach/courses', 'دوراتي التدريبية', 'book-open'], ['teach/grading', 'التصحيح', 'check'], ['teach/students', 'الطلاب', 'users'], ['teach/sessions', 'الجلسات', 'live'], ['teach/analytics', 'التحليلات', 'trending'], ['teach/profile', 'ملفي المهني', 'user-circle'], ['app', 'مساحة التعلم', 'graduation']],
  admin: () => [['admin', 'الإدارة', 'home'], is('admin') && ['admin/users', 'المستخدمون', 'users'], is('admin', 'supervisor') && ['admin/review', 'مراجعة الدورات', 'check-circle'], is('admin', 'content') && ['admin/catalog', 'الكتالوج والمهارات', 'layers'], is('admin', 'content') && ['admin/content', 'المحتوى', 'file'], is('admin', 'content') && ['admin/events', 'الفعاليات والفرص', 'calendar'], is('admin') && ['admin/certificates', 'الشهادات', 'certificate'], is('admin') && ['admin/billing', 'المدفوعات', 'star'], is('admin', 'supervisor', 'content') && ['admin/community', 'الإشراف', 'flag'], is('admin', 'support') && ['admin/support', 'الدعم', 'help'], is('admin', 'supervisor') && ['admin/reports', 'التقارير', 'trending'], is('admin', 'supervisor') && ['admin/audit', 'سجل التدقيق', 'history'], is('admin') && ['admin/settings', 'الإعدادات', 'sliders'], ['app', 'مساحة التعلم', 'graduation']].filter(Boolean),
  org: () => [['org', 'لوحة المؤسسة', 'home'], ['org/members', 'المتدربون', 'users'], ['org/opportunities', 'الفرص والطلبات', 'rocket'], ['app', 'مساحة التعلم', 'graduation']],
};
const searchPages = () => [...MAIN, ...(state.user ? [...SUB[workspace()](), ...(workspace() === 'app' ? [] : SUB.app()), ['messages', 'الرسائل', 'message'], ['notifications', 'الإشعارات', 'bell']] : []), ['verify', 'التحقق من شهادة', 'verified'], ['help', 'المساعدة', 'help'], ['library', 'المكتبة', 'folder']];
export const search = () => openPalette(searchPages());
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') { e.preventDefault(); search(); } });
const MAIN_PATHS = ['', 'courses', 'programs', 'events', 'community', 'opportunities', 'instructors', 'app', 'teach', 'admin', 'org', 'messages', 'search'];

let header, sub, bottom, banner, fab, unsub, unread = [], navState = { path: '', opts: {} };

export function theme(set) {
  if (set) { document.documentElement.dataset.theme = set; try { localStorage.setItem('theme', set); } catch { /* */ } }
  return document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

export function buildShell(root) {
  header = h('header', { class: 'top' }); sub = h('nav', { class: 'sub', 'aria-label': 'تنقل القسم' });
  bottom = h('nav', { class: 'bottom', 'aria-label': 'التنقل السريع' }); banner = h('div');
  const main = h('main', { id: 'main', tabindex: '-1' });
  fab = h('button', { type: 'button', class: 'btn fab', 'aria-label': 'المساعد الذكي', title: 'المساعد الذكي', onclick: openAssistant }, icon('chat', 24));
  const col = (title, rows) => h('div', {}, h('h3', {}, title), rows.map(([p, l]) => h('a', { href: '#/' + p }, l)));
  const foot = h('footer', { class: 'foot' }, h('div', { class: 'foot-in' },
    h('div', { class: 'foot-brand' }, h('img', { src: 'assets/img/logo.svg', alt: 'أناناس أكاديمي', width: 56 }), h('p', { class: 'muted' }, 'تعلّم التصميم بالممارسة: شاهد، طبّق، وتلقَّ التقييم على عملك.')),
    col('تعلّم', [['courses', 'الدورات'], ['programs', 'المسارات'], ['library', 'المكتبة'], ['verify', 'التحقق من شهادة']]),
    col('الأكاديمية', [['p/about', 'من نحن'], ['instructors', 'المدربون'], ['community', 'المجتمع'], ['help', 'المساعدة']]),
    col('السياسات', [['p/privacy', 'الخصوصية'], ['p/terms', 'الشروط'], ['p/refund', 'الاسترداد'], ['p/rules', 'قواعد المجتمع']])));
  addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 4), { passive: true });
  clear(root, h('a', { class: 'skip', href: 'javascript:void 0', onclick: () => main.focus() }, 'تخطَّ إلى المحتوى'), header, sub, banner, main, foot, bottom, fab);
  return main;
}

function menu(label, content, cls = '') {
  const d = h('details', { class: `menu ${cls}` }, h('summary', { 'aria-label': label }, content.trigger), h('div', { class: 'menu-pop' }, content.items));
  d.addEventListener('click', (e) => { if (e.target.closest('.menu-pop a, .menu-pop button')) d.open = false; });
  return d;
}
document.addEventListener('click', (e) => document.querySelectorAll('details.menu[open]').forEach((d) => !d.contains(e.target) && (d.open = false)));

export async function logout() {
  if (!(await confirmBox('هل تريد تسجيل الخروج من هذا الجهاز؟', 'تسجيل الخروج'))) return;
  try { await signOut(); toast('تم تسجيل الخروج'); go(''); } catch (e) { toast(errMsg(e), 'err'); }
}

export function watchNotifications() {
  unsub?.(); unsub = null; unread = [];
  if (state.user) unsub = db.watch('notifications', { where: [['to', '==', state.user.uid]] }, (rows) => { unread = rows.filter((r) => !r.read); paintBadge(); });
}
function paintBadge() { document.querySelectorAll('.bell b').forEach((b) => { b.textContent = unread.length || ''; b.hidden = !unread.length; }); }

export function paint(path = navState.path, opts = navState.opts) {
  navState = { path, opts };
  const first = path.split('/')[0];
  const mains = state.user ? [...MAIN, [workspace(), 'مساحتي', 'user-circle']] : MAIN;
  const active = (p) => (p === '' ? path === '' : first === p);
  const inner = opts.inner ?? !MAIN_PATHS.includes(path);
  document.body.classList.toggle('inner', !!inner);
  const bell = () => h('a', { class: 'btn icon ghost bell', href: '#/notifications', 'aria-label': 'الإشعارات' }, icon('bell'), h('b', { hidden: true }));
  const themeBtn = h('button', { class: 'btn icon ghost', 'aria-label': 'تبديل المظهر', onclick: () => { theme(theme() === 'dark' ? 'light' : 'dark'); paint(); } }, icon(theme() === 'dark' ? 'sun' : 'moon'));
  const account = state.user ? menu('قائمة الحساب', {
    trigger: h('span', { class: 'avatar' }, (myName()[0] || '؟')),
    items: [h('div', { class: 'who' }, h('b', {}, myName()), h('small', {}, ROLES[role()])),
      ...[[workspace(), 'مساحتي', 'home'], ['app/identity', 'هويتي الرقمية', 'qr-code'], ['messages', 'الرسائل', 'message'], ['app/settings', 'إعدادات الحساب', 'sliders'], ['app/support', 'الدعم', 'help']].map(([p, l, i]) => h('a', { href: '#/' + p }, icon(i, 18), l)),
      h('button', { type: 'button', onclick: logout }, icon('logout', 18), 'تسجيل الخروج')],
  }) : [h('a', { class: 'btn ghost', href: '#/login' }, 'دخول'), h('a', { class: 'btn start', href: '#/signup' }, 'ابدأ الآن')];
  clear(header,
    h('button', { class: 'btn icon ghost back', 'aria-label': 'رجوع', onclick: () => (history.length > 1 ? history.back() : go('')) }, icon('arrow-right')),
    h('a', { class: 'brand', href: '#/' }, h('img', { src: 'assets/img/logo.svg', alt: '', height: 40 }), h('span', {}, 'أناناس أكاديمي')),
    h('nav', { class: 'mains', 'aria-label': 'الأقسام الرئيسية' }, mains.map(([p, l]) => h('a', { href: '#/' + p, 'aria-current': active(p) ? 'page' : null }, l))),
    h('div', { class: 'acts' },
      h('button', { type: 'button', class: 'btn icon ghost', 'aria-label': 'بحث (Ctrl+K)', title: 'بحث (Ctrl+K)', onclick: search }, icon('search')),
      themeBtn, state.user && bell(), account,
      menu('القائمة', { trigger: icon('menu'), items: mains.map(([p, l, i]) => h('a', { href: '#/' + p }, icon(i, 18), l)) }, 'burger')));
  const ws = first === 'app' ? 'app' : first === 'teach' ? 'teach' : first === 'admin' ? 'admin' : first === 'org' ? 'org' : null;
  const items = ws && state.user ? SUB[ws]() : [];
  document.body.classList.toggle('has-side', !!items.length);
  fab.hidden = !state.user || /^(quiz|messages|app\/assistant)/.test(path);
  sub.hidden = !items.length;
  clear(sub, items.map(([p, l, i]) => h('a', { href: '#/' + p, 'aria-current': path === p ? 'page' : null }, icon(i, 18), l)));
  sub.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const bot = state.user ? [['', 'home', 'الرئيسية'], ['courses', 'book-open', 'الدورات'], [workspace(), 'grid', 'مساحتي'], ['community', 'chat', 'المجتمع'], ['app/settings', 'user', 'حسابي']] : [['', 'home', 'الرئيسية'], ['courses', 'book-open', 'الدورات'], ['events', 'calendar', 'الفعاليات'], ['community', 'chat', 'المجتمع'], ['login', 'login', 'دخول']];
  clear(bottom, bot.map(([p, i, l]) => h('a', { href: '#/' + p, 'aria-label': l, 'aria-current': current().path === p ? 'page' : null }, icon(i, 24))));
  clear(banner, state.user && state.user.emailVerified === false && h('div', { class: 'banner-slim' }, 'بريدك غير مُؤكَّد بعد.',
    h('button', { class: 'linklike', onclick: () => resendVerification().then(() => toast('أرسلنا رابط التأكيد إلى بريدك')).catch((e) => toast(errMsg(e), 'err')) }, 'أعد إرسال الرابط')),
  state.profile && state.profile.status !== 'active' && h('div', { class: 'banner-slim' },
    ['suspended', 'closed'].includes(state.profile.status) ? 'حسابك موقوف أو مغلق. تواصل مع الدعم.' : 'تعذر استكمال بيانات حسابك. انشر أحدث قواعد الأمان ثم حدّث الصفحة.',
    h('span', { dir: 'ltr' }, state.user?.email || ''),
    h('button', { type: 'button', class: 'linklike', onclick: logout }, 'تسجيل الخروج')));
  paintBadge();
}
