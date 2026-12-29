// الواجبات والمشروعات: الحالات العشر، الفرق، مراجعة الأقران
import * as db from '../core/db.js';
import { route, render } from '../core/router.js';
import { h, icon, btn, link, card, empty, badge, head, table, tabs, fmtDate, fmtNum, ext, form, toast, UserError } from '../core/ui.js';
import { uid, myName, notify, randomId } from '../core/session.js';
import { myEnrollments, SUB_STATES, stateBadge, up, skillsList } from './common.js';

export const submissionState = (s, t) => (!s ? (t.dueAt && t.dueAt < Date.now() ? 'late' : 'not_started') : ['in_progress', 'needs_changes'].includes(s.state) && t.dueAt && t.dueAt < Date.now() ? 'late' : s.state);
const fileLinks = (files) => h('div', { class: 'row' }, (files || []).map((f) => ext(f.name, f.url, 'attachment')));

async function myWork(kind) {
  const [enr, subs] = await Promise.all([myEnrollments(), db.list('submissions', { where: [['members', 'array-contains', uid()]] })]);
  const tasks = (await Promise.all(enr.filter((e) => ['active', 'completed'].includes(e.status)).map(async (e) => (await db.list(`courses/${e.courseId}/tasks`)).map((t) => ({ ...t, courseId: e.courseId, courseTitle: e.courseTitle }))))).flat().filter((t) => t.kind === kind);
  return tasks.map((t) => ({ t, s: subs.find((s) => s.taskId === t.id) }));
}
function workPage(kind, title) {
  return async () => {
    const rows = await myWork(kind);
    const cols = [['العنوان', ({ t }) => h('a', { href: `#/task/${t.courseId}/${t.id}` }, t.title)], ['الدورة', ({ t }) => t.courseTitle], ['النوع', ({ t }) => (t.group ? 'جماعي' : 'فردي')], ['الحالة', ({ t, s }) => stateBadge(SUB_STATES, submissionState(s, t))], ['الموعد', ({ t }) => (t.dueAt ? fmtDate(t.dueAt, true) : '—')], ['الدرجة', ({ t, s }) => (s?.score != null ? `${fmtNum(s.score)}/${fmtNum(t.maxScore)}` : '—')]];
    const f = [['الكل', () => true], ['المطلوبة', ({ t, s }) => ['not_started', 'in_progress', 'needs_changes'].includes(submissionState(s, t))], ['المتأخرة', ({ t, s }) => submissionState(s, t) === 'late'], ['المسلَّمة', ({ s }) => ['submitted', 'resubmitted', 'under_review'].includes(s?.state)], ['المراجَعة', ({ s }) => ['graded', 'approved'].includes(s?.state)]];
    return [head(title), tabs(f.map(([l, fn]) => [l, () => table(cols, rows.filter(fn), 'لا يوجد شيء هنا.')]))];
  };
}
route('app/assignments', workPage('assignment', 'الواجبات'), { auth: true });
route('app/projects', workPage('project', 'مشروعاتي'), { auth: true });

route('task/:cid/:tid', async ({ cid, tid }) => {
  const [t, course, skills] = await Promise.all([db.tryGet(`courses/${cid}/tasks/${tid}`), db.tryGet('courses/' + cid), skillsList()]);
  if (!t) return empty('غير متاح لك. تأكد من تسجيلك في الدورة.', link('صفحة الدورة', '#/course/' + cid), 'lock');
  const [subs, teams, assigned, about] = await Promise.all([db.list('submissions', { where: [['members', 'array-contains', uid()]] }), t.group ? db.list('teams', { where: [['members', 'array-contains', uid()]] }) : [], db.list('peerAssign', { where: [['reviewer', '==', uid()]] }), db.list('peerReviews', { where: [['revieweeUid', '==', uid()]] })]);
  const team = teams.find((x) => x.taskId === tid);
  const s = subs.find((x) => x.taskId === tid);
  const st = submissionState(s, t);
  const key = t.group ? team?.id : uid();
  const id = s?.id || `${tid}_${key}`;
  const canEdit = !s || ['in_progress', 'needs_changes'].includes(s.state) || (t.allowResubmit && ['submitted', 'resubmitted'].includes(s.state));

  const save = async (v, submit) => {
    const prev = s?.state;
    const next = !submit ? (prev === 'needs_changes' ? 'needs_changes' : 'in_progress') : ['needs_changes', 'submitted', 'resubmitted'].includes(prev) ? 'resubmitted' : 'submitted';
    const doc = { text: v.text, files: v.files, stage: Number(v.stage || 0), state: next, updatedAt: db.now(), history: [...(s?.history || []), { at: db.now(), by: myName(), to: next }].slice(-30) };
    if (submit) { if (!v.text && !v.files.length) throw new UserError('أضف نصاً أو ملفاً قبل التسليم.'); doc.versions = [...(s?.versions || []), { at: db.now(), text: v.text, files: v.files }].slice(-10); doc.submittedAt = db.now(); }
    if (s) await db.update('submissions/' + id, doc);
    else await db.set('submissions/' + id, { ...doc, taskId: tid, taskTitle: t.title, kind: t.kind, courseId: cid, uid: uid(), userName: team?.name || myName(), members: team ? team.members : [uid()], createdAt: db.now() });
    if (submit) await notify(course.ownerId, `تسليم جديد: ${t.title}`, 'teach/grading');
    toast(submit ? 'سُلّم عملك' : 'حُفظت المسودة'); render();
  };

  let workArea;
  if (t.group && !team) workArea = h('div', { class: 'note warn' }, 'هذا عمل جماعي. ينشئ المدرّب الفرق ويضيفك إلى أحدها.');
  else if (!canEdit) workArea = card(h('h3', {}, 'تسليمك'), h('p', { class: 'pre' }, s.text), fileLinks(s.files));
  else {
    let submitting = true;
    const fm = form([t.stages?.length && { name: 'stage', label: 'المرحلة الحالية', type: 'select', options: t.stages.map((x, i) => [i, x]) }, { name: 'text', label: 'نص التسليم', type: 'textarea', rows: 6 }, { name: 'files', label: 'الملفات', type: 'files' }], s || {}, {
      uploader: up, submit: 'تسليم', okMsg: '', onSubmit: (v) => { const sub = submitting; submitting = true; return save(v, sub); },
      extra: h('button', { type: 'button', class: 'btn ghost', onclick: () => { submitting = false; fm.requestSubmit(); } }, 'حفظ مسودة'),
    });
    workArea = card(h('h3', {}, s?.state === 'needs_changes' ? 'عدّل وأعد التسليم' : 'تسليمك'), fm);
  }

  const teamCard = () => {
    const update = (patch) => db.update('teams/' + team.id, patch).then(render);
    return card(h('h3', {}, 'الفريق: ' + team.name), h('div', { class: 'row' }, Object.values(team.memberNames || {}).map((n) => badge(n))),
      h('h3', {}, 'المهام والمسؤوليات'), (team.todos || []).map((x, i) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: x.done, onchange: (e) => update({ todos: team.todos.map((y, j) => (j === i ? { ...y, done: e.target.checked } : y)) }) }), `${x.text} — ${team.memberNames?.[x.who] || ''}`)),
      form([{ name: 'text', label: 'مهمة جديدة', required: true }, { name: 'who', label: 'المسؤول', type: 'select', options: team.members.map((m) => [m, team.memberNames?.[m]]) }], {}, { submit: 'أضف', onSubmit: (v) => update({ todos: [...(team.todos || []), { ...v, done: false }] }) }),
      h('h3', {}, 'سجل المساهمات'), h('ul', {}, (team.logs || []).slice().reverse().map((l) => h('li', {}, `${l.by}: ${l.text} (${fmtDate(l.at)})`))),
      form([{ name: 'text', label: 'ماذا أنجزت؟', required: true }], {}, { submit: 'سجّل مساهمتي', onSubmit: (v) => update({ logs: [...(team.logs || []), { by: myName(), uid: uid(), text: v.text, at: db.now() }].slice(-60) }) }));
  };

  const peers = assigned.filter((p) => p.taskId === tid);
  const reviews = about.filter((r) => r.taskId === tid);
  return [head(t.title, link(course.title, '#/course/' + cid, { kind: 'ghost' })),
    h('div', { class: 'row' }, stateBadge(SUB_STATES, st), t.dueAt ? badge('التسليم ' + fmtDate(t.dueAt, true), st === 'late' ? 'err' : '') : null, badge(t.group ? 'جماعي' : 'فردي'), badge(`الدرجة من ${fmtNum(t.maxScore)}`)),
    h('div', { class: 'split' },
      h('div', {}, card(h('p', { class: 'pre' }, t.description), t.goal && h('p', {}, h('b', {}, 'الهدف: '), t.goal),
      [['المتطلبات', t.requirements], ['المخرجات', t.outputs], ['مراحل التنفيذ', t.stages], ['معايير التقييم', t.criteria]].map(([l, x]) => x?.length ? [h('b', {}, l), h('ul', {}, x.map((y) => h('li', {}, y)))] : null),
      t.skills?.length ? h('div', { class: 'row' }, t.skills.map((k) => badge(skills.find((x) => x.id === k)?.name || k))) : null)),
      h('div', {},
    s?.score != null && h('div', { class: 'note ok' }, h('b', {}, `درجتك ${fmtNum(s.score)} من ${fmtNum(t.maxScore)}`)),
    s?.feedback && h('div', { class: 'note' }, h('b', {}, 'ملاحظات المدرّب: '), h('span', { class: 'pre' }, s.feedback)),
    team && teamCard(), workArea)),
    s?.versions?.length > 1 ? card(h('h3', {}, 'الإصدارات'), h('ol', {}, s.versions.map((v) => h('li', {}, fmtDate(v.at, true), fileLinks(v.files))))) : null,
    s && ['graded', 'approved'].includes(s.state) && btn('أضفه إلى ملف أعمالي', async () => { await db.set(`portfolio/${uid()}_${tid}`, { uid: uid(), title: t.title, description: s.text || t.description, role: t.group ? `عضو في ${team?.name || 'فريق'}` : 'منفّذ العمل', skills: (t.skills || []).map((k) => skills.find((x) => x.id === k)?.name || k), files: s.files || [], links: [], category: course.title, courseId: cid, featured: false, visible: false, createdAt: db.now() }); toast('أضيف إلى ملف أعمالك (مخفي حتى تنشره)'); }, { kind: 'ghost', ic: 'folder-plus' }),
    peers.length ? [h('h2', {}, 'مراجعة أقران مطلوبة منك'), peers.map((p) => card(h('p', { class: 'pre' }, p.work?.text), fileLinks(p.work?.files),
      form([{ name: 'rating', label: 'التقييم العام', type: 'select', options: [5, 4, 3, 2, 1].map((n) => [n, `${n} من ٥`]) }, { name: 'good', label: 'ما أعجبك', type: 'textarea', required: true }, { name: 'improve', label: 'اقتراح للتحسين', type: 'textarea', required: true }], {}, { submit: 'أرسل المراجعة', okMsg: 'شكراً. هويتك مخفية عن صاحب العمل.', onSubmit: (v) => db.set('peerReviews/' + p.id, { courseId: cid, taskId: tid, revieweeUid: p.reviewee, rating: Number(v.rating), good: v.good, improve: v.improve, createdAt: db.now() }) })))] : null,
    reviews.length ? [h('h2', {}, 'مراجعات زملائك'), reviews.map((r) => card(badge(`${fmtNum(r.rating)} من ٥`), h('p', {}, r.good), h('p', {}, 'للتحسين: ', r.improve), btn('إبلاغ عن إساءة', () => db.add('reports', { uid: uid(), kind: 'peerReview', path: 'peerReviews/' + r.id, reason: 'مراجعة مسيئة', status: 'open', createdAt: db.now() }), { kind: 'ghost sm', ok: 'وصل البلاغ' })))] : null];
}, { live: false, auth: true, inner: true });
