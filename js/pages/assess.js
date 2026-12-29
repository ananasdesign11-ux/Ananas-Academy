// الاختبارات: المحاولة، التصحيح الآلي المحمي، تحليل الأخطاء، الاعتراضات
import * as db from '../core/db.js';
import { route, render, onCleanup } from '../core/router.js';
import { h, clear, icon, btn, link, card, empty, badge, head, table, fmtDate, fmtNum, ext, form, modal, toast, confirmBox, run, UserError, norm, stat } from '../core/ui.js';
import { uid, myName, notify } from '../core/session.js';
import { attemptPct, myEnrollments, skillsList, up, isCourseStaff } from './common.js';

export const QTYPES = [['mcq', 'اختيار من متعدد'], ['tf', 'صح أو خطأ'], ['short', 'إجابة قصيرة'], ['order', 'ترتيب عناصر'], ['match', 'مطابقة'], ['image', 'سؤال بصورة'], ['essay', 'مقالي'], ['practical', 'عملي'], ['file', 'رفع ملفات'], ['case', 'حالة تطبيقية']];
export const AUTO = ['mcq', 'tf', 'short', 'order', 'match', 'image'];
/** الصيغة الموحدة للإجابة (تُقارن حرفياً في قواعد الأمان) */
export const canon = (type, v) => (type === 'short' ? norm(v) : Array.isArray(v) ? v.join('||') : String(v ?? ''));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * التصحيح الآلي بلا خادم: القواعد ترفض أي عدد صحيح غير المساوي لعدد الإجابات المطابقة
 * للمفتاح، فنجرب من الأعلى حتى يُقبل. لا يمكن تزوير الدرجة ولا قراءة المفتاح.
 */
export async function gradeAttempt(id, autoTotal) {
  for (let k = autoTotal; k >= 0; k--) {
    try { await db.update('attempts/' + id, { correct: k }); return k; }
    catch (e) { if (e.code !== 'permission-denied') throw e; }
  }
  throw new UserError('تعذر التصحيح الآلي. سيصححه المدرّب.');
}

function answerInput(q, store) {
  const set = (v) => (store[q.id] = v);
  if (q.type === 'mcq' || q.type === 'image' || q.type === 'tf') {
    const opts = q.type === 'tf' ? ['صح', 'خطأ'] : q.options;
    return opts.map((o) => h('label', { class: 'opt' }, h('input', { type: 'radio', name: q.id, onchange: () => set(o) }), o));
  }
  if (q.type === 'short') return h('input', { 'aria-label': 'إجابتك', oninput: (e) => set(e.target.value) });
  if (q.type === 'order') {
    let items = shuffle(q.options); const box = h('ol');
    const draw = () => { set(items); clear(box, items.map((it, i) => h('li', { class: 'opt' }, h('span', { style: 'flex:1' }, it), ...[[-1, 'arrow-up', 'أعلى'], [1, 'arrow-down', 'أسفل']].map(([d, ic, l]) => h('button', { type: 'button', class: 'btn ghost sm', 'aria-label': l, disabled: i + d < 0 || i + d >= items.length, onclick: () => { [items[i], items[i + d]] = [items[i + d], items[i]]; draw(); } }, icon(ic, 16)))))); };
    draw(); return box;
  }
  if (q.type === 'match') {
    const rights = shuffle(q.rights); const chosen = q.options.map(() => '');
    return q.options.map((l, i) => h('div', { class: 'opt' }, h('span', { style: 'flex:1' }, l), h('select', { style: 'width:50%', 'aria-label': 'يطابق ' + l, onchange: (e) => { chosen[i] = e.target.value; set([...chosen]); } }, h('option', { value: '' }, 'اختر…'), rights.map((r) => h('option', { value: r }, r)))));
  }
  if (q.type === 'file' || q.type === 'practical') {
    const files = []; const list = h('div', { class: 'files' }); const text = h('textarea', { rows: 3, placeholder: 'وصف عملك (اختياري)', oninput: () => set({ text: text.value, files }) });
    return h('div', {}, text, h('input', { type: 'file', multiple: true, onchange: async (e) => { for (const f of e.target.files) { try { files.push(await up(f)); list.append(badge(f.name)); set({ text: text.value, files }); } catch (er) { toast(er.userMessage || 'فشل الرفع', 'err'); } } } }), list);
  }
  return h('textarea', { rows: 6, 'aria-label': 'إجابتك', oninput: (e) => set({ text: e.target.value, files: [] }) });
}

route('quiz/:cid/:qid', async ({ cid, qid }) => {
  const [course, quiz] = await Promise.all([db.tryGet('courses/' + cid), db.tryGet(`courses/${cid}/quizzes/${qid}`)]);
  if (!course || !quiz) return empty('الاختبار غير متاح لك. تأكد من تسجيلك في الدورة.', link('صفحة الدورة', '#/course/' + cid), 'lock');
  const mine = (await db.list('attempts', { where: [['uid', '==', uid()]] })).filter((a) => a.quizId === qid).sort((a, b) => a.n - b.n);
  const now = Date.now();
  const expired = (a) => a.status === 'progress' && quiz.timeLimit && now > a.startedAt + quiz.timeLimit * 6e4 + 6e4;
  const open = mine.find((a) => a.status === 'progress' && !expired(a));
  const why = quiz.opensAt && now < quiz.opensAt ? `يفتح ${fmtDate(quiz.opensAt, true)}` : quiz.closesAt && now > quiz.closesAt ? 'أُغلق الاختبار' : !open && quiz.maxAttempts && mine.length >= quiz.maxAttempts ? 'استنفدت المحاولات' : '';
  const stage = h('div');
  const history = () => mine.length ? [h('h2', {}, 'سجل المحاولات'), table([['المحاولة', (a) => fmtNum(a.n)], ['التاريخ', (a) => fmtDate(a.submittedAt || a.createdAt, true)], ['الدرجة', (a) => { const p = attemptPct(a); return expired(a) ? badge('انتهى وقتها دون تسليم', 'err') : a.status === 'progress' ? badge('قيد المحاولة', 'info') : p == null ? badge('بانتظار التصحيح', 'warn') : badge(fmtNum(p) + '٪', p >= quiz.passPct ? 'ok' : 'err'); }], ['', (a) => a.status !== 'progress' && link('التفاصيل', '#/attempt/' + a.id, { kind: 'ghost sm' })]], mine)] : null;

  const take = (attempt) => {
    const answers = {};
    const qs = quiz.shuffle ? shuffle(quiz.questions) : quiz.questions;
    const deadline = quiz.timeLimit ? attempt.startedAt + quiz.timeLimit * 6e4 : 0;
    const timer = h('div', { class: 'timer', role: 'timer' });
    const submit = async () => {
      const auto = {}, manual = {};
      for (const q of quiz.questions) {
        const v = answers[q.id];
        if (AUTO.includes(q.type)) auto[q.id] = v == null ? '' : canon(q.type, v);
        else manual[q.id] = v || { text: '', files: [] };
      }
      const autoTotal = Object.keys(auto).length, manualTotal = Object.keys(manual).length;
      await db.update('attempts/' + attempt.id, { answers: auto, manual, status: manualTotal ? 'submitted' : 'graded', submittedAt: db.now() });
      clearInterval(iv); window.removeEventListener('beforeunload', warn);
      if (autoTotal) await gradeAttempt(attempt.id, autoTotal);
      if (manualTotal) await notify(course.ownerId, `محاولة تنتظر التصحيح: ${quiz.title}`, 'teach/grading');
      location.hash = '#/attempt/' + attempt.id;
    };
    const sb = btn('تسليم الاختبار', async () => {
      const blank = quiz.questions.filter((q) => !answers[q.id]).length;
      if (blank && !(await confirmBox(`لم تجب عن ${blank} سؤال. هل تسلّم؟`, 'تسليم', false))) return;
      await submit();
    });
    let fired = false;
    const tick = () => { if (!deadline) return; const s = Math.max(0, Math.round((deadline - Date.now()) / 1000)); timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; timer.title = 'الوقت المتبقي'; timer.classList.toggle('low', s < 60); if (!s && !fired) { fired = true; clearInterval(iv); run(sb, submit, 'انتهى الوقت وسُلّمت إجاباتك'); } };
    const iv = setInterval(tick, 1000);
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    onCleanup(() => { clearInterval(iv); window.removeEventListener('beforeunload', warn); });
    // شريط يبين كم سؤالاً أُجيب والوقت المتبقي
    const done = h('span', {}), meter = h('i', { style: 'width:0%' });
    const count = () => { const n = qs.filter((q) => { const v = answers[q.id]; return Array.isArray(v) ? v.some(Boolean) : v && typeof v === 'object' ? v.text || v.files?.length : !!v; }).length; done.textContent = `${fmtNum(n)} من ${fmtNum(qs.length)}`; meter.style.width = `${(n / (qs.length || 1)) * 100}%`; };
    const box = h('div', { class: 'quiz', oninput: () => count(), onchange: () => count(), onclick: () => setTimeout(count) },
      h('div', { class: 'quiz-bar' }, done, h('div', { class: 'bar' }, meter), timer),
      qs.map((q, i) => h('fieldset', { class: 'card q' }, h('legend', {}, `${fmtNum(i + 1)}. ${q.text}`), q.image?.url && h('img', { src: q.image.url, alt: 'صورة السؤال' }), answerInput(q, answers))),
      h('div', { class: 'row end' }, sb));
    clear(stage, box);
    count();
    tick();
  };
  const start = async () => {
    const n = mine.length + 1, id = `${uid()}_${qid}_${n}`;
    await db.set('attempts/' + id, { uid: uid(), userName: myName(), courseId: cid, quizId: qid, quizTitle: quiz.title, n, status: 'progress', autoTotal: quiz.autoCount, manualTotal: quiz.questions.length - quiz.autoCount, startedAt: db.now(), createdAt: db.now(), answers: {}, manual: {}, history: [] });
    take({ id, startedAt: Date.now() });
  };
  const info = (label, value) => h('div', { class: 'stat' }, h('b', {}, value), h('span', {}, label));
  clear(stage, h('div', { class: 'quiz-intro' },
    h('div', { class: 'stats' }, info('سؤال', fmtNum(quiz.questions.length)), info('للنجاح', fmtNum(quiz.passPct) + '٪'), info('دقيقة', quiz.timeLimit ? fmtNum(quiz.timeLimit) : 'مفتوح'), info('محاولاتك', quiz.maxAttempts ? `${fmtNum(mine.filter((a) => a !== open).length)}/${fmtNum(quiz.maxAttempts)}` : fmtNum(mine.filter((a) => a !== open).length))),
    why ? h('div', { class: 'note warn' }, why) : open ? btn('متابعة المحاولة المفتوحة', () => take(open), { kind: 'lg', ic: 'play' }) : btn(mine.length ? 'محاولة جديدة' : 'ابدأ الاختبار', start, { kind: 'lg', ic: 'play' })),
    history());
  return [head(quiz.title, link(course.title, '#/course/' + cid, { kind: 'ghost' })), stage];
}, { live: false, auth: true, inner: true });

route('attempt/:id', async ({ id }) => {
  const a = await db.tryGet('attempts/' + id);
  if (!a) return empty('المحاولة غير متاحة.');
  const [quiz, course, objections, skills] = await Promise.all([db.tryGet(`courses/${a.courseId}/quizzes/${a.quizId}`), db.tryGet('courses/' + a.courseId), db.list('objections', { where: [a.uid === uid() ? ['uid', '==', uid()] : ['courseId', '==', a.courseId]] }), skillsList()]);
  const staff = course && isCourseStaff(course);
  const key = staff || quiz?.showAnswers ? await db.tryGet(`courses/${a.courseId}/keys/${a.quizId}`) : null;
  const pct = attemptPct(a);
  const needsGrade = a.status !== 'progress' && a.autoTotal && a.correct == null && a.uid === uid();
  const obj = objections.filter((o) => o.attemptId === id);
  const object = (q) => { const m = modal('طلب مراجعة', form([{ name: 'reason', label: 'سبب الاعتراض', type: 'textarea', required: true }, { name: 'files', label: 'دليل (اختياري)', type: 'files' }], {}, { uploader: up, submit: 'إرسال', onSubmit: async (v) => { await db.add('objections', { uid: uid(), userName: myName(), courseId: a.courseId, attemptId: id, question: q.text, reason: v.reason, files: v.files, status: 'open', decision: '', createdAt: db.now() }); await notify(course?.ownerId, 'اعتراض جديد على درجة', 'teach/grading'); m.close(); render(); } })); };
  return [head('نتيجة: ' + (a.quizTitle || ''), link('العودة للاختبار', `#/quiz/${a.courseId}/${a.quizId}`, { kind: 'ghost' })),
    needsGrade && btn('احسب النتيجة', async () => { await gradeAttempt(id, a.autoTotal); render(); }),
    h('div', { class: 'stats' }, stat('الدرجة', pct == null ? '—' : fmtNum(pct) + '٪', 'target', pct == null ? 'تظهر بعد تصحيح الأسئلة المقالية' : '(الصحيح الآلي + درجة المدرّب) ÷ عدد الأسئلة'), stat('صحيحة آلياً', a.correct == null ? '—' : `${fmtNum(a.correct)}/${fmtNum(a.autoTotal)}`, 'check-circle'), pct != null && stat('النتيجة', pct >= (quiz?.passPct || 0) ? 'ناجح' : 'يحتاج إعادة', 'award')),
    a.feedback && h('div', { class: 'note' }, h('b', {}, 'ملاحظة المدرّب: '), a.feedback),
    quiz?.skills?.length ? h('p', {}, 'المهارات المقاسة: ', quiz.skills.map((s) => badge(skills.find((x) => x.id === s)?.name || s))) : null,
    h('h2', {}, 'مراجعة الإجابات'), !key && h('p', { class: 'muted' }, 'المدرّب لا يعرض الإجابات الصحيحة لهذا الاختبار.'),
    (quiz?.questions || []).map((q, i) => {
      const auto = AUTO.includes(q.type), mine = auto ? a.answers?.[q.id] : a.manual?.[q.id]?.text;
      const right = key?.key?.[q.id];
      return card(h('b', {}, `${fmtNum(i + 1)}. ${q.text}`), h('p', { class: 'pre' }, 'إجابتك: ', String(mine || '—').replaceAll('||', ' ← ')),
        (a.manual?.[q.id]?.files || []).map((f) => ext(f.name, f.url, 'attachment')),
        key && auto && h('p', {}, badge(mine === right ? 'صحيحة' : 'خاطئة', mine === right ? 'ok' : 'err'), mine !== right && ` الصحيح: ${String(right).replaceAll('||', ' ← ')}`),
        key?.explain?.[q.id] && h('p', { class: 'muted' }, key.explain[q.id]),
        a.uid === uid() && a.status !== 'progress' && btn('اعتراض', () => object(q), { kind: 'ghost sm' }));
    }),
    obj.length ? [h('h2', {}, 'الاعتراضات'), obj.map((o) => card(h('b', {}, o.question), h('p', {}, o.reason), badge(o.status === 'open' ? 'قيد المراجعة' : o.status === 'accepted' ? 'مقبول' : 'مرفوض', o.status === 'accepted' ? 'ok' : o.status === 'open' ? 'info' : 'err'), o.decision && h('p', {}, 'القرار: ', o.decision)))] : null,
    a.history?.length ? [h('h2', {}, 'سجل التعديلات'), h('ul', {}, a.history.map((x) => h('li', {}, `${fmtDate(x.at, true)} — ${x.by}: ${x.note}`)))] : null];
}, { auth: true, inner: true });

route('app/assessments', async () => {
  const [enr, attempts] = await Promise.all([myEnrollments(), db.list('attempts', { where: [['uid', '==', uid()]] })]);
  const quizzes = (await Promise.all(enr.filter((e) => ['active', 'completed'].includes(e.status)).map(async (e) => (await db.list(`courses/${e.courseId}/quizzes`)).map((q) => ({ ...q, courseId: e.courseId, courseTitle: e.courseTitle }))))).flat();
  const status = (q) => { const m = attempts.filter((a) => a.quizId === q.id); if (!m.length) return q.closesAt && q.closesAt < Date.now() ? ['فاتك', 'err'] : ['لم يبدأ', '']; if (m.some((a) => a.status === 'progress')) return ['قيد المحاولة', 'info']; const best = Math.max(...m.map((a) => attemptPct(a) ?? -1)); return best < 0 ? ['بانتظار التصحيح', 'warn'] : best >= q.passPct ? [`مكتمل ${fmtNum(best)}٪`, 'ok'] : [`يحتاج إعادة ${fmtNum(best)}٪`, 'err']; };
  return [head('الاختبارات'), table([['الاختبار', (q) => h('a', { href: `#/quiz/${q.courseId}/${q.id}` }, q.title)], ['الدورة', (q) => q.courseTitle], ['الحالة', (q) => badge(...status(q))], ['الإغلاق', (q) => (q.closesAt ? fmtDate(q.closesAt, true) : '—')]], quizzes, 'لا اختبارات متاحة. سجّل في دورة أولاً.')];
}, { auth: true });
