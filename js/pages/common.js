// دوال مشتركة: مصدر واحد لكل حساب (التقدم، الدرجة، الإكمال)
import * as db from '../core/db.js';
import { h, icon, btn, badge, money, fmtNum, toast } from '../core/ui.js';
import { state, uid, is } from '../core/session.js';
import { thumb, upload } from '../core/files.js';

export const up = upload;
export const LEVELS = [['beginner', 'مبتدئ'], ['intermediate', 'متوسط'], ['advanced', 'متقدم']];
export const SKILL_LEVELS = ['—', 'مبتدئ', 'أساسي', 'متوسط', 'متقدم', 'محترف'];
export const MODES = [['self', 'ذاتي'], ['live', 'مباشر'], ['blended', 'مزيج']];
export const RULES = [['open', 'مفتوح'], ['free', 'مجاني'], ['closed', 'مغلق'], ['conditional', 'مشروط (بموافقة)'], ['approval', 'بموافقة الإدارة'], ['prereq', 'بعد إتمام دورة سابقة'], ['test', 'بعد اختبار مستوى'], ['subscription', 'ضمن اشتراك'], ['paid', 'مدفوع']];
export const COURSE_STATUS = { draft: ['مسودة', ''], review: ['قيد المراجعة', 'info'], published: ['منشورة', 'ok'], rejected: ['تحتاج تعديلاً', 'warn'], suspended: ['موقوفة', 'err'], archived: ['مؤرشفة', ''] };
export const ENROLL_STATUS = { pending: 'بانتظار الموافقة', active: 'نشط', paused: 'متوقف مؤقتاً', completed: 'مكتمل', withdrawn: 'منسحب' };
export const SUB_STATES = { not_started: ['لم يبدأ', ''], in_progress: ['قيد التنفيذ', 'info'], submitted: ['سُلّم', 'info'], under_review: ['قيد المراجعة', 'info'], needs_changes: ['يحتاج تعديلاً', 'warn'], resubmitted: ['أُعيد التسليم', 'info'], graded: ['قُيّم', 'ok'], approved: ['اعتُمد', 'ok'], late: ['متأخر', 'err'], cancelled: ['ملغي', ''] };
export const CERT_TYPES = { completion: 'شهادة إتمام', attendance: 'شهادة حضور', pass: 'شهادة اجتياز', skill: 'اعتماد مهارة', program: 'اعتماد برنامج', project: 'شهادة مشروع تطبيقي' };
export const CERT_STATUS = { valid: ['سارية', 'ok'], revoked: ['ملغاة', 'err'], review: ['تحتاج مراجعة', 'warn'], reissued: ['أُعيد إصدارها', 'warn'] };
export const stateBadge = (map, k) => badge(map[k]?.[0] || k, map[k]?.[1]);

export const published = () => db.list('courses', { where: [['status', '==', 'published']] });
export const categories = () => db.list('categories', { sort: 'name' });
export const skillsList = () => db.list('skills', { sort: 'name' });
export const asOptions = (rows, label = 'name') => rows.map((r) => [r.id, r[label] || r.title]);
export const rating = (c) => (c.ratingCount ? (c.ratingSum / c.ratingCount).toFixed(1) : null);

/* غلاف مولّد من تاج الشعار: ثابت لكل دورة ومختلف عن جيرانه */
const hash = (s) => [...String(s || '')].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
export function art(key, cls = 'cover') {
  const n = hash(key);
  return h('div', { class: `${cls} art t${n % 6} v${(n >>> 3) % 4}`, 'aria-hidden': 'true' });
}
export const cover = (c) => (c.cover?.url ? h('img', { class: 'cover', src: thumb(c.cover.url), alt: '', loading: 'lazy' }) : art(c.id || c.title));
export const courseCard = (c, extra) => {
  const lessons = (c.outline || []).length;
  return h('article', { class: 'course' },
    h('a', { class: 'cover-link', href: '#/course/' + c.id, tabindex: '-1', 'aria-hidden': 'true' }, cover(c)),
    h('h3', {}, h('a', { href: '#/course/' + c.id }, c.title)),
    h('p', {}, c.summary),
    h('div', { class: 'meta' },
      h('span', {}, icon('trending', 15), LEVELS.find((l) => l[0] === c.level)?.[1] || 'كل المستويات'),
      lessons ? h('span', {}, icon('play-circle', 15), `${fmtNum(lessons)} دروس`) : null,
      c.certEnabled && h('span', {}, icon('certificate', 15), 'بشهادة'),
      rating(c) && h('span', {}, icon('star', 15), rating(c)),
      h('b', {}, money(c.price))),
    extra);
};

export function favButton(kind, id, title) {
  if (!state.user) return null;
  const path = `users/${uid()}/favorites/${kind}_${id}`;
  const b = h('button', { type: 'button', class: 'btn ghost sm', 'aria-pressed': 'false' }, icon('bookmark', 16), 'حفظ');
  const paint = (on) => { b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? 'محفوظ' : 'حفظ'; };
  db.tryGet(path).then((d) => paint(!!d));
  b.onclick = async () => {
    const on = b.getAttribute('aria-pressed') === 'true';
    try {
      on ? await db.del(path) : await db.set(path, { kind, ref: id, title, list: '', createdAt: db.now() });
      paint(!on); toast(on ? 'أزيل من المفضلة' : 'أضيف إلى المفضلة');
    } catch { toast('تعذر الحفظ', 'err'); }
  };
  return b;
}

/* ---------- التقدم والإكمال ---------- */
export const myEnrollments = (id = uid()) => db.list('enrollments', { where: [['uid', '==', id]] });
export const getProgress = async (courseId, id = uid()) => (await db.tryGet(`progress/${id}_${courseId}`)) || { uid: id, courseId, lessons: {} };
export function lessonPct(course, prog) {
  const all = (course.outline || []).filter((l) => l.required !== false);
  if (!all.length) return 0;
  return Math.round((all.filter((l) => prog?.lessons?.[l.id]?.done).length / all.length) * 100);
}
export const attemptPct = (a) => {
  const total = (a.autoTotal || 0) + (a.manualTotal || 0);
  if (!total || a.status === 'progress' || a.correct == null || (a.manualTotal && a.manualScore == null)) return null;
  return Math.round(((a.correct + (a.manualScore || 0)) / total) * 100);
};

/** يفحص شروط إكمال الدورة لطالب ويعيد قائمة المتطلبات */
export async function completionCheck(course, studentId = uid(), asStaff = false) {
  const rules = course.completion || { lessons: true };
  const out = [];
  const where = asStaff ? [['courseId', '==', course.id]] : [['uid', '==', studentId]];
  const mine = (rows) => rows.filter((r) => r.courseId === course.id && (r.uid === studentId || r.members?.includes(studentId)));
  if (rules.lessons !== false) {
    const p = lessonPct(course, await getProgress(course.id, studentId));
    out.push({ label: 'الدروس الإلزامية', done: p === 100 || !(course.outline || []).length, detail: p + '%' });
  }
  if (rules.quizzes) {
    const [qs, ats] = await Promise.all([db.list(`courses/${course.id}/quizzes`), db.list('attempts', { where })]);
    for (const q of qs.filter((x) => !x.entry)) {
      const ok = mine(ats).some((a) => a.quizId === q.id && attemptPct(a) >= q.passPct);
      out.push({ label: 'اختبار: ' + q.title, done: ok });
    }
  }
  if (rules.tasks) {
    const tasks = await db.list(`courses/${course.id}/tasks`);
    let subs = asStaff ? await db.list('submissions', { where }) : await db.list('submissions', { where: [['members', 'array-contains', studentId]] });
    for (const t of tasks) out.push({ label: (t.kind === 'project' ? 'مشروع: ' : 'واجب: ') + t.title, done: mine(subs).some((s) => s.taskId === t.id && ['graded', 'approved'].includes(s.state) && s.score >= (t.maxScore || 0) / 2) });
  }
  if (rules.attendance) {
    const sessions = await db.list(`courses/${course.id}/sessions`);
    const att = await Promise.all(sessions.map((s) => db.tryGet(`courses/${course.id}/sessions/${s.id}/attendance/${studentId}`)));
    const n = att.filter((a) => a?.present).length;
    out.push({ label: 'الحضور (٧٥٪ على الأقل)', done: !sessions.length || n / sessions.length >= 0.75, detail: `${fmtNum(n)}/${fmtNum(sessions.length)}` });
  }
  return { items: out, complete: out.every((x) => x.done) };
}
export const checklist = (items) => h('ul', { class: 'list' }, items.map((i) => h('li', { class: 'row' }, icon(i.done ? 'check-circle' : 'minus-circle', 18), i.label, i.detail && h('small', { class: 'muted' }, i.detail))));
export const isCourseStaff = (c) => state.user && (c.ownerId === uid() || c.staffIds?.includes(uid()) || is('admin'));
export const myCourses = async () => {
  if (is('admin')) return db.list('courses');
  const [a, b] = await Promise.all([db.list('courses', { where: [['ownerId', '==', uid()]] }), db.list('courses', { where: [['staffIds', 'array-contains', uid()]] })]);
  return [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))];
};
export const reportBtn = (kind, path) => state.user && btn('إبلاغ', async () => {
  const reason = prompt('سبب البلاغ؟');
  if (!reason) return;
  await db.add('reports', { uid: uid(), kind, path, reason: reason.slice(0, 500), status: 'open', createdAt: db.now() });
  toast('وصلنا بلاغك وسيراجعه المشرف');
}, { kind: 'ghost sm', ic: 'flag' });
