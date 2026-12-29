// لوحة المدرب: الدورات، المعالج، الدروس، الاختبارات، الواجبات، الجلسات، التصحيح، الطلاب، التحليلات
import * as db from '../core/db.js';
import { route, go, render } from '../core/router.js';
import { h, clear, icon, btn, link, card, grid, empty, badge, head, table, tabs, stat, progress, fmtDate, fmtNum, ext, form, modal, toast, UserError, toCsv, download } from '../core/ui.js';
import { state, uid, myName, is, notify, audit, randomId } from '../core/session.js';
import { up, myCourses, categories, skillsList, asOptions, LEVELS, MODES, RULES, COURSE_STATUS, ENROLL_STATUS, SUB_STATES, SKILL_LEVELS, CERT_TYPES, stateBadge, attemptPct, lessonPct, completionCheck, checklist, published } from './common.js';
import { QTYPES, AUTO, canon } from './assess.js';

const R = ['instructor', 'assistant', 'admin'];
const AUTHOR = ['instructor', 'admin'];
const all = async (courses, fn) => (await Promise.all(courses.map(fn))).flat();
const byCourse = (name, courses) => all(courses, (c) => db.list(name, { where: [['courseId', '==', c.id]] }));
const sub = (c, name) => db.list(`courses/${c.id}/${name}`);

import { bars } from '../core/charts.js';

route('teach', async () => {
  const courses = await myCourses();
  const [enr, subs, attempts, posts, objs, reqs] = await Promise.all(['enrollments', 'submissions', 'attempts'].map((n) => byCourse(n, courses)).concat([db.list('posts', { where: [['hidden', '==', false], ['groupId', '==', '']] }), byCourse('objections', courses), byCourse('certRequests', courses)]));
  const sessions = await all(courses, async (c) => (await sub(c, 'sessions')).map((s) => ({ ...s, course: c })));
  const toGrade = subs.filter((s) => ['submitted', 'resubmitted', 'under_review'].includes(s.state)).length + attempts.filter((a) => a.status === 'submitted').length;
  const questions = posts.filter((p) => p.kind === 'question' && !p.acceptedReplyId && courses.some((c) => c.id === p.courseId));
  const struggling = enr.filter((e) => e.status === 'active' && Date.now() - (e.createdAt || 0) > 21 * 864e5);
  return [head('لوحة المدرب', is(...AUTHOR) && link('دورة جديدة', '#/teach/new', { ic: 'plus' })),
    h('div', { class: 'stats' }, stat('دورات منشورة', fmtNum(courses.filter((c) => c.status === 'published').length), 'book-open'), stat('طلاب', fmtNum(new Set(enr.map((e) => e.uid)).size), 'users'), stat('بانتظار التصحيح', fmtNum(toGrade), 'assignment'), stat('اعتراضات مفتوحة', fmtNum(objs.filter((o) => o.status === 'open').length), 'flag'), stat('طلبات شهادات', fmtNum(reqs.filter((r) => r.status === 'pending').length), 'certificate'), stat('طلبات تسجيل', fmtNum(enr.filter((e) => e.status === 'pending').length), 'user-plus')),
    h('div', { class: 'row' }, link('التصحيح', '#/teach/grading'), link('الطلاب', '#/teach/students', { kind: 'ghost' }), link('الرسائل', '#/messages', { kind: 'ghost' }), link('الإشعارات', '#/notifications', { kind: 'ghost' })),
    h('h2', {}, 'أسئلة تنتظر إجابة'), questions.length ? h('div', { class: 'list' }, questions.slice(0, 6).map((p) => h('a', { class: 'item', href: '#/post/' + p.id }, icon('help'), h('span', { class: 'grow' }, p.title), h('small', {}, p.name)))) : h('p', { class: 'muted' }, 'لا أسئلة معلقة.'),
    h('h2', {}, 'الجلسات القادمة'), h('div', { class: 'list' }, sessions.filter((s) => s.startAt > Date.now()).sort((a, b) => a.startAt - b.startAt).slice(0, 5).map((s) => h('div', { class: 'item' }, icon('live'), h('span', { class: 'grow' }, `${s.title} — ${s.course.title}`), h('small', {}, fmtDate(s.startAt, true))))),
    struggling.length ? [h('h2', {}, 'طلاب قد يحتاجون متابعة'), h('p', {}, `${fmtNum(struggling.length)} طالباً مسجلون منذ أكثر من ثلاثة أسابيع ولم يكملوا. `, h('a', { href: '#/teach/students' }, 'راجع تقدمهم'))] : null];
}, { roles: R });

async function saveNewCourse(data) {
  const id = db.newId('courses');
  await db.set('courses/' + id, { ...data, status: 'draft', ownerId: uid(), ownerName: myName(), staffIds: [], perms: {}, outline: [], version: 1, enrolledCount: 0, ratingSum: 0, ratingCount: 0, hasProjects: false, createdAt: db.now(), updatedAt: db.now() });
  return id;
}

route('teach/courses', async () => {
  const courses = await myCourses();
  const copyCourse = async (c) => {
    const { id, ...data } = c;
    const nid = await saveNewCourse({ ...data, title: c.title + ' (نسخة)', ownerId: uid() });
    const [lessons, quizzes, tasks] = await Promise.all(['lessons', 'quizzes', 'tasks'].map((n) => sub(c, n)));
    const keys = await Promise.all(quizzes.map((q) => db.tryGet(`courses/${c.id}/keys/${q.id}`)));
    const strip = ({ id: _, ...x }) => x;
    for (const [n, rows] of [['lessons', lessons], ['quizzes', quizzes], ['tasks', tasks]]) for (const r of rows) await db.set(`courses/${nid}/${n}/${r.id}`, strip(r));
    for (const k of keys.filter(Boolean)) await db.set(`courses/${nid}/keys/${k.id}`, strip(k));
    await db.update('courses/' + nid, { outline: data.outline || [] });
    toast('نُسخت الدورة كمسودة'); render();
  };
  const groups = [['الكل', () => true], ['المسودات', (c) => c.status === 'draft'], ['قيد المراجعة', (c) => c.status === 'review'], ['المنشورة', (c) => c.status === 'published'], ['تحتاج تعديلاً', (c) => c.status === 'rejected'], ['موقوفة/مؤرشفة', (c) => ['suspended', 'archived'].includes(c.status)]];
  const cols = [['الدورة', (c) => h('a', { href: '#/teach/course/' + c.id }, c.title)], ['الحالة', (c) => [stateBadge(COURSE_STATUS, c.status), c.status === 'rejected' && h('small', {}, ' ' + c.rejectReason)]], ['الطلاب', (c) => fmtNum(c.enrolledCount)], ['', (c) => h('div', { class: 'row' }, link('إدارة', '#/teach/course/' + c.id, { kind: 'ghost sm' }), is(...AUTHOR) && btn('نسخ', () => copyCourse(c), { kind: 'ghost sm' }), is(...AUTHOR) && c.status !== 'archived' && btn('أرشفة', async () => { await db.update('courses/' + c.id, { status: 'archived' }); await audit('أرشفة دورة', c.id, c.title); render(); }, { kind: 'ghost sm', confirm: 'أرشفة الدورة؟' }))]];
  return [head('دوراتي التدريبية', is(...AUTHOR) && link('دورة جديدة', '#/teach/new', { ic: 'plus' })), tabs(groups.map(([l, f]) => [l, () => table(cols, courses.filter(f), 'لا دورات.')]))];
}, { roles: R });

const courseFields = (cats, skills, courses, quizzes = []) => ({
  basics: [{ name: 'title', label: 'اسم الدورة', required: true }, { name: 'summary', label: 'وصف قصير', required: true }, { name: 'description', label: 'وصف تفصيلي', type: 'textarea' }, { name: 'categoryId', label: 'المجال', type: 'select', options: [['', '—'], ...asOptions(cats)] }, { name: 'level', label: 'المستوى', type: 'select', options: LEVELS }, { name: 'language', label: 'اللغة', type: 'select', options: [['ar', 'العربية'], ['en', 'English']] }, { name: 'duration', label: 'المدة بالساعات', type: 'number', min: 0 }, { name: 'mode', label: 'نمط التعلم', type: 'select', options: MODES }, { name: 'cover', label: 'صورة الغلاف', type: 'file', accept: 'image/*' }],
  goals: [{ name: 'objectives', label: 'الأهداف (سطر لكل هدف)', type: 'lines' }, { name: 'requirements', label: 'المتطلبات السابقة', type: 'lines' }, { name: 'skills', label: 'المهارات المستهدفة', type: 'multi', options: asOptions(skills) }, { name: 'faq', label: 'أسئلة شائعة (سؤال | جواب)', type: 'lines' }],
  access: [{ name: 'price', label: 'السعر (٠ = مجاني)', type: 'number', min: 0 }, { name: 'enrollmentRule', label: 'قاعدة التسجيل', type: 'select', options: RULES }, { name: 'prereqCourseId', label: 'الدورة المطلوبة (لقاعدة «بعد إتمام دورة»)', type: 'select', options: [['', '—'], ...asOptions(courses, 'title')] }, { name: 'entryQuiz', label: 'اختبار المستوى (لقاعدة «بعد اختبار»)', type: 'select', options: [['', '—'], ...asOptions(quizzes.filter((q) => q.entry), 'title')] }, { name: 'conditionNote', label: 'شروط الوصول (تظهر للطالب)' }, { name: 'accessDays', label: 'مدة الوصول بالأيام (٠ = مستمر)', type: 'number', min: 0 }],
  cert: [{ name: 'c_lessons', label: 'إكمال الدروس الإلزامية', type: 'checkbox' }, { name: 'c_quizzes', label: 'اجتياز الاختبارات', type: 'checkbox' }, { name: 'c_tasks', label: 'تسليم الواجبات والمشروعات بنجاح', type: 'checkbox' }, { name: 'c_attendance', label: 'حضور الجلسات (٧٥٪)', type: 'checkbox' }, { name: 'certEnabled', label: 'تمنح الدورة شهادة', type: 'checkbox' }, { name: 'certType', label: 'نوع الشهادة', type: 'select', options: Object.entries(CERT_TYPES).filter(([k]) => k !== 'program') }],
});
const flat = (c) => ({ ...c, c_lessons: c.completion?.lessons ?? true, c_quizzes: c.completion?.quizzes, c_tasks: c.completion?.tasks, c_attendance: c.completion?.attendance });
function unflat(v) {
  if (!('c_lessons' in v)) return v;
  const { c_lessons, c_quizzes, c_tasks, c_attendance, ...rest } = v;
  return { ...rest, completion: { lessons: c_lessons, quizzes: c_quizzes, tasks: c_tasks, attendance: c_attendance } };
}

route('teach/new', async () => {
  const [cats, skills, courses] = await Promise.all([categories(), skillsList(), published()]);
  const f = courseFields(cats, skills, courses);
  return [head('دورة جديدة'), h('p', { class: 'muted' }, 'تُحفظ مسودة، ثم تضيف المحتوى خطوة بخطوة.'), h('div', { class: 'mid' }, card(form(f.basics, {}, { uploader: up, submit: 'حفظ المسودة والمتابعة', onSubmit: async (v) => { const id = await saveNewCourse({ ...v, price: 0, enrollmentRule: 'open', accessDays: 0, objectives: [], requirements: [], skills: [], completion: { lessons: true }, certEnabled: false, certType: 'completion' }); go('teach/course/' + id); } })))];
}, { roles: AUTHOR, inner: true });

/* ---------- إدارة دورة واحدة ---------- */
route('teach/course/:id', async ({ id, query }) => {
  const c = await db.tryGet('courses/' + id);
  if (!c || !(c.ownerId === uid() || c.staffIds?.includes(uid()) || is('admin'))) return empty('هذه الدورة ليست ضمن صلاحياتك.', null, 'lock');
  const owner = c.ownerId === uid() || is('admin');
  const can = (p) => owner || c.perms?.[uid()]?.includes(p);
  const [cats, skills, courses, quizzes, settings] = await Promise.all([categories(), skillsList(), published(), sub(c, 'quizzes'), db.tryGet('settings/global')]);
  const f = courseFields(cats, skills, courses.filter((x) => x.id !== id), quizzes);
  const logVersion = (note) => db.add(`courses/${id}/versions`, { by: myName(), note, at: db.now() }).catch(() => {});
  const saveCourse = async (v, note) => { await db.update('courses/' + id, { ...unflat(v), updatedAt: db.now() }); Object.assign(c, unflat(v)); await logVersion(note); };
  const step = (fields, note) => () => (can('edit') ? card(form(fields, flat(c), { uploader: up, onSubmit: (v) => saveCourse(v, note) })) : empty('ليست لديك صلاحية تعديل بيانات الدورة.'));

  const setStatus = async (status) => { await db.update('courses/' + id, { status, updatedAt: db.now() }); await audit('حالة دورة: ' + status, id, c.title); render(); };
  const publishStep = async () => {
    const lessons = await sub(c, 'lessons');
    const checks = [{ label: 'اسم ووصف', done: !!(c.title && c.summary) }, { label: 'درس منشور واحد على الأقل', done: lessons.some((l) => l.status === 'published') }, { label: 'أهداف', done: c.objectives?.length > 0 }, { label: 'اختبار مستوى محدد (إن كانت القاعدة تتطلبه)', done: c.enrollmentRule !== 'test' || !!c.entryQuiz }, { label: 'دورة سابقة محددة (إن لزم)', done: c.enrollmentRule !== 'prereq' || !!c.prereqCourseId }];
    const ok = checks.every((x) => x.done);
    const review = settings?.requireReview !== false && !is('admin');
    return card(h('h3', {}, 'المراجعة والنشر'), h('p', {}, 'الحالة: ', stateBadge(COURSE_STATUS, c.status)), c.rejectReason && c.status === 'rejected' && h('div', { class: 'note warn' }, c.rejectReason), checklist(checks),
      owner && h('div', { class: 'row' }, link('معاينة', '#/course/' + id, { kind: 'ghost' }), ['draft', 'rejected'].includes(c.status) && ok && btn(review ? 'إرسال للمراجعة' : 'نشر', async () => { await setStatus(review ? 'review' : 'published'); }, { ok: review ? 'أُرسلت للمراجعة' : 'نُشرت' }), ['published', 'review', 'archived'].includes(c.status) && btn('إرجاع إلى مسودة', () => setStatus('draft'), { kind: 'ghost', confirm: 'ستختفي الدورة من الكتالوج. متابعة؟' })));
  };

  /* الدروس */
  const lessonsStep = async () => {
    const lessons = (await sub(c, 'lessons')).sort((a, b) => a.order - b.order);
    const syncOutline = async (rows) => {
      const outline = rows.filter((l) => l.status === 'published').map((l) => ({ id: l.id, title: l.title, unit: l.unit, required: l.required }));
      await db.update('courses/' + id, { outline, updatedAt: db.now() }); c.outline = outline;
    };
    const box = h('div');
    const reorder = async (from, to) => {
      if (to < 0 || to >= lessons.length) return;
      lessons.splice(to, 0, ...lessons.splice(from, 1));
      lessons.forEach((l, i) => (l.order = i));
      await db.batch(lessons.map((l) => ['update', `courses/${id}/lessons/${l.id}`, { order: l.order }]));
      await syncOutline(lessons); draw();
    };
    const edit = (l) => { const m = modal(l ? 'تعديل الدرس' : 'درس جديد', form([
      { name: 'title', label: 'عنوان الدرس', required: true }, { name: 'unit', label: 'الوحدة', required: true, value: lessons.at(-1)?.unit || 'الوحدة ١' }, { name: 'text', label: 'نص الدرس', type: 'textarea', rows: 8 },
      { name: 'video', label: 'فيديو مرفوع (حتى ١٠٠ ميجابايت)', type: 'file', accept: 'video/*,audio/*' }, { name: 'videoUrl', label: 'أو رابط YouTube / Vimeo', type: 'url' }, { name: 'files', label: 'ملفات ومراجع', type: 'files' },
      { name: 'activities', label: 'أسئلة تفاعلية (سؤال | جواب)', type: 'lines' }, { name: 'prereq', label: 'يتطلب إكمال', type: 'select', options: [['', 'لا شيء'], ...asOptions(lessons.filter((x) => x.id !== l?.id), 'title')] },
      { name: 'required', label: 'درس إلزامي', type: 'checkbox', value: true }, { name: 'status', label: 'الحالة', type: 'select', options: [['published', 'منشور'], ['draft', 'مسودة']] },
    ], l || {}, { uploader: up, onSubmit: async (v) => {
      const lid = l?.id || db.newId(`courses/${id}/lessons`);
      const data = { ...v, order: l?.order ?? lessons.length, version: (l?.version || 0) + 1, updatedAt: db.now() };
      await db.set(`courses/${id}/lessons/${lid}`, data);
      if (l) Object.assign(l, data); else lessons.push({ id: lid, ...data });
      await syncOutline(lessons); await logVersion(`${l ? 'تعديل' : 'إضافة'} درس: ${v.title}`); m.close(); draw();
    } }), { wide: true }); };
    let drag = null;
    const draw = () => clear(box, lessons.length ? h('div', { class: 'list' }, lessons.map((l, i) => h('div', { class: 'item', draggable: 'true', ondragstart: () => (drag = i), ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); if (drag != null) reorder(drag, i); drag = null; } },
      icon('list'), h('span', { class: 'grow' }, l.title, h('br'), h('small', { class: 'muted' }, `${l.unit} · إصدار ${fmtNum(l.version)}`)), badge(l.status === 'published' ? 'منشور' : 'مسودة', l.status === 'published' ? 'ok' : ''),
      btn('', () => reorder(i, i - 1), { kind: 'ghost icon', ic: 'arrow-up', title: 'أعلى' }), btn('', () => reorder(i, i + 1), { kind: 'ghost icon', ic: 'arrow-down', title: 'أسفل' }), btn('تعديل', () => edit(l), { kind: 'ghost sm' }),
      btn('', async () => { await db.del(`courses/${id}/lessons/${l.id}`); lessons.splice(lessons.indexOf(l), 1); await syncOutline(lessons); draw(); }, { kind: 'ghost icon', ic: 'trash', title: 'حذف', confirm: 'حذف الدرس؟ تبقى سجلات تقدم الطلاب.' })))) : empty('لا دروس بعد.'));
    draw();
    return can('edit') ? [btn('درس جديد', () => edit(), { ic: 'plus' }), h('p', { class: 'muted' }, 'اسحب لإعادة الترتيب أو استخدم الأسهم.'), box] : empty('ليست لديك صلاحية تعديل المحتوى.');
  };

  /* الاختبارات */
  const quizEditor = async (q) => {
    const key = q ? await db.tryGet(`courses/${id}/keys/${q.id}`) : null;
    const lessons = await sub(c, 'lessons');
    const qs = q ? q.questions.map((x) => ({ ...x, answer: key?.raw?.[x.id] || '', explain: key?.explain?.[x.id] || '' })) : [];
    const box = h('div');
    const drawQs = () => clear(box, qs.map((x, i) => h('fieldset', { class: 'card' }, h('legend', {}, `سؤال ${fmtNum(i + 1)} — ${QTYPES.find((t) => t[0] === x.type)[1]}`),
      h('label', {}, 'نص السؤال', h('textarea', { rows: 2, value: x.text, oninput: (e) => (x.text = e.target.value) })),
      ['mcq', 'image', 'order', 'match'].includes(x.type) && h('label', {}, x.type === 'order' ? 'العناصر بالترتيب الصحيح (سطر لكل عنصر)' : x.type === 'match' ? 'أزواج المطابقة (سطر: العنصر = مقابله)' : 'الخيارات (سطر لكل خيار، وضع * قبل الصحيح)', h('textarea', { rows: 4, value: x.answer, oninput: (e) => (x.answer = e.target.value) })),
      x.type === 'tf' && h('label', {}, 'الإجابة الصحيحة', h('select', { value: (x.answer ||= 'صح'), onchange: (e) => (x.answer = e.target.value) }, h('option', {}, 'صح'), h('option', {}, 'خطأ'))),
      x.type === 'short' && h('label', {}, 'الإجابة المقبولة (كلمة أو عبارة قصيرة)', h('input', { value: x.answer, oninput: (e) => (x.answer = e.target.value) })),
      !AUTO.includes(x.type) && h('label', {}, 'نموذج الإجابة ومعايير التقييم (للمصحح فقط)', h('textarea', { rows: 3, value: x.answer, oninput: (e) => (x.answer = e.target.value) })),
      x.type === 'image' && h('label', {}, 'صورة السؤال', h('input', { type: 'file', accept: 'image/*', onchange: async (e) => { try { x.image = await up(e.target.files[0]); toast('رُفعت الصورة'); } catch (er) { toast(er.userMessage || 'فشل الرفع', 'err'); } } }), x.image && ext('الصورة الحالية', x.image.url)),
      h('label', {}, 'شرح يظهر مع التصحيح', h('input', { value: x.explain, oninput: (e) => (x.explain = e.target.value) })),
      h('button', { type: 'button', class: 'btn ghost sm', onclick: () => { qs.splice(i, 1); drawQs(); } }, 'حذف السؤال'))));
    drawQs();
    const type = h('select', { 'aria-label': 'نوع السؤال', style: 'width:auto' }, QTYPES.map(([v, l]) => h('option', { value: v }, l)));
    const m = modal(q ? 'تعديل الاختبار' : 'اختبار جديد', [box, h('div', { class: 'row' }, type, h('button', { type: 'button', class: 'btn ghost', onclick: () => { qs.push({ id: 'q' + randomId(6), type: type.value, text: '', answer: '', explain: '' }); drawQs(); } }, 'أضف سؤالاً')), h('hr'),
      form([{ name: 'title', label: 'عنوان الاختبار', required: true }, { name: 'lessonId', label: 'مرتبط بدرس', type: 'select', options: [['', 'على مستوى الدورة'], ...asOptions(lessons, 'title')] }, { name: 'passPct', label: 'درجة النجاح ٪', type: 'number', value: 60, min: 0, max: 100 }, { name: 'timeLimit', label: 'الوقت بالدقائق (٠ بلا)', type: 'number' }, { name: 'maxAttempts', label: 'عدد المحاولات (٠ بلا حد)', type: 'number', value: 3 }, { name: 'opensAt', label: 'يفتح في', type: 'datetime-local' }, { name: 'closesAt', label: 'يغلق في', type: 'datetime-local' }, { name: 'shuffle', label: 'ترتيب عشوائي للأسئلة', type: 'checkbox' }, { name: 'showAnswers', label: 'إظهار الإجابات الصحيحة بعد التسليم', type: 'checkbox' }, { name: 'entry', label: 'اختبار تحديد مستوى (قبل التسجيل)', type: 'checkbox' }, { name: 'skills', label: 'المهارات المقاسة', type: 'multi', options: asOptions(skills) }], q || {}, { submit: 'حفظ الاختبار', onSubmit: async (v) => {
        if (!qs.length) throw new UserError('أضف سؤالاً واحداً على الأقل.');
        const keyMap = {}, explain = {}, raw = {};
        const questions = qs.map((x, i) => {
          if (!x.text.trim()) throw new UserError(`السؤال ${i + 1} بلا نص.`);
          const lines = x.answer.split('\n').map((s) => s.trim()).filter(Boolean);
          const out = { id: x.id, type: x.type, text: x.text.trim(), ...(x.image ? { image: x.image } : {}) };
          if (x.type === 'mcq' || x.type === 'image') { const right = lines.find((l) => l.startsWith('*')); if (lines.length < 2 || !right) throw new UserError(`السؤال ${i + 1}: خياران على الأقل وعلامة * للصحيح.`); out.options = lines.map((l) => l.replace(/^\*\s*/, '')); keyMap[x.id] = right.replace(/^\*\s*/, ''); }
          else if (x.type === 'order') { if (lines.length < 2) throw new UserError(`السؤال ${i + 1}: عنصران على الأقل.`); out.options = [...lines].sort(); keyMap[x.id] = canon('order', lines); }
          else if (x.type === 'match') { const pairs = lines.map((l) => l.split('=').map((s) => s.trim())); if (pairs.length < 2 || pairs.some((p) => !p[0] || !p[1])) throw new UserError(`السؤال ${i + 1}: اكتب «العنصر = مقابله» (زوجان على الأقل).`); out.options = pairs.map((p) => p[0]); out.rights = pairs.map((p) => p[1]).sort(); keyMap[x.id] = canon('match', pairs.map((p) => p[1])); }
          else if (x.type === 'tf' || x.type === 'short') { if (!x.answer.trim()) throw new UserError(`السؤال ${i + 1} بلا إجابة صحيحة.`); keyMap[x.id] = canon(x.type, x.answer.trim()); }
          if (x.explain) explain[x.id] = x.explain;
          raw[x.id] = x.answer;
          return out;
        });
        const qid = q?.id || db.newId(`courses/${id}/quizzes`);
        await db.batch([['set', `courses/${id}/quizzes/${qid}`, { ...v, questions, autoCount: Object.keys(keyMap).length, updatedAt: db.now() }], ['set', `courses/${id}/keys/${qid}`, { key: keyMap, explain, raw }]]);
        await logVersion('حفظ اختبار: ' + v.title); m.close(); render();
      } })], { wide: true });
  };
  const quizzesStep = () => (can('edit') ? [btn('اختبار جديد', () => quizEditor(), { ic: 'plus' }), table([['الاختبار', (q) => q.title], ['الأسئلة', (q) => fmtNum(q.questions.length)], ['النجاح', (q) => q.passPct + '٪'], ['', (q) => h('div', { class: 'row' }, btn('تعديل', () => quizEditor(q), { kind: 'ghost sm' }), btn('حذف', async () => { await db.del(`courses/${id}/quizzes/${q.id}`); await db.del(`courses/${id}/keys/${q.id}`); render(); }, { kind: 'ghost sm', confirm: 'حذف الاختبار؟' }))]], quizzes, 'لا اختبارات.')] : empty('ليست لديك صلاحية.'));

  /* الواجبات والمشروعات */
  const tasksStep = async () => {
    const [tasks, lessons] = await Promise.all([sub(c, 'tasks'), sub(c, 'lessons')]);
    const edit = (t) => { const m = modal(t ? 'تعديل' : 'واجب أو مشروع جديد', form([{ name: 'kind', label: 'النوع', type: 'select', options: [['assignment', 'واجب'], ['project', 'مشروع']] }, { name: 'title', label: 'العنوان', required: true }, { name: 'lessonId', label: 'مرتبط بدرس', type: 'select', options: [['', 'على مستوى الدورة'], ...asOptions(lessons, 'title')] }, { name: 'description', label: 'الوصف', type: 'textarea', required: true }, { name: 'goal', label: 'الهدف' }, { name: 'requirements', label: 'المتطلبات', type: 'lines' }, { name: 'stages', label: 'مراحل التنفيذ', type: 'lines' }, { name: 'outputs', label: 'المخرجات', type: 'lines' }, { name: 'criteria', label: 'معايير التقييم', type: 'lines' }, { name: 'skills', label: 'المهارات', type: 'multi', options: asOptions(skills) }, { name: 'dueAt', label: 'موعد التسليم', type: 'datetime-local' }, { name: 'maxScore', label: 'الدرجة العظمى', type: 'number', value: 100 }, { name: 'group', label: 'عمل جماعي', type: 'checkbox' }, { name: 'allowResubmit', label: 'يسمح بإعادة التسليم قبل التقييم', type: 'checkbox' }], t || {}, { onSubmit: async (v) => { t ? await db.update(`courses/${id}/tasks/${t.id}`, v) : await db.add(`courses/${id}/tasks`, { ...v, createdAt: db.now() }); await db.update('courses/' + id, { hasProjects: v.kind === 'project' || tasks.some((x) => x.kind === 'project') }); await logVersion('حفظ مهمة: ' + v.title); m.close(); render(); } }), { wide: true }); };
    const teamsFor = async (t) => {
      const [teams, enr] = await Promise.all([db.list('teams', { where: [['courseId', '==', id]] }), db.list('enrollments', { where: [['courseId', '==', id]] })]);
      const mine = teams.filter((x) => x.taskId === t.id);
      const free = enr.filter((e) => e.status === 'active' && !mine.some((x) => x.members.includes(e.uid)));
      const m = modal('فرق: ' + t.title, [mine.map((x) => h('div', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, x.name), ' — ', Object.values(x.memberNames).join('، '), h('br'), h('small', {}, `المساهمات: ${(x.logs || []).map((l) => l.by).join('، ') || 'لا شيء بعد'}`)), btn('حذف', async () => { await db.del('teams/' + x.id); m.close(); }, { kind: 'ghost sm', confirm: 'حذف الفريق؟' }))),
        h('h3', {}, 'فريق جديد'), form([{ name: 'name', label: 'اسم الفريق', required: true }, { name: 'members', label: 'الأعضاء', type: 'multi', options: free.map((e) => [e.uid, e.userName]) }], {}, { onSubmit: async (v) => { if (!v.members.length) throw new UserError('اختر عضواً على الأقل.'); await db.add('teams', { courseId: id, taskId: t.id, name: v.name, members: v.members, memberNames: Object.fromEntries(v.members.map((u) => [u, free.find((e) => e.uid === u).userName])), todos: [], logs: [] }); await Promise.all(v.members.map((u) => notify(u, `أضفت إلى فريق ${v.name}`, `task/${id}/${t.id}`))); m.close(); } })], { wide: true });
    };
    const peers = async (t) => {
      const subs = (await db.list('submissions', { where: [['courseId', '==', id]] })).filter((s) => s.taskId === t.id && s.state !== 'in_progress' && s.state !== 'cancelled');
      if (subs.length < 2) throw new UserError('تحتاج تسليمين على الأقل.');
      const order = subs.sort(() => Math.random() - 0.5);
      await db.batch(order.map((s, i) => { const r = order[(i + 1) % order.length]; return ['set', `peerAssign/${t.id}_${r.uid}_${s.uid}`, { courseId: id, taskId: t.id, reviewer: r.uid, reviewee: s.uid, work: { text: s.text || '', files: s.files || [] } }]; }));
      await Promise.all(order.map((s) => notify(s.uid, `لديك مراجعة أقران: ${t.title}`, `task/${id}/${t.id}`)));
      toast('وُزّعت الأعمال بإخفاء هوية المراجِع');
    };
    const reviewsOf = async (t) => {
      const rows = (await db.list('peerReviews', { where: [['courseId', '==', id]] })).filter((r) => r.taskId === t.id);
      modal('مراجعات الأقران', table([['التقييم', (r) => r.rating], ['الإيجابيات', (r) => r.good], ['التحسين', (r) => r.improve], ['', (r) => btn('حذف المسيء', async () => { await db.del('peerReviews/' + r.id); toast('حُذفت'); }, { kind: 'ghost sm', confirm: 'حذف المراجعة؟' })]], rows, 'لا مراجعات بعد.'), { wide: true });
    };
    return can('edit') ? [btn('جديد', () => edit(), { ic: 'plus' }), table([['العنوان', (t) => t.title], ['النوع', (t) => (t.kind === 'project' ? 'مشروع' : 'واجب') + (t.group ? ' جماعي' : '')], ['الموعد', (t) => (t.dueAt ? fmtDate(t.dueAt, true) : '—')], ['', (t) => h('div', { class: 'row' }, btn('تعديل', () => edit(t), { kind: 'ghost sm' }), t.group && btn('الفرق', () => teamsFor(t), { kind: 'ghost sm' }), !t.group && btn('توزيع مراجعة أقران', () => peers(t), { kind: 'ghost sm' }), !t.group && btn('المراجعات', () => reviewsOf(t), { kind: 'ghost sm' }), btn('حذف', async () => { await db.del(`courses/${id}/tasks/${t.id}`); render(); }, { kind: 'ghost sm', confirm: 'حذف؟' }))]], tasks, 'لا واجبات.')] : empty('ليست لديك صلاحية.');
  };

  const teamStep = async () => {
    const list = () => (c.staffIds || []).map((s) => h('div', { class: 'item' }, h('span', { class: 'grow' }, c.staffNames?.[s] || s), badge((c.perms?.[s] || []).includes('edit') ? 'يعدّل المحتوى' : 'متابعة'), (c.perms?.[s] || []).includes('grade') && badge('يعتمد الدرجات'), btn('إزالة', async () => { await db.update('courses/' + id, { staffIds: db.without(s), [`perms.${s}`]: [] }); await audit('إزالة مساعد', id, s); render(); }, { kind: 'ghost sm', confirm: 'إزالة المساعد؟' })));
    return owner ? [card(h('p', { class: 'muted' }, 'يجب أن يكون دور الحساب «مساعد تعليمي» أو «مدرب». اطلب من المساعد معرّفه الدائم.'), form([{ name: 'pid', label: 'المعرّف الدائم للمساعد', required: true }, { name: 'perms', label: 'صلاحيات إضافية', type: 'multi', options: [['edit', 'تعديل المحتوى'], ['grade', 'اعتماد الدرجات النهائية']] }], {}, { submit: 'إضافة', onSubmit: async (v) => { const p = await db.tryGet('publicProfiles/' + v.pid); if (!p) throw new UserError('لم أجد هذا المعرّف.'); await db.update('courses/' + id, { staffIds: db.union(p.uid), [`perms.${p.uid}`]: v.perms, [`staffNames.${p.uid}`]: p.name }); await audit('إضافة مساعد', id, p.name); await notify(p.uid, `أضفت مساعداً في ${c.title}`, 'teach'); render(); } })), h('div', { class: 'list' }, list())] : empty('يديرها مالك الدورة.');
  };
  const historyStep = async () => { const rows = await db.list(`courses/${id}/versions`, { sort: 'at', desc: true }); return table([['الوقت', (r) => fmtDate(r.at, true)], ['بواسطة', (r) => r.by], ['التغيير', (r) => r.note]], rows, 'لا تحديثات بعد.'); };

  return [head(c.title, stateBadge(COURSE_STATUS, c.status), link('معاينة', '#/course/' + id, { kind: 'ghost', ic: 'eye' }), link('الجلسات', '#/teach/sessions', { kind: 'ghost' })),
    tabs([['١. الأساسية', step(f.basics, 'تعديل البيانات')], ['٢. الأهداف والمتطلبات', step(f.goals, 'تعديل الأهداف')], ['٣. الدروس', lessonsStep], ['٤. الاختبارات', quizzesStep], ['٥. الواجبات والمشروعات', tasksStep], ['٦. الإكمال والشهادة', step(f.cert, 'تعديل شروط الإكمال')], ['٧. السعر والوصول', step(f.access, 'تعديل الوصول')], ['٨. المراجعة والنشر', publishStep], ['الفريق', teamStep], ['سجل التحديثات', historyStep]], Number(query.tab || 0))];
}, { roles: R, inner: true });

/* ---------- التصحيح ---------- */
route('teach/grading', async () => {
  const courses = await myCourses();
  const byId = Object.fromEntries(courses.map((c) => [c.id, c]));
  const [subs, attempts, objs, reqs] = await Promise.all(['submissions', 'attempts', 'objections', 'certRequests'].map((n) => byCourse(n, courses)));
  const canFinal = (cid) => byId[cid].ownerId === uid() || is('admin') || byId[cid].perms?.[uid()]?.includes('grade');

  const gradeSub = async (s) => {
    const t = await db.tryGet(`courses/${s.courseId}/tasks/${s.taskId}`);
    const final = canFinal(s.courseId);
    const m = modal(`${s.taskTitle} — ${s.userName}`, [h('p', { class: 'pre' }, s.text), h('div', { class: 'row' }, (s.files || []).map((f) => ext(f.name, f.url, 'attachment'))), t?.criteria?.length ? [h('b', {}, 'معايير التقييم'), h('ul', {}, t.criteria.map((x) => h('li', {}, x)))] : null,
      form([{ name: 'state', label: 'القرار', type: 'select', options: [['under_review', 'حفظ كمسودة (قيد المراجعة)'], ['needs_changes', 'يحتاج تعديلاً'], ...(final ? [['graded', 'تقييم الدرجة'], ['approved', 'اعتماد نهائي'], ['cancelled', 'إلغاء']] : [])] }, final && { name: 'score', label: `الدرجة من ${t?.maxScore || 100}`, type: 'number', min: 0, max: t?.maxScore || 100 }, { name: 'feedback', label: 'الملاحظات', type: 'textarea' }], { ...s, state: ['under_review', 'graded', 'approved'].includes(s.state) ? s.state : 'under_review' }, { onSubmit: async (v) => {
        if (v.state === 'approved' && s.state !== 'graded') { await db.update('submissions/' + s.id, { state: 'graded', score: v.score, feedback: v.feedback, history: [...(s.history || []), { at: db.now(), by: myName(), to: 'graded' }] }); s.state = 'graded'; s.history = [...(s.history || []), { at: db.now(), by: myName(), to: 'graded' }]; }
        await db.update('submissions/' + s.id, { state: v.state, ...(final ? { score: v.score } : {}), feedback: v.feedback, updatedAt: db.now(), history: [...(s.history || []), { at: db.now(), by: myName(), to: v.state }].slice(-30) });
        if (final) await audit('تقييم عمل', s.id, `${v.state} ${v.score}`);
        await Promise.all(s.members.map((u) => notify(u, `تحديث على «${s.taskTitle}»: ${SUB_STATES[v.state][0]}`, `task/${s.courseId}/${s.taskId}`)));
        m.close(); render();
      } })], { wide: true });
  };
  const gradeAtt = async (a) => {
    const [quiz, key] = await Promise.all([db.get(`courses/${a.courseId}/quizzes/${a.quizId}`), db.tryGet(`courses/${a.courseId}/keys/${a.quizId}`)]);
    const m = modal(`${a.quizTitle} — ${a.userName}`, [quiz.questions.filter((q) => !AUTO.includes(q.type)).map((q) => card(h('b', {}, q.text), h('p', { class: 'pre' }, a.manual?.[q.id]?.text || '—'), (a.manual?.[q.id]?.files || []).map((f) => ext(f.name, f.url, 'attachment')), key?.raw?.[q.id] && h('div', { class: 'note pre' }, 'نموذج الإجابة: ', key.raw[q.id]))),
      h('p', {}, `الآلي: ${a.correct ?? '—'} من ${a.autoTotal}`),
      form([{ name: 'manualScore', label: `درجة الأسئلة اليدوية (من ${a.manualTotal}، وتقبل الكسور)`, type: 'number', min: 0, max: a.manualTotal }, a.correct == null && a.autoTotal && { name: 'correct', label: `الإجابات الآلية الصحيحة (من ${a.autoTotal})`, type: 'number' }, { name: 'feedback', label: 'ملاحظات', type: 'textarea' }, { name: 'note', label: 'سبب التعديل (يُسجَّل)', required: a.status === 'graded' }], a, { submit: 'اعتماد الدرجة', onSubmit: async (v) => {
        const { note, ...rest } = v;
        await db.update('attempts/' + a.id, { ...rest, status: 'graded', history: [...(a.history || []), { at: db.now(), by: myName(), note: note || 'تصحيح', score: v.manualScore }] });
        await audit('تعديل درجة اختبار', a.id, `${a.manualScore ?? '—'} → ${v.manualScore} ${note}`);
        await notify(a.uid, `صُحح اختبارك: ${a.quizTitle}`, 'attempt/' + a.id); m.close(); render();
      } })], { wide: true });
  };
  const decide = (o) => { const m = modal('قرار الاعتراض', [h('p', {}, h('b', {}, o.question)), h('p', { class: 'pre' }, o.reason), (o.files || []).map((f) => ext(f.name, f.url, 'attachment')), h('p', {}, h('a', { href: '#/attempt/' + o.attemptId }, 'فتح المحاولة')), form([{ name: 'status', label: 'القرار', type: 'select', options: [['accepted', 'قبول'], ['rejected', 'رفض']] }, { name: 'decision', label: 'السبب', type: 'textarea', required: true }], {}, { onSubmit: async (v) => { await db.update('objections/' + o.id, { ...v, decidedBy: myName(), decidedAt: db.now() }); await audit('قرار اعتراض', o.id, v.status); await notify(o.uid, 'صدر قرار اعتراضك', 'attempt/' + o.attemptId); m.close(); render(); } })]); };

  const issue = async (r) => {
    const course = byId[r.courseId];
    const [check, skills] = await Promise.all([completionCheck(course, r.uid, true), skillsList()]);
    const code = randomId(10).toUpperCase();
    const m = modal('إصدار شهادة — ' + r.userName, [checklist(check.items), !check.complete && h('div', { class: 'note warn' }, 'لم تكتمل الشروط بحسب السجلات.'),
      h('div', { class: 'row end' }, btn('رفض الطلب', async () => { await db.update('certRequests/' + r.id, { status: 'rejected' }); await notify(r.uid, 'لم يُقبل طلب الشهادة', 'learn/' + r.courseId); m.close(); render(); }, { kind: 'ghost' }),
        btn('إصدار الشهادة', async () => {
          await db.batch([
            ['set', 'certificates/' + code, { uid: r.uid, courseId: r.courseId, programId: '', title: course.title, type: course.certType || 'completion', status: 'valid', publicName: r.userName, public: false, skills: (course.skills || []).map((s) => skills.find((x) => x.id === s)?.name || s), issuedAt: db.now(), issuedBy: uid() }],
            ['set', `certificates/${code}/private/holder`, { name: r.userName, uid: r.uid }],
            ['update', 'certRequests/' + r.id, { status: 'issued', code }],
          ]);
          await audit('إصدار شهادة', code, `${r.userName} — ${course.title}`); await notify(r.uid, `صدرت شهادتك: ${course.title}`, 'cert/' + code); m.close(); render();
        }, { ok: 'صدرت الشهادة' }))]);
  };
  const pendingSubs = subs.filter((s) => ['submitted', 'resubmitted', 'under_review'].includes(s.state));
  const course = (x) => byId[x.courseId]?.title;
  return [head('التصحيح والاعتماد'), tabs([
    [`الأعمال (${fmtNum(pendingSubs.length)})`, () => [table([['الطالب', (s) => s.userName], ['العمل', (s) => s.taskTitle], ['الدورة', course], ['الحالة', (s) => stateBadge(SUB_STATES, s.state)], ['', (s) => btn('فتح', () => gradeSub(s), { kind: 'sm' })]], pendingSubs, 'لا أعمال تنتظر.'), h('h3', {}, 'المقيَّمة'), table([['الطالب', (s) => s.userName], ['العمل', (s) => s.taskTitle], ['الدرجة', (s) => s.score], ['الحالة', (s) => stateBadge(SUB_STATES, s.state)], ['', (s) => btn('مراجعة', () => gradeSub(s), { kind: 'ghost sm' })]], subs.filter((s) => ['graded', 'approved', 'needs_changes'].includes(s.state)))]],
    [`الاختبارات (${fmtNum(attempts.filter((a) => a.status === 'submitted').length)})`, () => table([['الطالب', (a) => a.userName], ['الاختبار', (a) => a.quizTitle], ['الدورة', course], ['النتيجة', (a) => (attemptPct(a) == null ? badge('بانتظار', 'warn') : fmtNum(attemptPct(a)) + '٪')], ['', (a) => canFinal(a.courseId) && btn('تصحيح', () => gradeAtt(a), { kind: 'ghost sm' })]], attempts.filter((a) => a.status !== 'progress').sort((a, b) => (a.status === 'submitted' ? -1 : 1)), 'لا محاولات.')],
    [`الاعتراضات (${fmtNum(objs.filter((o) => o.status === 'open').length)})`, () => table([['الطالب', (o) => o.userName], ['السؤال', (o) => o.question], ['الحالة', (o) => badge(o.status === 'open' ? 'مفتوح' : o.status === 'accepted' ? 'مقبول' : 'مرفوض')], ['', (o) => o.status === 'open' && canFinal(o.courseId) && btn('قرار', () => decide(o), { kind: 'sm' })]], objs, 'لا اعتراضات.')],
    [`الشهادات (${fmtNum(reqs.filter((r) => r.status === 'pending').length)})`, () => table([['الطالب', (r) => r.userName], ['الدورة', (r) => r.courseTitle], ['الحالة', (r) => badge(r.status === 'pending' ? 'بانتظار' : r.status === 'issued' ? 'صدرت' : 'مرفوضة')], ['', (r) => r.status === 'pending' && canFinal(r.courseId) && btn('مراجعة', () => issue(r), { kind: 'sm' })]], reqs, 'لا طلبات شهادات.')],
  ])];
}, { roles: R });

/* ---------- الطلاب ---------- */
route('teach/students', async () => {
  const courses = await myCourses();
  if (!courses.length) return [head('الطلاب'), empty('لا دورات بعد.')];
  const box = h('div');
  const sel = h('select', { 'aria-label': 'الدورة' }, courses.map((c) => h('option', { value: c.id }, c.title)));
  const skills = await skillsList();
  const verifySkill = (e, c) => { const m = modal('توثيق مهارة — ' + e.userName, form([{ name: 'skillId', label: 'المهارة', type: 'select', options: asOptions(skills) }, { name: 'level', label: 'المستوى', type: 'select', options: SKILL_LEVELS.slice(1).map((l, i) => [i + 1, l]) }, { name: 'evidence', label: 'الدليل (اختبار، مشروع، أداء)', type: 'lines', required: true }, { name: 'confidence', label: 'مستوى الثقة', type: 'select', options: [['medium', 'متوسط'], ['high', 'عالٍ'], ['low', 'منخفض']] }], {}, { onSubmit: async (v) => {
    const sk = skills.find((s) => s.id === v.skillId); if (!sk) throw new UserError('أضف مهارات من لوحة الإدارة أولاً.');
    if (Number(v.level) >= 4 && !v.evidence.length) throw new UserError('المتقدم يحتاج دليلاً عملياً.');
    const path = `userSkills/${e.uid}_${sk.id}`; const old = await db.tryGet(path);
    await db.set(path, { uid: e.uid, skillId: sk.id, skillName: sk.name, level: Number(v.level), source: 'verified', evidence: v.evidence, confidence: v.confidence, public: old?.public || false, courseId: c.id, by: myName(), at: db.now(), history: [...(old?.history || []), { at: db.now(), level: Number(v.level), source: 'verified' }] });
    await audit('توثيق مهارة', e.uid, `${sk.name}: ${v.level}`); await notify(e.uid, `وُثّقت مهارتك: ${sk.name}`, 'app/skills'); m.close();
  } })); };
  const notes = async (e, c) => { const n = await db.tryGet(`courses/${c.id}/studentNotes/${e.uid}`); const m = modal('ملاحظات خاصة — ' + e.userName, form([{ name: 'text', label: 'يراها فريق الدورة فقط', type: 'textarea' }], n || {}, { onSubmit: async (v) => { await db.set(`courses/${c.id}/studentNotes/${e.uid}`, v); m.close(); } })); };
  const draw = async () => {
    const c = courses.find((x) => x.id === sel.value);
    const [enr, prog, ats, subs] = await Promise.all(['enrollments', 'progress', 'attempts', 'submissions'].map((n) => db.list(n, { where: [['courseId', '==', c.id]] })));
    const info = enr.map((e) => {
      const p = prog.find((x) => x.uid === e.uid);
      const scores = ats.filter((a) => a.uid === e.uid).map(attemptPct).filter((x) => x != null);
      const late = subs.filter((s) => s.members.includes(e.uid) && s.state === 'needs_changes').length;
      const last = Math.max(0, ...Object.values(p?.lessons || {}).map((l) => l.at || 0));
      const pct = lessonPct(c, p), avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      const tag = e.status !== 'active' ? ENROLL_STATUS[e.status] : avg >= 85 && pct >= 50 ? 'متميز' : last && Date.now() - last > 14 * 864e5 ? 'متعثر' : !last ? 'لم يبدأ' : 'نشط';
      return { e, pct, avg, last, tag, late };
    });
    const setStatus = async (e, status) => { await db.update('enrollments/' + e.id, { status }); await audit('حالة تسجيل', e.id, status); await notify(e.uid, `تسجيلك في ${c.title}: ${ENROLL_STATUS[status]}`, 'course/' + c.id); if (status === 'active' && e.status === 'pending') await db.update('courses/' + c.id, { enrolledCount: db.inc(1) }).catch(() => {}); draw(); };
    const cols = [['الطالب', (x) => x.e.userName], ['الحالة', (x) => badge(x.tag, x.tag === 'متعثر' ? 'warn' : x.tag === 'متميز' ? 'ok' : '')], ['التقدم', (x) => fmtNum(x.pct) + '٪'], ['المتوسط', (x) => (x.avg == null ? '—' : fmtNum(x.avg) + '٪')], ['آخر نشاط', (x) => (x.last ? fmtDate(x.last) : '—')], ['', (x) => h('div', { class: 'row' },
      x.e.status === 'pending' ? [btn('قبول', () => setStatus(x.e, 'active'), { kind: 'sm' }), btn('رفض', () => setStatus(x.e, 'withdrawn'), { kind: 'ghost sm' })] : [btn('توثيق مهارة', () => verifySkill(x.e, c), { kind: 'ghost sm' }), btn('ملاحظات', () => notes(x.e, c), { kind: 'ghost sm' }), link('مراسلة', `#/messages?to=${x.e.uid}&name=${encodeURIComponent(x.e.userName)}`, { kind: 'ghost sm' })])]];
    clear(box, h('div', { class: 'row' }, btn('تصدير CSV', () => download('students.csv', toCsv([['الطالب', (x) => x.e.userName], ['الحالة', (x) => x.tag], ['التقدم', (x) => x.pct], ['المتوسط', (x) => x.avg ?? '']], info), 'text/csv'), { kind: 'ghost', ic: 'download' })), table(cols, info, 'لا طلاب في هذه الدورة.'));
  };
  sel.onchange = () => draw().catch((e) => toast(e.message, 'err'));
  await draw();
  return [head('الطلاب'), sel, box];
}, { roles: R });

/* ---------- الجلسات المباشرة ---------- */
route('teach/sessions', async () => {
  const courses = await myCourses();
  if (!courses.length) return [head('الجلسات'), empty('أنشئ دورة أولاً.')];
  const rows = await all(courses, async (c) => (await sub(c, 'sessions')).map((s) => ({ ...s, course: c })));
  const edit = (s) => { const m = modal(s ? 'تعديل جلسة' : 'جلسة جديدة', form([{ name: 'courseId', label: 'الدورة', type: 'select', options: asOptions(courses, 'title'), value: s?.course.id }, { name: 'title', label: 'العنوان', required: true }, { name: 'startAt', label: 'الموعد', type: 'datetime-local', required: true }, { name: 'minutes', label: 'المدة (دقيقة)', type: 'number', value: 60 }, { name: 'url', label: 'رابط Zoom أو Meet', type: 'url' }, { name: 'recordingUrl', label: 'رابط التسجيل بعد الجلسة', type: 'url' }, { name: 'materials', label: 'المواد', type: 'files' }], s || {}, { uploader: up, onSubmit: async ({ courseId, ...v }) => { const cid = s?.course.id || courseId; s ? await db.update(`courses/${cid}/sessions/${s.id}`, v) : await db.add(`courses/${cid}/sessions`, v); const enr = await db.list('enrollments', { where: [['courseId', '==', cid]] }); await Promise.all(enr.filter((e) => e.status === 'active').map((e) => notify(e.uid, `${s ? 'تحديث' : 'جلسة جديدة'}: ${v.title}`, 'learn/' + cid))); m.close(); render(); } }), { wide: true }); };
  const attendance = async (s) => {
    const [att, enr] = await Promise.all([db.list(`courses/${s.course.id}/sessions/${s.id}/attendance`), db.list('enrollments', { where: [['courseId', '==', s.course.id]] })]);
    const ratings = att.filter((a) => a.rating);
    modal('الحضور — ' + s.title, [ratings.length ? h('p', {}, `متوسط تقييم الجلسة: ${(ratings.reduce((x, a) => x + a.rating, 0) / ratings.length).toFixed(1)}`) : null, enr.filter((e) => e.status !== 'pending').map((e) => { const a = att.find((x) => x.id === e.uid); return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: a?.present, onchange: (ev) => db.set(`courses/${s.course.id}/sessions/${s.id}/attendance/${e.uid}`, { name: e.userName, present: ev.target.checked, rating: a?.rating || 0 }).catch(() => toast('تعذر الحفظ', 'err')) }), e.userName, a && !a.present && badge('سجّل حضوره مسبقاً')); }), h('p', { class: 'muted' }, 'غير المحددين يُعدّون غائبين.')]);
  };
  return [head('الجلسات المباشرة', btn('جلسة جديدة', () => edit(), { ic: 'plus' })), table([['الجلسة', (s) => s.title], ['الدورة', (s) => s.course.title], ['الموعد', (s) => fmtDate(s.startAt, true)], ['', (s) => h('div', { class: 'row' }, s.url && ext('دخول', s.url, 'video'), btn('الحضور', () => attendance(s), { kind: 'ghost sm' }), btn('تعديل', () => edit(s), { kind: 'ghost sm' }), btn('حذف', async () => { await db.del(`courses/${s.course.id}/sessions/${s.id}`); render(); }, { kind: 'ghost sm', confirm: 'حذف الجلسة؟' }))]], rows.sort((a, b) => b.startAt - a.startAt), 'لا جلسات.')];
}, { roles: R });

export async function courseStats(c) {
  const [enr, prog, ats, posts, reviews, quizzes] = await Promise.all([...['enrollments', 'progress', 'attempts'].map((n) => db.list(n, { where: [['courseId', '==', c.id]] })), db.list('posts', { where: [['courseId', '==', c.id], ['hidden', '==', false], ['groupId', '==', '']] }), db.list(`courses/${c.id}/reviews`), sub(c, 'quizzes')]);
  const scores = ats.map(attemptPct).filter((x) => x != null);
  const avg = (r) => (r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length) : 0);
  const lessons = (c.outline || []).map((l) => { const started = prog.filter((p) => p.lessons?.[l.id]); return { title: l.title, started: started.length, done: started.filter((p) => p.lessons[l.id].done).length }; });
  return {
    c, students: enr.length, completion: enr.length ? Math.round((enr.filter((e) => e.status === 'completed').length / enr.length) * 100) : 0,
    dropout: enr.length ? Math.round((enr.filter((e) => e.status === 'withdrawn').length / enr.length) * 100) : 0, score: avg(scores), rating: reviews.length ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1) : '—', posts: posts.length,
    hardest: lessons.filter((l) => l.started).sort((a, b) => a.done / a.started - b.done / b.started).slice(0, 5),
    quizzes: quizzes.map((q) => ({ title: q.title, n: ats.filter((a) => a.quizId === q.id).length, avg: avg(ats.filter((a) => a.quizId === q.id).map(attemptPct).filter((x) => x != null)) })),
    questions: posts.filter((p) => p.kind === 'question').sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0)).slice(0, 5),
  };
}
route('teach/analytics', async () => {
  const courses = await myCourses();
  if (!courses.length) return [head('التحليلات'), empty('لا بيانات بعد.')];
  const data = await Promise.all(courses.map(courseStats));
  const link_ = (d) => '#/hub/' + d.c.id + '?tab=team';
  return [head('تحليلات المدرب'), h('div', { class: 'grid' },
    card(h('h3', {}, 'الطلاب في كل دورة'), bars(data.map((d) => ({ label: d.c.title, value: d.students, href: link_(d) })))),
    card(h('h3', {}, 'نسبة الإكمال'), bars(data.map((d) => ({ label: d.c.title, value: d.completion, href: link_(d) })), { max: 100, suffix: '٪' }))), table([['الدورة', (d) => d.c.title], ['الطلاب', (d) => fmtNum(d.students)], ['الإكمال', (d) => d.completion + '٪'], ['التسرب', (d) => d.dropout + '٪'], ['متوسط الأداء', (d) => d.score + '٪'], ['التقييم', (d) => d.rating], ['التفاعل', (d) => fmtNum(d.posts)]], data),
    data.filter((d) => d.students).map((d) => card(h('h3', {}, d.c.title), h('b', {}, 'أكثر الدروس صعوبة (أقل إكمالاً بين من بدؤوها)'), h('ul', {}, d.hardest.map((l) => h('li', {}, `${l.title}: ${l.done}/${l.started}`))), h('b', {}, 'الاختبارات'), h('ul', {}, d.quizzes.map((q) => h('li', {}, `${q.title}: ${q.n} محاولة، متوسط ${q.avg}٪`))), h('b', {}, 'أبرز الأسئلة'), h('ul', {}, d.questions.map((p) => h('li', {}, h('a', { href: '#/post/' + p.id }, p.title))))))];
}, { roles: R });

route('teach/profile', async () => {
  const p = await db.tryGet('instructorProfiles/' + uid());
  return [head('ملفي المهني', p && link('معاينة', '#/instructor/' + uid(), { kind: 'ghost' })), h('p', {}, p?.verified ? badge('موثّق من الإدارة', 'ok') : badge('بانتظار التوثيق', 'warn')),
    h('div', { class: 'mid' }, card(form([{ name: 'name', label: 'الاسم', required: true, value: myName() }, { name: 'headline', label: 'العنوان المهني' }, { name: 'bio', label: 'النبذة', type: 'textarea' }, { name: 'specialties', label: 'التخصصات', type: 'lines' }, { name: 'qualifications', label: 'المؤهلات والشهادات', type: 'lines' }, { name: 'years', label: 'سنوات الخبرة', type: 'number' }, { name: 'links', label: 'روابط مهنية', type: 'lines' }], p || {}, { onSubmit: async (v) => { await db.set('instructorProfiles/' + uid(), { ...v, publicId: state.profile.publicId, verified: p?.verified || false, active: p?.active ?? true }); render(); } })))];
}, { roles: ['instructor', 'admin'] });
