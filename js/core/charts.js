// رسوم خفيفة بلا مكتبات. كل عنصر يمكن أن يكون رابطاً إلى مصدره
import { h, icon, fmtNum } from './ui.js';

/** أشرطة أفقية: [{label, value, href, note}] */
export function bars(items, { suffix = '', max, emptyText = 'لا بيانات بعد.' } = {}) {
  if (!items.length) return h('p', { class: 'muted' }, emptyText);
  const top = max || Math.max(1, ...items.map((i) => i.value));
  return h('div', { class: 'bars' }, items.map((i) => h(i.href ? 'a' : 'div', { class: 'bar-row', href: i.href, title: i.note },
    h('span', { class: 'bar-label' }, i.label), h('span', { class: 'bar' }, h('i', { style: `width:${Math.min(100, (i.value / top) * 100)}%` })), h('b', {}, fmtNum(i.value) + suffix))));
}

export function ring(pct, label) {
  return h('div', { class: 'ring', role: 'img', 'aria-label': `${label || ''} ${pct}%`, style: `--p:${pct}` }, h('div', {}, h('b', {}, fmtNum(pct) + '٪'), label && h('small', {}, label)));
}

/** أعمدة زمنية: [{label, value, href}] */
export function columns(items, { suffix = '' } = {}) {
  const top = Math.max(1, ...items.map((i) => i.value));
  return h('div', { class: 'cols' }, items.map((i) => h(i.href ? 'a' : 'div', { class: 'col', href: i.href, title: `${i.label}: ${i.value}${suffix}` },
    h('b', {}, fmtNum(i.value)), h('i', { style: `height:${Math.max(2, (i.value / top) * 100)}%` }), h('small', {}, i.label))));
}

export const lastMonths = (dates, n = 6) => Array.from({ length: n }, (_, k) => {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - n + 1 + k);
  return { label: d.toLocaleDateString('ar-EG', { month: 'short' }), value: dates.filter((t) => { const x = new Date(t); return t && x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).length };
});

/** بطاقة رقم تفتح مصدرها */
export const tile = (label, value, ic, href) => h('a', { class: 'stat', href }, ic && icon(ic, 22), h('b', {}, value), h('span', {}, label));
