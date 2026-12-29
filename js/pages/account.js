// الحساب: إنشاء، دخول، استعادة، إعداد أولي، إعدادات، إشعارات، دعم، تشخيص
import * as db from '../core/db.js';
import { route, go, render } from '../core/router.js';
import { h, icon, btn, link, card, grid, empty, badge, head, form, tabs, table, fmtDate, toast, errMsg, download, confirmBox } from '../core/ui.js';
import * as S from '../core/session.js';
import { watchNotifications, theme, paint, logout } from '../core/shell.js';
import { categories, asOptions, up, LEVELS } from './common.js';
import { isConfigured, cloudinaryReady } from '../config.js';

const after = (next) => go(next || (S.state.profile && !S.state.profile.onboardingDone && S.role() === 'student' ? 'onboarding' : 'app'));
const waitSession = () => new Promise((r) => { const t = setInterval(() => { if (S.state.profile || S.state.error) { clearInterval(t); r(); } }, 60); });
const googleBtn = (next) => btn('المتابعة بحساب Google', async () => { await S.signInGoogle(); await waitSession(); after(next); }, { kind: 'ghost', ic: 'globe' });
const authBox = (title, ...kids) => h('div', { class: 'auth' },
  h('div', { class: 'auth-main' }, h('h1', {}, title), kids),
  h('aside', { class: 'auth-side' }, h('div', {}, h('img', { src: 'assets/img/logo-white.svg', alt: '' }), h('h2', {}, 'تعلّم بالممارسة'), h('p', {}, 'دوراتك وتقدمك وشهاداتك في حساب واحد، من أي جهاز.'))));

let fails = 0;
route('login', ({ query }) => {
  if (S.state.user) return empty('أنت مسجّل الدخول.', link('إلى مساحتي', '#/app'));
  return authBox('تسجيل الدخول', form([{ name: 'email', label: 'البريد الإلكتروني', type: 'email', required: true, autocomplete: 'email' }, { name: 'password', label: 'كلمة المرور', type: 'password', required: true, autocomplete: 'current-password' }, { name: 'remember', label: 'تذكّرني على هذا الجهاز', type: 'checkbox', value: true }], {}, {
    submit: 'دخول', okMsg: 'أهلاً بك', onSubmit: async (v) => {
      if (fails >= 3) await new Promise((r) => setTimeout(r, Math.min(fails - 2, 5) * 2000));
      try { await S.signIn(v); fails = 0; } catch (e) { fails++; throw e; }
      await waitSession(); after(query.next);
    },
  }), h('div', { class: 'row between' }, h('a', { href: '#/forgot' }, 'نسيت كلمة المرور؟'), h('a', { href: '#/signup' }, 'حساب جديد')), googleBtn(query.next));
}, { inner: true });

route('signup', () => {
  if (S.state.user) return empty('لديك حساب مسجّل الدخول.', link('إلى مساحتي', '#/app'));
  return authBox('إنشاء حساب', form([
    { name: 'name', label: 'الاسم الكامل', required: true, autocomplete: 'name' }, { name: 'email', label: 'البريد الإلكتروني', type: 'email', required: true, autocomplete: 'email' },
    { name: 'password', label: 'كلمة المرور', type: 'password', required: true, minlength: 8, help: '٨ أحرف على الأقل', autocomplete: 'new-password' },
    { name: 'requestedRole', label: 'نوع الحساب', type: 'select', options: [['student', 'طالب'], ['instructor', 'مدرّب (بطلب يوافق عليه المدير)'], ['org', 'مؤسسة (بطلب يوافق عليه المدير)']] },
    { name: 'terms', label: 'أوافق على الشروط وسياسة الخصوصية', type: 'checkbox', required: true },
  ], {}, { submit: 'إنشاء الحساب', okMsg: 'تم إنشاء حسابك. تحقق من بريدك.', onSubmit: async (v) => { await S.signUp(v); await waitSession(); after(); } }),
  h('p', {}, h('a', { href: '#/p/terms' }, 'الشروط'), ' · ', h('a', { href: '#/p/privacy' }, 'الخصوصية'), ' · ', h('a', { href: '#/login' }, 'لدي حساب')), googleBtn());
}, { inner: true });

route('forgot', () => authBox('استعادة الحساب', h('p', {}, 'أدخل بريدك ونرسل لك رابط تعيين كلمة مرور جديدة.'),
  form([{ name: 'email', label: 'البريد', type: 'email', required: true }], {}, { submit: 'أرسل الرابط', okMsg: 'إن كان البريد مسجّلاً فسيصلك الرابط', onSubmit: (v) => S.resetPassword(v.email) }), h('a', { href: '#/login' }, 'العودة للدخول')), { inner: true });

route('onboarding', async () => {
  const cats = await categories();
  return h('div', { class: 'mid' }, h('h1', {}, 'لنضبط تجربتك'), h('p', { class: 'muted' }, 'إجاباتك تحدد التوصيات وخطة التعلّم. يمكنك تعديلها لاحقاً.'),
    card(form([
      { name: 'categories', label: 'المجالات التي تهمك', type: 'multi', options: asOptions(cats) },
      { name: 'goal', label: 'هدفك', type: 'textarea', required: true },
      { name: 'level', label: 'مستوى خبرتك', type: 'select', options: LEVELS },
      { name: 'skills', label: 'مهاراتك الحالية (سطر لكل مهارة)', type: 'lines' },
      { name: 'hours', label: 'الساعات المتاحة أسبوعياً', type: 'number', min: 1, max: 80, required: true },
      { name: 'style', label: 'نوع التعلّم المفضل', type: 'select', options: [['video', 'حصص مصوّرة'], ['practice', 'تمارين ومشروعات'], ['live', 'جلسات مباشرة']] },
      { name: 'target', label: 'التخصص المستهدف' },
    ], S.state.profile?.onboarding || {}, { submit: 'احفظ وأنشئ خطتي', okMsg: 'خطتك جاهزة', onSubmit: async (v) => {
      await db.update(`users/${S.uid()}`, { onboarding: v, onboardingDone: true });
      await db.set(`users/${S.uid()}/plans/main`, { goal: v.goal, weeklyHours: v.hours, createdAt: db.now() }, true);
      await S.reloadProfile(); go('app/plan');
    } })));
}, { auth: true, inner: true });

route('notifications', () => {
  const box = h('div', { class: 'list' });
  const off = db.watch('notifications', { where: [['to', '==', S.uid()]], sort: 'createdAt', desc: true }, (rows) => {
    box.replaceChildren(...(rows.length ? rows.slice(0, 60).map((n) => h('a', { class: `item ${n.read ? '' : 'unread'}`, href: '#/' + n.link, onclick: () => !n.read && db.update('notifications/' + n.id, { read: true }) }, icon('bell'), h('span', { class: 'grow' }, n.title), h('small', {}, fmtDate(n.createdAt, true)))) : [empty('لا إشعارات بعد.', null, 'bell')]));
  });
  import('../core/router.js').then((r) => r.onCleanup(off));
  return [head('الإشعارات', btn('تعليم الكل كمقروء', async () => { const rows = await db.list('notifications', { where: [['to', '==', S.uid()]] }); await Promise.all(rows.filter((r) => !r.read).map((r) => db.update('notifications/' + r.id, { read: true }))); }, { kind: 'ghost' })), box];
}, { auth: true, inner: true });

async function exportData() {
  const u = S.uid();
  const data = { profile: S.state.profile };
  const own = ['enrollments', 'progress', 'attempts', 'certificates', 'userSkills', 'portfolio', 'applications', 'orders', 'tickets'];
  await Promise.all(own.map(async (c) => (data[c] = await db.list(c, { where: [['uid', '==', u]] }).catch(() => []))));
  await Promise.all(['notes', 'favorites', 'tasks', 'calendar', 'plans', 'library'].map(async (c) => (data[c] = await db.list(`users/${u}/${c}`).catch(() => []))));
  download('my-data.json', JSON.stringify(data, null, 2), 'application/json');
}

route('app/settings', () => {
  const p = S.state.profile, u = S.uid();
  return [head('إعدادات الحساب', btn('تسجيل الخروج', logout, { kind: 'ghost', ic: 'logout' })), tabs([
    ['البيانات', () => card(form([{ name: 'name', label: 'الاسم', required: true }, { name: 'phone', label: 'الهاتف', type: 'tel' }, { name: 'timezone', label: 'المنطقة الزمنية', value: Intl.DateTimeFormat().resolvedOptions().timeZone }], p, { onSubmit: async (v) => { await db.update(`users/${u}`, v); await db.update(`publicProfiles/${p.publicId}`, { name: v.name }); await S.reloadProfile(); } }))],
    ['البريد وكلمة المرور', () => S.hasPassword() ? [card(h('h3', {}, 'تغيير كلمة المرور'), form([{ name: 'current', label: 'الحالية', type: 'password', required: true }, { name: 'next', label: 'الجديدة', type: 'password', required: true }], {}, { onSubmit: async (v, f) => { await S.changePassword(v.current, v.next); f.reset(); }, okMsg: 'تغيّرت كلمة المرور' })), card(h('h3', {}, 'تغيير البريد'), form([{ name: 'current', label: 'كلمة المرور الحالية', type: 'password', required: true }, { name: 'email', label: 'البريد الجديد', type: 'email', required: true }], {}, { onSubmit: (v) => S.changeEmail(v.current, v.email), okMsg: 'أرسلنا رابط تأكيد إلى البريد الجديد' }))] : card(h('p', {}, 'دخولك عبر Google، وتُدار كلمة المرور من حسابك لدى Google.'))],
    ['الإشعارات والمظهر', () => card(form([{ name: 'courses', label: 'إشعارات الدورات والواجبات', type: 'checkbox', value: true }, { name: 'community', label: 'إشعارات المجتمع والرسائل', type: 'checkbox', value: true }, { name: 'events', label: 'تذكير الفعاليات', type: 'checkbox', value: true }, { name: 'theme', label: 'المظهر', type: 'select', options: [['light', 'فاتح'], ['dark', 'داكن']], value: theme() }], p.notifyPrefs || {}, { onSubmit: async (v) => { theme(v.theme); const { theme: _, ...prefs } = v; await db.update(`users/${u}`, { notifyPrefs: prefs }); await S.reloadProfile(); paint(); } }), h('p', { class: 'muted' }, 'اللغة: العربية (الإنجليزية لاحقاً).'))],
    ['الخصوصية', async () => { const pub = await db.get(`publicProfiles/${p.publicId}`); return card(form([{ name: 'visible', label: 'ملفي العام ظاهر', type: 'checkbox' }, { name: 'searchable', label: 'يظهر في البحث', type: 'checkbox' }, { name: 'allowMessages', label: 'يمكن للأعضاء مراسلتي', type: 'checkbox' }], pub, { onSubmit: (v) => db.update(`publicProfiles/${p.publicId}`, v) }), h('p', {}, 'للتحكم بما يظهر في ملفك: ', h('a', { href: '#/app/identity' }, 'هويتي الرقمية'))); }],
    ['الأمان', () => [card(h('h3', {}, 'هذا الجهاز'), h('p', {}, navigator.userAgent), h('p', {}, 'آخر دخول: ', fmtDate(Date.parse(S.state.user.metadata?.lastSignInTime || '') || Date.now(), true)), h('p', {}, 'البريد: ', S.state.user.emailVerified ? badge('مؤكَّد', 'ok') : badge('غير مؤكَّد', 'warn')), btn('تسجيل الخروج من هذا الجهاز', logout, { kind: 'ghost' })), card(h('p', { class: 'muted' }, 'لإنهاء الجلسات على كل الأجهزة: غيّر كلمة المرور، فتنتهي الجلسات الأخرى خلال ساعة تقريباً.'))]],
    ['بياناتي', () => card(h('h3', {}, 'تنزيل بياناتي'), btn('تنزيل ملف JSON', exportData, { ic: 'download' }), h('hr'), h('h3', {}, 'إغلاق الحساب'), h('p', {}, 'يُرسل طلب إلى الإدارة. يبقى معرّفك الدائم محجوزاً ولا يُعطى لغيرك.'), btn('طلب إغلاق الحساب', () => db.add('tickets', { uid: u, name: S.myName(), type: 'close', subject: 'طلب إغلاق الحساب', priority: 'normal', status: 'open', createdAt: db.now() }), { kind: 'danger', confirm: 'هل تريد إرسال طلب إغلاق حسابك؟', ok: 'أُرسل طلبك' }))],
  ])];
}, { auth: true });

/* ---------- تشخيص ---------- */
route('diagnostics', async () => {
  const test = async (label, fn, expectDenied) => {
    try { await fn(); return [label, expectDenied ? 'err' : 'ok', expectDenied ? 'سُمح وكان يجب أن يُرفض! راجع firestore.rules' : 'يعمل']; }
    catch (e) { return [label, expectDenied && e.code === 'permission-denied' ? 'ok' : 'err', expectDenied && e.code === 'permission-denied' ? 'مرفوض كما يجب' : errMsg(e)]; }
  };
  const rows = [['إعدادات Firebase', isConfigured() ? 'ok' : 'err', isConfigured() ? 'موجودة' : 'ناقصة'], ['إعدادات Cloudinary', cloudinaryReady() ? 'ok' : 'warn', cloudinaryReady() ? 'موجودة (جرّب رفع ملف)' : 'ناقصة'], ['الجلسة', S.state.user ? 'ok' : 'warn', S.state.user ? `${S.state.user.email} — ${S.ROLES[S.role()]}` : 'زائر'],
    await test('قراءة الدورات المنشورة', () => db.list('courses', { where: [['status', '==', 'published']], limit: 1 })),
    await test('منع قراءة قائمة المستخدمين لغير المدير', () => db.list('users', { limit: 1 }), !S.is('admin')),
  ];
  if (S.state.user) rows.push(
    await test('قراءة حسابك', () => db.get(`users/${S.uid()}`)),
    await test('الكتابة في ملاحظاتك', async () => { await db.set(`users/${S.uid()}/notes/_diag`, { text: 'x', createdAt: 0 }); await db.del(`users/${S.uid()}/notes/_diag`); }),
    await test('منع قراءة سجل التدقيق', () => db.list('auditLog', { limit: 1 }), !S.is('admin', 'supervisor')),
  );
  // اختبارات الرفض التي تكتب بيانات لا تُشغَّل إلا لحساب طالب
  if (S.is('student')) rows.push(
    await test('منع رفع دورك بنفسك', () => async () => { await db.update(`users/${S.uid()}`, { role: 'admin' }); await db.update(`users/${S.uid()}`, { role: 'student' }).catch(() => {}); }, true),
    await test('منع إصدار شهادة لنفسك', () => async () => { await db.set('certificates/DIAGTEST', { uid: S.uid(), status: 'valid' }); await db.del('certificates/DIAGTEST').catch(() => {}); }, true),
    await test('منع توثيق مهارتك بنفسك', () => db.set(`userSkills/${S.uid()}_diag`, { uid: S.uid(), skillId: 'diag', level: 5, source: 'verified' }).then(() => db.del(`userSkills/${S.uid()}_diag`).catch(() => {})), true),
  );
  return [head('تشخيص المنصة', btn('أعد الفحص', render, { kind: 'ghost' })), table([['الفحص', (r) => r[0]], ['النتيجة', (r) => badge(r[1] === 'ok' ? 'سليم' : r[1] === 'warn' ? 'تنبيه' : 'خلل', r[1])], ['التفاصيل', (r) => r[2]]], rows)];
}, { inner: true });
