// الصفحات العامة: الرئيسية، الكتالوج، تفاصيل الدورة، المسارات، المدربون، الفعاليات، السياسات، المساعدة، البحث، المكتبة
import * as db from '../core/db.js';
import { route, go, render } from '../core/router.js';
import { h, icon, btn, link, card, grid, empty, badge, head, filterable, progress, stat, fmtDate, fmtNum, money, ext, form, modal, toast, UserError, tabs, norm } from '../core/ui.js';
import { state, uid, myName, is, notify } from '../core/session.js';
import { published, categories, skillsList, courseCard, cover, favButton, LEVELS, MODES, RULES, rating, lessonPct, getProgress, reportBtn, asOptions } from './common.js';

import { enrolledWithCourses, courseRow } from './learn.js';
import { tile } from '../core/charts.js';
export const DEFAULT_PAGES = {
  about: ['من نحن', 'أناناس أكاديمي تعلّم التصميم بالممارسة: حصص مصوّرة وتمارين وتقييم من المدرّب في كل خطوة.'],
  privacy: ['سياسة الخصوصية', '(قالب أولي يحتاج مراجعة قانونية قبل النشر)\n\nنجمع اسمك وبريدك وبيانات تعلّمك لتشغيل المنصة. لا نشارك ملفك مع أي جهة دون موافقتك. يمكنك طلب تنزيل بياناتك أو إغلاق حسابك من الإعدادات.'],
  terms: ['الشروط', '(قالب أولي يحتاج مراجعة قانونية قبل النشر)\n\nباستخدامك المنصة تلتزم بقواعد الاستخدام واحترام حقوق المواد التعليمية.'],
  refund: ['الاشتراكات والاسترداد', '(قالب أولي يحتاج مراجعة قانونية قبل النشر)\n\nحدّد هنا مدة الاسترداد وشروطه.'],
  rules: ['قواعد المجتمع', 'احترم الآخرين. لا إعلانات ولا محتوى مسيئاً. انسب الأعمال إلى أصحابها. أبلغ عما يخالف.'],
  certificates: ['الشهادات والهوية الرقمية', 'لكل شهادة رقم تحقق وصفحة عامة. ولكل حساب رابط دائم ورمز QR لا يتغير.'],
};

route('', async () => {
  const [courses, programs, instructors, events, cats, home] = await Promise.all([
    published(), db.list('programs', { where: [['published', '==', true]] }), db.list('instructorProfiles', { where: [['verified', '==', true]] }),
    db.list('events', { sort: 'startAt' }), categories(), db.tryGet('sitePages/home'),
  ]);
  const soon = events.filter((e) => e.startAt > Date.now() && e.status !== 'cancelled').slice(0, 3);
  const sec = (title, to, rows, render_) => rows.length ? h('section', {}, h('div', { class: 'page-head' }, h('h2', {}, title), to && h('a', { href: '#/' + to }, 'عرض الكل')), grid(rows.map(render_))) : null;
  const enrolled = courses.reduce((n, c) => n + (c.enrolledCount || 0), 0);
  const lessonCount = courses.reduce((n, c) => n + (c.outline || []).length, 0);
  const mine = state.user ? (await enrolledWithCourses()).filter((x) => x.e.status === 'active') : [];
  const top = [...courses].sort((a, b) => (b.enrolledCount || 0) - (a.enrolledCount || 0));
  const cur = [...mine].sort((a, b) => (b.p.lessons?.[b.p.last]?.at || 0) - (a.p.lessons?.[a.p.last]?.at || 0))[0];
  // خطوة واحدة واضحة: أكمل ما بدأته، وإلا فالدورة الأكثر طلباً
  const next = cur
    ? h('a', { class: 'hero-next', href: `#/learn/${cur.c.id}${cur.p.last ? '/' + cur.p.last : ''}` }, cover(cur.c), h('small', {}, cur.pct ? 'تابع من حيث توقفت' : 'ابدأ درسك الأول'), h('h3', {}, cur.c.title), progress(cur.pct), h('small', {}, `${fmtNum(cur.pct)}٪ مكتمل`))
    : top[0] ? h('a', { class: 'hero-next', href: '#/course/' + top[0].id }, cover(top[0]), h('small', {}, 'الأكثر طلباً الآن'), h('h3', {}, top[0].title), h('small', {}, money(top[0].price)))
    : h('img', { class: 'hero-mark', src: 'assets/img/logo-white.svg', alt: 'شعار أناناس' });
  const catIcons = ['palette', 'pen-tool', 'layers', 'type', 'camera', 'shapes', 'crop', 'compass'];
  return [
    home?.banner && h('div', { class: 'note' }, icon('announce'), home.banner),
    h('section', { class: 'hero' },
      h('div', { class: 'hero-text' }, h('h1', {}, home?.title || 'ابدأ رحلة التصميم'), h('p', {}, home?.body || 'دورات تصميم عملية: حصص مصوّرة وتمارين وتقييم من المدرّب في كل خطوة.'),
        h('div', { class: 'row' }, link('تصفّح الدورات', '#/courses', { kind: 'lg' }), link(state.user ? 'مساحتي' : 'أنشئ حسابك', state.user ? '#/app' : '#/signup', { kind: 'ghost lg' }))),
      h('div', { class: 'hero-art' }, next)),
    courses.length ? h('div', { class: 'stats' }, tile('دورة منشورة', fmtNum(courses.length), 'book-open', '#/courses'), tile('درس', fmtNum(lessonCount), 'play-circle', '#/courses'), tile('تسجيل في الدورات', fmtNum(enrolled), 'users', '#/courses'), tile('مدرّب موثّق', fmtNum(instructors.length), 'verified', '#/instructors'), tile('مسار تعليمي', fmtNum(programs.length), 'layers', '#/programs')) : null,
    mine.length ? h('section', {}, h('div', { class: 'page-head' }, h('h2', {}, 'تابع تعلّمك'), h('a', { href: '#/app/analytics' }, 'إحصائياتي')), h('div', { class: 'resumes' }, mine.slice(0, 3).map(courseRow))) : null,
    cats.length ? h('section', {}, h('h2', {}, 'المجالات'), h('div', { class: 'cats' }, cats.map((c, i) => h('a', { class: 'cat', href: '#/courses?cat=' + c.id }, h('i', {}, icon(catIcons[i % catIcons.length], 22)), h('span', {}, h('b', {}, c.name), h('small', {}, `${fmtNum(courses.filter((x) => x.categoryId === c.id).length)} دورة`)))))) : null,
    sec('دورات مميزة', 'courses', top.slice(0, 4), (c) => courseCard(c)),
    !courses.length && empty('لا توجد دورات منشورة بعد.', is('admin', 'instructor') ? link('أنشئ أول دورة', '#/teach/courses') : null, 'book-open'),
    sec('المسارات', 'programs', programs.slice(0, 3), programCard),
    sec('المدرّبون', 'instructors', instructors.slice(0, 4), instructorCard),
    sec('فعاليات قادمة', 'events', soon, eventCard),
    h('section', {}, h('h2', {}, 'كيف تتعلّم هنا'), h('ol', { class: 'steps' }, [['شاهد', 'حصص مصوّرة تعيدها متى احتجت.'], ['طبّق', 'تمارين ومشروعات بعد كل مرحلة.'], ['تلقَّ التقييم', 'ملاحظات من المدرّب على عملك.'], ['أثبت مهارتك', 'شهادة برقم تحقق وملف عام برمز QR.']].map(([t, d]) => h('li', {}, h('h3', {}, t), h('p', {}, d))))),
    h('section', { class: 'links' }, [['community', 'chat', 'المجتمع', 'اسأل وشارك أعمالك.'], ['opportunities', 'rocket', 'فرص التطوير', 'تدريب وعمل ومسابقات.'], ['help', 'help', 'مركز المساعدة', 'أدلة وأسئلة شائعة ودعم.']].map(([to, ic, t, d]) => h('a', { class: 'cat', href: '#/' + to }, h('i', {}, icon(ic, 22)), h('span', {}, h('b', {}, t), h('small', {}, d))))),
  ];
});

route('courses', async ({ query }) => {
  const [courses, cats] = await Promise.all([published(), categories()]);
  const compare = new Set();
  const cmpBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
    const sel = courses.filter((c) => compare.has(c.id));
    if (sel.length < 2) return toast('اختر دورتين أو ثلاثاً للمقارنة', 'info');
    const rows = [['المستوى', (c) => LEVELS.find((l) => l[0] === c.level)?.[1] || '—'], ['المدة (ساعة)', (c) => c.duration || '—'], ['السعر', (c) => money(c.price)], ['الدروس', (c) => (c.outline || []).length], ['النمط', (c) => MODES.find((m) => m[0] === c.mode)?.[1] || '—'], ['الشهادة', (c) => (c.certEnabled ? 'نعم' : 'لا')], ['التقييم', (c) => rating(c) || '—']];
    modal('مقارنة الدورات', h('div', { class: 'table-wrap' }, h('table', {}, h('tr', {}, h('th'), sel.map((c) => h('th', {}, c.title))), rows.map(([l, f]) => h('tr', {}, h('th', {}, l), sel.map((c) => h('td', {}, f(c))))))), { wide: true });
  } }, 'قارن المختارة');
  let interests = state.profile?.onboarding?.categories || [];
  const list = filterable(courses, (rows) => grid(rows.map((c) => courseCard(c, h('div', { class: 'row' }, favButton('course', c.id, c.title),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: compare.has(c.id), onchange: (e) => { if (e.target.checked && compare.size >= 3) { e.target.checked = false; return toast('ثلاث دورات كحد أقصى', 'info'); } e.target.checked ? compare.add(c.id) : compare.delete(c.id); } }), 'مقارنة'))))), {
    search: (c) => `${c.title} ${c.summary} ${c.ownerName}`,
    filters: [
      ['المجال', asOptions(cats), (c, v) => c.categoryId === v],
      ['المستوى', LEVELS, (c, v) => c.level === v],
      ['السعر', [['free', 'مجانية'], ['paid', 'مدفوعة']], (c, v) => (v === 'free' ? !c.price : c.price > 0)],
      ['المدة', [['s', 'حتى ٥ ساعات'], ['m', '٥–٢٠ ساعة'], ['l', 'أكثر من ٢٠']], (c, v) => (v === 's' ? c.duration <= 5 : v === 'm' ? c.duration > 5 && c.duration <= 20 : c.duration > 20)],
      ['اللغة', [['ar', 'العربية'], ['en', 'English']], (c, v) => c.language === v],
      ['النمط', MODES, (c, v) => c.mode === v],
      ['يتضمن', [['cert', 'شهادة'], ['proj', 'مشروعات']], (c, v) => (v === 'cert' ? c.certEnabled : c.hasProjects)],
    ],
    sorts: [['الأحدث', (a, b) => (b.createdAt || 0) - (a.createdAt || 0)], ['الأكثر تسجيلاً', (a, b) => (b.enrolledCount || 0) - (a.enrolledCount || 0)], ['الأعلى تقييماً', (a, b) => (rating(b) || 0) - (rating(a) || 0)], ...(interests.length ? [['المقترحة لك', (a, b) => interests.includes(b.categoryId) - interests.includes(a.categoryId)]] : [])],
    chips: true,
    emptyText: courses.length ? 'لا توجد دورات مطابقة.' : 'لا توجد دورات منشورة بعد.',
  });
  if (query.cat) { const s = list.querySelector('select[aria-label="المجال"]'); s.value = query.cat; s.dispatchEvent(new Event('input')); }
  return [head('الدورات', cmpBtn), list];
});

async function enrollAction(c) {
  const id = `${uid()}_${c.id}`;
  const rule = c.enrollmentRule || 'open';
  const base = { uid: uid(), userName: myName(), courseId: c.id, courseTitle: c.title, createdAt: db.now(), teacherId: c.ownerId, expiresAt: c.accessDays ? db.now() + c.accessDays * 864e5 : 0 };
  if (rule === 'closed') throw new UserError('التسجيل مغلق في هذه الدورة.');
  if (['approval', 'conditional'].includes(rule)) {
    await db.set(`enrollments/${id}`, { ...base, status: 'pending' });
    await notify(c.ownerId, `طلب تسجيل جديد في «${c.title}»`, 'teach/students');
    return toast('أُرسل طلبك وينتظر الموافقة');
  }
  if (rule === 'subscription') { toast('هذه الدورة ضمن باقة اشتراك. اختر باقة.', 'info'); return go('app/billing'); }
  if (rule === 'paid' || c.price > 0) return go(`checkout/course/${c.id}`);
  if (rule === 'prereq') {
    const prev = await db.tryGet(`enrollments/${uid()}_${c.prereqCourseId}`);
    if (prev?.status !== 'completed') throw new UserError('أكمل الدورة السابقة المطلوبة أولاً.');
  }
  if (rule === 'test') {
    const quiz = await db.get(`courses/${c.id}/quizzes/${c.entryQuiz}`);
    const at = (await db.list('attempts', { where: [['uid', '==', uid()]] })).filter((a) => a.quizId === c.entryQuiz && a.correct != null);
    const passed = at.find((a) => (a.correct * 100) / a.autoTotal >= quiz.passPct);
    if (!passed) return go(`quiz/${c.id}/${c.entryQuiz}`);
    base.testAttempt = passed.id;
  }
  await db.batch([
    ['set', `enrollments/${id}`, { ...base, status: 'active' }],
    ['update', `courses/${c.id}`, { enrolledCount: db.inc(1) }],
  ]);
  await notify(c.ownerId, `طالب جديد في «${c.title}»`, 'teach/students');
  toast('تم التسجيل في الدورة');
}

route('course/:id', async ({ id }) => {
  const c = await db.tryGet('courses/' + id);
  if (!c) return empty('هذه الدورة غير متاحة.', link('كل الدورات', '#/courses'));
  const [reviews, instructor, related, cat, skills, enr] = await Promise.all([
    db.list(`courses/${id}/reviews`, { sort: 'createdAt', desc: true }), db.tryGet('instructorProfiles/' + c.ownerId), published(),
    c.categoryId ? db.tryGet('categories/' + c.categoryId) : null, skillsList(), state.user ? db.tryGet(`enrollments/${uid()}_${id}`) : null,
  ]);
  const active = enr && ['active', 'completed'].includes(enr.status);
  const expired = enr?.expiresAt && enr.expiresAt < Date.now();
  const units = [...new Set((c.outline || []).map((l) => l.unit || 'الوحدة ١'))];
  let cta;
  if (!state.user) cta = link('سجّل الدخول للالتحاق', '#/login?next=course/' + id);
  else if (expired) cta = badge('انتهت مدة وصولك', 'err');
  else if (active) cta = [link('متابعة التعلّم', `#/learn/${id}`, { ic: 'play' }), link('مركز الدورة', '#/hub/' + id, { kind: 'ghost', ic: 'grid' })];
  else if (enr?.status === 'pending') cta = badge('طلبك بانتظار الموافقة', 'warn');
  else if (enr?.status === 'withdrawn') cta = badge('تسجيلك غير مفعّل. تواصل مع الدعم.', 'warn');
  else if (enr && enr.status !== 'active') cta = btn('استئناف الدورة', async () => { await db.update(`enrollments/${uid()}_${id}`, { status: 'active' }); render(); });
  else cta = btn(c.price && ['paid', 'subscription'].includes(c.enrollmentRule) ? 'اشترك الآن' : c.enrollmentRule === 'closed' ? 'التسجيل مغلق' : 'سجّل في الدورة', async () => { await enrollAction(c); if (location.hash.includes('course/')) render(); });
  if (!active && c.enrollmentRule === 'closed') cta = badge('التسجيل مغلق', 'warn');
  const lines = (t, items) => items?.length ? h('section', {}, h('h2', {}, t), h('ul', {}, items.map((x) => h('li', {}, x)))) : null;
  const faq = (c.faq || []).map((x) => x.split('|'));
  const count = (c.outline || []).length;
  const fact = (ic, text) => text ? h('li', {}, icon(ic, 18), text) : null;
  const skillNames = (c.skills || []).map((s) => skills.find((x) => x.id === s)?.name || s);
  const sect = (t, ...kids) => h('section', {}, h('h2', {}, t), kids);
  const aside = h('aside', {}, h('div', { class: 'card buy' }, cover(c),
    h('div', { class: 'price' }, money(c.price)),
    h('div', { class: 'cta' }, cta),
    c.conditionNote && h('p', { class: 'muted' }, c.conditionNote),
    h('ul', { class: 'facts' },
      fact('play-circle', `${fmtNum(count)} درس في ${fmtNum(units.length)} وحدات`),
      fact('clock', c.duration ? `${fmtNum(c.duration)} ساعة` : ''),
      fact('trending', LEVELS.find((l) => l[0] === c.level)?.[1]),
      fact('monitor', MODES.find((m) => m[0] === c.mode)?.[1] || 'ذاتي'),
      fact('calendar', c.accessDays ? `وصول ${fmtNum(c.accessDays)} يوماً` : 'وصول مستمر'),
      fact('user-check', RULES.find((r) => r[0] === c.enrollmentRule)?.[1]),
      fact('certificate', c.certEnabled ? 'شهادة برقم تحقق' : '')),
    h('div', { class: 'row' }, favButton('course', id, c.title), btn('مشاركة', async () => { await navigator.clipboard.writeText(location.href); toast('نُسخ رابط الدورة'); }, { kind: 'ghost sm', ic: 'share' }),
      active && enr.status === 'active' && btn('إيقاف مؤقت', async () => { await db.update(`enrollments/${uid()}_${id}`, { status: 'paused' }); render(); }, { kind: 'ghost sm' }))));
  const curriculum = units.length ? units.map((u, i) => {
    const rows = c.outline.filter((l) => (l.unit || 'الوحدة ١') === u);
    return h('details', { class: 'unit', open: i === 0 }, h('summary', {}, h('span', {}, u), h('small', { class: 'muted' }, `${fmtNum(rows.length)} درس`), icon('chevron-down', 18)),
      h('ol', { class: 'thread' }, rows.map((l) => h('li', {}, h('div', {}, h('span', { class: 'node' }), h('span', {}, l.title, l.required === false && h('small', { class: 'muted' }, ' (اختياري)')))))));
  }) : h('p', { class: 'muted' }, 'لم يُضف المحتوى بعد.');
  const main = h('div', {},
    h('header', { class: 'course-head' },
      h('div', { class: 'row' }, cat && h('a', { class: 'badge', href: '#/courses?cat=' + c.categoryId }, cat.name), rating(c) && h('span', { class: 'badge' }, icon('star', 14), `${rating(c)} (${fmtNum(c.ratingCount)})`), c.status !== 'published' && badge('معاينة: غير منشورة', 'warn')),
      h('h1', {}, c.title), h('p', {}, c.summary)),
    c.description && sect('عن الدورة', h('p', { class: 'pre' }, c.description)),
    c.objectives?.length ? sect('ماذا ستتعلّم', h('ul', { class: 'checks' }, c.objectives.map((x) => h('li', {}, icon('check', 18), x)))) : null,
    c.requirements?.length ? sect('المتطلبات السابقة', h('ul', {}, c.requirements.map((x) => h('li', {}, x)))) : null,
    skillNames.length ? sect('المهارات', h('div', { class: 'row' }, skillNames.map((s) => h('span', { class: 'chip' }, s)))) : null,
    sect('المحتوى', curriculum),
    sect('الشهادة', h('p', {}, c.certEnabled ? 'تمنح شهادة برقم تحقق بعد استيفاء شروط الإكمال واعتماد المدرّب: ' + [['lessons', 'الدروس'], ['quizzes', 'الاختبارات'], ['tasks', 'الواجبات والمشروعات'], ['attendance', 'الحضور']].filter(([k]) => c.completion?.[k]).map((x) => x[1]).join('، ') : 'لا تمنح هذه الدورة شهادة.')),
    sect('المدرّب', instructor ? instructorCard(instructor) : h('p', {}, c.ownerName)),
    faq.length ? sect('أسئلة شائعة', faq.map(([q, a]) => h('details', { class: 'card' }, h('summary', {}, q), h('p', {}, a)))) : null,
    sect('التقييمات والمراجعات',
      active && !reviews.some((r) => r.id === uid()) && card(h('h3', {}, 'قيّم الدورة'), form([{ name: 'rating', label: 'التقييم', type: 'select', options: [5, 4, 3, 2, 1].map((n) => [n, '★'.repeat(n)]) }, { name: 'text', label: 'رأيك', type: 'textarea' }], {}, { submit: 'إرسال', onSubmit: async (v) => {
        await db.batch([['set', `courses/${id}/reviews/${uid()}`, { name: myName(), rating: Number(v.rating), text: v.text, createdAt: db.now() }], ['update', `courses/${id}`, { ratingSum: db.inc(Number(v.rating)), ratingCount: db.inc(1) }]]); render();
      } })),
      reviews.length ? reviews.map((r) => card(h('b', {}, r.name), ' ', '★'.repeat(r.rating), h('p', {}, r.text))) : h('p', { class: 'muted' }, 'لا توجد مراجعات بعد.')));
  const rel = related.filter((x) => x.id !== id && x.categoryId === c.categoryId).slice(0, 3);
  return [h('div', { class: 'two course-two' }, main, aside), rel.length ? h('section', {}, h('h2', {}, 'دورات مرتبطة'), grid(rel.map((x) => courseCard(x)))) : null];
}, { inner: true });

/* ---------- المسارات ---------- */
const programCard = (p) => h('a', { class: 'card', href: '#/program/' + p.id }, icon('layers', 32), h('h3', {}, p.title), h('p', { class: 'muted' }, p.description?.slice(0, 120)), h('small', {}, `${fmtNum(p.courseIds?.length)} دورات · ${p.duration || ''}`));
route('programs', async () => {
  const [rows, cats] = await Promise.all([db.list('programs', { where: [['published', '==', true]] }), categories()]);
  return [head('البرامج والمسارات'), filterable(rows, (r) => grid(r.map(programCard)), { search: (p) => p.title + ' ' + p.description, filters: [['التخصص', asOptions(cats), (p, v) => p.categoryId === v], ['المستوى', LEVELS, (p, v) => p.level === v]], emptyText: 'لا توجد مسارات منشورة بعد.' })];
});
route('program/:id', async ({ id }) => {
  const p = await db.tryGet('programs/' + id);
  if (!p) return empty('المسار غير متاح.');
  const [courses, skills, joined] = await Promise.all([published(), skillsList(), state.user ? db.tryGet(`users/${uid()}/programs/${id}`) : null]);
  const items = (p.courseIds || []).map((c) => courses.find((x) => x.id === c)).filter(Boolean);
  const enr = state.user ? await db.list('enrollments', { where: [['uid', '==', uid()]] }) : [];
  const skillIds = [...new Set(items.flatMap((c) => c.skills || []))];
  return [head(p.title, !state.user ? link('سجّل الدخول للالتحاق', '#/login?next=program/' + id) : joined ? badge('ملتحق بالمسار', 'ok') : btn('التحق بالمسار', async () => { await db.set(`users/${uid()}/programs/${id}`, { title: p.title, createdAt: db.now() }); toast('التحقت بالمسار. سجّل في دوراته بالترتيب.'); render(); }), favButton('program', id, p.title)),
    h('p', { class: 'pre' }, p.description),
    h('div', { class: 'row' }, badge(LEVELS.find((l) => l[0] === p.level)?.[1] || 'كل المستويات'), badge(p.duration || 'مدة مرنة'), p.certName && badge('شهادة نهائية: ' + p.certName, 'info')),
    p.objectives?.length ? [h('h2', {}, 'الأهداف'), h('ul', {}, p.objectives.map((o) => h('li', {}, o)))] : null,
    h('h2', {}, 'المراحل'), h('p', { class: 'muted' }, 'شرط الانتقال: إكمال دورة المرحلة السابقة.'),
    h('div', { class: 'list' }, items.map((c, i) => { const e = enr.find((x) => x.courseId === c.id); return h('a', { class: 'item', href: '#/course/' + c.id }, h('b', {}, fmtNum(i + 1)), h('span', { class: 'grow' }, p.stages?.[i] ? `${p.stages[i]} — ` : '', c.title), badge(e?.status === 'completed' ? 'مكتملة' : e ? 'جارية' : 'لم تبدأ', e?.status === 'completed' ? 'ok' : e ? 'info' : '')); })),
    skillIds.length ? [h('h2', {}, 'المهارات'), h('div', { class: 'row' }, skillIds.map((s) => badge(skills.find((x) => x.id === s)?.name || s)))] : null,
    p.finalProject && [h('h2', {}, 'المشروع النهائي'), h('p', {}, p.finalProject)],
  ];
}, { inner: true });

/* ---------- المدربون ---------- */
const instructorCard = (i) => h('a', { class: 'card', href: '#/instructor/' + i.id }, h('div', { class: 'row' }, h('span', { class: 'avatar' }, i.name?.[0]), h('div', {}, h('b', {}, i.name), h('br'), h('small', { class: 'muted' }, i.headline))), h('div', { class: 'row' }, i.verified && badge('موثّق', 'ok'), (i.specialties || []).slice(0, 3).map((s) => badge(s))));
route('instructors', async () => {
  const rows = (await db.list('instructorProfiles')).filter((i) => i.active !== false);
  const specs = [...new Set(rows.flatMap((r) => r.specialties || []))];
  return [head('المدرّبون'), filterable(rows, (r) => grid(r.map(instructorCard)), { search: (i) => `${i.name} ${i.headline} ${(i.specialties || []).join(' ')}`, filters: [['التخصص', specs.map((s) => [s, s]), (i, v) => i.specialties?.includes(v)], ['الخبرة', [['3', '٣ سنوات فأكثر'], ['7', '٧ فأكثر']], (i, v) => i.years >= Number(v)]], emptyText: 'لا يوجد مدرّبون بعد.' })];
});
route('instructor/:id', async ({ id }) => {
  const i = await db.tryGet('instructorProfiles/' + id);
  if (!i) return empty('الملف غير متاح.');
  const [courses, events, fol] = await Promise.all([db.list('courses', { where: [['status', '==', 'published']] }), db.list('events'), state.user ? db.tryGet(`users/${uid()}/favorites/instructor_${id}`) : null]);
  const mine = courses.filter((c) => c.ownerId === id);
  const rs = mine.reduce((a, c) => [a[0] + (c.ratingSum || 0), a[1] + (c.ratingCount || 0)], [0, 0]);
  return [head(i.name, favButton('instructor', id, i.name), i.publicId && link('الملف العام', '#/u/' + i.publicId, { kind: 'ghost' })),
    h('p', {}, i.headline), h('div', { class: 'row' }, i.verified && badge('موثّق', 'ok'), (i.specialties || []).map((s) => badge(s)), rs[1] > 0 && badge(`★ ${(rs[0] / rs[1]).toFixed(1)} من ${fmtNum(rs[1])}`)),
    i.bio && h('p', { class: 'pre' }, i.bio),
    i.years ? h('p', {}, `الخبرة: ${fmtNum(i.years)} سنوات`) : null,
    i.qualifications?.length ? [h('h2', {}, 'المؤهلات والشهادات'), h('ul', {}, i.qualifications.map((q) => h('li', {}, q)))] : null,
    i.links?.length ? h('div', { class: 'row' }, i.links.map((l) => ext(l, l))) : null,
    h('h2', {}, 'دوراته'), mine.length ? grid(mine.map((c) => courseCard(c))) : empty('لا دورات منشورة بعد.'),
    h('h2', {}, 'جلساته وفعالياته'), grid(events.filter((e) => e.ownerId === id).map(eventCard)),
    fol && h('p', { class: 'muted' }, 'أنت تتابع هذا المدرّب.')];
}, { inner: true });

/* ---------- الفعاليات ---------- */
const eventCard = (e) => h('a', { class: 'card', href: '#/event/' + e.id }, icon('calendar', 28), h('h3', {}, e.title), h('p', { class: 'muted' }, fmtDate(e.startAt, true)), h('div', { class: 'row' }, badge(e.type || 'فعالية'), e.status === 'cancelled' && badge('ملغاة', 'err'), e.seats > 0 && badge(`${fmtNum(Math.max(0, e.seats - (e.taken || 0)))} مقعداً متاحاً`)));
route('events', async () => {
  const rows = await db.list('events', { sort: 'startAt' });
  const types = [...new Set(rows.map((e) => e.type).filter(Boolean))];
  return [head('الفعاليات'), filterable(rows, (r) => {
    const next = r.filter((e) => e.startAt >= Date.now()), past = r.filter((e) => e.startAt < Date.now()).reverse();
    return [h('h2', {}, 'القادمة'), next.length ? grid(next.map(eventCard)) : empty('لا فعاليات قادمة.'), past.length ? [h('h2', {}, 'السابقة'), grid(past.map(eventCard))] : null];
  }, { search: (e) => e.title + ' ' + e.speaker, filters: [['التصنيف', types.map((t) => [t, t]), (e, v) => e.type === v]] })];
});
route('event/:id', async ({ id }) => {
  const e = await db.tryGet('events/' + id);
  if (!e) return empty('الفعالية غير متاحة.');
  const rid = `${id}_${uid()}`;
  const reg = state.user ? await db.tryGet('registrations/' + rid) : null;
  const priv = reg || is('admin') ? await db.tryGet(`events/${id}/private/link`) : null;
  const full = e.seats > 0 && (e.taken || 0) >= e.seats;
  const past = e.startAt < Date.now();
  const canCancel = !past && e.startAt - Date.now() > (e.cancelHours || 0) * 36e5;
  const reserve = () => db.transaction(async (tx) => {
    const ev = await tx.get('events/' + id);
    if (ev.seats > 0 && (ev.taken || 0) >= ev.seats) throw new UserError('اكتملت المقاعد.');
    tx.set('registrations/' + rid, { eventId: id, uid: uid(), name: myName(), title: e.title, startAt: e.startAt, createdAt: db.now() });
    tx.update('events/' + id, { taken: (ev.taken || 0) + 1 });
  }).then(render);
  const cancel = () => db.transaction(async (tx) => { const ev = await tx.get('events/' + id); tx.delete('registrations/' + rid); tx.update('events/' + id, { taken: Math.max(0, (ev.taken || 0) - 1) }); }).then(render);
  return [head(e.title, favButton('event', id, e.title)),
    h('div', { class: 'row' }, badge(e.type || 'فعالية'), badge(fmtDate(e.startAt, true), 'info'), e.seats > 0 ? badge(`${fmtNum(Math.max(0, e.seats - (e.taken || 0)))} من ${fmtNum(e.seats)} متاح`) : badge('مقاعد غير محدودة')),
    e.speaker && h('p', {}, h('b', {}, 'المتحدث: '), e.speaker), h('p', { class: 'pre' }, e.description),
    e.conditions && h('p', {}, h('b', {}, 'شروط المشاركة: '), e.conditions),
    e.cancelHours ? h('p', { class: 'muted' }, `الإلغاء متاح حتى ${fmtNum(e.cancelHours)} ساعة قبل الموعد.`) : null,
    e.status === 'cancelled' ? h('div', { class: 'note err' }, 'أُلغيت هذه الفعالية.') : !state.user ? link('سجّل الدخول للحجز', '#/login?next=event/' + id) : reg ? card(badge('مقعدك محجوز', 'ok'), priv?.url && h('p', {}, ext('رابط الحضور', priv.url, 'video')), canCancel && btn('إلغاء الحجز', cancel, { kind: 'ghost', confirm: 'إلغاء حجزك؟' })) : past ? badge('انتهت') : full ? badge('اكتملت المقاعد', 'warn') : btn('احجز مقعدك', reserve, { ok: 'تم الحجز' }),
    e.recordingUrl && h('p', {}, ext('تسجيل الفعالية', e.recordingUrl, 'video')),
    e.materials?.length ? h('div', { class: 'row' }, e.materials.map((m) => ext(m.name, m.url, 'download'))) : null];
}, { inner: true });

/* ---------- السياسات والمساعدة ---------- */
route('p/:slug', async ({ slug }) => {
  const p = await db.tryGet('sitePages/' + slug);
  const d = DEFAULT_PAGES[slug];
  if (!p && !d) return empty('الصفحة غير موجودة.');
  return h('article', { class: 'mid' }, h('h1', {}, p?.title || d[0]), h('div', { class: 'pre' }, p?.body || d[1]), link('تواصل مع الدعم', '#/app/support', { kind: 'ghost' }));
}, { inner: true });
const HELP = [['كيف أسجّل في دورة؟', 'افتح صفحة الدورة واضغط «سجّل في الدورة». بعض الدورات تحتاج موافقة أو اختبار مستوى.'], ['كيف أحصل على شهادة؟', 'أكمل شروط الدورة، ثم اطلب الشهادة من صفحة التعلّم. يعتمدها المدرّب فتظهر في «شهاداتي».'], ['ما الهوية الرقمية؟', 'رابط ورمز QR دائمان يفتحان ملفك العام، وتتحكم أنت فيما يظهر فيه.'], ['نسيت كلمة المرور', 'من صفحة الدخول اضغط «نسيت كلمة المرور».']];
route('help', async () => {
  const rows = await db.list('helpArticles');
  const all = [...rows, ...HELP.map(([title, body]) => ({ title, body }))];
  return [head('مركز المساعدة', link('فتح تذكرة دعم', '#/app/support', { ic: 'help' })), filterable(all, (r) => r.map((a) => h('details', { class: 'card' }, h('summary', {}, h('b', {}, a.title)), h('p', { class: 'pre' }, a.body))), { search: (a) => a.title + ' ' + a.body })];
});
route('library', async () => {
  const rows = await db.list('library', { sort: 'createdAt', desc: true });
  const topics = [...new Set(rows.map((r) => r.topic).filter(Boolean))];
  return [head('المكتبة التعليمية', is('admin', 'content') && link('إدارة', '#/admin/content', { kind: 'ghost' })), filterable(rows, (r) => grid(r.map((x) => card(badge(x.type || 'ملف'), h('h3', {}, x.title), h('p', { class: 'muted' }, x.description), ext('فتح', x.file?.url || x.url, 'download'), state.user && btn('أضف لمكتبتي', () => db.set(`users/${uid()}/library/${x.id}`, { title: x.title, url: x.file?.url || x.url || '', topic: x.topic || '', type: x.type || '', createdAt: db.now() }), { kind: 'ghost sm', ok: 'أضيف إلى مكتبتك' })))), { search: (x) => x.title + ' ' + x.description, filters: [['الموضوع', topics.map((t) => [t, t]), (x, v) => x.topic === v]], emptyText: 'المكتبة فارغة حالياً.' })];
});

/* ---------- البحث الشامل ---------- */
route('search', async () => {
  const safe = (p) => p.catch(() => []);
  const [courses, programs, ins, skills, events, opps, posts, lib, people] = await Promise.all([
    safe(published()), safe(db.list('programs', { where: [['published', '==', true]] })), safe(db.list('instructorProfiles')), safe(skillsList()), safe(db.list('events')), safe(db.list('opportunities')),
    safe(db.list('posts', { where: [['hidden', '==', false], ['groupId', '==', '']] })), safe(db.list('library')), safe(db.list('publicProfiles', { where: [['searchable', '==', true], ['visible', '==', true]] })),
  ]);
  const all = [
    ...courses.map((x) => ['دورة', x.title, `${x.summary} ${x.ownerName}`, 'course/' + x.id, x]), ...courses.flatMap((c) => (c.outline || []).map((l) => ['درس', l.title, c.title, 'course/' + c.id, c])),
    ...programs.map((x) => ['برنامج', x.title, x.description, 'program/' + x.id, x]), ...ins.map((x) => ['مدرّب', x.name, x.headline, 'instructor/' + x.id, x]),
    ...skills.map((x) => ['مهارة', x.name, x.definition, 'courses', x]), ...events.map((x) => ['فعالية', x.title, x.description, 'event/' + x.id, x]),
    ...opps.map((x) => ['فرصة', x.title, x.description, 'opportunity/' + x.id, x]), ...posts.map((x) => [x.kind === 'question' ? 'سؤال' : 'منشور', x.title || x.body?.slice(0, 60), x.body, 'post/' + x.id, x]),
    ...lib.map((x) => ['مورد', x.title, x.description, 'library', x]), ...people.map((x) => ['ملف عام', x.name, x.headline, 'u/' + x.id, x]),
  ].map(([type, title, text, to, raw]) => ({ type, title, text, to, raw }));
  const types = [...new Set(all.map((x) => x.type))];
  const el = filterable(all, (r) => h('div', { class: 'list' }, r.slice(0, 80).map((x) => h('a', { class: 'item', href: '#/' + x.to }, badge(x.type), h('span', { class: 'grow' }, x.title, h('br'), h('small', { class: 'muted' }, String(x.text || '').slice(0, 90)))))), {
    search: (x) => `${x.title} ${x.text}`, filters: [['النوع', types.map((t) => [t, t]), (x, v) => x.type === v], ['المستوى', LEVELS, (x, v) => x.raw.level === v]],
    sorts: [['الأنسب', () => 0], ['الأحدث', (a, b) => (b.raw.createdAt || 0) - (a.raw.createdAt || 0)]],
  });
  setTimeout(() => el.querySelector('input')?.focus(), 50);
  return [head('البحث'), el];
});
