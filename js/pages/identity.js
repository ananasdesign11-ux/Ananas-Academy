// الهوية الرقمية، الملف العام، ملف الأعمال، الشهادات والتحقق
import * as db from '../core/db.js';
import { route, go, render } from '../core/router.js';
import { h, icon, btn, link, card, grid, empty, badge, head, table, stat, fmtDate, fmtNum, ext, form, modal, toast, copy, tabs, safeUrl } from '../core/ui.js';
import { state, uid, is, myName } from '../core/session.js';
import { qrCanvas, savePng, canvasToPdf, certificateCanvas, thumb } from '../core/files.js';
import { download } from '../core/ui.js';
import { up, CERT_TYPES, CERT_STATUS, stateBadge, SKILL_LEVELS, myEnrollments } from './common.js';

const base = () => location.origin + location.pathname.replace(/index\.html$/, '');
export const profileUrl = (pid) => `${base()}#/u/${pid}`;
export const certUrl = (code) => `${base()}#/cert/${code}`;

route('app/identity', async () => {
  const pid = state.profile.publicId;
  const [p, stats] = await Promise.all([db.get('publicProfiles/' + pid), db.tryGet('identityStats/' + pid)]);
  const url = profileUrl(pid), qrUrl = url + '?src=qr';
  const canvas = qrCanvas(qrUrl, 800);
  const SHOW = [['bio', 'النبذة'], ['skills', 'المهارات'], ['certificates', 'الشهادات'], ['portfolio', 'المشروعات وملف الأعمال'], ['courses', 'الدورات'], ['achievements', 'الإنجازات'], ['links', 'الروابط المهنية']];
  const save = (patch) => db.update('publicProfiles/' + pid, patch);
  const share = async () => { if (navigator.share) await navigator.share({ title: p.name, url }).catch(() => {}); else await copy(url); };
  return [head('هويتي الرقمية', link('معاينة كما يراني الآخرون', '#/u/' + pid + '?preview=1', { kind: 'ghost', ic: 'eye' })),
    h('div', { class: 'grid' },
      card(h('h3', {}, 'رمز QR الدائم'), h('div', { class: 'qr' }, canvas), h('p', { class: 'pre', dir: 'ltr' }, url),
        h('div', { class: 'row' }, btn('PNG', () => savePng(canvas, `ananas-qr-${pid}.png`), { kind: 'ghost', ic: 'download' }), btn('PDF', () => download(`ananas-qr-${pid}.pdf`, canvasToPdf(canvas, 420, 420)), { kind: 'ghost', ic: 'download' }),
          btn('نسخ الرابط', () => copy(url), { kind: 'ghost', ic: 'link' }), btn('مشاركة', share, { kind: 'ghost', ic: 'share' }), btn('طباعة', () => { const w = window.open(''); if (!w) return toast('اسمح بالنوافذ المنبثقة', 'err'); w.document.body.append(Object.assign(w.document.createElement('img'), { src: canvas.toDataURL(), style: 'width:80mm', onload: () => w.print() })); }, { kind: 'ghost', ic: 'print' }), link('اختبر الرابط', '#/u/' + pid, { kind: 'ghost', ic: 'check' })),
        h('p', { class: 'muted' }, 'الرمز لا يحمل أي بيانات شخصية، ولا يتغير أبداً مهما عدّلت ملفك.')),
      card(h('h3', {}, 'ما يظهر في ملفي'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.visible, onchange: (e) => save({ visible: e.target.checked }).then(() => toast(e.target.checked ? 'ملفك ظاهر' : 'أُوقف عرض ملفك')) }), h('b', {}, 'الملف العام مفعّل')), h('hr'),
        SHOW.map(([k, l]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.show?.[k], onchange: (e) => { p.show = { ...p.show, [k]: e.target.checked }; save({ show: p.show }).then(() => toast('حُفظ')); } }), l)),
        h('p', { class: 'muted' }, 'كل مهارة وشهادة وعمل له مفتاح ظهور خاص أيضاً.'))),
    h('h2', {}, 'الإحصاءات'), h('div', { class: 'stats' }, stat('زيارات الملف', fmtNum(stats?.views), 'eye'), stat('عبر QR', fmtNum(stats?.qr), 'qr-code'), stat('عبر الرابط', fmtNum((stats?.views || 0) - (stats?.qr || 0)), 'link')),
    card(h('h3', {}, 'بيانات الملف العام'), form([{ name: 'headline', label: 'العنوان المهني' }, { name: 'bio', label: 'النبذة', type: 'textarea' }, { name: 'specialties', label: 'التخصصات (سطر لكل تخصص)', type: 'lines' }, { name: 'links', label: 'الروابط المهنية (رابط في كل سطر)', type: 'lines' }, { name: 'photoFile', label: 'الصورة', type: 'file', accept: 'image/*', value: p.photo ? { url: p.photo, name: 'الصورة الحالية' } : null }], p, { uploader: up, onSubmit: async ({ photoFile, ...v }) => { await save({ ...v, links: v.links.filter((l) => /^https?:\/\//.test(l)), photo: photoFile?.url || '' }); render(); } }))];
}, { auth: true });

route('u/:pid', async ({ pid, query }) => {
  const p = await db.tryGet('publicProfiles/' + pid);
  const own = state.user && p?.uid === uid();
  if (!p || (!p.visible && !(own && !query.preview) && !is('admin'))) return empty('هذا الملف غير متاح حالياً.', link('الرئيسية', '#/'), 'eye-off');
  if (!own && !query.preview) {
    const k = 'seen_' + pid;
    if (!sessionStorage.getItem(k)) {
      sessionStorage.setItem(k, '1');
      const qr = query.src === 'qr' ? 1 : 0;
      db.set('identityStats/' + pid, { views: db.inc(1), qr: db.inc(qr) }, true).catch(() => {});
    }
  }
  const show = p.show || {}, by = ['uid', '==', p.uid];
  const safe = (x) => x.catch(() => []);
  const [skills, certs, items] = await Promise.all([
    show.skills ? safe(db.list('userSkills', { where: [by, ['public', '==', true]] })) : [],
    show.certificates || show.courses || show.achievements ? safe(db.list('certificates', { where: [by, ['public', '==', true]] })) : [],
    show.portfolio ? safe(db.list('portfolio', { where: [by, ['visible', '==', true]], sort: 'createdAt', desc: true })) : [],
  ]);
  const valid = certs.filter((c) => c.status === 'valid');
  const sec = (t, rows) => (rows.length ? [h('h2', {}, t), rows] : null);
  return [query.preview && h('div', { class: 'note' }, 'هذه معاينة: هكذا يظهر ملفك للزوار.', !p.visible && ' (ملفك موقوف الآن ولن يراه أحد)'),
    h('div', { class: 'card row' }, p.photo ? h('img', { src: thumb(p.photo, 240), alt: p.name, style: 'width:110px;height:110px;border-radius:50%;object-fit:cover' }) : h('span', { class: 'avatar', style: 'width:90px;height:90px;font-size:2rem' }, p.name?.[0]),
      h('div', {}, h('h1', {}, p.name), p.headline && h('p', {}, p.headline), h('div', { class: 'row' }, (p.specialties || []).map((s) => badge(s))),
        state.user && !own && p.allowMessages && btn('مراسلة', () => go('messages?to=' + p.uid + '&name=' + encodeURIComponent(p.name)), { kind: 'ghost sm', ic: 'message' }))),
    show.bio && p.bio && h('p', { class: 'pre' }, p.bio),
    show.links && p.links?.length ? h('div', { class: 'row' }, p.links.map((l) => ext(l.replace(/^https?:\/\//, ''), l))) : null,
    sec('المهارات', show.skills && skills.length ? [h('div', { class: 'row' }, skills.map((s) => badge(`${s.skillName} · ${SKILL_LEVELS[s.level]} · ${s.source === 'verified' ? 'موثّقة' : 'أدخلها صاحب الملف'}`, s.source === 'verified' ? 'ok' : 'self')))] : []),
    sec('الشهادات', show.certificates ? valid.map((c) => h('a', { class: 'item', href: '#/cert/' + c.id }, icon('certificate'), h('span', { class: 'grow' }, c.title), badge(CERT_TYPES[c.type]), h('small', {}, fmtDate(c.issuedAt)))) : []),
    sec('الدورات المكتملة', show.courses ? valid.filter((c) => c.courseId).map((c) => h('p', {}, c.title)) : []),
    sec('الإنجازات', show.achievements && valid.length ? [h('p', {}, `${fmtNum(valid.length)} شهادة · أولها ${fmtDate(Math.min(...valid.map((c) => c.issuedAt)))}`)] : []),
    sec('ملف الأعمال', items.length ? [grid(items.sort((a, b) => b.featured - a.featured).map(workCard))] : [])];
}, { inner: true });

const workCard = (w) => {
  const img = w.files?.find((f) => f.type?.startsWith('image/'));
  return h('div', { class: 'card' }, img && h('img', { class: 'cover', src: thumb(img.url), alt: w.title, loading: 'lazy' }), h('h3', {}, w.title), w.featured && badge('مميّز', 'info'), h('p', { class: 'pre' }, w.description), w.role && h('small', {}, 'دوري: ' + w.role),
    h('div', { class: 'row' }, (w.skills || []).map((s) => badge(s))), h('div', { class: 'row' }, (w.files || []).filter((f) => f !== img).map((f) => ext(f.name, f.url, 'attachment')), (w.links || []).map((l) => ext('رابط', l, 'link'))));
};

route('app/portfolio', async () => {
  const rows = await db.list('portfolio', { where: [['uid', '==', uid()]], sort: 'createdAt', desc: true });
  const edit = (w) => { const m = modal(w ? 'تعديل العمل' : 'عمل جديد', form([{ name: 'title', label: 'العنوان', required: true }, { name: 'description', label: 'وصف تفصيلي', type: 'textarea' }, { name: 'role', label: 'دورك في العمل' }, { name: 'category', label: 'المجال' }, { name: 'skills', label: 'المهارات (سطر لكل مهارة)', type: 'lines' }, { name: 'files', label: 'صور وملفات', type: 'files' }, { name: 'links', label: 'روابط', type: 'lines' }, { name: 'featured', label: 'عمل مميّز', type: 'checkbox' }, { name: 'visible', label: 'ظاهر في ملفي العام', type: 'checkbox' }], w || {}, { uploader: up, onSubmit: async (v) => { w ? await db.update('portfolio/' + w.id, v) : await db.add('portfolio', { ...v, uid: uid(), courseId: '', createdAt: db.now() }); m.close(); render(); } }), { wide: true }); };
  const cats = [...new Set(rows.map((r) => r.category).filter(Boolean))];
  const list = (r) => (r.length ? grid(r.map((w) => { const c = workCard(w); c.append(h('div', { class: 'row' }, badge(w.visible ? 'ظاهر' : 'مخفي', w.visible ? 'ok' : ''), btn('تعديل', () => edit(w), { kind: 'ghost sm' }), btn('حذف', async () => { await db.del('portfolio/' + w.id); render(); }, { kind: 'ghost sm', confirm: 'حذف العمل؟' }))); return c; })) : empty('ملف أعمالك فارغ.', null, 'folder'));
  return [head('ملف الأعمال', btn('إضافة عمل', () => edit(), { ic: 'plus' }), link('النسخة العامة', `#/u/${state.profile.publicId}?preview=1`, { kind: 'ghost', ic: 'eye' })), cats.length > 1 ? tabs([['الكل', () => list(rows)], ...cats.map((c) => [c, () => list(rows.filter((r) => r.category === c))])]) : list(rows)];
}, { auth: true });

route('app/certificates', async () => {
  const rows = await db.list('certificates', { where: [['uid', '==', uid()]], sort: 'issuedAt', desc: true });
  return [head('شهاداتي'), table([['الشهادة', (c) => h('a', { href: '#/cert/' + c.id }, c.title)], ['النوع', (c) => CERT_TYPES[c.type]], ['التاريخ', (c) => fmtDate(c.issuedAt)], ['رقم التحقق', (c) => h('code', {}, c.id)], ['الحالة', (c) => stateBadge(CERT_STATUS, c.status)],
    ['في ملفي', (c) => h('input', { type: 'checkbox', 'aria-label': 'تظهر في الملف العام', checked: c.public, onchange: (e) => db.update('certificates/' + c.id, { public: e.target.checked }).then(() => toast('حُفظ')) })]], rows, 'لا شهادات بعد. أكمل دورة تمنح شهادة.')];
}, { auth: true });

route('verify', () => h('div', { class: 'narrow' }, card(h('h1', {}, 'التحقق من شهادة'), form([{ name: 'code', label: 'رقم التحقق', required: true }], {}, { submit: 'تحقق', okMsg: '', onSubmit: (v) => go('cert/' + encodeURIComponent(v.code.trim().toUpperCase())) }))), { inner: true });

route('cert/:code', async ({ code }) => {
  const c = await db.tryGet('certificates/' + code.toUpperCase());
  if (!c) return empty('لا توجد شهادة بهذا الرقم.', link('حاول مجدداً', '#/verify'), 'x-circle');
  const own = state.user && c.uid === uid();
  const priv = own || is('admin', 'instructor', 'assistant') ? await db.tryGet(`certificates/${c.id}/private/holder`) : null;
  const name = c.publicName || (own || is('admin') ? priv?.name : '');
  const valid = c.status === 'valid';
  const make = () => certificateCanvas({ ...c, typeLabel: CERT_TYPES[c.type], reason: c.type === 'program' ? 'أتمّ متطلبات المسار' : c.type === 'attendance' ? 'حضر' : c.type === 'skill' ? 'أثبت إتقان' : 'أتمّ بنجاح' }, priv?.name || name, certUrl(c.id));
  return [h('div', { class: 'mid' },
    h('div', { class: `note ${valid ? 'ok' : 'err'}` }, icon(valid ? 'verified' : 'warning', 28), ' ', h('b', {}, valid ? 'شهادة صالحة' : c.status === 'revoked' ? 'شهادة ملغاة' : c.status === 'reissued' ? 'استُبدلت بشهادة أحدث' : 'تحتاج مراجعة'), c.replacedBy && [' — ', h('a', { href: '#/cert/' + c.replacedBy }, 'الشهادة الجديدة')]),
    card(h('h1', {}, c.title), h('p', {}, CERT_TYPES[c.type]), name ? h('p', {}, 'صاحب الشهادة: ', h('b', {}, name)) : h('p', { class: 'muted' }, 'صاحب الشهادة لم يسمح بنشر اسمه.'),
      h('p', {}, 'تاريخ الإصدار: ', fmtDate(c.issuedAt)), h('p', {}, 'الجهة المصدرة: أناناس أكاديمي'), h('p', {}, 'رقم التحقق: ', h('code', {}, c.id)),
      c.skills?.length ? h('div', { class: 'row' }, c.skills.map((s) => badge(s))) : null, stateBadge(CERT_STATUS, c.status)),
    own && card(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!c.publicName, onchange: (e) => db.update('certificates/' + c.id, { publicName: e.target.checked ? priv.name : '' }).then(render) }), 'إظهار اسمي لمن يتحقق'),
      valid && h('div', { class: 'row' }, btn('تنزيل PDF', async () => download(`certificate-${c.id}.pdf`, canvasToPdf(await make())), { ic: 'download' }), btn('تنزيل صورة', async () => savePng(await make(), `certificate-${c.id}.png`), { kind: 'ghost' }))),
    h('div', { class: 'row' }, btn('نسخ رابط التحقق', () => copy(certUrl(c.id)), { kind: 'ghost', ic: 'link' }), ext('مشاركة على LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(certUrl(c.id)), 'share')))];
}, { inner: true });
