// لوحة الإدارة
import * as db from '../core/db.js';
import { route, render } from '../core/router.js';
import { h, clear, icon, btn, link, card, grid, empty, badge, head, table, tabs, filterable, stat, fmtDate, fmtNum, money, ext, form, modal, toast, UserError, toCsv, download } from '../core/ui.js';
import { state, uid, myName, is, notify, audit, ROLES, randomId, resetPassword } from '../core/session.js';
import { up, COURSE_STATUS, CERT_TYPES, CERT_STATUS, stateBadge, LEVELS, categories, skillsList, asOptions, published, reportBtn } from './common.js';
import { manageOpportunities, TICKET_STATUS, TICKET_TYPES, ORDER_STATUS, SUBSCRIPTION_STATUS } from './community.js';
import { courseStats } from './teach.js';

const STAFF = ['admin', 'supervisor', 'content', 'support'];

/** جدول إدارة عام: إضافة وتعديل وحذف لأي مجموعة */
async function crud(col, { fields, cols, label, sort = 'createdAt', idField, defaults = {}, prepare = (v) => v, extra } = {}) {
  const rows = await db.list(col, { sort, desc: sort === 'createdAt' });
  const edit = (r) => { const m = modal(r ? 'تعديل ' + label : 'إضافة ' + label, form(typeof fields === 'function' ? fields(rows, r) : fields, r || {}, { uploader: up, onSubmit: async (v) => {
    const data = prepare(v, r);
    if (r) await db.update(`${col}/${r.id}`, data);
    else if (idField) { const id = String(data[idField]).trim(); if (!/^[\w-]+$/.test(id)) throw new UserError('المعرّف: حروف إنجليزية وأرقام وشرطة فقط.'); await db.set(`${col}/${id}`, { ...defaults, ...data, createdAt: db.now() }); }
    else await db.add(col, { ...defaults, ...data, createdAt: db.now() });
    m.close(); render();
  } }), { wide: true }); };
  return [btn('إضافة ' + label, () => edit(), { ic: 'plus' }), table([...cols, ['', (r) => h('div', { class: 'row' }, extra?.(r), btn('تعديل', () => edit(r), { kind: 'ghost sm' }), btn('حذف', async () => { await db.del(`${col}/${r.id}`); render(); }, { kind: 'ghost sm', confirm: 'حذف نهائي؟' }))]], rows)];
}

import { bars, columns, lastMonths } from '../core/charts.js';

route('admin', async () => {
  const count = async (c, w) => (await db.list(c, w).catch(() => null))?.length;
  const items = [is('admin') && ['المستخدمون', count('users'), 'users', 'admin/users'], ['الدورات', count('courses', is('admin', 'supervisor') ? {} : { where: [['status', '==', 'published']] }), 'book-open', 'admin/review'], is('admin') && ['التسجيلات', count('enrollments'), 'user-check', 'admin/reports'], is('admin') && ['الشهادات', count('certificates'), 'certificate', 'admin/certificates'], is('admin') && ['طلبات الدفع المعلقة', count('orders', { where: [['status', '==', 'pending']] }), 'dollar', 'admin/billing'], !is('support') && ['بلاغات مفتوحة', count('reports', { where: [['status', '==', 'open']] }), 'flag', 'admin/community'], is('admin', 'support') && ['تذاكر مفتوحة', count('tickets', { where: [['status', '==', 'open']] }), 'help', 'admin/support']].filter(Boolean);
  const values = await Promise.all(items.map((i) => i[1]));
  const users = is('admin') ? await db.list('users') : [];
  const published_ = await db.list('courses', { where: [['status', '==', 'published']] });
  const requests = users.filter((u) => u.requestedRole && u.role === 'student');
  const logs = is('admin', 'supervisor') ? (await db.list('auditLog', { sort: 'createdAt', desc: true })).slice(0, 8) : [];
  return [head('لوحة الإدارة'), h('div', { class: 'stats' }, items.map((i, n) => h('a', { href: '#/' + i[3], style: 'text-decoration:none' }, stat(i[0], values[n] == null ? '—' : fmtNum(values[n]), i[2])))),
    h('div', { class: 'grid' },
      card(h('h3', {}, 'الأكثر تسجيلاً'), bars(published_.sort((a, b) => (b.enrolledCount || 0) - (a.enrolledCount || 0)).slice(0, 6).map((c) => ({ label: c.title, value: c.enrolledCount || 0, href: '#/course/' + c.id })))),
      is('admin') && card(h('h3', {}, 'حسابات جديدة شهرياً'), columns(lastMonths(users.map((u) => u.createdAt))))),
    requests.length ? h('div', { class: 'note warn' }, `${fmtNum(requests.length)} طلب ترقية دور ينتظرك. `, h('a', { href: '#/admin/users' }, 'راجعها')) : null,
    logs.length ? [h('h2', {}, 'آخر النشاط'), h('div', { class: 'list' }, logs.map((l) => h('div', { class: 'item' }, icon('history'), h('span', { class: 'grow' }, `${l.actorName}: ${l.action}`), h('small', {}, fmtDate(l.createdAt, true)))))] : null];
}, { roles: STAFF });

route('admin/users', async () => {
  const users = await db.list('users', { sort: 'createdAt', desc: true });
  const change = async (u, patch, what) => { await db.update('users/' + u.id, patch); await audit(what, u.id, `${u.email}: ${JSON.stringify(patch)}`); render(); };
  const open = async (u) => {
    const [enr, logs] = await Promise.all([db.list('enrollments', { where: [['uid', '==', u.id]] }), db.list('auditLog', { where: [['target', '==', u.id]] })]);
    const m = modal(u.name, [h('p', {}, u.email), h('p', {}, `سجّل ${fmtDate(u.createdAt)} · المعرّف ${u.publicId}`), u.requestedRole && h('div', { class: 'note warn' }, `يطلب دور: ${ROLES[u.requestedRole]}`),
      u.id === uid() ? h('p', { class: 'muted' }, 'لا يمكنك تغيير دورك أو حالتك بنفسك.') : form([{ name: 'role', label: 'الدور', type: 'select', options: Object.entries(ROLES) }, { name: 'status', label: 'حالة الحساب', type: 'select', options: [['active', 'نشط'], ['suspended', 'معلّق'], ['closed', 'مغلق']] }], u, { onSubmit: async (v) => { await change(u, { ...v, requestedRole: '' }, 'تغيير دور أو حالة حساب'); await notify(u.id, 'حُدّث حسابك من الإدارة', 'app/settings'); m.close(); } }),
      btn('إرسال رابط إعادة تعيين كلمة المرور', () => resetPassword(u.email), { kind: 'ghost', ok: 'أُرسل' }),
      h('h3', {}, 'دوراته'), table([['الدورة', (e) => e.courseTitle], ['الحالة', (e) => e.status]], enr),
      h('h3', {}, 'سجل العمليات على الحساب'), table([['الوقت', (l) => fmtDate(l.createdAt, true)], ['الإجراء', (l) => l.action]], logs)], { wide: true });
  };
  return [head('المستخدمون', btn('تصدير CSV', () => download('users.csv', toCsv([['الاسم', (u) => u.name], ['البريد', (u) => u.email], ['الدور', (u) => ROLES[u.role]], ['الحالة', (u) => u.status]], users), 'text/csv'), { kind: 'ghost', ic: 'download' })),
    filterable(users, (r) => table([['الاسم', (u) => u.name], ['البريد', (u) => u.email], ['الدور', (u) => [ROLES[u.role], u.requestedRole && badge('يطلب ' + ROLES[u.requestedRole], 'warn')]], ['الحالة', (u) => badge(u.status === 'active' ? 'نشط' : u.status === 'closed' ? 'مغلق' : 'معلّق', u.status === 'active' ? 'ok' : 'err')], ['', (u) => btn('فتح', () => open(u), { kind: 'ghost sm' })]], r), { search: (u) => `${u.name} ${u.email} ${u.publicId}`, filters: [['الدور', Object.entries(ROLES), (u, v) => u.role === v], ['الطلبات', [['1', 'يطلب ترقية']], (u) => !!u.requestedRole]] })];
}, { roles: ['admin'] });

route('admin/review', async () => {
  const courses = await db.list('courses', { sort: 'updatedAt', desc: true });
  const setStatus = async (c, status, rejectReason = '') => { await db.update('courses/' + c.id, { status, rejectReason, updatedAt: db.now() }); await audit('مراجعة دورة: ' + status, c.id, c.title); await notify(c.ownerId, `دورتك «${c.title}»: ${COURSE_STATUS[status][0]}`, 'teach/course/' + c.id); render(); };
  const reject = (c) => { const m = modal('سبب الإرجاع', form([{ name: 'reason', label: 'ما المطلوب تعديله؟', type: 'textarea', required: true }], {}, { onSubmit: async (v) => { m.close(); await setStatus(c, 'rejected', v.reason); } })); };
  const cols = [['الدورة', (c) => h('a', { href: '#/course/' + c.id }, c.title)], ['المدرّب', (c) => c.ownerName], ['الحالة', (c) => stateBadge(COURSE_STATUS, c.status)], ['', (c) => h('div', { class: 'row' }, c.status === 'review' && [btn('موافقة ونشر', () => setStatus(c, 'published'), { kind: 'sm' }), btn('إرجاع', () => reject(c), { kind: 'ghost sm' })], c.status === 'published' && btn('إيقاف', () => setStatus(c, 'suspended'), { kind: 'ghost sm', confirm: 'إيقاف الدورة؟' }), ['suspended', 'archived'].includes(c.status) && btn('إعادة نشر', () => setStatus(c, 'published'), { kind: 'ghost sm' }), is('admin') && link('تعديل', '#/teach/course/' + c.id, { kind: 'ghost sm' }))]];
  return [head('مراجعة الدورات'), tabs([['بانتظار المراجعة', () => table(cols, courses.filter((c) => c.status === 'review'), 'لا شيء ينتظر.')], ['كل الدورات', () => table(cols, courses)]])];
}, { roles: ['admin', 'supervisor'] });

route('admin/catalog', async () => {
  const [cats, published_, instructors] = await Promise.all([categories(), published(), db.list('instructorProfiles')]);
  const toggle = (i, k) => btn(k === 'verified' ? (i.verified ? 'إلغاء التوثيق' : 'توثيق') : i.active === false ? 'تفعيل' : 'إيقاف', async () => { const val = k === 'verified' ? !i.verified : i.active === false; await db.update('instructorProfiles/' + i.id, { [k]: val }); await audit('ملف مدرب', i.id, `${k}=${val}`); render(); }, { kind: 'ghost sm' });
  return [head('الكتالوج والمهارات'), tabs([
    ['التصنيفات', () => crud('categories', { label: 'تصنيف', fields: [{ name: 'name', label: 'الاسم', required: true }], cols: [['الاسم', (r) => r.name]] })],
    ['المهارات', () => crud('skills', { label: 'مهارة', fields: (rows, r) => [{ name: 'name', label: 'الاسم', required: true }, { name: 'definition', label: 'التعريف', type: 'textarea' }, { name: 'categoryId', label: 'المجال', type: 'select', options: [['', '—'], ...asOptions(cats)] }, { name: 'parentId', label: 'مهارة أم', type: 'select', options: [['', '—'], ...asOptions(rows.filter((x) => x.id !== r?.id))] }, { name: 'criteria', label: 'معايير المستويات الخمسة (سطر لكل مستوى)', type: 'lines' }, { name: 'evidence', label: 'الأدلة المطلوبة', type: 'textarea' }, { name: 'active', label: 'مفعّلة', type: 'checkbox', value: true }], cols: [['الاسم', (r) => r.name], ['المجال', (r) => cats.find((c) => c.id === r.categoryId)?.name || '—'], ['مرتبطة بدورات', (r) => fmtNum(published_.filter((c) => c.skills?.includes(r.id)).length)]] })],
    ['المسارات', () => crud('programs', { label: 'مسار', fields: [{ name: 'title', label: 'العنوان', required: true }, { name: 'description', label: 'الوصف', type: 'textarea' }, { name: 'categoryId', label: 'التخصص', type: 'select', options: [['', '—'], ...asOptions(cats)] }, { name: 'level', label: 'المستوى المطلوب', type: 'select', options: LEVELS }, { name: 'objectives', label: 'الأهداف', type: 'lines' }, { name: 'courseIds', label: 'الدورات (اخترها بترتيب المراحل)', type: 'multi', options: asOptions(published_, 'title') }, { name: 'stages', label: 'أسماء المراحل', type: 'lines' }, { name: 'finalProject', label: 'المشروع النهائي', type: 'textarea' }, { name: 'duration', label: 'المدة' }, { name: 'certName', label: 'اسم الشهادة النهائية' }, { name: 'published', label: 'منشور', type: 'checkbox' }], cols: [['المسار', (r) => r.title], ['الدورات', (r) => fmtNum(r.courseIds?.length)], ['', (r) => badge(r.published ? 'منشور' : 'مسودة')]] })],
    ['المدرّبون', () => table([['الاسم', (i) => h('a', { href: '#/instructor/' + i.id }, i.name)], ['الدورات', (i) => fmtNum(published_.filter((c) => c.ownerId === i.id).length)], ['موثّق', (i) => (i.verified ? 'نعم' : 'لا')], ['', (i) => is('admin') && h('div', { class: 'row' }, toggle(i, 'verified'), toggle(i, 'active'))]], instructors, 'لا ملفات مدربين بعد.')],
  ])];
}, { roles: ['admin', 'content'] });

route('admin/content', async () => [head('إدارة المحتوى العام'), tabs([
  ['صفحات وسياسات', () => [h('p', { class: 'muted' }, 'معرّفات جاهزة: home (الرئيسية وشريط الإعلان)، about، privacy، terms، refund، rules، certificates'), crud('sitePages', { label: 'صفحة', idField: 'slug', fields: (_, r) => [!r && { name: 'slug', label: 'المعرّف', required: true }, { name: 'title', label: 'العنوان', required: true }, { name: 'body', label: 'المحتوى', type: 'textarea', rows: 10 }, { name: 'banner', label: 'إعلان علوي (للرئيسية)' }], cols: [['المعرّف', (r) => h('a', { href: '#/p/' + r.id }, r.id)], ['العنوان', (r) => r.title]] })]],
  ['مقالات المساعدة', () => crud('helpArticles', { label: 'مقالة', fields: [{ name: 'title', label: 'السؤال أو العنوان', required: true }, { name: 'body', label: 'المحتوى', type: 'textarea' }, { name: 'category', label: 'القسم' }], cols: [['العنوان', (r) => r.title]] })],
  ['المكتبة', () => crud('library', { label: 'مورد', fields: [{ name: 'title', label: 'العنوان', required: true }, { name: 'type', label: 'النوع', type: 'select', options: ['ملف', 'مرجع', 'كتاب', 'قالب', 'مصدر خارجي', 'دليل'].map((x) => [x, x]) }, { name: 'topic', label: 'الموضوع' }, { name: 'description', label: 'الوصف والحقوق', type: 'textarea' }, { name: 'url', label: 'رابط', type: 'url' }, { name: 'file', label: 'أو ملف', type: 'file' }], cols: [['العنوان', (r) => r.title], ['النوع', (r) => r.type]] })],
])], { roles: ['admin', 'content'] });

route('admin/events', async () => {
  const eventsTab = async () => {
    const rows = await db.list('events', { sort: 'startAt', desc: true });
    const edit = async (e) => {
      const priv = e ? await db.tryGet(`events/${e.id}/private/link`) : null;
      const m = modal(e ? 'تعديل فعالية' : 'فعالية جديدة', form([{ name: 'title', label: 'العنوان', required: true }, { name: 'type', label: 'التصنيف' }, { name: 'description', label: 'الوصف', type: 'textarea' }, { name: 'speaker', label: 'المتحدث' }, { name: 'startAt', label: 'الموعد', type: 'datetime-local', required: true }, { name: 'seats', label: 'المقاعد (٠ بلا حد)', type: 'number' }, { name: 'conditions', label: 'شروط المشاركة' }, { name: 'cancelHours', label: 'آخر إلغاء قبل (ساعة)', type: 'number' }, { name: 'meetingUrl', label: 'رابط الحضور (يظهر للمسجلين فقط)', type: 'url', value: priv?.url }, { name: 'recordingUrl', label: 'رابط التسجيل', type: 'url' }, { name: 'materials', label: 'المواد', type: 'files' }, { name: 'status', label: 'الحالة', type: 'select', options: [['open', 'قائمة'], ['cancelled', 'ملغاة']] }], e || {}, { uploader: up, onSubmit: async ({ meetingUrl, ...v }) => {
        const id = e?.id || db.newId('events');
        e ? await db.update('events/' + id, v) : await db.set('events/' + id, { ...v, taken: 0, ownerId: uid(), createdAt: db.now() });
        await db.set(`events/${id}/private/link`, { url: meetingUrl });
        if (e && v.status === 'cancelled') { const regs = await db.list('registrations', { where: [['eventId', '==', id]] }); await Promise.all(regs.map((r) => notify(r.uid, `أُلغيت فعالية: ${v.title}`, 'event/' + id))); }
        m.close(); render();
      } }), { wide: true });
    };
    const regs = async (e) => {
      const rows_ = await db.list('registrations', { where: [['eventId', '==', e.id]] });
      modal('المسجلون — ' + e.title, [btn('تقرير CSV', () => download('event.csv', toCsv([['الاسم', (r) => r.name], ['حضر', (r) => (r.attended ? 'نعم' : 'لا')]], rows_), 'text/csv'), { kind: 'ghost' }), rows_.map((r) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: r.attended, onchange: (ev) => db.update('registrations/' + r.id, { attended: ev.target.checked }) }), r.name)), !rows_.length && empty('لا مسجلين.')]);
    };
    return [btn('فعالية جديدة', () => edit(), { ic: 'plus' }), table([['الفعالية', (e) => e.title], ['الموعد', (e) => fmtDate(e.startAt, true)], ['المسجلون', (e) => `${fmtNum(e.taken)}${e.seats ? '/' + fmtNum(e.seats) : ''}`], ['', (e) => h('div', { class: 'row' }, btn('المسجلون', () => regs(e), { kind: 'ghost sm' }), btn('تعديل', () => edit(e), { kind: 'ghost sm' }), btn('حذف', async () => { await db.del('events/' + e.id); render(); }, { kind: 'ghost sm', confirm: 'حذف الفعالية؟' }))]], rows, 'لا فعاليات.')];
  };
  return [head('الفعاليات والفرص'), tabs([['الفعاليات', eventsTab], ['الفرص والطلبات', () => manageOpportunities(true)]])];
}, { roles: ['admin', 'content'] });

route('admin/certificates', async () => {
  const [certs, reqs, programs, users] = await Promise.all([db.list('certificates', { sort: 'issuedAt', desc: true }), db.list('certRequests', { where: [['status', '==', 'pending']] }), db.list('programs'), db.list('users')]);
  const create = async (data, name, reqId) => {
    const code = randomId(10).toUpperCase();
    await db.batch([['set', 'certificates/' + code, { courseId: '', programId: '', skills: [], status: 'valid', public: false, publicName: name, issuedAt: db.now(), issuedBy: uid(), ...data }], ['set', `certificates/${code}/private/holder`, { name, uid: data.uid }], ...(reqId ? [['update', 'certRequests/' + reqId, { status: 'issued', code }]] : [])]);
    await audit('إصدار شهادة', code, `${name} — ${data.title}`); await notify(data.uid, `صدرت شهادتك: ${data.title}`, 'cert/' + code); return code;
  };
  const setStatus = async (c, status) => { await db.update('certificates/' + c.id, { status }); await audit('حالة شهادة: ' + status, c.id, c.title); await notify(c.uid, `تغيّرت حالة شهادتك «${c.title}»`, 'cert/' + c.id); render(); };
  const reissue = async (c) => {
    const holder = await db.tryGet(`certificates/${c.id}/private/holder`);
    const m = modal('إعادة إصدار', form([{ name: 'name', label: 'اسم صاحب الشهادة', required: true, value: holder?.name }, { name: 'title', label: 'العنوان', required: true, value: c.title }], {}, { onSubmit: async (v) => { const code = await create({ uid: c.uid, courseId: c.courseId, programId: c.programId, type: c.type, title: v.title, skills: c.skills, public: c.public }, v.name); await db.update('certificates/' + c.id, { status: 'reissued', replacedBy: code }); m.close(); render(); } }));
  };
  const manual = () => { const m = modal('إصدار يدوي', form([{ name: 'uid', label: 'المستخدم', type: 'select', options: users.map((u) => [u.id, `${u.name} — ${u.email}`]) }, { name: 'type', label: 'النوع', type: 'select', options: Object.entries(CERT_TYPES) }, { name: 'title', label: 'العنوان (الدورة أو المهارة أو المشروع)', required: true }, { name: 'skills', label: 'المهارات', type: 'lines' }], {}, { onSubmit: async (v) => { await create(v, users.find((u) => u.id === v.uid).name); m.close(); render(); } })); };
  return [head('الشهادات', btn('إصدار يدوي', manual, { ic: 'plus' })),
    reqs.length ? [h('h2', {}, 'طلبات معلقة'), table([['الطالب', (r) => r.userName], ['لأجل', (r) => r.courseTitle], ['', (r) => r.programId ? btn('إصدار شهادة المسار', async () => { const p = programs.find((x) => x.id === r.programId); await create({ uid: r.uid, programId: r.programId, type: 'program', title: p?.certName || r.courseTitle }, r.userName, r.id); render(); }, { kind: 'sm', confirm: 'تأكدت من إكمال كل دورات المسار؟' }) : link('مراجعة من صفحة التصحيح', '#/teach/grading', { kind: 'ghost sm' })]], reqs)] : null,
    h('h2', {}, 'سجل الشهادات'), filterable(certs, (r) => table([['الرقم', (c) => h('a', { href: '#/cert/' + c.id }, c.id)], ['العنوان', (c) => c.title], ['النوع', (c) => CERT_TYPES[c.type]], ['التاريخ', (c) => fmtDate(c.issuedAt)], ['الحالة', (c) => stateBadge(CERT_STATUS, c.status)], ['', (c) => c.status !== 'reissued' && h('div', { class: 'row' }, c.status !== 'revoked' && btn('إلغاء', () => setStatus(c, 'revoked'), { kind: 'ghost sm', confirm: 'إلغاء الشهادة؟ يظهر ذلك فوراً لمن يتحقق.' }), c.status !== 'review' && btn('للمراجعة', () => setStatus(c, 'review'), { kind: 'ghost sm' }), c.status !== 'valid' && btn('إعادة تفعيل', () => setStatus(c, 'valid'), { kind: 'ghost sm' }), btn('إعادة إصدار', () => reissue(c), { kind: 'ghost sm' }))]], r), { search: (c) => `${c.id} ${c.title} ${c.publicName}`, filters: [['الحالة', Object.entries(CERT_STATUS).map(([k, v]) => [k, v[0]]), (c, v) => c.status === v]] })];
}, { roles: ['admin'] });

route('admin/billing', async () => {
  const [orders, subs] = await Promise.all([db.list('orders', { sort: 'createdAt', desc: true }), db.list('subscriptions')]);
  const cur = state.settings?.currency;
  const approve = async (o) => {
    const ops = [['update', 'orders/' + o.id, { status: 'paid', paidAt: db.now() }]];
    if (o.itemType === 'plan') {
      const p = await db.get('plans/' + o.itemId);
      const prev = subs.find((s) => s.id === `${o.uid}_${o.itemId}`);
      ops.push(['set', `subscriptions/${o.uid}_${o.itemId}`, { uid: o.uid, name: o.name, planId: o.itemId, planName: p.name, status: 'active', until: Math.max(Date.now(), prev?.until || 0) + (p.period === 'year' ? 365 : 30) * 864e5 }]);
    }
    const courseIds = o.itemType === 'course' ? [o.itemId] : (await db.get('plans/' + o.itemId)).courseIds || [];
    for (const cid of courseIds) {
      const c = await db.tryGet('courses/' + cid);
      if (!c) continue;
      const eid = `${o.uid}_${cid}`, had = await db.tryGet('enrollments/' + eid);
      ops.push(['set', 'enrollments/' + eid, { uid: o.uid, userName: o.name, courseId: cid, courseTitle: c.title, status: 'active', createdAt: had?.createdAt || db.now(), teacherId: c.ownerId, expiresAt: c.accessDays ? db.now() + c.accessDays * 864e5 : 0 }]);
      if (!had) ops.push(['update', 'courses/' + cid, { enrolledCount: db.inc(1) }]);
    }
    await db.batch(ops); await audit('تأكيد دفع', o.id, `${o.name} ${o.total}`); await notify(o.uid, `تأكد دفعك: ${o.itemTitle}`, 'app/billing'); render();
  };
  const setOrder = async (o, status) => { await db.update('orders/' + o.id, { status }); await audit('طلب دفع: ' + status, o.id); await notify(o.uid, `تحديث على طلبك: ${ORDER_STATUS[status][0]}`, 'app/billing'); render(); };
  const paid = orders.filter((o) => o.status === 'paid');
  const revenue = paid.reduce((s, o) => s + o.total, 0);
  const month = paid.filter((o) => o.paidAt > Date.now() - 30 * 864e5).reduce((s, o) => s + o.total, 0);
  return [head('الباقات والمدفوعات'), tabs([
    ['الطلبات', () => table([['العميل', (o) => o.name], ['البند', (o) => o.itemTitle], ['المبلغ', (o) => money(o.total, cur)], ['الإيصال', (o) => o.proof && ext('عرض', o.proof.url, 'eye')], ['الحالة', (o) => stateBadge(ORDER_STATUS, o.status)], ['', (o) => h('div', { class: 'row' }, o.status === 'pending' && [btn('تأكيد وتفعيل', () => approve(o), { kind: 'sm', confirm: 'هل تأكدت من وصول المبلغ؟' }), btn('رفض', () => setOrder(o, 'rejected'), { kind: 'ghost sm' })], ['refund_requested', 'disputed', 'paid'].includes(o.status) && btn('تسجيل استرداد', () => setOrder(o, 'refunded'), { kind: 'ghost sm', confirm: 'تسجيل أن المبلغ أُعيد؟ عطّل الوصول من صفحة الطلاب إن لزم.' }))]], orders, 'لا طلبات.')],
    ['الاشتراكات', () => table([['العميل', (s) => s.name], ['الباقة', (s) => s.planName], ['حتى', (s) => fmtDate(s.until)], ['الحالة', (s) => h('select', { 'aria-label': 'الحالة', value: s.status, onchange: (e) => db.update('subscriptions/' + s.id, { status: e.target.value }).then(() => audit('حالة اشتراك', s.id, e.target.value)).then(() => toast('حُفظ')) }, Object.entries(SUBSCRIPTION_STATUS).map(([k, v]) => h('option', { value: k }, v[0])))]], subs, 'لا اشتراكات.')],
    ['الباقات', () => published().then((cs) => crud('plans', { label: 'باقة', fields: [{ name: 'name', label: 'الاسم', required: true }, { name: 'price', label: 'السعر', type: 'number', required: true }, { name: 'period', label: 'المدة', type: 'select', options: [['month', 'شهر'], ['year', 'سنة']] }, { name: 'features', label: 'المزايا', type: 'lines' }, { name: 'courseIds', label: 'الدورات المشمولة', type: 'multi', options: asOptions(cs, 'title') }, { name: 'active', label: 'متاحة', type: 'checkbox', value: true }], cols: [['الباقة', (r) => r.name], ['السعر', (r) => money(r.price, cur)]] }))],
    ['الكوبونات', () => crud('coupons', { label: 'كوبون', idField: 'code', prepare: (v) => (v.code ? { ...v, code: v.code.toUpperCase() } : v), fields: (_, r) => [!r && { name: 'code', label: 'الكود', required: true }, { name: 'percent', label: 'نسبة الخصم ٪', type: 'number', min: 1, max: 100, required: true }, { name: 'expiresAt', label: 'ينتهي', type: 'date' }, { name: 'active', label: 'فعّال', type: 'checkbox', value: true }], cols: [['الكود', (r) => r.id], ['الخصم', (r) => r.percent + '٪'], ['', (r) => badge(r.active ? 'فعال' : 'متوقف')]] })],
    ['التحليلات المالية', () => [h('div', { class: 'stats' }, stat('الإيرادات', money(revenue, cur), 'dollar'), stat('آخر ٣٠ يوماً', money(month, cur), 'trending'), stat('دورات مباعة', fmtNum(paid.filter((o) => o.itemType === 'course').length), 'book-open'), stat('اشتراكات نشطة', fmtNum(subs.filter((s) => s.status === 'active' && s.until > Date.now()).length), 'refresh'), stat('مستردة', fmtNum(orders.filter((o) => o.status === 'refunded').length), 'undo'), stat('مرفوضة', fmtNum(orders.filter((o) => o.status === 'rejected').length), 'x-circle')), btn('تقرير CSV', () => download('finance.csv', toCsv([['العميل', (o) => o.name], ['البند', (o) => o.itemTitle], ['المبلغ', (o) => o.total], ['الحالة', (o) => o.status], ['التاريخ', (o) => new Date(o.createdAt).toISOString().slice(0, 10)]], orders), 'text/csv'), { kind: 'ghost', ic: 'download' })]],
  ])];
}, { roles: ['admin'] });

route('admin/community', async () => {
  const mod = is('admin', 'content', 'supervisor');
  const [reports, posts, groups, words] = await Promise.all([db.list('reports', { sort: 'createdAt', desc: true }), db.list('posts', { sort: 'createdAt', desc: true }), db.list('groups'), db.tryGet('settings/moderation')]);
  const bad = words?.words || [];
  const hide = async (path, hidden) => { await db.update(path, { hidden }); await audit(hidden ? 'إخفاء محتوى' : 'إظهار محتوى', path); render(); };
  const close = (r, status) => db.update('reports/' + r.id, { status }).then(render);
  const flagged = posts.filter((p) => bad.some((w) => `${p.title} ${p.body}`.includes(w)));
  const postCols = [['العنوان', (p) => h('a', { href: '#/post/' + p.id }, p.title)], ['الكاتب', (p) => p.name], ['', (p) => h('div', { class: 'row' }, btn(p.hidden ? 'إظهار' : 'إخفاء', () => hide('posts/' + p.id, !p.hidden), { kind: 'ghost sm' }), btn(p.pinned ? 'إلغاء التمييز' : 'تمييز', async () => { await db.update('posts/' + p.id, { pinned: !p.pinned }); render(); }, { kind: 'ghost sm' }), btn('حذف', async () => { await db.del('posts/' + p.id); await audit('حذف منشور', p.id, p.title); render(); }, { kind: 'ghost sm', confirm: 'حذف نهائي؟' }))]];
  return [head('الإشراف'), tabs([
    [`البلاغات (${fmtNum(reports.filter((r) => r.status === 'open').length)})`, () => table([['النوع', (r) => r.kind], ['السبب', (r) => r.reason], ['الهدف', (r) => (r.path.startsWith('posts/') ? h('a', { href: '#/post/' + r.path.split('/')[1] }, 'فتح') : r.path)], ['الحالة', (r) => badge(r.status === 'open' ? 'مفتوح' : 'أُغلق')], ['', (r) => r.status === 'open' && mod && h('div', { class: 'row' }, /^posts\//.test(r.path) && btn('إخفاء المحتوى', async () => { await hide(r.path, true); await close(r, 'handled'); }, { kind: 'sm' }), btn('تجاهل', () => close(r, 'dismissed'), { kind: 'ghost sm' }))]], reports, 'لا بلاغات.')],
    ['المنشورات', () => table(postCols, posts)],
    [`كلمات مخالفة (${fmtNum(flagged.length)})`, () => [form([{ name: 'words', label: 'قائمة الكلمات (سطر لكل كلمة)', type: 'lines' }], { words: bad }, { onSubmit: async (v) => { await db.set('settings/moderation', v); render(); } }), table(postCols, flagged, 'لا منشورات مطابقة.')]],
    ['المجموعات', () => table([['المجموعة', (g) => h('a', { href: '#/group/' + g.id }, g.name)], ['الأعضاء', (g) => fmtNum(g.members.length)], ['النوع', (g) => (g.private ? 'خاصة' : 'عامة')]], groups, 'لا مجموعات.')],
  ]), h('p', { class: 'muted' }, 'لتقييد حساب أو حظره: غيّر حالته من «المستخدمون».')];
}, { roles: ['admin', 'content', 'supervisor'] });

route('admin/support', async () => {
  const rows = await db.list('tickets', { sort: 'createdAt', desc: true });
  const rated = rows.filter((t) => t.rating);
  return [head('الدعم والشكاوى'), h('div', { class: 'stats' }, stat('مفتوحة', fmtNum(rows.filter((t) => t.status === 'open').length), 'inbox'), stat('قيد المعالجة', fmtNum(rows.filter((t) => t.status === 'progress').length), 'hourglass'), stat('مغلقة', fmtNum(rows.filter((t) => t.status === 'closed').length), 'check-circle'), stat('متوسط التقييم', rated.length ? (rated.reduce((s, t) => s + t.rating, 0) / rated.length).toFixed(1) : '—', 'star')),
    filterable(rows, (r) => table([['العنوان', (t) => h('a', { href: '#/ticket/' + t.id }, t.subject)], ['من', (t) => t.name], ['النوع', (t) => TICKET_TYPES.find((x) => x[0] === t.type)?.[1]], ['الأولوية', (t) => (t.priority === 'high' ? badge('عالية', 'err') : t.priority === 'low' ? 'منخفضة' : 'عادية')], ['المسؤول', (t) => t.assignee || '—'], ['الحالة', (t) => stateBadge(TICKET_STATUS, t.status)]], r), { search: (t) => `${t.subject} ${t.name}`, filters: [['النوع', TICKET_TYPES, (t, v) => t.type === v], ['الحالة', Object.entries(TICKET_STATUS).map(([k, v]) => [k, v[0]]), (t, v) => t.status === v]] })];
}, { roles: ['admin', 'support'] });

route('admin/reports', async () => {
  const courses = await db.list('courses');
  const stats = await Promise.all(courses.filter((c) => c.status === 'published').map(courseStats));
  const users = is('admin') ? await db.list('users') : [];
  const saved = await db.list(`users/${uid()}/reports`);
  const METRICS = { students: ['الطلاب', (d) => d.students], completion: ['الإكمال ٪', (d) => d.completion], score: ['متوسط الأداء ٪', (d) => d.score], dropout: ['التسرب ٪', (d) => d.dropout], rating: ['التقييم', (d) => d.rating], posts: ['التفاعل', (d) => d.posts] };
  const out = h('div');
  const build = (v) => {
    const cols = [['الدورة', (d) => d.c.title], ['المدرّب', (d) => d.c.ownerName], ...v.metrics.map((m) => METRICS[m])];
    const from = v.from ? new Date(v.from).getTime() : 0;
    const rows = stats.filter((d) => (d.c.createdAt || 0) >= from && (!v.q || d.c.ownerName?.includes(v.q) || d.c.title.includes(v.q)));
    clear(out, h('div', { class: 'row' }, btn('CSV', () => download('report.csv', toCsv(cols, rows), 'text/csv'), { kind: 'ghost' }), btn('PDF (طباعة)', () => window.print(), { kind: 'ghost' })), table(cols, rows));
  };
  const builder = () => [card(form([{ name: 'name', label: 'اسم التقرير (للحفظ)' }, { name: 'metrics', label: 'المؤشرات', type: 'multi', options: Object.entries(METRICS).map(([k, v]) => [k, v[0]]), value: ['students', 'completion', 'score'] }, { name: 'from', label: 'دورات أُنشئت منذ', type: 'date' }, { name: 'q', label: 'تصفية بالدورة أو المدرّب' }], {}, { submit: 'عرض', okMsg: '', onSubmit: async (v) => { build(v); if (v.name) { await db.set(`users/${uid()}/reports/${encodeURIComponent(v.name)}`, v); toast('حُفظ التقرير'); } } })),
    saved.length ? h('div', { class: 'row' }, 'المحفوظة:', saved.map((s) => btn(s.name, () => build(s), { kind: 'ghost sm' }))) : null, out];
  const weekly = users.filter((u) => u.createdAt > Date.now() - 7 * 864e5).length;
  return [head('التحليلات والتقارير'), tabs([
    ['تعليمية', () => table([['الدورة', (d) => d.c.title], ['الطلاب', (d) => d.students], ['الإكمال', (d) => d.completion + '٪'], ['متوسط النجاح', (d) => d.score + '٪'], ['التقييم', (d) => d.rating]], [...stats].sort((a, b) => b.completion - a.completion), 'لا دورات منشورة.')],
    is('admin') && ['تشغيلية', () => h('div', { class: 'stats' }, stat('المستخدمون', fmtNum(users.length), 'users'), stat('جدد هذا الأسبوع', fmtNum(weekly), 'user-plus'), stat('موقوفون', fmtNum(users.filter((u) => u.status !== 'active').length), 'ban'), Object.entries(ROLES).map(([k, l]) => stat(l, fmtNum(users.filter((u) => u.role === k).length), 'user')))],
    ['تقرير مخصص', builder],
  ].filter(Boolean))];
}, { roles: ['admin', 'supervisor'] });

route('admin/audit', async () => {
  const rows = await db.list('auditLog', { sort: 'createdAt', desc: true, limit: 2000 });
  return [head('سجل التدقيق', btn('تصدير CSV', () => download('audit.csv', toCsv([['الوقت', (l) => new Date(l.createdAt).toISOString()], ['الفاعل', (l) => l.actorName], ['الإجراء', (l) => l.action], ['الهدف', (l) => l.target], ['التفاصيل', (l) => l.details]], rows), 'text/csv'), { kind: 'ghost', ic: 'download' })), h('p', { class: 'muted' }, 'إلحاق فقط: لا يمكن تعديل السجل أو حذفه من المنصة.'),
    filterable(rows, (r) => table([['الوقت', (l) => fmtDate(l.createdAt, true)], ['الفاعل', (l) => l.actorName], ['الإجراء', (l) => l.action], ['الهدف', (l) => l.target], ['التفاصيل', (l) => l.details]], r.slice(0, 200)), { search: (l) => `${l.actorName} ${l.action} ${l.target} ${l.details}` })];
}, { roles: ['admin', 'supervisor'] });

route('admin/settings', async () => {
  const s = (await db.tryGet('settings/global')) || {};
  const backup = async () => {
    const out = {};
    for (const c of ['users', 'courses', 'programs', 'skills', 'categories', 'enrollments', 'progress', 'attempts', 'submissions', 'certificates', 'events', 'posts', 'orders', 'tickets', 'sitePages']) out[c] = await db.list(c).catch(() => []);
    for (const c of out.courses) for (const n of ['lessons', 'quizzes', 'keys', 'tasks']) c[n] = await db.list(`courses/${c.id}/${n}`);
    download('ananas-backup.json', JSON.stringify(out), 'application/json');
  };
  return [head('إعدادات المنصة', link('التشخيص', '#/diagnostics', { kind: 'ghost' })), h('div', { class: 'mid' }, card(form([
    { name: 'requireReview', label: 'مراجعة الدورات قبل النشر إلزامية', type: 'checkbox', value: true }, { name: 'currency', label: 'العملة', value: 'ج.م' }, { name: 'taxPct', label: 'الضريبة ٪', type: 'number' },
    { name: 'paymentInfo', label: 'بيانات التحويل اليدوي (تظهر في صفحة الدفع)', type: 'textarea' }, { name: 'aiEndpoint', label: 'رابط خدمة المساعد الذكي (Cloudflare Worker)', type: 'url', help: 'مثل https://ananas-ai.NAME.workers.dev — لا تضع أي مفتاح هنا.' },
  ], s, { onSubmit: async (v) => { await db.set('settings/global', v); state.settings = v; await audit('تعديل إعدادات المنصة', 'settings/global'); } })),
    card(h('h3', {}, 'النسخ الاحتياطي'), h('p', { class: 'muted' }, 'تصدير يدوي للبيانات الأساسية. يستهلك قراءات من الحصة اليومية.'), btn('تنزيل نسخة احتياطية', backup, { kind: 'ghost', ic: 'download' })))];
}, { roles: ['admin'] });
