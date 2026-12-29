// المهارات، الخطة، التقويم والمهام، الإنجازات، الإحصائيات، التوصيات
import * as db from '../core/db.js';
import { route, render } from '../core/router.js';
import { h, icon, btn, link, card, grid, empty, badge, head, table, stat, progress, fmtDate, fmtNum, ext, form, modal, toast, download, tabs } from '../core/ui.js';
import { state, uid } from '../core/session.js';
import { myEnrollments, getProgress, lessonPct, published, skillsList, SKILL_LEVELS, asOptions, attemptPct, LEVELS } from './common.js';

/** كل الحقائق التعليمية للطالب من مصادرها الأصلية */
export async function studentFacts() {
  const by = [['uid', '==', uid()]];
  const [enr, attempts, subs, certs, skills] = await Promise.all([
    myEnrollments(), db.list('attempts', { where: by }), db.list('submissions', { where: [['members', 'array-contains', uid()]] }), db.list('certificates', { where: by }), db.list('userSkills', { where: by }),
  ]);
  const progress_ = await Promise.all(enr.map((e) => getProgress(e.courseId)));
  const lessons = progress_.flatMap((p) => Object.values(p.lessons || {}));
  return { enr, attempts, subs, certs, skills, progress: progress_, lessons };
}

/** النقاط تُحسب من سجلات فعلية ولا تُخزَّن، فلا يمكن منحها ذاتياً */
export function computeAchievements(f) {
  const done = f.lessons.filter((l) => l.done);
  const perDay = {};
  done.forEach((l) => { const d = new Date(l.doneAt || 0).toDateString(); perDay[d] = (perDay[d] || 0) + 1; });
  const lessonPts = Object.values(perDay).reduce((s, n) => s + Math.min(n, 10) * 10, 0); // سقف يومي
  const passedQuiz = new Set(f.attempts.filter((a) => (attemptPct(a) ?? 0) >= 60).map((a) => a.quizId)).size;
  const approved = f.subs.filter((s) => ['graded', 'approved'].includes(s.state)).length;
  const completed = f.enr.filter((e) => e.status === 'completed').length;
  const points = lessonPts + passedQuiz * 30 + approved * 50 + f.certs.filter((c) => c.status === 'valid').length * 100;
  const weekAgo = Date.now() - 7 * 864e5, monthAgo = Date.now() - 30 * 864e5;
  const badges = [['أول درس', done.length >= 1, 'أكمل درساً واحداً'], ['عشرة دروس', done.length >= 10, 'أكمل ١٠ دروس'], ['ناجح', passedQuiz >= 1, 'اجتز اختباراً بنسبة ٦٠٪'], ['منجز', approved >= 1, 'يُقبل لك واجب أو مشروع'], ['صانع', f.subs.filter((s) => s.kind === 'project' && s.state === 'approved').length >= 3, 'ثلاثة مشروعات معتمدة'], ['خرّيج', completed >= 1, 'أكمل دورة'], ['موثّق', f.certs.length >= 1, 'احصل على شهادة'], ['متعدد المهارات', f.skills.filter((s) => s.source === 'verified').length >= 3, 'ثلاث مهارات موثّقة']].map(([name, earned, how]) => ({ name, earned, how }));
  const challenges = [['تحدي الأسبوع: ٥ دروس', done.filter((l) => l.doneAt > weekAgo).length, 5], ['تحدي الشهر: ٢٠ درساً', done.filter((l) => l.doneAt > monthAgo).length, 20], ['تحدي الشهر: ٣ اختبارات', f.attempts.filter((a) => a.submittedAt > monthAgo).length, 3]];
  return { points, level: 1 + Math.floor(points / 250), badges, challenges };
}

/** توصيات بأوزان شفافة */
export function recommend(courses, f) {
  const o = state.profile?.onboarding || {};
  const taken = new Set(f.enr.map((e) => e.courseId));
  const have = new Set(f.skills.filter((s) => s.level >= 3).map((s) => s.skillId));
  return courses.filter((c) => !taken.has(c.id)).map((c) => {
    const why = []; let score = 0;
    if (o.categories?.includes(c.categoryId)) { score += 3; why.push('ضمن اهتماماتك'); }
    if (o.level && c.level === o.level) { score += 2; why.push('يناسب مستواك'); }
    const gap = (c.skills || []).filter((s) => !have.has(s)).length;
    if (gap && f.skills.length) { score += 1; why.push('تضيف مهارات جديدة'); }
    if (o.hours && c.duration && c.duration <= o.hours * 4) { score += 1; why.push('تناسب وقتك'); }
    return { c, score: score + (c.enrolledCount || 0) / 1000, why: why.join(' · ') || 'رائجة' };
  }).sort((a, b) => b.score - a.score);
}

route('app/skills', async () => {
  const [mine, skills, f, courses] = await Promise.all([db.list('userSkills', { where: [['uid', '==', uid()]] }), skillsList(), studentFacts(), published()]);
  const add = () => { const m = modal('أضف مهارة (تقييم ذاتي)', form([{ name: 'skillId', label: 'المهارة', type: 'select', options: asOptions(skills.filter((s) => !mine.some((x) => x.skillId === s.id))), required: true }, { name: 'level', label: 'مستواك كما تراه', type: 'select', options: [[1, 'مبتدئ'], [2, 'أساسي']], help: 'المتقدم لا يُمنح إلا بدليل عملي يقيّمه المدرّب.' }, { name: 'evidence', label: 'دليل أو رابط عمل', type: 'lines' }], {}, { onSubmit: async (v) => { const sk = skills.find((s) => s.id === v.skillId); if (!sk) return; await db.set(`userSkills/${uid()}_${sk.id}`, { uid: uid(), skillId: sk.id, skillName: sk.name, level: Number(v.level), source: 'self', evidence: v.evidence, confidence: 'low', public: false, at: db.now(), history: [{ at: db.now(), level: Number(v.level), source: 'self' }] }); m.close(); render(); } })); };
  const conf = { low: 'منخفضة', medium: 'متوسطة', high: 'عالية' };
  return [head('مهاراتي', skills.length ? btn('أضف مهارة', add, { ic: 'plus' }) : null),
    h('p', { class: 'muted' }, 'الرمادي: أدخلتها بنفسك. الأخضر: وثّقتها الأكاديمية بدليل.'),
    mine.length ? grid(mine.map((s) => {
      const def = skills.find((x) => x.id === s.skillId);
      const related = courses.filter((c) => c.skills?.includes(s.skillId)).slice(0, 3);
      return card(h('h3', {}, s.skillName), s.source === 'verified' ? badge('موثّقة داخل الأكاديمية', 'ok') : badge('أضافها الطالب', 'self'),
        h('p', {}, `المستوى: ${SKILL_LEVELS[s.level]} (${fmtNum(s.level)}/٥)`), progress(s.level * 20), h('small', {}, `الثقة: ${conf[s.confidence] || '—'} · ${fmtDate(s.at)}${s.by ? ' · ' + s.by : ''}`),
        def?.criteria?.[s.level] && h('p', { class: 'muted' }, 'للمستوى التالي: ', def.criteria[s.level]),
        s.evidence?.length ? h('ul', {}, s.evidence.map((e) => h('li', {}, /^https?:/.test(e) ? ext(e, e) : e))) : null,
        s.history?.length > 1 ? h('details', {}, h('summary', {}, 'سجل التطور'), h('ul', {}, s.history.map((x) => h('li', {}, `${fmtDate(x.at)}: ${SKILL_LEVELS[x.level]}`)))) : null,
        related.length && s.level < 3 ? h('p', {}, 'لتطويرها: ', related.map((c) => h('a', { href: '#/course/' + c.id }, c.title + ' '))) : null,
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.public, onchange: (e) => db.update('userSkills/' + s.id, { public: e.target.checked }).then(() => toast('حُدّث الظهور')) }), 'تظهر في ملفي العام'),
        s.source === 'self' && btn('حذف', async () => { await db.del('userSkills/' + s.id); render(); }, { kind: 'ghost sm', confirm: 'حذف المهارة؟' }));
    })) : empty(skills.length ? 'لم تُسجَّل مهارات بعد.' : 'قاعدة المهارات فارغة، يضيفها مدير المحتوى.', null, 'target')];
}, { auth: true });

route('app/plan', async () => {
  const [plan, tasks, f, courses] = await Promise.all([db.tryGet(`users/${uid()}/plans/main`), db.list(`users/${uid()}/tasks`, { sort: 'dueAt' }), studentFacts(), published()]);
  const o = state.profile.onboarding || {};
  const weekStart = Date.now() - 7 * 864e5;
  const secs = f.lessons.filter((l) => l.at > weekStart).reduce((s, l) => s + (l.secs || 0), 0);
  const target = plan?.weeklyHours || o.hours || 5;
  const commit = Math.min(100, Math.round((secs / 3600 / target) * 100));
  const rec = recommend(courses, f).slice(0, 3);
  const last = Math.max(0, ...f.lessons.map((l) => l.at || 0));
  return [head('خطتي'), !state.profile.onboardingDone && h('div', { class: 'note' }, h('a', { href: '#/onboarding' }, 'أكمل الإعداد الأولي لبناء خطتك')),
    last && Date.now() - last > 10 * 864e5 ? h('div', { class: 'note warn' }, 'مرّت أكثر من عشرة أيام دون تعلّم. نقترح تقليل الهدف الأسبوعي والبدء بدرس قصير.') : null,
    card(h('h3', {}, 'الهدف'), form([{ name: 'goal', label: 'هدفك', type: 'textarea' }, { name: 'weeklyHours', label: 'الساعات المستهدفة أسبوعياً', type: 'number', min: 1 }, { name: 'stages', label: 'مراحل خطتك (سطر لكل مرحلة)', type: 'lines' }, { name: 'targetDate', label: 'تاريخ مستهدف', type: 'date' }], plan || { goal: o.goal, weeklyHours: target }, { onSubmit: async (v) => { await db.set(`users/${uid()}/plans/main`, { ...v, updatedAt: db.now() }, true); render(); } })),
    card(h('h3', {}, 'الالتزام هذا الأسبوع'), progress(commit), h('p', {}, `${fmtNum(commit)}٪ — ${fmtNum(Math.round(secs / 360) / 10)} من ${fmtNum(target)} ساعة`), h('small', { class: 'muted' }, 'يُحسب من زمن فتح الدروس خلال آخر ٧ أيام.')),
    card(h('h3', {}, 'المهام الأسبوعية'), tasks.length ? tasks.map((t) => h('div', { class: 'row between' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: t.done, onchange: (e) => db.update(`users/${uid()}/tasks/${t.id}`, { done: e.target.checked }) }), t.title, t.priority === 'high' && badge('مهم', 'warn'), t.dueAt ? h('small', {}, fmtDate(t.dueAt, true)) : null), btn('', async () => { await db.del(`users/${uid()}/tasks/${t.id}`); render(); }, { kind: 'ghost icon', ic: 'trash', title: 'حذف' }))) : h('p', { class: 'muted' }, 'لا مهام.'),
      form([{ name: 'title', label: 'مهمة جديدة', required: true }, { name: 'dueAt', label: 'الموعد', type: 'datetime-local' }, { name: 'priority', label: 'الأولوية', type: 'select', options: [['normal', 'عادية'], ['high', 'مهمة']] }], {}, { submit: 'أضف', onSubmit: async (v) => { await db.add(`users/${uid()}/tasks`, { ...v, done: false, createdAt: db.now() }); render(); } })),
    rec.length ? [h('h2', {}, 'دورات مقترحة'), h('div', { class: 'list' }, rec.map((r) => h('a', { class: 'item', href: '#/course/' + r.c.id }, icon('bulb'), h('span', { class: 'grow' }, r.c.title), h('small', {}, r.why))))] : null];
}, { auth: true });

const icsDate = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
route('app/calendar', async () => {
  const [own, tasks, regs, enr] = await Promise.all([db.list(`users/${uid()}/calendar`), db.list(`users/${uid()}/tasks`), db.list('registrations', { where: [['uid', '==', uid()]] }), myEnrollments()]);
  const course = (await Promise.all(enr.filter((e) => e.status === 'active').map(async (e) => {
    const [a, q, s] = await Promise.all(['tasks', 'quizzes', 'sessions'].map((c) => db.list(`courses/${e.courseId}/${c}`)));
    return [...a.filter((x) => x.dueAt).map((x) => ({ at: x.dueAt, title: 'تسليم: ' + x.title, to: `task/${e.courseId}/${x.id}` })), ...q.filter((x) => x.closesAt).map((x) => ({ at: x.closesAt, title: 'إغلاق اختبار: ' + x.title, to: `quiz/${e.courseId}/${x.id}` })), ...s.map((x) => ({ at: x.startAt, mins: x.minutes, title: 'جلسة: ' + x.title, to: 'learn/' + e.courseId }))];
  }))).flat();
  const all = [...course, ...own.map((x) => ({ at: x.at, mins: x.minutes, title: x.title, own: x })), ...tasks.filter((t) => t.dueAt && !t.done).map((t) => ({ at: t.dueAt, title: 'مهمة: ' + t.title, to: 'app/plan' })), ...regs.map((r) => ({ at: r.startAt, title: r.title, to: 'event/' + r.eventId }))].sort((a, b) => a.at - b.at);
  const conflicts = new Set();
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (a.mins && b.mins && b.at < a.at + a.mins * 6e4) { conflicts.add(a); conflicts.add(b); } }));
  const edit = (x) => { const m = modal(x ? 'تعديل حدث' : 'حدث جديد', form([{ name: 'title', label: 'العنوان', required: true }, { name: 'at', label: 'الموعد', type: 'datetime-local', required: true }, { name: 'minutes', label: 'المدة بالدقائق', type: 'number', value: 60 }], x || {}, { onSubmit: async (v) => { x ? await db.update(`users/${uid()}/calendar/${x.id}`, v) : await db.add(`users/${uid()}/calendar`, v); m.close(); render(); } })); };
  const ics = () => download('ananas.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ananas Academy//AR', ...all.flatMap((e, i) => ['BEGIN:VEVENT', `UID:${i}-${e.at}@ananas`, `DTSTAMP:${icsDate(Date.now())}`, `DTSTART:${icsDate(e.at)}`, `DTEND:${icsDate(e.at + (e.mins || 30) * 6e4)}`, `SUMMARY:${e.title.replace(/[\n,;]/g, ' ')}`, 'BEGIN:VALARM', 'TRIGGER:-PT60M', 'ACTION:DISPLAY', 'DESCRIPTION:تذكير', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n'), 'text/calendar');
  const row = (e) => h('div', { class: 'item' }, icon('calendar'), h('span', { class: 'grow' }, e.to ? h('a', { href: '#/' + e.to }, e.title) : e.title, h('br'), h('small', {}, fmtDate(e.at, true))), conflicts.has(e) && badge('تعارض', 'err'), e.at - Date.now() < 864e5 && e.at > Date.now() && badge('خلال ٢٤ ساعة', 'warn'),
    e.own && [btn('', () => edit(e.own), { kind: 'ghost icon', ic: 'edit', title: 'تعديل' }), btn('', async () => { await db.del(`users/${uid()}/calendar/${e.own.id}`); render(); }, { kind: 'ghost icon', ic: 'trash', title: 'حذف', confirm: 'حذف الحدث؟' })]);
  const list = (r) => (r.length ? h('div', { class: 'list' }, r.map(row)) : empty('لا مواعيد.', null, 'calendar'));
  return [head('تقويمي', btn('حدث جديد', () => edit(), { ic: 'plus' }), btn('تصدير ICS', ics, { kind: 'ghost', ic: 'download' })), tabs([['القادمة', () => list(all.filter((e) => e.at >= Date.now() - 36e5))], ['السابقة', () => list(all.filter((e) => e.at < Date.now() - 36e5).reverse())]])];
}, { auth: true });

route('app/achievements', async () => {
  const f = await studentFacts(), a = computeAchievements(f);
  const events = [...f.certs.map((c) => [c.issuedAt, 'حصلت على ' + c.title]), ...f.enr.filter((e) => e.completedAt).map((e) => [e.completedAt, 'أكملت ' + e.courseTitle]), ...f.subs.filter((s) => s.state === 'approved').map((s) => [s.updatedAt, 'اعتُمد: ' + s.taskTitle])].sort((x, y) => y[0] - x[0]);
  return [head('إنجازاتي', btn('مشاركة', async () => { const t = `مستواي ${a.level} في أناناس أكاديمي بـ ${a.points} نقطة`; if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('نُسخ'); } }, { kind: 'ghost', ic: 'share' })),
    h('div', { class: 'stats' }, stat('النقاط', fmtNum(a.points), 'star', 'درس ١٠ (بحد ١٠ يومياً)، اختبار ٣٠، عمل معتمد ٥٠، شهادة ١٠٠'), stat('المستوى', fmtNum(a.level), 'trophy', 'مستوى لكل ٢٥٠ نقطة'), stat('الشارات', `${fmtNum(a.badges.filter((b) => b.earned).length)}/${fmtNum(a.badges.length)}`, 'award')),
    h('h2', {}, 'الشارات'), grid(a.badges.map((b) => card(icon(b.earned ? 'award' : 'lock', 36), h('h3', {}, b.name), h('p', { class: 'muted' }, b.how), b.earned ? badge('حصلت عليها', 'ok') : null))),
    h('h2', {}, 'التحديات'), grid(a.challenges.map(([n, v, t]) => card(h('b', {}, n), progress(Math.min(100, Math.round((v / t) * 100))), h('small', {}, `${fmtNum(Math.min(v, t))}/${fmtNum(t)}`)))),
    h('h2', {}, 'السجل'), events.length ? h('ul', {}, events.map(([at, t]) => h('li', {}, `${fmtDate(at)} — ${t}`))) : h('p', { class: 'muted' }, 'سجلك يبدأ بأول إنجاز.')];
}, { auth: true });

import { bars } from '../core/charts.js';
import { enrolledWithCourses } from './learn.js';

route('app/analytics', async () => {
  const [f, mine] = await Promise.all([studentFacts(), db.list(`users/${uid()}/tasks`)]);
  const secs = f.lessons.reduce((s, l) => s + (l.secs || 0), 0);
  const scored = f.attempts.map((a) => [a, attemptPct(a)]).filter((x) => x[1] != null).sort((a, b) => a[0].submittedAt - b[0].submittedAt);
  const avg = (r) => (r.length ? Math.round(r.reduce((s, x) => s + x[1], 0) / r.length) : 0);
  const half = Math.floor(scored.length / 2);
  const done = f.enr.filter((e) => e.status === 'completed').length;
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return d; });
  const perMonth = months.map((m) => f.lessons.filter((l) => l.doneAt && new Date(l.doneAt).getMonth() === m.getMonth() && new Date(l.doneAt).getFullYear() === m.getFullYear()).length);
  const max = Math.max(1, ...perMonth);
  const strong = f.skills.filter((s) => s.level >= 3), weak = f.skills.filter((s) => s.level < 3);
  const items = await enrolledWithCourses();
  return [head('التقدم والإحصائيات'), h('p', { class: 'muted' }, 'المقارنة بأدائك السابق فقط، لا بالآخرين.'),
    h('div', { class: 'stats' }, stat('ساعات التعلم', fmtNum(Math.round(secs / 360) / 10), 'clock', 'زمن فتح الدروس والصفحة ظاهرة'), stat('دورات مكتملة', fmtNum(done), 'graduation'), stat('معدل الإكمال', fmtNum(f.enr.length ? Math.round((done / f.enr.length) * 100) : 0) + '٪', 'percent', 'المكتملة ÷ المسجَّلة'),
      stat('متوسط الاختبارات', fmtNum(avg(scored)) + '٪', 'quiz', 'متوسط كل المحاولات المصححة'), scored.length > 1 && stat('التغير', fmtNum(avg(scored.slice(half)) - avg(scored.slice(0, half))), 'trending', 'النصف الأحدث ناقص الأقدم'),
      stat('أعمال مسلَّمة', fmtNum(f.subs.filter((s) => s.state !== 'in_progress').length), 'assignment'), stat('مهامي المنجزة', `${fmtNum(mine.filter((t) => t.done).length)}/${fmtNum(mine.length)}`, 'check')),
    h('div', { class: 'grid' }, card(h('h3', {}, 'تقدمك في كل دورة'), bars(items.map((x) => ({ label: x.c.title, value: x.pct, href: '#/hub/' + x.c.id })), { max: 100, suffix: '٪' })),
      card(h('h3', {}, 'آخر درجات الاختبارات'), bars(scored.slice(-6).map(([a, p]) => ({ label: a.quizTitle, value: p, href: `#/quiz/${a.courseId}/${a.quizId}` })), { max: 100, suffix: '٪' }))),
    card(h('h3', {}, 'الدروس المكتملة شهرياً'), months.map((m, i) => h('div', { class: 'row' }, h('small', { style: 'width:80px' }, m.toLocaleDateString('ar-EG', { month: 'long' })), h('div', { style: 'flex:1' }, progress(Math.round((perMonth[i] / max) * 100))), h('small', {}, fmtNum(perMonth[i]))))),
    h('div', { class: 'grid' }, card(h('h3', {}, 'نقاط القوة'), strong.length ? strong.map((s) => badge(s.skillName, 'ok')) : h('p', { class: 'muted' }, 'تظهر مع توثيق مهاراتك.')), card(h('h3', {}, 'ما يحتاج تطويراً'), weak.length ? weak.map((s) => badge(s.skillName, 'warn')) : h('p', { class: 'muted' }, '—')))];
}, { auth: true });
