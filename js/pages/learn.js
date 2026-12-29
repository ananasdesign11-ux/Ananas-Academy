// مساحة الطالب: اللوحة، دوراتي، برامجي، مشغل الدرس، الملاحظات، المفضلة، المكتبة
import * as db from '../core/db.js';
import { route, go, render, onCleanup } from '../core/router.js';
import { h, clear, icon, btn, link, card, grid, empty, badge, head, filterable, progress, stat, fmtDate, fmtNum, ext, form, modal, toast, tabs, download, safeUrl, table } from '../core/ui.js';
import { state, uid, myName, notify, randomId } from '../core/session.js';
import { thumb } from '../core/files.js';
import { chatPanel } from '../core/ai.js';
import { published, courseCard, myEnrollments, getProgress, lessonPct, ENROLL_STATUS, completionCheck, checklist, skillsList, attemptPct, isCourseStaff, up, categories, cover } from './common.js';
import { recommend, computeAchievements, studentFacts } from './growth.js';

export async function enrolledWithCourses() {
  const enr = await myEnrollments();
  const items = await Promise.all(enr.map(async (e) => {
    const [c, p] = await Promise.all([db.tryGet('courses/' + e.courseId), getProgress(e.courseId)]);
    return c && { e, c, p, pct: lessonPct(c, p) };
  }));
  return items.filter(Boolean);
}
const lastLesson = ({ c, p }) => (c.outline || []).find((l) => l.id === p.last);
const studentState = ({ e, p, pct }) => {
  if (e.status !== 'active') return ENROLL_STATUS[e.status];
  const last = Math.max(0, ...Object.values(p.lessons || {}).map((l) => l.at || 0));
  if (!last) return Date.now() - e.createdAt < 14 * 864e5 ? 'حديث' : 'لم يبدأ';
  return Date.now() - last > 30 * 864e5 ? 'متوقف' : Date.now() - last > 14 * 864e5 && pct < 100 ? 'متعثر' : 'نشط';
};
export const courseRow = (x) => {
  const open = ['active', 'completed'].includes(x.e.status);
  return h('article', { class: 'resume' }, cover(x.c),
    h('div', {}, h('div', { class: 'row between' }, h('h3', {}, h('a', { href: (open ? '#/hub/' : '#/course/') + x.c.id }, x.c.title)), h('span', { class: 'badge' }, studentState(x))),
      progress(x.pct),
      h('div', { class: 'meta' }, h('span', {}, `${fmtNum(x.pct)}٪ من الدروس`), lastLesson(x) ? h('span', {}, `آخر درس: ${lastLesson(x).title}`) : null, x.e.expiresAt ? h('span', {}, 'ينتهي الوصول: ', fmtDate(x.e.expiresAt)) : null),
      open && h('div', { class: 'row' }, link(x.pct ? 'متابعة التعلّم' : 'ابدأ', `#/learn/${x.c.id}${x.p.last ? '/' + x.p.last : ''}`, { kind: 'sm', ic: 'play' }), link('مركز الدورة', '#/hub/' + x.c.id, { kind: 'ghost sm', ic: 'grid' }))));
};

route('app', async () => {
  const [items, facts, pub] = await Promise.all([enrolledWithCourses(), studentFacts(), published()]);
  const active = items.filter((x) => x.e.status === 'active');
  const tasks = (await Promise.all(active.map(async (x) => (await db.list(`courses/${x.c.id}/tasks`)).map((t) => ({ ...t, course: x.c }))))).flat()
    .filter((t) => !facts.subs.some((s) => s.taskId === t.id && !['in_progress', 'needs_changes'].includes(s.state))).sort((a, b) => (a.dueAt || 9e15) - (b.dueAt || 9e15));
  const quizzes = (await Promise.all(active.map(async (x) => (await db.list(`courses/${x.c.id}/quizzes`)).map((q) => ({ ...q, course: x.c }))))).flat()
    .filter((q) => !facts.attempts.some((a) => a.quizId === q.id && a.status !== 'progress') && (!q.closesAt || q.closesAt > Date.now()));
  const [regs, notes, ach] = await Promise.all([db.list('registrations', { where: [['uid', '==', uid()]] }), db.list('notifications', { where: [['to', '==', uid()]], sort: 'createdAt', desc: true }), computeAchievements(facts)]);
  const rec = recommend(pub, facts).slice(0, 3);
  const upcoming = regs.filter((r) => r.startAt > Date.now());
  const li = (ic, text, to, meta) => h('a', { class: 'item', href: '#/' + to }, icon(ic), h('span', { class: 'grow' }, text), meta && h('small', { class: 'muted' }, meta));
  const sec = (t, rows, none) => h('section', {}, h('h2', {}, t), rows.length ? h('div', { class: 'list' }, rows) : h('p', { class: 'muted' }, none));
  return [head(`أهلاً ${myName().split(' ')[0]}`, link('هويتي و QR', '#/app/identity', { kind: 'ghost', ic: 'qr-code' }), link('ملف أعمالي', '#/app/portfolio', { kind: 'ghost', ic: 'folder' })),
    !state.profile.onboardingDone && h('div', { class: 'note' }, 'أكمل إعداد تجربتك لتحصل على توصيات وخطة. ', h('a', { href: '#/onboarding' }, 'ابدأ الإعداد')),
    h('div', { class: 'stats' }, stat('دورات نشطة', fmtNum(active.length), 'book-open'), stat('متوسط التقدم', fmtNum(Math.round(items.reduce((s, x) => s + x.pct, 0) / (items.length || 1))) + '٪', 'trending'), stat('شهادات', fmtNum(facts.certs.length), 'certificate'), stat('النقاط', fmtNum(ach.points), 'star'), stat('المستوى', fmtNum(ach.level), 'trophy')),
    h('div', { class: 'two' },
      h('div', {},
        h('section', {}, h('h2', {}, 'تابع من حيث توقفت'),
          active.length ? h('div', { class: 'resumes' }, active.slice(0, 3).map(courseRow)) : items.length ? empty('لا دورات قيد التعلّم الآن.', link('دوراتي', '#/app/courses'), 'check-circle') : empty('لم تسجّل في دورة بعد.', link('تصفّح الدورات', '#/courses'), 'book-open')),
        sec('المطلوب منك', [...tasks.slice(0, 4).map((t) => li('assignment', t.title, `task/${t.course.id}/${t.id}`, t.dueAt ? (t.dueAt < Date.now() ? 'متأخر' : fmtDate(t.dueAt)) : '')), ...quizzes.slice(0, 3).map((q) => li('quiz', q.title, `quiz/${q.course.id}/${q.id}`, q.course.title))], 'لا مهام معلقة.')),
      h('div', {},
        upcoming.length ? sec('القادم', upcoming.slice(0, 4).map((r) => li('calendar', r.title, 'event/' + r.eventId, fmtDate(r.startAt, true))), '') : null,
        sec('إشعارات', notes.filter((n) => !n.read).slice(0, 4).map((n) => li('bell', n.title, n.link)), 'لا جديد.'),
        facts.skills.length ? sec('مهارات قيد التطوير', facts.skills.slice(0, 5).map((s) => li('target', s.skillName, 'app/skills', `مستوى ${s.level}/5`)), '') : null,
        sec('آخر الإنجازات', ach.badges.filter((b) => b.earned).slice(-3).map((b) => li('award', b.name, 'app/achievements')), 'أكمل أول درس لتبدأ.'))),
    rec.length ? [h('h2', {}, 'مقترحة لك'), grid(rec.map((r) => courseCard(r.c, h('small', { class: 'muted' }, r.why))))] : null];
}, { auth: true });

route('app/courses', async () => {
  const items = await enrolledWithCourses();
  if (!items.length) return [head('دوراتي'), empty('لم تسجّل في دورة بعد.', link('تصفّح الدورات', '#/courses'), 'book-open')];
  const groups = [['الكل', () => true], ['النشطة', (x) => x.e.status === 'active' && x.pct > 0], ['لم تبدأ', (x) => x.e.status === 'active' && !x.pct], ['المكتملة', (x) => x.e.status === 'completed'], ['المتوقفة', (x) => ['paused', 'pending'].includes(x.e.status)], ['الأرشيف', (x) => x.e.status === 'withdrawn' || (x.e.expiresAt && x.e.expiresAt < Date.now())]];
  return [head('دوراتي'), tabs(groups.map(([l, f]) => [l, () => { const r = items.filter(f); return r.length ? h('div', { class: 'resumes' }, r.map(courseRow)) : empty('لا توجد دورات هنا.'); }]))];
}, { auth: true });

route('app/programs', async () => {
  const joined = await db.list(`users/${uid()}/programs`);
  if (!joined.length) return [head('برامجي'), empty('لم تلتحق بمسار بعد.', link('استعرض المسارات', '#/programs'), 'layers')];
  const [items, facts] = await Promise.all([enrolledWithCourses(), studentFacts()]);
  const cards = await Promise.all(joined.map(async (j) => {
    const p = await db.tryGet('programs/' + j.id);
    if (!p) return null;
    const stages = await Promise.all((p.courseIds || []).map(async (id) => ({ c: await db.tryGet('courses/' + id), x: items.find((i) => i.c.id === id) })));
    const done = stages.filter((s) => s.x?.e.status === 'completed').length;
    const cur = stages.findIndex((s) => s.x?.e.status !== 'completed');
    const cert = facts.certs.find((c) => c.programId === p.id);
    return card(h('h3', {}, h('a', { href: '#/program/' + p.id }, p.title)), progress(Math.round((done / (stages.length || 1)) * 100)), h('p', {}, `المكتمل ${fmtNum(done)} من ${fmtNum(stages.length)}`),
      h('ol', {}, stages.map((s, i) => h('li', {}, s.c ? h('a', { href: '#/course/' + s.c.id }, s.c.title) : 'دورة غير متاحة', ' ', badge(s.x?.e.status === 'completed' ? 'مكتملة' : i === cur ? 'الحالية' : 'متبقية', s.x?.e.status === 'completed' ? 'ok' : i === cur ? 'info' : '')))),
      cert ? link('شهادة المسار', '#/cert/' + cert.id) : done === stages.length && stages.length ? btn('اطلب شهادة المسار', () => db.set(`certRequests/${uid()}_${p.id}`, { uid: uid(), userName: myName(), programId: p.id, courseId: '', courseTitle: p.title, status: 'pending', createdAt: db.now() }), { ok: 'أُرسل الطلب' }) : h('small', { class: 'muted' }, 'تستحق الشهادة بعد إكمال كل المراحل.'));
  }));
  return [head('برامجي'), grid(cards.filter(Boolean))];
}, { auth: true });

/* ---------- مشغل الدرس ---------- */
export function videoEmbed(url, onTime, start = 0) {
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return h('iframe', { src: `https://www.youtube-nocookie.com/embed/${yt[1]}`, title: 'فيديو الدرس', allowfullscreen: true, allow: 'encrypted-media; picture-in-picture' });
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return h('iframe', { src: `https://player.vimeo.com/video/${vm[1]}`, title: 'فيديو الدرس', allowfullscreen: true });
  const v = h(/\.(mp3|wav|m4a|ogg)$/i.test(url) ? 'audio' : 'video', { src: safeUrl(url), controls: true, preload: 'metadata', controlslist: 'nodownload', playsinline: true, style: 'width:100%' });
  if (start) v.addEventListener('loadedmetadata', () => { if (start < v.duration - 5) v.currentTime = start; });
  v.addEventListener('timeupdate', () => onTime?.(v));
  return v;
}

route('learn/:cid', ({ cid }) => lessonPage(cid), { auth: true, inner: true, live: false });
route('learn/:cid/:lid', ({ cid, lid }) => lessonPage(cid, lid), { auth: true, inner: true, live: false });

async function lessonPage(cid, lid) {
  const course = await db.tryGet('courses/' + cid);
  if (!course) return empty('الدورة غير متاحة.');
  const enr = await db.tryGet(`enrollments/${uid()}_${cid}`);
  const staff = isCourseStaff(course);
  if (!staff && !(enr && ['active', 'completed'].includes(enr.status))) return empty('سجّل في الدورة لتفتح الدروس.', link('صفحة الدورة', '#/course/' + cid), 'lock');
  if (!staff && enr.expiresAt && enr.expiresAt < Date.now()) return empty('انتهت مدة وصولك إلى هذه الدورة.', link('صفحة الدورة', '#/course/' + cid), 'lock');
  const [lessonsAll, quizzes, tasks, prog] = await Promise.all([db.list(`courses/${cid}/lessons`, { sort: 'order' }), db.list(`courses/${cid}/quizzes`), db.list(`courses/${cid}/tasks`), getProgress(cid)]);
  const lessons = lessonsAll.filter((l) => staff || l.status === 'published');
  const locked = (l) => !staff && l.prereq && !prog.lessons?.[l.prereq]?.done;
  const lesson = lessons.find((l) => l.id === lid) || lessons.find((l) => !prog.lessons?.[l.id]?.done && !locked(l)) || lessons[0];
  const save = () => (staff && !enr ? Promise.resolve() : db.set(`progress/${uid()}_${cid}`, { ...prog, lessons: prog.lessons || {} }));

  const outline = () => h('nav', { class: 'outline', 'aria-label': 'محتوى الدورة' },
    h('header', {}, h('h3', {}, 'المحتوى'), progress(lessonPct(course, prog)), h('small', { class: 'muted' }, `${fmtNum(lessons.filter((l) => prog.lessons?.[l.id]?.done).length)} من ${fmtNum(lessons.length)} مكتملة`)),
    h('ol', { class: 'thread' }, lessons.map((l, i) => {
      const done = prog.lessons?.[l.id]?.done;
      return [(i === 0 || lessons[i - 1].unit !== l.unit) && h('li', {}, h('small', { class: 'unit-name' }, l.unit || 'الوحدة ١')),
        h('li', { class: done ? 'done' : '' }, h('a', { href: `#/learn/${cid}/${l.id}`, class: locked(l) ? 'locked' : '', 'aria-current': l.id === lesson?.id ? 'page' : null },
          h('span', { class: 'node' }, done ? icon('check', 14) : locked(l) ? icon('lock', 14) : null), h('span', {}, l.title)))];
    })));

  let main;
  if (!lesson) main = empty('لم تُنشر دروس بعد.');
  else if (locked(lesson)) main = empty('أكمل الدرس السابق المطلوب أولاً.', link('اذهب إليه', `#/learn/${cid}/${lesson.prereq}`), 'lock');
  else {
    prog.lessons ||= {};
    const rec = (prog.lessons[lesson.id] ||= { pos: 0, secs: 0, started: db.now() });
    rec.at = db.now(); prog.last = lesson.id; save().catch(console.warn);
    // زمن التفاعل: يُحتسب والصفحة ظاهرة فقط
    const timer = setInterval(() => { if (!document.hidden) rec.secs += 15; }, 15000);
    let dirty = 0;
    const video = videoEmbed(lesson.video?.url || lesson.videoUrl, (v) => { rec.pos = Math.floor(v.currentTime); if (v.duration) rec.watched = Math.max(rec.watched || 0, Math.round((v.currentTime / v.duration) * 100)); if (Date.now() - dirty > 30000) { dirty = Date.now(); save().catch(() => {}); } }, rec.pos);
    onCleanup(() => { clearInterval(timer); save().catch(() => {}); });
    const idx = lessons.indexOf(lesson);
    const lq = quizzes.filter((q) => q.lessonId === lesson.id);
    const doneBtn = btn(rec.done ? 'مكتمل ✓' : 'أكملت الدرس', async () => {
      rec.done = !rec.done; rec.doneAt = rec.done ? db.now() : 0; await save();
      if (enr?.status === 'active' && (await completionCheck(course)).complete) { await db.update(`enrollments/${uid()}_${cid}`, { status: 'completed', completedAt: db.now() }); toast('أكملت الدورة! يمكنك طلب شهادتك.'); }
      render();
    }, { kind: rec.done ? 'ghost' : '', ic: 'check' });
    const video_ = () => video?.tagName === 'VIDEO' || video?.tagName === 'AUDIO' ? video : null;
    main = h('div', {},
      h('h1', {}, lesson.title), video,
      video_() && h('div', { class: 'row' }, h('label', {}, 'السرعة '), h('select', { style: 'width:auto', 'aria-label': 'سرعة التشغيل', onchange: (e) => (video.playbackRate = Number(e.target.value)) }, ['0.75', '1', '1.25', '1.5', '2'].map((s) => h('option', { value: s, selected: s === '1' }, s + '×')))),
      h('div', { class: 'lesson-nav' },
        idx > 0 ? link('السابق', `#/learn/${cid}/${lessons[idx - 1].id}`, { kind: 'ghost', ic: 'arrow-right' }) : null,
        btn('علامة مرجعية', () => db.set(`users/${uid()}/favorites/lesson_${lesson.id}`, { kind: 'lesson', ref: `${cid}/${lesson.id}`, title: `${lesson.title} — ${course.title}`, pos: rec.pos || 0, createdAt: db.now() }), { kind: 'ghost', ic: 'bookmark', ok: 'حُفظت العلامة' }),
        h('span', { class: 'spacer' }), doneBtn,
        idx < lessons.length - 1 ? link('التالي', `#/learn/${cid}/${lessons[idx + 1].id}`, { kind: 'ghost', ic: 'arrow-left' }) : null),
      tabs([
        ['الشرح', () => [lesson.text ? h('div', { class: 'card pre' }, lesson.text) : h('p', { class: 'muted' }, 'لا يوجد نص لهذا الدرس.'),
          lesson.activities?.length ? [h('h3', {}, 'اختبر نفسك'), lesson.activities.map((a) => { const [q, ans] = a.split('|'); return h('details', { class: 'card' }, h('summary', {}, q), h('p', {}, ans || 'فكّر ثم قارن مع الشرح.')); })] : null]],
        ['الملفات', () => lesson.files?.length ? h('div', { class: 'list' }, lesson.files.map((f) => h('div', { class: 'item' }, icon('file'), h('span', { class: 'grow' }, f.name), ext('تنزيل', f.url, 'download'), btn('لمكتبتي', () => db.set(`users/${uid()}/library/${randomId()}`, { title: f.name, url: f.url, topic: course.title, type: 'ملف', createdAt: db.now() }), { kind: 'ghost sm', ok: 'أضيف' })))) : empty('لا ملفات.')],
        ['ملاحظاتي', async () => {
          const box = h('div', { class: 'list' });
          const draw = async () => clear(box, (await db.list(`users/${uid()}/notes`)).filter((n) => n.lessonId === lesson.id).map((n) => h('div', { class: 'item' }, h('span', { class: 'grow pre' }, n.text), n.at ? h('small', {}, `د ${Math.floor(n.at / 60)}:${String(n.at % 60).padStart(2, '0')}`) : null)));
          await draw();
          return [form([{ name: 'text', label: 'ملاحظة جديدة', type: 'textarea', required: true }], {}, { onSubmit: async (v, f) => { await db.add(`users/${uid()}/notes`, { text: v.text, courseId: cid, lessonId: lesson.id, label: `${course.title} — ${lesson.title}`, at: rec.pos || 0, tag: '', createdAt: db.now() }); f.reset(); await draw(); } }), box];
        }],
        ['النقاش والأسئلة', async () => {
          const posts = (await db.list('posts', { where: [['courseId', '==', cid], ['hidden', '==', false], ['groupId', '==', '']] })).filter((p) => p.lessonId === lesson.id);
          return [form([{ name: 'title', label: 'سؤالك عن هذا الدرس', required: true }, { name: 'body', label: 'التفاصيل', type: 'textarea' }], {}, { submit: 'اطرح السؤال', onSubmit: async (v) => { const id = await db.add('posts', { uid: uid(), name: myName(), kind: 'question', title: v.title, body: v.body, files: [], tags: [], courseId: cid, lessonId: lesson.id, groupId: '', likes: [], hidden: false, createdAt: db.now() }); await notify(course.ownerId, `سؤال جديد: ${v.title}`, 'post/' + id); go('post/' + id); } }),
            h('div', { class: 'list' }, posts.map((p) => h('a', { class: 'item', href: '#/post/' + p.id }, icon('help'), h('span', { class: 'grow' }, p.title), h('small', {}, p.name))))];
        }],
        ['المرتبط بالدرس', () => {
          const lt = tasks.filter((t) => t.lessonId === lesson.id);
          return lq.length || lt.length ? h('div', { class: 'list' }, lq.map((q) => h('a', { class: 'item', href: `#/quiz/${cid}/${q.id}` }, icon('quiz'), h('span', { class: 'grow' }, q.title))), lt.map((t) => h('a', { class: 'item', href: `#/task/${cid}/${t.id}` }, icon('assignment'), h('span', { class: 'grow' }, t.title)))) : empty('لا اختبار ولا واجب لهذا الدرس.');
        }],
        ['المساعد الذكي', () => chatPanel()],
      ].filter(Boolean)));
  }

  // المرتبط بهذا الدرس ظاهر مباشرة تحته
  const linked = lesson && !locked(lesson) ? [...quizzes.filter((q) => q.lessonId === lesson.id).map((q) => h('a', { class: 'chip', href: `#/quiz/${cid}/${q.id}` }, icon('quiz', 16), q.title)), ...tasks.filter((t) => t.lessonId === lesson.id).map((t) => h('a', { class: 'chip', href: `#/task/${cid}/${t.id}` }, icon('assignment', 16), t.title))] : [];
  return [h('div', { class: 'player' }, h('div', {}, main, linked.length ? card(h('h3', {}, 'بعد هذا الدرس'), h('div', { class: 'row' }, linked)) : null), outline())];
}

/* ---------- ملاحظاتي والمفضلة ومكتبتي ---------- */
route('app/notes', async () => {
  const notes = await db.list(`users/${uid()}/notes`, { sort: 'createdAt', desc: true });
  const edit = (n) => { const m = modal(n ? 'تعديل ملاحظة' : 'ملاحظة جديدة', form([{ name: 'text', label: 'النص', type: 'textarea', required: true }, { name: 'tag', label: 'التصنيف' }], n || {}, { onSubmit: async (v) => { n ? await db.update(`users/${uid()}/notes/${n.id}`, v) : await db.add(`users/${uid()}/notes`, { ...v, label: '', courseId: '', lessonId: '', at: 0, createdAt: db.now() }); m.close(); render(); } })); };
  const tags = [...new Set(notes.map((n) => n.tag).filter(Boolean))], labels = [...new Set(notes.map((n) => n.label?.split(' — ')[0]).filter(Boolean))];
  return [head('ملاحظاتي', btn('ملاحظة جديدة', () => edit(), { ic: 'plus' }), btn('تصدير', () => download('notes.txt', notes.map((n) => `[${fmtDate(n.createdAt)}] ${n.label || n.tag || ''}\n${n.text}\n`).join('\n')), { kind: 'ghost', ic: 'download' })),
    filterable(notes, (r) => h('div', { class: 'list' }, r.map((n) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 'pre' }, n.text), h('small', { class: 'muted' }, `${n.label || ''} ${n.tag ? '#' + n.tag : ''} · ${fmtDate(n.createdAt)}`)),
      n.lessonId && link('الدرس', `#/learn/${n.courseId}/${n.lessonId}`, { kind: 'ghost sm' }), btn('', () => edit(n), { kind: 'ghost icon', ic: 'edit', title: 'تعديل' }), btn('', async () => { await db.del(`users/${uid()}/notes/${n.id}`); render(); }, { kind: 'ghost icon', ic: 'trash', title: 'حذف', confirm: 'حذف الملاحظة؟' })))),
    { search: (n) => `${n.text} ${n.label} ${n.tag}`, filters: [['التصنيف', tags.map((t) => [t, t]), (n, v) => n.tag === v], ['الدورة', labels.map((t) => [t, t]), (n, v) => n.label?.startsWith(v)]], emptyText: 'لا ملاحظات بعد.' })];
}, { auth: true });

const KINDS = { course: ['دورة', 'course/'], program: ['برنامج', 'program/'], instructor: ['مدرّب', 'instructor/'], lesson: ['درس', 'learn/'], event: ['فعالية', 'event/'], post: ['منشور', 'post/'], opportunity: ['فرصة', 'opportunity/'] };
route('app/favorites', async () => {
  const rows = await db.list(`users/${uid()}/favorites`, { sort: 'createdAt', desc: true });
  const lists = [...new Set(rows.map((r) => r.list).filter(Boolean))];
  return [head('المفضلة والعلامات'), filterable(rows, (r) => h('div', { class: 'list' }, r.map((f) => h('div', { class: 'item' }, badge(KINDS[f.kind]?.[0] || f.kind), h('a', { class: 'grow', href: '#/' + (KINDS[f.kind]?.[1] || '') + f.ref }, f.title),
    f.list && badge(f.list, 'info'), btn('قائمة', async () => { const n = prompt('اسم القائمة', f.list || ''); if (n != null) { await db.update(`users/${uid()}/favorites/${f.id}`, { list: n.slice(0, 40) }); render(); } }, { kind: 'ghost sm' }), btn('', async () => { await db.del(`users/${uid()}/favorites/${f.id}`); render(); }, { kind: 'ghost icon', ic: 'trash', title: 'إزالة' })))),
  { search: (f) => f.title, filters: [['النوع', Object.entries(KINDS).map(([k, v]) => [k, v[0]]), (f, v) => f.kind === v], ['القائمة', lists.map((l) => [l, l]), (f, v) => f.list === v]], emptyText: 'لا عناصر محفوظة.' })];
}, { auth: true });

route('app/library', async () => {
  const rows = await db.list(`users/${uid()}/library`, { sort: 'createdAt', desc: true });
  const topics = [...new Set(rows.map((r) => r.topic).filter(Boolean))];
  const addItem = () => { const m = modal('إضافة إلى مكتبتي', form([{ name: 'title', label: 'العنوان', required: true }, { name: 'topic', label: 'الموضوع' }, { name: 'type', label: 'النوع', type: 'select', options: ['ملف', 'كتاب', 'مرجع', 'رابط', 'ملخص'].map((x) => [x, x]) }, { name: 'url', label: 'رابط', type: 'url' }, { name: 'file', label: 'أو ملف', type: 'file' }], {}, { uploader: up, onSubmit: async (v) => { await db.add(`users/${uid()}/library`, { title: v.title, topic: v.topic, type: v.type, url: v.file?.url || v.url, createdAt: db.now() }); m.close(); render(); } })); };
  return [head('مكتبتي', btn('إضافة', addItem, { ic: 'plus' }), link('المكتبة العامة', '#/library', { kind: 'ghost' })), filterable(rows, (r) => h('div', { class: 'list' }, r.map((x) => h('div', { class: 'item' }, icon('book'), h('span', { class: 'grow' }, x.title, h('br'), h('small', { class: 'muted' }, `${x.type} · ${x.topic || ''}`)), x.url && ext('فتح', x.url), btn('', async () => { await db.del(`users/${uid()}/library/${x.id}`); render(); }, { kind: 'ghost icon', ic: 'trash', title: 'حذف', confirm: 'حذف من مكتبتك؟' })))), { search: (x) => x.title + x.topic, filters: [['الموضوع', topics.map((t) => [t, t]), (x, v) => x.topic === v]], emptyText: 'مكتبتك فارغة.' })];
}, { auth: true });
