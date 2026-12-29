// أدوات الواجهة: بناء العناصر، الأيقونات، الرسائل، النماذج، الجداول
import ICONS from './icons-data.js';

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'selected') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  if (tag === 'select' && attrs?.value != null) el.value = attrs.value;
  return el;
}
export function append(el, kids) {
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
export function clear(el, ...kids) { el.replaceChildren(); return append(el, kids); }

export function icon(name, size = 20) {
  const [vb, d, eo] = ICONS[name] || ICONS.info;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', vb); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d); p.setAttribute('fill', 'currentColor'); if (eo) p.setAttribute('fill-rule', 'evenodd');
  s.append(p); return s;
}

/* ---------- الرسائل والنوافذ ---------- */
export function toast(msg, type = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) { box = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: `toast ${type}` }, icon(type === 'ok' ? 'check-circle' : type === 'err' ? 'x-circle' : 'info'), msg);
  box.append(t); setTimeout(() => t.remove(), type === 'err' ? 6000 : 3500);
}
const AR_ERRORS = {
  'permission-denied': 'ليست لديك صلاحية لهذه العملية.',
  unavailable: 'لا يوجد اتصال. تحقق من الشبكة وحاول مجدداً.',
  'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.',
  'auth/wrong-password': 'كلمة المرور غير صحيحة.',
  'auth/user-not-found': 'لا يوجد حساب بهذا البريد.',
  'auth/email-already-in-use': 'هذا البريد مسجّل من قبل.',
  'auth/weak-password': 'كلمة المرور ضعيفة (٨ أحرف على الأقل).',
  'auth/invalid-email': 'صيغة البريد غير صحيحة.',
  'auth/too-many-requests': 'محاولات كثيرة. انتظر قليلاً ثم حاول.',
  'auth/popup-closed-by-user': 'أُغلقت نافذة Google قبل إتمام الدخول.',
  'auth/network-request-failed': 'تعذر الاتصال بالشبكة.',
  'auth/unauthorized-domain': 'هذا النطاق غير مضاف في Firebase (Authorized domains).',
  'auth/requires-recent-login': 'لأمانك، سجّل الخروج ثم الدخول وأعد المحاولة.',
};
export function errMsg(e) { return AR_ERRORS[e?.code] || e?.userMessage || (e?.message ? `تعذرت العملية: ${e.message}` : 'تعذرت العملية.'); }
export class UserError extends Error { constructor(m) { super(m); this.userMessage = m; } }

export function modal(title, body, { wide } = {}) {
  const dlg = h('dialog', { class: wide ? 'modal wide' : 'modal', 'aria-label': title });
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.append(h('header', {}, h('h3', {}, title), h('button', { class: 'btn icon ghost', 'aria-label': 'إغلاق', onclick: close }, icon('close'))), h('div', { class: 'modal-body' }, body));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.body.append(dlg); dlg.showModal();
  return { close, el: dlg };
}
export function confirmBox(text, okLabel = 'تأكيد', danger = true) {
  return new Promise((res) => {
    const done = (v) => { m.close(); res(v); };
    const m = modal('تأكيد', h('div', {}, h('p', {}, text), h('div', { class: 'row end' },
      h('button', { class: 'btn ghost', onclick: () => done(false) }, 'إلغاء'),
      h('button', { class: `btn ${danger ? 'danger' : ''}`, onclick: () => done(true) }, okLabel))));
  });
}
/** ينفذ عملية مع تعطيل الزر ورسالة نجاح/خطأ */
export async function run(btn, fn, okMsg) {
  if (btn?.disabled) return false;
  if (btn) { btn.disabled = true; btn.classList.add('busy'); }
  try { await fn(); if (okMsg) toast(okMsg); return true; }
  catch (e) { console.error(e); toast(errMsg(e), 'err'); return false; }
  finally { if (btn) { btn.disabled = false; btn.classList.remove('busy'); } }
}
export function btn(label, onclick, { kind = '', ic, ok, confirm, title } = {}) {
  const b = h('button', { type: 'button', class: `btn ${kind}`, title, 'aria-label': label || title }, ic && icon(ic, 18), label);
  if (onclick) b.addEventListener('click', async () => {
    if (confirm && !(await confirmBox(confirm))) return;
    run(b, onclick, ok);
  });
  return b;
}
export const link = (label, href, { kind = '', ic } = {}) => h('a', { class: `btn ${kind}`, href }, ic && icon(ic, 18), label);

/* ---------- النماذج ---------- */
/**
 * fields: {name,label,type,options:[[v,label]],required,help,accept,rows,min,max}
 * types: text email password number date datetime-local textarea select checkbox multi lines file files url
 */
export function form(fields, values = {}, { submit = 'حفظ', onSubmit, extra, uploader, okMsg = 'تم الحفظ' } = {}) {
  const getters = {};
  const rows = fields.filter(Boolean).map((f) => {
    const id = `f_${f.name}_${Math.random().toString(36).slice(2, 7)}`;
    const v = values[f.name] ?? f.value;
    let input, control;
    const common = { id, name: f.name, required: f.required, placeholder: f.placeholder };
    if (f.type === 'textarea' || f.type === 'lines') {
      input = h('textarea', { ...common, rows: f.rows || 4, value: f.type === 'lines' ? (v || []).join('\n') : v || '' });
      getters[f.name] = f.type === 'lines' ? () => input.value.split('\n').map((s) => s.trim()).filter(Boolean) : () => input.value.trim();
    } else if (f.type === 'select') {
      input = h('select', common, (f.options || []).map(([ov, ol]) => h('option', { value: ov, selected: String(v ?? '') === String(ov) }, ol)));
      getters[f.name] = () => input.value;
    } else if (f.type === 'checkbox') {
      input = h('input', { id, name: f.name, type: 'checkbox', checked: !!v, required: f.required });
      getters[f.name] = () => input.checked;
      return h('label', { class: 'check', for: id }, input, h('span', {}, f.label));
    } else if (f.type === 'multi') {
      const set = new Set(v || []);
      control = h('div', { class: 'chips-pick', role: 'group', 'aria-label': f.label }, (f.options || []).map(([ov, ol]) => {
        const c = h('button', { type: 'button', class: 'chip', 'aria-pressed': set.has(ov) ? 'true' : 'false' }, ol);
        c.onclick = () => { set.has(ov) ? set.delete(ov) : set.add(ov); c.setAttribute('aria-pressed', set.has(ov)); };
        return c;
      }));
      if (!(f.options || []).length) control.append(h('small', { class: 'muted' }, 'لا توجد خيارات بعد.'));
      getters[f.name] = () => [...set];
    } else if (f.type === 'file' || f.type === 'files') {
      let files = f.type === 'files' ? [...(v || [])] : v ? [v] : [];
      const shown = h('div', { class: 'files' });
      const draw = () => clear(shown, files.map((x, i) => h('span', { class: 'chip' }, icon('attachment', 14), h('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.name || 'ملف'),
        h('button', { type: 'button', class: 'x', 'aria-label': 'إزالة', onclick: () => { files.splice(i, 1); draw(); } }, '×'))));
      input = h('input', { id, type: 'file', accept: f.accept, multiple: f.type === 'files' });
      input.onchange = async () => {
        const list = [...input.files]; input.disabled = true;
        for (const file of list) {
          const bar = h('progress', { max: 100, value: 0 }); shown.append(bar);
          try { const up = await uploader(file, (p) => (bar.value = p)); if (f.type === 'file') files = [up]; else files.push(up); }
          catch (e) { toast(errMsg(e), 'err'); }
          draw();
        }
        input.disabled = false; input.value = '';
      };
      draw();
      const zone = h('div', { class: 'drop' }, icon('cloud-upload', 26), h('b', {}, f.type === 'files' ? 'اسحب الملفات إلى هنا' : 'اسحب الملف إلى هنا'), h('span', {}, 'أو اضغط للاختيار من جهازك'), input);
      for (const ev of ['dragenter', 'dragover']) zone.addEventListener(ev, () => zone.classList.add('over'));
      for (const ev of ['dragleave', 'drop']) zone.addEventListener(ev, () => zone.classList.remove('over'));
      control = h('div', {}, zone, shown);
      getters[f.name] = () => { if (f.required && !files.length) throw new UserError(`أرفق ${f.label}`); return f.type === 'files' ? files : files[0] || null; };
    } else {
      let val = v ?? '';
      if (f.type === 'datetime-local' && typeof v === 'number') { const d = new Date(v - new Date().getTimezoneOffset() * 60000); val = d.toISOString().slice(0, 16); }
      input = h('input', { ...common, type: f.type || 'text', value: val, min: f.min, max: f.max, minlength: f.minlength, autocomplete: f.autocomplete, dir: ['email', 'url', 'password'].includes(f.type) ? 'ltr' : null });
      getters[f.name] = f.type === 'number' ? () => (input.value === '' ? 0 : Number(input.value))
        : f.type === 'datetime-local' ? () => (input.value ? new Date(input.value).getTime() : 0) : () => input.value.trim();
      if (f.type === 'password') {
        const box = input;
        const eye = h('button', { type: 'button', class: 'btn icon ghost', 'aria-label': 'إظهار كلمة المرور', 'aria-pressed': 'false' }, icon('eye', 18));
        eye.onclick = () => { const show = box.type === 'password'; box.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', show); clear(eye, icon(show ? 'eye-off' : 'eye', 18)); };
        control = h('div', { class: 'pass' }, box, eye);
      }
    }
    return h('div', { class: 'field' }, h('label', { for: id }, f.label, f.required && h('b', { class: 'req', 'aria-hidden': 'true' }, ' *')), control || input, f.help && h('small', { class: 'muted' }, f.help));
  });
  const sb = h('button', { type: 'submit', class: 'btn' }, submit);
  const el = h('form', { class: 'form' }, rows, h('div', { class: 'row end' }, extra, sb));
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    run(sb, async () => {
      const out = {};
      for (const k in getters) out[k] = getters[k]();
      await onSubmit(out, el);
    }, okMsg);
  });
  return el;
}

/* ---------- مكونات العرض ---------- */
export const card = (...kids) => h('div', { class: 'card' }, kids);
export const grid = (...kids) => h('div', { class: 'grid' }, kids);
export const empty = (text, action, ic = 'inbox') => h('div', { class: 'empty' }, icon(ic, 44), h('p', {}, text), action);
export const skeleton = (n = 3) => h('div', { class: 'grid', 'aria-busy': 'true', 'aria-label': 'جار التحميل' }, Array.from({ length: n }, () => h('div', { class: 'sk' })));
export const badge = (text, kind = '') => h('span', { class: `badge ${kind}` }, text);
export const progress = (pct) => h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `width:${pct}%` }));
export const stat = (label, value, ic, help) => h('div', { class: 'stat', title: help }, ic && icon(ic, 24), h('b', {}, value), h('span', {}, label), help && h('small', {}, help));
export const head = (title, ...actions) => h('div', { class: 'page-head' }, h('h1', {}, title), h('div', { class: 'row' }, actions));
export function table(cols, rows, emptyText = 'لا توجد بيانات بعد.') {
  if (!rows.length) return empty(emptyText);
  return h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, cols.map(([l]) => h('th', {}, l)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, cols.map(([l, f]) => h('td', { 'data-label': l }, f(r))))))));
}
const openTab = new Map();
export function tabs(items, initial = 0) {
  const memo = location.hash.split('?')[0] + '|' + items.map((i) => i[0].replace(/[\d٠-٩()]+/g, '')).join();
  const wanted = new URLSearchParams(location.hash.split('?')[1] || '').get('tab');
  const fromUrl = items.findIndex((i) => i[2] === wanted);
  if (fromUrl >= 0) initial = fromUrl; else if (openTab.has(memo)) initial = openTab.get(memo);
  const body = h('div', { class: 'tab-body' });
  const bar = h('div', { class: 'tabs', role: 'tablist' });
  const open = async (i) => {
    openTab.set(memo, i);
    [...bar.children].forEach((b, j) => b.setAttribute('aria-selected', i === j));
    clear(body, skeleton(2));
    try { clear(body, await Promise.all([await items[i][1]()].flat())); } catch (e) { console.error(e); clear(body, empty(errMsg(e), null, 'warning')); }
  };
  items.forEach(([label], i) => bar.append(h('button', { role: 'tab', type: 'button', onclick: () => {
    open(i);
    // يبقى العنوان معبراً عن التبويب المفتوح دون إعادة رسم الصفحة
    if (items[i][2]) history.replaceState(history.state, '', `${location.hash.split('?')[0]}?tab=${items[i][2]}`);
  } }, label)));
  open(initial);
  return h('div', {}, bar, body);
}
/** قائمة مع بحث وتصفية فورية */
export function filterable(rows, render, { search, filters = [], sorts, chips, emptyText = 'لا توجد نتائج مطابقة.' } = {}) {
  const out = h('div');
  const q = search && h('input', { type: 'search', placeholder: 'ابحث…', 'aria-label': 'بحث' });
  const sels = filters.map(([label, opts, test]) => [h('select', { 'aria-label': label }, h('option', { value: '' }, 'الكل'), opts.map(([v, l]) => h('option', { value: v }, l))), test, label, opts]);
  const srt = sorts && h('select', { 'aria-label': 'ترتيب' }, sorts.map(([l], i) => h('option', { value: i }, l)));
  // المرشح الأول يظهر كأزرار سريعة عند طلب chips
  const quick = chips && sels[0] && h('div', { class: 'chips-scroll', role: 'group', 'aria-label': sels[0][2] });
  const paintQuick = () => quick && clear(quick, [['', 'الكل'], ...sels[0][3]].map(([v, l]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': sels[0][0].value === String(v) ? 'true' : 'false', onclick: () => { sels[0][0].value = v; sels[0][0].dispatchEvent(new Event('input')); } }, l)));
  // البقية داخل لوحة تُفتح عند الحاجة
  const panel = sels.length > 2 && h('div', { class: 'filter-panel', hidden: true }, sels.slice(quick ? 1 : 0).map(([s, , label]) => h('label', {}, label, s)));
  const toggleText = h('span', {}, 'تصفية');
  const toggle = panel && h('button', { type: 'button', class: 'btn ghost', 'aria-expanded': 'false', onclick: () => { panel.hidden = !panel.hidden; toggle.setAttribute('aria-expanded', !panel.hidden); } }, icon('sliders', 18), toggleText);
  if (!panel) sels.forEach(([s, , label]) => (s.options[0].textContent = label));
  const draw = () => {
    const t = norm(q?.value || '');
    let res = rows.filter((r) => (!t || norm(search(r)).includes(t)) && sels.every(([s, test]) => !s.value || test(r, s.value)));
    if (srt) res = [...res].sort(sorts[srt.value][1]);
    const on = sels.slice(quick ? 1 : 0).filter(([s]) => s.value).length;
    toggleText.textContent = on ? `تصفية (${fmtNum(on)})` : 'تصفية';
    paintQuick();
    clear(out, res.length ? render(res) : empty(emptyText, null, 'search'));
  };
  [q, srt, ...sels.map((s) => s[0])].filter(Boolean).forEach((e) => e.addEventListener('input', draw));
  draw();
  const bar = (q || sels.length || srt) && h('div', { class: 'filters' }, q && h('div', { class: 'search-box' }, icon('search', 18), q), !panel && sels.map((s) => s[0]), toggle, srt, panel);
  if (quick) { sels[0][0].hidden = true; bar.append(sels[0][0]); }
  return h('div', {}, bar, quick, out);
}
export const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();

export const fmtDate = (t, time) => (t ? new Intl.DateTimeFormat('ar-EG', time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(t)) : '—');
export const fmtNum = (n) => new Intl.NumberFormat('ar-EG').format(n || 0);
export const money = (n, cur = 'ج.م') => (n ? `${fmtNum(n)} ${cur}` : 'مجاني');
export const safeUrl = (u) => (/^(https?:\/\/|mailto:)/i.test(u || '') ? u : '#');
export const ext = (label, url, ic = 'external') => h('a', { href: safeUrl(url), target: '_blank', rel: 'noopener noreferrer', class: 'ext' }, icon(ic, 16), label);
export function download(name, content, type = 'text/plain') {
  const a = h('a', { href: URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type })), download: name });
  document.body.append(a); a.click(); a.remove();
}
export async function copy(text) { await navigator.clipboard.writeText(text); toast('تم النسخ'); }
export const toCsv = (cols, rows) => '\ufeff' + [cols.map((c) => c[0]), ...rows.map((r) => cols.map((c) => c[1](r)))]
  .map((l) => l.map((v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\n');
