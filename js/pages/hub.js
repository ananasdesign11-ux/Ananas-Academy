// مركز الدورة: كل ما يخص الدورة مترابط في مكان واحد
import * as db from '../core/db.js';
import { route, onCleanup, render } from '../core/router.js';
import { h, clear, icon, btn, link, card, grid, empty, badge, head, progress, fmtDate, fmtNum, ext, tabs, table, toast } from '../core/ui.js';
import { state, uid, myName } from '../core/session.js';
import { ring, bars, columns, tile } from '../core/charts.js';
import { chatPanel } from '../core/ai.js';
import { getProgress, lessonPct, completionCheck, checklist, attemptPct, isCourseStaff, up, SUB_STATES, stateBadge } from './common.js';
import { submissionState } from './work.js';

export async function courseBundle(cid) {
  const course = await db.tryGet('courses/' + cid);
  if (!course) return null;
  const enr = state.user ? await db.tryGet(`enrollments/${uid()}_${cid}`) : null;
  const staff = isCourseStaff(course);
  const open = staff || (enr && ['active', 'completed'].includes(enr.status) && !(enr.expiresAt && enr.expiresAt < Date.now()));
  if (!open) return { course, enr, staff, open: false };
  const sub = (n, o) => db.list(`courses/${cid}/${n}`, o).catch(() => []);
  const [lessons, quizzes, tasks, sessions, prog, attempts, subs] = await Promise.all([
    sub('lessons', { sort: 'order' }), sub('quizzes'), sub('tasks'), sub('sessions', { sort: 'startAt' }), getProgress(cid),
    db.list('attempts', { where: [['uid', '==', uid()]] }), db.list('submissions', { where: [['members', 'array-contains', uid()]] }),
  ]);
  return { course, enr, staff, open: true, lessons: lessons.filter((l) => staff || l.status === 'published'), quizzes: quizzes.filter((q) => !q.entry), tasks, sessions, prog,
    attempts: attempts.filter((a) => a.courseId === cid), subs: subs.filter((s) => s.courseId === cid) };
}

const best = (b, q) => { const p = b.attempts.filter((a) => a.quizId === q.id).map(attemptPct).filter((x) => x != null); return p.length ? Math.max(...p) : null; };
const item = (ic, title, to, ...meta) => h('a', { class: 'item', href: '#/' + to }, icon(ic), h('span', { class: 'grow' }, title), meta);
const quizItem = (b, q) => { const s = best(b, q); return item('quiz', q.title, `quiz/${b.course.id}/${q.id}`, s == null ? badge('لم يُحل') : badge(fmtNum(s) + '٪', s >= q.passPct ? 'ok' : 'warn')); };
const taskItem = (b, t) => item(t.kind === 'project' ? 'rocket' : 'assignment', t.title, `task/${b.course.id}/${t.id}`, t.dueAt ? h('small', { class: 'muted' }, fmtDate(t.dueAt)) : null, stateBadge(SUB_STATES, submissionState(b.subs.find((s) => s.taskId === t.id), t)));
const list = (rows, none) => (rows.length ? h('div', { class: 'list' }, rows) : empty(none));
const files = (b) => [
  ...b.lessons.flatMap((l) => (l.files || []).map((f) => ({ ...f, from: l.title, to: `learn/${b.course.id}/${l.id}` }))),
  ...b.tasks.flatMap((t) => (t.files || []).map((f) => ({ ...f, from: t.title, to: `task/${b.course.id}/${t.id}` }))),
  ...b.sessions.flatMap((s) => (s.materials || []).map((f) => ({ ...f, from: s.title, to: `hub/${b.course.id}?tab=sessions` }))),
];

/** دردشة الدورة: لحظية للمسجلين وفريق الدورة */
function courseChat(course) {
  const box = h('div', { class: 'chat' }, h('p', { class: 'muted' }, 'جار التحميل…'));
  const unsub = db.watch(`courses/${course.id}/chat`, { order: ['createdAt', 'desc'], limit: 60 }, (rows) => {
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    clear(box, rows.length ? rows.sort((a, b) => a.createdAt - b.createdAt).map((m) => h('div', { class: `msg ${m.uid === uid() ? 'mine' : ''}` },
      h('small', {}, m.name, m.uid === course.ownerId ? ' · المدرّب' : ''), h('div', { class: 'pre' }, m.text), m.file && ext(m.file.name, m.file.url, 'file'),
      (m.uid === uid() || isCourseStaff(course)) && h('button', { type: 'button', class: 'linklike', onclick: () => db.del(`courses/${course.id}/chat/${m.id}`) }, 'حذف'))) : h('p', { class: 'muted' }, 'ابدأ المحادثة مع زملائك.'));
    if (near) box.scrollTop = box.scrollHeight;
  }, () => clear(box, h('p', { class: 'muted' }, 'تعذر فتح الدردشة.')));
  onCleanup(unsub);
  const input = h('textarea', { rows: 1, placeholder: 'رسالة إلى الدورة…', 'aria-label': 'رسالة', maxlength: 2000 });
  const file = h('input', { type: 'file', 'aria-label': 'إرفاق ملف' });
  const send = btn('إرسال', async () => {
    const text = input.value.trim(), f = file.files[0];
    if (!text && !f) return;
    const up_ = f ? await up(f) : null;
    await db.add(`courses/${course.id}/chat`, { uid: uid(), name: myName(), text, file: up_ ? { name: f.name, url: up_.url } : null, createdAt: db.now() });
    input.value = ''; file.value = ''; box.scrollTop = box.scrollHeight;
  }, { ic: 'send' });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send.click(); } });
  return [box, h('div', { class: 'composer' }, input, send), h('div', {}, file)];
}

route('hub/:cid', async ({ cid }) => {
  const b = await courseBundle(cid);
  if (!b) return empty('الدورة غير متاحة.', link('كل الدورات', '#/courses'));
  const { course } = b;
  if (!b.open) return empty('سجّل في الدورة لتفتح مركزها.', link('صفحة الدورة', '#/course/' + cid), 'lock');
  const pct = lessonPct(course, b.prog);
  const next = b.lessons.find((l) => !b.prog.lessons?.[l.id]?.done);
  const openTasks = b.tasks.filter((t) => !b.subs.some((s) => s.taskId === t.id && !['in_progress', 'needs_changes'].includes(s.state)));
  const openQuizzes = b.quizzes.filter((q) => best(b, q) == null);
  const soon = b.sessions.filter((s) => s.startAt > Date.now() - (s.minutes || 60) * 6e4);
  const scores = b.quizzes.map((q) => ({ label: q.title, value: best(b, q), href: `#/quiz/${cid}/${q.id}` })).filter((x) => x.value != null);
  const passed = b.quizzes.filter((q) => best(b, q) >= q.passPct).length;
  const done = b.tasks.length - openTasks.length;
  const all = files(b);
  const tab = (key, label, fn) => [label, fn, key];
  return [
    h('section', { class: 'hub-head' },
      h('div', { class: 'grow' }, h('a', { href: '#/course/' + cid }, 'صفحة الدورة'), h('h1', {}, course.title), h('p', {}, `${course.ownerName} · ${fmtNum(b.lessons.length)} درس · ${fmtNum(course.enrolledCount)} مسجل`),
        h('div', { class: 'row' }, next ? link(pct ? 'تابع: ' + next.title : 'ابدأ أول درس', `#/learn/${cid}/${next.id}`, { ic: 'play' }) : badge('أنهيت كل الدروس', 'ok'),
          b.staff && link('إدارة الدورة', '#/teach/course/' + cid, { kind: 'ghost', ic: 'sliders' }))),
      ring(pct, 'الدروس')),
    h('div', { class: 'stats' },
      tile('دروس مكتملة', `${fmtNum(b.lessons.filter((l) => b.prog.lessons?.[l.id]?.done).length)}/${fmtNum(b.lessons.length)}`, 'play-circle', `#/hub/${cid}?tab=lessons`),
      tile('اختبارات مجتازة', `${fmtNum(passed)}/${fmtNum(b.quizzes.length)}`, 'quiz', `#/hub/${cid}?tab=quizzes`),
      tile('واجبات مسلّمة', `${fmtNum(done)}/${fmtNum(b.tasks.length)}`, 'assignment', `#/hub/${cid}?tab=tasks`),
      tile('ملفات', fmtNum(all.length), 'folder', `#/hub/${cid}?tab=files`),
      tile('جلسات قادمة', fmtNum(soon.length), 'live', `#/hub/${cid}?tab=sessions`)),
    tabs([
      tab('overview', 'نظرة عامة', () => h('div', { class: 'grid' },
        card(h('h3', {}, 'المطلوب الآن'), list([next && item('play-circle', next.title, `learn/${cid}/${next.id}`, h('small', {}, 'الدرس التالي')), ...openQuizzes.slice(0, 3).map((q) => quizItem(b, q)), ...openTasks.slice(0, 3).map((t) => taskItem(b, t))].filter(Boolean), 'أنجزت كل المطلوب.')),
        card(h('h3', {}, 'القادم'), list(soon.slice(0, 4).map((s) => item('live', s.title, `hub/${cid}?tab=sessions`, h('small', {}, fmtDate(s.startAt, true)))), 'لا جلسات مجدولة.')),
        card(h('h3', {}, 'درجاتك'), bars(scores, { max: 100, suffix: '٪', emptyText: 'تظهر بعد أول اختبار.' })))),
      tab('lessons', 'الدروس', () => list(b.lessons.map((l) => {
        const q = b.quizzes.filter((x) => x.lessonId === l.id).length, t = b.tasks.filter((x) => x.lessonId === l.id).length;
        return item(b.prog.lessons?.[l.id]?.done ? 'check-circle' : 'play-circle', l.title, `learn/${cid}/${l.id}`, l.files?.length ? badge(`${fmtNum(l.files.length)} ملف`) : null, q ? badge('اختبار', 'info') : null, t ? badge('واجب', 'warn') : null);
      }), 'لم تُنشر دروس بعد.')),
      tab('quizzes', 'الاختبارات', () => list(b.quizzes.map((q) => quizItem(b, q)), 'لا اختبارات.')),
      tab('tasks', 'الواجبات', () => list(b.tasks.map((t) => taskItem(b, t)), 'لا واجبات.')),
      tab('files', 'الملفات', () => list(all.map((f) => h('div', { class: 'item' }, icon('file'), h('span', { class: 'grow' }, f.name, h('br'), h('a', { href: '#/' + f.to, class: 'muted' }, f.from)), ext('فتح', f.url, 'download'))), 'لا ملفات بعد.')),
      tab('chat', 'الدردشة', () => courseChat(course)),
      tab('talk', 'النقاش', async () => {
        const posts = await db.list('posts', { where: [['courseId', '==', cid], ['hidden', '==', false], ['groupId', '==', '']], sort: 'createdAt', desc: true });
        return [link('اطرح سؤالاً', '#/community?course=' + cid, { kind: 'ghost', ic: 'plus' }), list(posts.map((p) => item(p.kind === 'question' ? 'help' : 'chat', p.title, 'post/' + p.id, h('small', {}, p.name), p.acceptedReplyId ? badge('أُجيب', 'ok') : null)), 'لا نقاشات بعد.')];
      }),
      tab('sessions', 'الجلسات', async () => list(await Promise.all(b.sessions.map(async (s) => {
        const path = `courses/${cid}/sessions/${s.id}/attendance/${uid()}`;
        const a = await db.tryGet(path);
        return h('div', { class: 'item' }, icon('live'), h('span', { class: 'grow' }, s.title, h('br'), h('small', {}, fmtDate(s.startAt, true))),
          s.url && s.startAt + (s.minutes || 60) * 6e4 > Date.now() && ext('دخول', s.url, 'video'), s.recordingUrl && ext('التسجيل', s.recordingUrl, 'play'), (s.materials || []).map((m) => ext(m.name, m.url, 'download')),
          a ? badge(a.present ? 'حضرت' : 'مسجّل', a.present ? 'ok' : 'info') : s.startAt > Date.now() && btn('سأحضر', async () => { await db.set(path, { name: myName(), present: false, rating: 0 }); render(); }, { kind: 'sm ghost' }),
          a?.present && h('select', { style: 'width:auto', 'aria-label': 'قيّم الجلسة', onchange: (e) => db.update(path, { rating: Number(e.target.value) }).then(() => toast('شكراً لتقييمك')) }, [0, 1, 2, 3, 4, 5].map((n) => h('option', { value: n, selected: a.rating === n }, n ? '★'.repeat(n) : 'قيّم'))));
      })), 'لا جلسات مجدولة.')),
      course.certEnabled && tab('cert', 'الشهادة', async () => {
        const check = await completionCheck(course);
        const [certs, req] = await Promise.all([db.list('certificates', { where: [['uid', '==', uid()]] }), db.tryGet(`certRequests/${uid()}_${cid}`)]);
        const cert = certs.find((c) => c.courseId === cid && c.status === 'valid');
        return card(checklist(check.items), cert ? link('عرض شهادتك', '#/cert/' + cert.id, { ic: 'certificate' }) : req?.status === 'pending' ? badge('طلبك قيد مراجعة المدرّب', 'info') : check.complete && b.enr ? btn('اطلب الشهادة', async () => {
          await db.set(`certRequests/${uid()}_${cid}`, { uid: uid(), userName: myName(), courseId: cid, programId: '', courseTitle: course.title, status: 'pending', createdAt: db.now() });
          const { notify } = await import('../core/session.js');
          await notify(course.ownerId, `طلب شهادة: ${course.title}`, 'teach/grading'); render();
        }) : h('p', { class: 'muted' }, 'أكمل المتطلبات أعلاه لطلب الشهادة.'));
      }),
      tab('stats', 'إحصائياتي', () => {
        const recs = Object.values(b.prog.lessons || {});
        const weeks = Array.from({ length: 6 }, (_, i) => { const end = Date.now() - (5 - i) * 7 * 864e5; return { label: i === 5 ? 'هذا الأسبوع' : `قبل ${fmtNum(5 - i)}`, value: recs.filter((r) => r.doneAt > end - 7 * 864e5 && r.doneAt <= end).length }; });
        return h('div', { class: 'grid' },
          card(h('h3', {}, 'دروس مكتملة أسبوعياً'), columns(weeks)),
          card(h('h3', {}, 'أفضل درجة في كل اختبار'), bars(scores, { max: 100, suffix: '٪' })),
          card(h('h3', {}, 'زمن التعلّم'), h('p', {}, `${fmtNum(Math.round(recs.reduce((s, r) => s + (r.secs || 0), 0) / 60))} دقيقة`), link('كل إحصائياتي', '#/app/analytics', { kind: 'ghost' })));
      }),
      b.staff && tab('team', 'الطلاب', async () => {
        const [enr, progs] = await Promise.all([db.list('enrollments', { where: [['courseId', '==', cid]] }), db.list('progress', { where: [['courseId', '==', cid]] })]);
        const rows = enr.map((e) => ({ ...e, pct: lessonPct(course, progs.find((p) => p.uid === e.uid)) }));
        return [bars([['لم يبدأ', (p) => p === 0], ['١–٤٩٪', (p) => p > 0 && p < 50], ['٥٠–٩٩٪', (p) => p >= 50 && p < 100], ['مكتمل', (p) => p === 100]].map(([label, f]) => ({ label, value: rows.filter((r) => f(r.pct)).length, href: '#/teach/students' }))),
          table([['الطالب', (r) => r.userName], ['التقدم', (r) => [progress(r.pct), h('small', {}, fmtNum(r.pct) + '٪')]]], rows)];
      }),
    ].filter(Boolean)),
  ];
}, { auth: true, inner: true });

route('app/assistant', async () => [head('المساعد الذكي'), await chatPanel()], { auth: true });

/** شريط الدورة: يظهر في صفحات الدرس والاختبار والواجب ليبقى كل شيء على بعد نقرة */
export async function courseBar({ cid }, path) {
  if (!cid || !state.user || !/^(learn|quiz|task)\//.test(path)) return null;
  const c = await db.tryGet('courses/' + cid);
  if (!c) return null;
  return h('nav', { class: 'coursebar', 'aria-label': 'أقسام الدورة' }, h('a', { href: '#/hub/' + cid, class: 'title' }, icon('grid', 16), c.title),
    [['lessons', 'الدروس'], ['quizzes', 'الاختبارات'], ['tasks', 'الواجبات'], ['files', 'الملفات'], ['chat', 'الدردشة'], c.certEnabled && ['cert', 'الشهادة']].filter(Boolean).map(([k, l]) => h('a', { href: `#/hub/${cid}?tab=${k}` }, l)));
}
