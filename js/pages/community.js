// المجتمع، المجموعات، الرسائل، الفرص، المؤسسة، الدعم، الاشتراكات
import * as db from '../core/db.js';
import { route, go, render, onCleanup } from '../core/router.js';
import { h, clear, icon, btn, link, card, grid, empty, badge, head, table, filterable, tabs, stat, fmtDate, fmtNum, money, ext, form, modal, toast, UserError, norm, run } from '../core/ui.js';
import { state, uid, myName, is, notify, audit, randomId } from '../core/session.js';
import { up, reportBtn, favButton, skillsList, attemptPct, stateBadge, CERT_TYPES } from './common.js';

const newPost = (v, extra) => ({ uid: uid(), name: myName(), kind: v.kind || 'post', title: v.title || '', body: v.body || '', files: v.files || [], tags: v.tags || [], category: v.category || '', courseId: '', lessonId: '', groupId: '', likes: [], hidden: false, createdAt: db.now(), ...extra });
const likeBtn = (path, item) => {
  const on = () => item.likes?.includes(uid());
  const b = h('button', { type: 'button', class: 'btn ghost sm', 'aria-pressed': String(!!on()), disabled: !state.user }, icon('heart', 16), h('span', {}, fmtNum(item.likes?.length)));
  b.onclick = () => run(b, async () => { const was = on(); await db.update(path, { likes: was ? db.without(uid()) : db.union(uid()) }); item.likes = was ? item.likes.filter((x) => x !== uid()) : [...(item.likes || []), uid()]; b.setAttribute('aria-pressed', String(!was)); b.lastChild.textContent = fmtNum(item.likes.length); });
  return b;
};
const postCard = (p) => h('div', { class: 'card' }, h('div', { class: 'row between' }, h('small', { class: 'muted' }, `${p.name} · ${fmtDate(p.createdAt)}`), h('div', { class: 'row' }, p.pinned && badge('مميز', 'info'), p.kind === 'question' && badge(p.acceptedReplyId ? 'سؤال · أُجيب' : 'سؤال', p.acceptedReplyId ? 'ok' : 'warn'))),
  h('h3', {}, h('a', { href: '#/post/' + p.id }, p.title || p.body.slice(0, 60))), h('p', { class: 'pre' }, p.body.slice(0, 280)), h('div', { class: 'row' }, (p.tags || []).map((t) => badge('#' + t)), likeBtn('posts/' + p.id, p)));

function composer(extra, after, similarPool = []) {
  const hint = h('div');
  const f = form([{ name: 'kind', label: 'النوع', type: 'select', options: [['post', 'منشور'], ['question', 'سؤال']] }, { name: 'title', label: 'العنوان', required: true }, { name: 'body', label: 'النص', type: 'textarea' }, { name: 'tags', label: 'وسوم (سطر لكل وسم)', type: 'lines', rows: 2 }, { name: 'files', label: 'صور وملفات', type: 'files' }], {}, {
    uploader: up, submit: 'نشر', okMsg: 'نُشر', onSubmit: async (v) => { const id = await db.add('posts', newPost(v, extra)); after(id); },
  });
  f.querySelector('[name=title]').addEventListener('input', (e) => {
    const words = norm(e.target.value).split(' ').filter((w) => w.length > 2);
    const sim = words.length ? similarPool.filter((p) => p.kind === 'question' && words.filter((w) => norm(p.title).includes(w)).length >= Math.min(2, words.length)).slice(0, 3) : [];
    clear(hint, sim.length ? h('div', { class: 'note' }, 'أسئلة مشابهة قد تجيبك: ', sim.map((p) => h('div', {}, h('a', { href: '#/post/' + p.id }, p.title)))) : null);
  });
  f.querySelector('[name=title]').parentElement.after(hint);
  return f;
}

route('community', async ({ query }) => {
  const where = [['hidden', '==', false], ['groupId', '==', '']];
  if (query.course) where.push(['courseId', '==', query.course]);
  const [posts, groups] = await Promise.all([db.list('posts', { where, sort: 'createdAt', desc: true }), state.user ? db.list('groups') : []]);
  const write = () => { const m = modal('مشاركة جديدة', composer({ courseId: query.course || '' }, (id) => { m.close(); go('post/' + id); }, posts), { wide: true }); };
  const tags = [...new Set(posts.flatMap((p) => p.tags || []))];
  const feed = () => filterable(posts, (r) => r.slice(0, 60).map(postCard), { search: (p) => `${p.title} ${p.body} ${p.tags}`, filters: [['النوع', [['post', 'منشورات'], ['question', 'أسئلة'], ['open', 'أسئلة بلا إجابة'], ['pinned', 'المميزة']], (p, v) => (v === 'open' ? p.kind === 'question' && !p.acceptedReplyId : v === 'pinned' ? p.pinned : p.kind === v)], ['الوسم', tags.map((t) => [t, t]), (p, v) => p.tags?.includes(v)]], sorts: [['الأحدث', (a, b) => b.createdAt - a.createdAt], ['الأكثر تفاعلاً', (a, b) => (b.likes?.length || 0) - (a.likes?.length || 0)]], emptyText: 'لا مشاركات بعد. كن أول من يكتب.' });
  const groupList = () => [state.user && btn('مجموعة جديدة', () => { const m = modal('مجموعة جديدة', form([{ name: 'name', label: 'الاسم', required: true }, { name: 'description', label: 'الوصف', type: 'textarea' }, { name: 'rules', label: 'قواعد المجموعة', type: 'textarea' }, { name: 'private', label: 'خاصة (العضوية بموافقة)', type: 'checkbox' }], {}, { onSubmit: async (v) => { const id = await db.add('groups', { ...v, ownerId: uid(), mods: [uid()], members: [uid()], pending: [], names: { [uid()]: myName() }, createdAt: db.now() }); m.close(); go('group/' + id); } })); }, { ic: 'plus' }),
    !state.user ? empty('سجّل الدخول لترى المجموعات.') : groups.length ? grid(groups.map((g) => h('a', { class: 'card', href: '#/group/' + g.id }, h('h3', {}, g.name), h('p', { class: 'muted' }, g.description), h('div', { class: 'row' }, badge(g.private ? 'خاصة' : 'عامة'), badge(`${fmtNum(g.members?.length)} عضو`))))) : empty('لا مجموعات بعد.', null, 'users')];
  return [head(query.course ? 'مجتمع الدورة' : 'المجتمع', state.user ? btn('اكتب', write, { ic: 'pencil' }) : link('سجّل للمشاركة', '#/login?next=community'), state.user && link('الرسائل', '#/messages', { kind: 'ghost', ic: 'message' }), link('القواعد', '#/p/rules', { kind: 'ghost' })), tabs([['المشاركات', feed], ['المجموعات', groupList]])];
});

route('post/:id', async ({ id }) => {
  const p = await db.tryGet('posts/' + id);
  if (!p || (p.hidden && !is('admin', 'content', 'supervisor'))) return empty('هذه المشاركة غير متاحة.');
  const replies = await db.list(`posts/${id}/replies`, { sort: 'createdAt' });
  const mine = p.uid === uid();
  const replyForm = (parentId, label) => form([{ name: 'body', label, type: 'textarea', required: true, rows: 3 }], {}, { submit: 'رد', okMsg: 'أضيف ردك', onSubmit: async (v) => { await db.add(`posts/${id}/replies`, { uid: uid(), name: myName(), body: v.body, parentId, likes: [], hidden: false, createdAt: db.now() }); await notify(p.uid, `رد جديد على «${p.title}»`, 'post/' + id); render(); } });
  const reply = (r, child) => h('div', { class: 'card', style: child ? 'margin-inline-start:32px' : '' }, h('small', { class: 'muted' }, `${r.name} · ${fmtDate(r.createdAt, true)}`), p.acceptedReplyId === r.id && badge('الإجابة المعتمدة', 'ok'), h('p', { class: 'pre' }, r.hidden ? 'أُخفي هذا الرد.' : r.body),
    h('div', { class: 'row' }, likeBtn(`posts/${id}/replies/${r.id}`, r), reportBtn('reply', `posts/${id}/replies/${r.id}`),
      p.kind === 'question' && (mine || is('instructor', 'admin')) && p.acceptedReplyId !== r.id && btn('اعتماد الإجابة', async () => { await db.update('posts/' + id, { acceptedReplyId: r.id }); render(); }, { kind: 'ghost sm' }),
      (r.uid === uid() || is('admin', 'content', 'supervisor')) && btn('حذف', async () => { await db.del(`posts/${id}/replies/${r.id}`); render(); }, { kind: 'ghost sm', confirm: 'حذف الرد؟' }),
      state.user && !child && h('details', {}, h('summary', {}, 'رد'), replyForm(r.id, 'ردك على التعليق'))));
  const top = replies.filter((r) => !r.parentId).sort((a, b) => (b.id === p.acceptedReplyId) - (a.id === p.acceptedReplyId) || (b.likes?.length || 0) - (a.likes?.length || 0));
  return [head(p.title, favButton('post', id, p.title)), h('small', { class: 'muted' }, `${p.name} · ${fmtDate(p.createdAt, true)}`), h('div', { class: 'card pre' }, p.body),
    h('div', { class: 'row' }, (p.files || []).map((f) => (f.type?.startsWith('image/') ? h('img', { src: f.url, alt: f.name, style: 'max-height:260px;border-radius:12px' }) : ext(f.name, f.url, 'attachment')))),
    h('div', { class: 'row' }, likeBtn('posts/' + id, p), reportBtn('post', 'posts/' + id), btn('مشاركة', async () => { await navigator.clipboard.writeText(location.href); toast('نُسخ الرابط'); }, { kind: 'ghost sm', ic: 'share' }),
      mine && btn('تعديل', () => { const m = modal('تعديل', form([{ name: 'title', label: 'العنوان', required: true }, { name: 'body', label: 'النص', type: 'textarea' }], p, { onSubmit: async (v) => { await db.update('posts/' + id, v); m.close(); render(); } })); }, { kind: 'ghost sm' }),
      (mine || is('admin', 'content', 'supervisor')) && btn('حذف', async () => { await db.del('posts/' + id); go('community'); }, { kind: 'ghost sm', confirm: 'حذف المشاركة نهائياً؟' })),
    h('h2', {}, `الردود (${fmtNum(replies.length)})`), top.map((r) => [reply(r), replies.filter((x) => x.parentId === r.id).map((x) => reply(x, true))]),
    state.user ? card(replyForm('', 'أضف رداً')) : link('سجّل للرد', '#/login?next=post/' + id)];
}, { inner: true });

route('group/:id', async ({ id }) => {
  const g = await db.tryGet('groups/' + id);
  if (!g) return empty('المجموعة غير متاحة.');
  const member = state.user && g.members.includes(uid()), mod = state.user && (g.mods.includes(uid()) || is('admin'));
  const patch = (x) => db.update('groups/' + id, x).then(render);
  const posts = !g.private || member ? await db.list('posts', { where: [['groupId', '==', id], ['hidden', '==', false]], sort: 'createdAt', desc: true }) : [];
  let action;
  if (!state.user) action = link('سجّل للانضمام', '#/login?next=group/' + id);
  else if (member) action = g.ownerId !== uid() && btn('مغادرة', () => patch({ members: db.without(uid()), mods: db.without(uid()) }), { kind: 'ghost', confirm: 'مغادرة المجموعة؟' });
  else if (g.pending?.includes(uid())) action = badge('طلبك قيد المراجعة', 'info');
  else action = btn(g.private ? 'اطلب العضوية' : 'انضم', async () => { await patch(g.private ? { pending: db.union(uid()), [`names.${uid()}`]: myName() } : { members: db.union(uid()), [`names.${uid()}`]: myName() }); if (g.private) await notify(g.ownerId, `طلب عضوية في ${g.name}`, 'group/' + id); });
  const nm = (m) => g.names?.[m] || 'عضو';
  return [head(g.name, action), h('p', {}, g.description), g.rules && h('div', { class: 'note' }, h('b', {}, 'القواعد: '), g.rules),
    mod && g.pending?.length ? card(h('h3', {}, 'طلبات العضوية'), g.pending.map((m) => h('div', { class: 'row between' }, nm(m), h('div', { class: 'row' }, btn('قبول', async () => { await patch({ members: db.union(m), pending: db.without(m) }); await notify(m, `قُبلت في ${g.name}`, 'group/' + id); }, { kind: 'sm' }), btn('رفض', () => patch({ pending: db.without(m) }), { kind: 'ghost sm' }))))) : null,
    tabs([['المشاركات', () => [member && btn('موضوع جديد', () => { const m = modal('موضوع جديد', composer({ groupId: id }, () => { m.close(); render(); }, posts), { wide: true }); }, { ic: 'plus' }), posts.length ? posts.map(postCard) : empty(g.private && !member ? 'المحتوى للأعضاء فقط.' : 'لا مشاركات بعد.')]],
      ['الأعضاء', () => h('div', { class: 'list' }, g.members.map((m) => h('div', { class: 'item' }, h('span', { class: 'grow' }, nm(m)), g.mods.includes(m) && badge('مشرف'), mod && m !== g.ownerId && [btn(g.mods.includes(m) ? 'إلغاء الإشراف' : 'تعيين مشرف', () => patch({ mods: g.mods.includes(m) ? db.without(m) : db.union(m) }), { kind: 'ghost sm' }), btn('إزالة', () => patch({ members: db.without(m), mods: db.without(m) }), { kind: 'ghost sm', confirm: 'إزالة العضو؟' })])))]]),
    mod && btn('حذف المجموعة', async () => { await db.del('groups/' + id); go('community'); }, { kind: 'ghost', confirm: 'حذف المجموعة؟' })];
}, { inner: true });

/* ---------- الرسائل ---------- */
export async function openDirect(to, toName) {
  const id = [uid(), to].sort().join('_');
  if (!(await db.tryGet('conversations/' + id))) await db.set('conversations/' + id, { members: [uid(), to].sort(), names: { [uid()]: myName(), [to]: toName || 'عضو' }, isGroup: false, title: '', lastText: '', lastAt: db.now() });
  return id;
}
const convTitle = (c) => c.title || c.members.filter((m) => m !== uid()).map((m) => c.names?.[m]).join('، ');

route('messages', async ({ query }) => {
  if (query.to) { const id = await openDirect(query.to, query.name); setTimeout(() => go('chat/' + id)); return h('p', {}, 'جارٍ فتح المحادثة…'); }
  const box = h('div', { class: 'list' });
  onCleanup(db.watch('conversations', { where: [['members', 'array-contains', uid()]], sort: 'lastAt', desc: true }, (rows) => clear(box, rows.length ? rows.map((c) => h('a', { class: 'item', href: '#/chat/' + c.id }, icon(c.isGroup ? 'users' : 'user'), h('span', { class: 'grow' }, convTitle(c), h('br'), h('small', { class: 'muted' }, c.lastText)), h('small', {}, fmtDate(c.lastAt)))) : empty('لا محادثات. افتح الملف العام لعضو واضغط «مراسلة».', link('المجتمع', '#/community'), 'message'))));
  const newGroup = async () => {
    const convs = await db.list('conversations', { where: [['members', 'array-contains', uid()]] });
    const people = new Map(); convs.forEach((c) => c.members.forEach((m) => m !== uid() && people.set(m, c.names?.[m])));
    if (!people.size) return toast('تحتاج محادثة فردية واحدة على الأقل أولاً', 'info');
    const m = modal('محادثة جماعية', form([{ name: 'title', label: 'الاسم', required: true }, { name: 'who', label: 'الأعضاء', type: 'multi', options: [...people] }], {}, { onSubmit: async (v) => { const id = db.newId('conversations'); await db.set('conversations/' + id, { members: [uid(), ...v.who], names: { [uid()]: myName(), ...Object.fromEntries(v.who.map((w) => [w, people.get(w)])) }, isGroup: true, title: v.title, lastText: '', lastAt: db.now() }); m.close(); go('chat/' + id); } }));
  };
  return [head('الرسائل', btn('محادثة جماعية', newGroup, { kind: 'ghost', ic: 'users' })), box];
}, { auth: true });

route('chat/:id', async ({ id }) => {
  const c = await db.tryGet('conversations/' + id);
  if (!c) return empty('المحادثة غير متاحة.');
  const other = !c.isGroup && c.members.find((m) => m !== uid());
  const block = (await db.tryGet('blocks/' + uid()))?.list || [];
  const box = h('div', { class: 'chat', 'aria-live': 'polite' });
  let all = [], term = '';
  const draw = () => { clear(box, all.filter((m) => !term || norm(m.text).includes(norm(term))).map((m) => h('div', { class: `msg ${m.uid === uid() ? 'mine' : ''}` }, c.isGroup && h('small', {}, m.name), m.replyTo && h('small', { style: 'display:block;opacity:.7' }, '↩ ' + m.replyTo), h('div', { class: 'pre' }, m.text), m.file && h('a', { href: m.file.url, target: '_blank', rel: 'noopener' }, '📎 ' + m.file.name), h('small', { style: 'display:block;opacity:.6' }, fmtDate(m.createdAt, true)),
    m.uid !== uid() && h('button', { type: 'button', class: 'linklike', style: 'color:inherit', onclick: () => { replyTo = m.text.slice(0, 60); input.focus(); input.placeholder = 'رد على: ' + replyTo; } }, 'رد')))); box.scrollTop = box.scrollHeight; };
  onCleanup(db.watch(`conversations/${id}/messages`, { sort: 'createdAt' }, (rows) => { all = rows; draw(); }, () => toast('تعذر تحميل الرسائل', 'err')));
  let replyTo = '', file = null;
  const input = h('input', { 'aria-label': 'رسالتك', placeholder: 'اكتب رسالة…', autocomplete: 'off' });
  const fileIn = h('input', { type: 'file', 'aria-label': 'إرفاق ملف', onchange: async (e) => { try { file = await up(e.target.files[0]); toast('الملف جاهز للإرسال'); } catch (er) { toast(er.userMessage || 'فشل الرفع', 'err'); } } });
  const send = h('form', { class: 'row', style: 'margin-top:8px', onsubmit: async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text && !file) return;
    input.value = '';
    try {
      await db.add(`conversations/${id}/messages`, { uid: uid(), name: myName(), text: text.slice(0, 4000), file, replyTo, createdAt: db.now() });
      await db.update('conversations/' + id, { lastText: (text || file.name).slice(0, 80), lastAt: db.now() });
      if (other) notify(other, `رسالة من ${myName()}`, 'chat/' + id);
      file = null; replyTo = ''; fileIn.value = ''; input.placeholder = 'اكتب رسالة…';
    } catch (er) { input.value = text; toast('لم تُرسل. قد يكون الطرف الآخر حظرك أو انقطع الاتصال.', 'err'); }
  } }, h('div', { style: 'flex:1;min-width:200px' }, input), h('button', { class: 'btn', type: 'submit' }, icon('send', 18), 'إرسال'), fileIn);
  return [head(convTitle(c),
    other && btn(block.includes(other) ? 'إلغاء الحظر' : 'حظر', async () => { await db.set('blocks/' + uid(), { list: block.includes(other) ? block.filter((x) => x !== other) : [...block, other] }); render(); }, { kind: 'ghost sm', ic: 'ban', confirm: block.includes(other) ? null : 'لن يستطيع هذا العضو مراسلتك. متابعة؟' }),
    reportBtn('conversation', 'conversations/' + id)),
    h('input', { type: 'search', placeholder: 'ابحث في المحادثة', 'aria-label': 'بحث في المحادثة', oninput: (e) => { term = e.target.value; draw(); } }), box, send];
}, { auth: true, inner: true });

/* ---------- الفرص ---------- */
export const OPP_TYPES = ['تدريب', 'عمل', 'تطوع', 'مشروع مشترك', 'مسابقة', 'منحة', 'برنامج مهني'];
export const APP_STATUS = { submitted: ['أُرسل', 'info'], reviewing: ['قيد المراجعة', 'info'], accepted: ['مقبول', 'ok'], rejected: ['غير مقبول', 'err'], withdrawn: ['مسحوب', ''] };
route('opportunities', async () => {
  const rows = await db.list('opportunities', { sort: 'createdAt', desc: true });
  const apps = state.user ? await db.list('applications', { where: [['uid', '==', uid()]] }) : [];
  const list = () => filterable(rows, (r) => grid(r.map((o) => h('a', { class: 'card', href: '#/opportunity/' + o.id }, badge(o.type), h('h3', {}, o.title), h('p', { class: 'muted' }, o.orgName), h('small', {}, o.deadline ? 'آخر موعد ' + fmtDate(o.deadline) : ''), o.status !== 'open' && badge('مغلقة', 'err')))), { search: (o) => `${o.title} ${o.orgName} ${o.description}`, filters: [['النوع', OPP_TYPES.map((t) => [t, t]), (o, v) => o.type === v]], emptyText: 'لا فرص منشورة حالياً.' });
  return [head('الفرص', is('admin', 'content') && link('إدارة', '#/admin/events', { kind: 'ghost' })), state.user ? tabs([['المتاحة', list], ['طلباتي', () => table([['الفرصة', (a) => h('a', { href: '#/opportunity/' + a.oppId }, a.title)], ['التاريخ', (a) => fmtDate(a.createdAt)], ['الحالة', (a) => stateBadge(APP_STATUS, a.status)], ['الرد', (a) => a.reply || '—']], apps, 'لم تقدّم على فرصة بعد.')]]) : list()];
});
route('opportunity/:id', async ({ id }) => {
  const o = await db.tryGet('opportunities/' + id);
  if (!o) return empty('الفرصة غير متاحة.');
  const aid = `${id}_${uid()}`;
  const [mine, certs] = state.user ? await Promise.all([db.tryGet('applications/' + aid), db.list('certificates', { where: [['uid', '==', uid()]] })]) : [null, []];
  const closed = o.status !== 'open' || (o.deadline && o.deadline + 864e5 < Date.now());
  const apply = !state.user ? link('سجّل الدخول للتقديم', '#/login?next=opportunity/' + id) : mine && mine.status !== 'withdrawn' ? card(h('p', {}, 'قدّمت على هذه الفرصة. ', stateBadge(APP_STATUS, mine.status)), mine.reply && h('p', {}, mine.reply), mine.status === 'submitted' && btn('سحب الطلب', async () => { await db.update('applications/' + aid, { status: 'withdrawn' }); render(); }, { kind: 'ghost', confirm: 'سحب طلبك؟' })) : closed ? badge('أُغلق التقديم', 'warn') : card(h('h2', {}, 'قدّم الآن'),
    form([{ name: 'message', label: 'رسالتك', type: 'textarea', required: true }, { name: 'sharePortfolio', label: 'أرفق رابط ملفي العام وملف أعمالي', type: 'checkbox' }, { name: 'certificates', label: 'الشهادات التي تشاركها', type: 'multi', options: certs.filter((c) => c.status === 'valid').map((c) => [c.id, c.title]) }, { name: 'files', label: 'مستندات', type: 'files' }, { name: 'consent', label: `أوافق على مشاركة هذه البيانات مع «${o.orgName}» لغرض هذا الطلب فقط`, type: 'checkbox', required: true }], {}, { uploader: up, submit: 'إرسال الطلب', okMsg: 'أُرسل طلبك', onSubmit: async (v) => {
      if (!v.consent) throw new UserError('لا يمكن الإرسال دون موافقتك.');
      await db.set('applications/' + aid, { oppId: id, title: o.title, ownerId: o.ownerId, uid: uid(), name: myName(), email: state.user.email, message: v.message, profile: v.sharePortfolio ? state.profile.publicId : '', certificates: v.certificates, files: v.files, consent: true, status: 'submitted', reply: '', createdAt: db.now() });
      await notify(o.ownerId, `طلب جديد على «${o.title}»`, 'org/opportunities'); render();
    } }));
  return [head(o.title, favButton('opportunity', id, o.title)), h('div', { class: 'row' }, badge(o.type), badge(o.orgName), o.deadline ? badge('آخر موعد ' + fmtDate(o.deadline), 'warn') : null),
    card(h('p', { class: 'pre' }, o.description), o.skills?.length ? h('div', { class: 'row' }, o.skills.map((s) => badge(s))) : null, [['المؤهلات', o.qualifications], ['شروط التقديم', o.conditions], ['المستندات المطلوبة', o.documents]].map(([l, x]) => x && [h('b', {}, l), h('p', { class: 'pre' }, x)])), apply];
}, { inner: true });

/* ---------- المؤسسة ---------- */
route('org', async () => {
  const [members, opps, apps] = await Promise.all([db.list('orgMembers', { where: [['orgId', '==', uid()]] }), db.list('opportunities', { where: [['ownerId', '==', uid()]] }), db.list('applications', { where: [['ownerId', '==', uid()]] })]);
  return [head('لوحة المؤسسة'), h('div', { class: 'stats' }, stat('متدربون', fmtNum(members.filter((m) => m.status === 'accepted').length), 'users'), stat('دعوات معلقة', fmtNum(members.filter((m) => m.status === 'invited').length), 'mail'), stat('فرص', fmtNum(opps.length), 'rocket'), stat('طلبات', fmtNum(apps.length), 'inbox')),
    card(h('h3', {}, 'طلب برنامج تدريبي مخصص'), form([{ name: 'subject', label: 'عنوان الطلب', required: true }, { name: 'details', label: 'التفاصيل (المجالات، العدد، المدة)', type: 'textarea', required: true }], {}, { submit: 'إرسال', okMsg: 'أُرسل طلبك', onSubmit: async (v, f) => { const id = db.newId('tickets'); await db.set('tickets/' + id, { uid: uid(), name: myName(), type: 'program', subject: v.subject, priority: 'normal', status: 'open', createdAt: db.now() }); await db.add(`tickets/${id}/messages`, { uid: uid(), name: myName(), text: v.details, files: [], createdAt: db.now() }); f.reset(); } }))];
}, { roles: ['org', 'admin'] });

route('org/members', async () => {
  const members = await db.list('orgMembers', { where: [['orgId', '==', uid()]] });
  const results = async (m) => {
    const [enr, certs] = await Promise.all([db.list('enrollments', { where: [['uid', '==', m.uid]] }), db.list('certificates', { where: [['uid', '==', m.uid], ['public', '==', true]] })]);
    modal('نتائج ' + m.name, [h('h3', {}, 'الدورات'), table([['الدورة', (e) => e.courseTitle], ['الحالة', (e) => e.status]], enr), h('h3', {}, 'الشهادات المنشورة'), certs.length ? certs.map((c) => h('p', {}, h('a', { href: '#/cert/' + c.id }, c.title))) : h('p', { class: 'muted' }, 'لا شهادات منشورة.')], { wide: true });
  };
  return [head('المتدربون'), card(h('h3', {}, 'دعوة متدرب'), h('p', { class: 'muted' }, 'اطلب من المتدرب معرّفه الدائم (من صفحة هويته الرقمية). لا ترى نتائجه إلا بعد قبوله.'), form([{ name: 'pid', label: 'المعرّف الدائم', required: true }], {}, { submit: 'دعوة', okMsg: 'أُرسلت الدعوة', onSubmit: async (v) => { const p = await db.tryGet('publicProfiles/' + v.pid.trim()); if (!p) throw new UserError('لا يوجد ملف ظاهر بهذا المعرّف.'); await db.set(`orgMembers/${uid()}_${p.uid}`, { orgId: uid(), orgName: myName(), uid: p.uid, name: p.name, status: 'invited', createdAt: db.now() }); await notify(p.uid, `دعوة للانضمام إلى ${myName()}`, 'app/support'); render(); } })),
    table([['الاسم', (m) => m.name], ['الحالة', (m) => badge(m.status === 'accepted' ? 'مقبول' : m.status === 'left' ? 'غادر' : 'بانتظار القبول', m.status === 'accepted' ? 'ok' : '')], ['', (m) => h('div', { class: 'row' }, m.status === 'accepted' && btn('النتائج', () => results(m), { kind: 'ghost sm' }), btn('إزالة', async () => { await db.del('orgMembers/' + m.id); render(); }, { kind: 'ghost sm', confirm: 'إزالة المتدرب؟' }))]], members, 'لا متدربين بعد.')];
}, { roles: ['org', 'admin'] });

export async function manageOpportunities(all) {
  const [opps, apps] = await Promise.all([all ? db.list('opportunities') : db.list('opportunities', { where: [['ownerId', '==', uid()]] }), all ? db.list('applications') : db.list('applications', { where: [['ownerId', '==', uid()]] })]);
  const edit = (o) => { const m = modal(o ? 'تعديل الفرصة' : 'فرصة جديدة', form([{ name: 'title', label: 'العنوان', required: true }, { name: 'type', label: 'النوع', type: 'select', options: OPP_TYPES.map((t) => [t, t]) }, { name: 'orgName', label: 'الجهة', required: true, value: myName() }, { name: 'description', label: 'الوصف', type: 'textarea', required: true }, { name: 'skills', label: 'المهارات', type: 'lines' }, { name: 'qualifications', label: 'المؤهلات', type: 'textarea' }, { name: 'conditions', label: 'شروط التقديم', type: 'textarea' }, { name: 'documents', label: 'المستندات المطلوبة', type: 'textarea' }, { name: 'deadline', label: 'الموعد النهائي', type: 'date' }, { name: 'status', label: 'الحالة', type: 'select', options: [['open', 'مفتوحة'], ['closed', 'مغلقة']] }], o ? { ...o, deadline: o.deadline ? new Date(o.deadline).toISOString().slice(0, 10) : '' } : {}, { onSubmit: async (v) => { v.deadline = v.deadline ? new Date(v.deadline).getTime() : 0; o ? await db.update('opportunities/' + o.id, v) : await db.add('opportunities', { ...v, ownerId: uid(), createdAt: db.now() }); m.close(); render(); } }), { wide: true }); };
  const answer = (a) => { const m = modal('طلب ' + a.name, [h('p', {}, a.email), h('p', { class: 'pre' }, a.message), a.profile && h('p', {}, h('a', { href: '#/u/' + a.profile }, 'الملف العام وملف الأعمال')), (a.certificates || []).map((c) => h('p', {}, h('a', { href: '#/cert/' + c }, 'شهادة ' + c))), (a.files || []).map((f) => ext(f.name, f.url, 'attachment')),
    form([{ name: 'status', label: 'الحالة', type: 'select', options: Object.entries(APP_STATUS).filter(([k]) => k !== 'withdrawn').map(([k, v]) => [k, v[0]]) }, { name: 'reply', label: 'ردك', type: 'textarea' }], a, { onSubmit: async (v) => { await db.update('applications/' + a.id, v); await notify(a.uid, `تحديث على طلبك: ${a.title}`, 'opportunity/' + a.oppId); m.close(); render(); } })], { wide: true }); };
  return [btn('فرصة جديدة', () => edit(), { ic: 'plus' }), table([['العنوان', (o) => o.title], ['النوع', (o) => o.type], ['الحالة', (o) => badge(o.status === 'open' ? 'مفتوحة' : 'مغلقة')], ['', (o) => h('div', { class: 'row' }, btn('تعديل', () => edit(o), { kind: 'ghost sm' }), btn('حذف', async () => { await db.del('opportunities/' + o.id); render(); }, { kind: 'ghost sm', confirm: 'حذف الفرصة؟' }))]], opps, 'لم تنشر فرصاً بعد.'),
    h('h2', {}, 'الطلبات'), table([['الاسم', (a) => a.name], ['الفرصة', (a) => a.title], ['التاريخ', (a) => fmtDate(a.createdAt)], ['الحالة', (a) => stateBadge(APP_STATUS, a.status)], ['', (a) => a.status !== 'withdrawn' && btn('فتح', () => answer(a), { kind: 'ghost sm' })]], apps.filter((a) => a.status !== 'withdrawn'), 'لا طلبات.')];
}
route('org/opportunities', async () => [head('الفرص والطلبات'), await manageOpportunities(false)], { roles: ['org', 'admin'] });

/* ---------- الدعم ---------- */
export const TICKET_TYPES = [['ticket', 'دعم فني'], ['complaint', 'شكوى'], ['suggestion', 'اقتراح'], ['learning', 'ملاحظة تعليمية'], ['content', 'بلاغ عن محتوى'], ['bug', 'بلاغ عن خطأ تقني'], ['program', 'طلب برنامج مؤسسي'], ['data', 'طلب بيانات'], ['close', 'إغلاق حساب']];
export const TICKET_STATUS = { open: ['مفتوحة', 'warn'], progress: ['قيد المعالجة', 'info'], closed: ['مغلقة', 'ok'] };
route('app/support', async () => {
  const [rows, invites] = await Promise.all([db.list('tickets', { where: [['uid', '==', uid()]], sort: 'createdAt', desc: true }), db.list('orgMembers', { where: [['uid', '==', uid()]] })]);
  return [head('الدعم والشكاوى', link('مركز المساعدة', '#/help', { kind: 'ghost' })),
    invites.filter((i) => i.status !== 'left').map((i) => h('div', { class: 'note' }, i.status === 'invited' ? `دعتك «${i.orgName}» للانضمام. بقبولك ترى المؤسسة دوراتك ونتائجها وشهاداتك المنشورة. ` : `أنت ضمن «${i.orgName}». `, i.status === 'invited' && btn('قبول', async () => { await db.update('orgMembers/' + i.id, { status: 'accepted' }); render(); }, { kind: 'sm' }), ' ', btn(i.status === 'invited' ? 'رفض' : 'مغادرة', async () => { await db.update('orgMembers/' + i.id, { status: 'left' }); render(); }, { kind: 'ghost sm', confirm: 'تأكيد؟' }))),
    card(h('h3', {}, 'طلب جديد'), form([{ name: 'type', label: 'النوع', type: 'select', options: TICKET_TYPES.slice(0, 6) }, { name: 'subject', label: 'العنوان', required: true }, { name: 'text', label: 'التفاصيل', type: 'textarea', required: true }, { name: 'files', label: 'مرفقات', type: 'files' }], {}, { uploader: up, submit: 'إرسال', okMsg: 'أُرسل طلبك', onSubmit: async (v) => { const id = db.newId('tickets'); await db.set('tickets/' + id, { uid: uid(), name: myName(), type: v.type, subject: v.subject, priority: 'normal', status: 'open', createdAt: db.now() }); await db.add(`tickets/${id}/messages`, { uid: uid(), name: myName(), text: v.text, files: v.files, createdAt: db.now() }); go('ticket/' + id); } })),
    table([['العنوان', (t) => h('a', { href: '#/ticket/' + t.id }, t.subject)], ['النوع', (t) => TICKET_TYPES.find((x) => x[0] === t.type)?.[1]], ['الحالة', (t) => stateBadge(TICKET_STATUS, t.status)], ['التاريخ', (t) => fmtDate(t.createdAt)]], rows, 'لا طلبات سابقة.')];
}, { auth: true });
route('ticket/:id', async ({ id }) => {
  const t = await db.tryGet('tickets/' + id);
  if (!t) return empty('الطلب غير متاح.');
  const msgs = await db.list(`tickets/${id}/messages`, { sort: 'createdAt' });
  const staff = is('admin', 'support');
  return [head(t.subject, stateBadge(TICKET_STATUS, t.status)), h('small', {}, `${t.name} · ${TICKET_TYPES.find((x) => x[0] === t.type)?.[1]} · ${fmtDate(t.createdAt, true)}`),
    msgs.map((m) => card(h('small', { class: 'muted' }, `${m.name} · ${fmtDate(m.createdAt, true)}`), h('p', { class: 'pre' }, m.text), (m.files || []).map((f) => ext(f.name, f.url, 'attachment')))),
    staff && card(h('h3', {}, 'معالجة'), form([{ name: 'status', label: 'الحالة', type: 'select', options: Object.entries(TICKET_STATUS).map(([k, v]) => [k, v[0]]) }, { name: 'priority', label: 'الأولوية', type: 'select', options: [['low', 'منخفضة'], ['normal', 'عادية'], ['high', 'عالية']] }, { name: 'assignee', label: 'المسؤول' }], t, { onSubmit: async (v) => { await db.update('tickets/' + id, v); await notify(t.uid, `تحديث على طلبك: ${t.subject}`, 'ticket/' + id); render(); } })),
    t.status !== 'closed' ? card(form([{ name: 'text', label: 'ردك', type: 'textarea', required: true }, { name: 'files', label: 'مرفقات', type: 'files' }], {}, { uploader: up, submit: 'رد', onSubmit: async (v) => { await db.add(`tickets/${id}/messages`, { uid: uid(), name: myName(), text: v.text, files: v.files, createdAt: db.now() }); if (t.uid !== uid()) await notify(t.uid, `رد من الدعم: ${t.subject}`, 'ticket/' + id); render(); } }), t.uid === uid() && btn('إغلاق الطلب', async () => { await db.update('tickets/' + id, { status: 'closed' }); render(); }, { kind: 'ghost', confirm: 'إغلاق الطلب؟' }))
      : t.uid === uid() && card(h('label', {}, 'قيّم المعالجة'), h('select', { onchange: (e) => db.update('tickets/' + id, { rating: Number(e.target.value) }).then(() => toast('شكراً')) }, [0, 5, 4, 3, 2, 1].map((n) => h('option', { value: n, selected: t.rating === n }, n ? '★'.repeat(n) : 'اختر'))))];
}, { auth: true, inner: true });

/* ---------- الاشتراكات والطلبات (تحصيل يدوي) ---------- */
export const ORDER_STATUS = { pending: ['بانتظار التأكيد', 'warn'], paid: ['مدفوع', 'ok'], rejected: ['مرفوض', 'err'], refund_requested: ['طلب استرداد', 'warn'], refunded: ['مُسترد', ''], disputed: ['معترض عليه', 'warn'] };
export const SUBSCRIPTION_STATUS = { active: ['نشط', 'ok'], suspended: ['معلق', 'warn'], expired: ['منتهٍ', ''], cancelled: ['ملغى', 'err'], renewal: ['في فترة التجديد', 'info'], failed: ['فشل الدفع', 'err'], pending: ['بانتظار التفعيل', 'warn'] };

route('checkout/:type/:id', async ({ type, id }) => {
  const item = await db.tryGet(`${type === 'plan' ? 'plans' : 'courses'}/${id}`);
  if (!item) return empty('العنصر غير متاح.');
  const s = state.settings || {};
  const title = item.title || item.name;
  return [head('مراجعة الطلب'), h('div', { class: 'mid' }, card(h('h2', {}, title), h('p', {}, 'السعر: ', h('b', {}, money(item.price, s.currency))), s.taxPct ? h('p', {}, `تضاف ضريبة ${fmtNum(s.taxPct)}٪`) : null,
    h('div', { class: 'note' }, h('b', {}, 'طريقة الدفع: تحويل يدوي. '), h('span', { class: 'pre' }, s.paymentInfo || 'لم تحدد الإدارة بيانات التحويل بعد.')),
    form([{ name: 'coupon', label: 'كود خصم (إن وجد)' }, { name: 'proof', label: 'صورة إيصال التحويل', type: 'file', accept: 'image/*', required: true }], {}, { uploader: up, submit: 'أرسل الطلب', okMsg: 'وصل طلبك وستراجعه الإدارة', onSubmit: async (v) => {
      let discount = 0; const code = v.coupon.trim().toUpperCase();
      if (code) { const c = await db.tryGet('coupons/' + code); if (!c?.active || (c.expiresAt && new Date(c.expiresAt) < new Date())) throw new UserError('كود الخصم غير صالح.'); discount = Math.round(item.price * c.percent) / 100; }
      const total = Math.round((item.price - discount) * (1 + (s.taxPct || 0) / 100) * 100) / 100;
      await db.add('orders', { uid: uid(), name: myName(), itemType: type, itemId: id, itemTitle: title, price: item.price, discount, coupon: code, total, proof: v.proof, status: 'pending', createdAt: db.now() });
      go('app/billing');
    } })))];
}, { auth: true, inner: true });

route('app/billing', async () => {
  const [orders, subs, plans] = await Promise.all([db.list('orders', { where: [['uid', '==', uid()]], sort: 'createdAt', desc: true }), db.list('subscriptions', { where: [['uid', '==', uid()]] }), db.list('plans', { where: [['active', '==', true]] })]);
  const cur = state.settings?.currency;
  const invoice = (o) => { const m = modal('فاتورة', h('div', {}, h('h2', {}, 'أناناس أكاديمي'), h('p', {}, 'رقم: ', o.id), h('p', {}, 'التاريخ: ', fmtDate(o.paidAt || o.createdAt)), h('p', {}, 'العميل: ', o.name), h('p', {}, 'البند: ', o.itemTitle), h('p', {}, 'السعر: ', money(o.price, cur)), o.discount ? h('p', {}, 'الخصم: ', money(o.discount, cur)) : null, h('p', {}, h('b', {}, 'الإجمالي: ', money(o.total, cur))), btn('طباعة أو حفظ PDF', () => { const w = window.open(''); if (!w) return toast('اسمح بالنوافذ المنبثقة', 'err'); w.document.documentElement.dir = 'rtl'; w.document.body.append(w.document.importNode(m.el.querySelector('.modal-body > div'), true)); w.document.querySelector('button')?.remove(); w.print(); }))); };
  const set = (o, status) => db.update('orders/' + o.id, { status }).then(render);
  return [head('اشتراكاتي وفواتيري'), h('h2', {}, 'اشتراكاتي'), table([['الباقة', (s) => s.planName], ['الحالة', (s) => stateBadge(SUBSCRIPTION_STATUS, s.until && s.until < Date.now() ? 'expired' : s.status)], ['حتى', (s) => fmtDate(s.until)], ['', (s) => s.status === 'active' && btn('إلغاء', async () => { await db.update('subscriptions/' + s.id, { status: 'cancelled' }); render(); }, { kind: 'ghost sm', confirm: 'إلغاء الاشتراك؟' })]], subs, 'لا اشتراكات.'),
    plans.length ? [h('h2', {}, 'الباقات'), grid(plans.map((p) => card(h('h3', {}, p.name), h('p', {}, money(p.price, cur), ` / ${p.period === 'year' ? 'سنة' : 'شهر'}`), h('ul', {}, (p.features || []).map((f) => h('li', {}, f))), link(subs.some((s) => s.planId === p.id) ? 'تجديد' : 'اشترك', `#/checkout/plan/${p.id}`))))] : null,
    h('h2', {}, 'الطلبات والفواتير'), table([['البند', (o) => o.itemTitle], ['المبلغ', (o) => money(o.total, cur)], ['التاريخ', (o) => fmtDate(o.createdAt)], ['الحالة', (o) => stateBadge(ORDER_STATUS, o.status)], ['', (o) => h('div', { class: 'row' }, o.status === 'paid' && [btn('الفاتورة', () => invoice(o), { kind: 'ghost sm' }), btn('طلب استرداد', () => set(o, 'refund_requested'), { kind: 'ghost sm', confirm: 'طلب استرداد المبلغ؟' })], ['paid', 'rejected'].includes(o.status) && btn('اعتراض', () => set(o, 'disputed'), { kind: 'ghost sm', confirm: 'تسجيل اعتراض على المعاملة؟' }))]], orders, 'لا طلبات.')];
}, { auth: true });
