// البحث السريع (Ctrl+K): صفحات ودورات ودروس من مكان واحد
import * as db from './db.js';
import { h, clear, icon, norm } from './ui.js';
import { go } from './router.js';

export async function openPalette(pages) {
  if (document.querySelector('.palette')) return;
  const input = h('input', { type: 'search', placeholder: 'ابحث عن دورة أو درس أو صفحة…', 'aria-label': 'بحث سريع', autocomplete: 'off' });
  const out = h('div', { class: 'palette-list', role: 'listbox' });
  const d = h('dialog', { class: 'palette', 'aria-label': 'بحث سريع' }, input, out);
  document.body.append(d); d.showModal(); input.focus();
  const close = () => d.remove();
  d.addEventListener('cancel', close);
  d.addEventListener('click', (e) => e.target === d && close());
  let items = pages.map(([to, label, ic]) => ({ to, label, ic: ic || 'arrow-left', kind: 'صفحة' })), found = [], at = 0;
  const open = (i) => { if (found[i]) { close(); go(found[i].to); } };
  const draw = () => {
    const t = norm(input.value);
    found = items.filter((i) => !t || norm(i.label).includes(t)).slice(0, 12);
    at = Math.min(at, Math.max(0, found.length - 1));
    clear(out, found.length ? found.map((i, n) => h('button', { type: 'button', role: 'option', 'aria-selected': n === at, onclick: () => open(n) }, icon(i.ic, 18), h('span', {}, i.label), h('small', {}, i.kind)))
      : h('p', { class: 'muted' }, 'لا نتائج.'));
  };
  input.addEventListener('input', () => { at = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % (found.length || 1); draw(); }
    if (e.key === 'Enter') { e.preventDefault(); open(at); }
  });
  draw();
  const courses = await db.list('courses', { where: [['status', '==', 'published']] }).catch(() => []);
  items = items.concat(courses.map((c) => ({ to: 'course/' + c.id, label: c.title, ic: 'book-open', kind: 'دورة' })),
    courses.flatMap((c) => (c.outline || []).map((l) => ({ to: `learn/${c.id}/${l.id}`, label: `${l.title} — ${c.title}`, ic: 'play-circle', kind: 'درس' }))));
  draw();
}
