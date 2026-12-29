// المساعد الذكي: يتحدث مع Cloudflare Worker (المجلد worker/) ولا يحمل أي مفتاح سري
import * as db from './db.js';
import { h, clear, icon, btn, toast, errMsg } from './ui.js';
import { state, uid } from './session.js';
import { current } from './router.js';
import { aiConfig } from '../config.js';

export const DEFAULT_MODELS = [
  { id: 'qwen', label: 'Qwen 3 — سريع واقتصادي' },
  { id: 'gemma', label: 'Gemma 4 — متوازن' },
  { id: 'gpt-oss', label: 'GPT-OSS 120B — للأسئلة الصعبة' },
  { id: 'llama', label: 'Llama 3.3 70B' },
  { id: 'glm', label: 'GLM 4.7 Flash' },
];
export const endpoint = () => (state.settings?.aiEndpoint || aiConfig?.endpoint || '').replace(/\/$/, '');
const pref = (v) => { try { if (v) localStorage.setItem('aiModel', v); return localStorage.getItem('aiModel'); } catch { return null; } };
let remote;
async function models() {
  if (!endpoint()) return DEFAULT_MODELS;
  remote ||= fetch(endpoint() + '/models').then((r) => r.json()).then((d) => (d.models?.length ? d.models : DEFAULT_MODELS)).catch(() => { remote = null; return DEFAULT_MODELS; });
  return remote;
}

/** سياق الصفحة الحالية: الدرس أو الدورة المفتوحة */
export async function pageContext() {
  const [page, cid, lid] = current().path.split('/');
  const courseId = ['learn', 'hub', 'course', 'quiz', 'task'].includes(page) ? cid : null;
  if (!courseId) return { key: 'general', title: 'المنصة عموماً', text: '' };
  const c = await db.tryGet('courses/' + courseId);
  if (!c) return { key: 'general', title: 'المنصة عموماً', text: '' };
  const l = page === 'learn' && lid ? await db.tryGet(`courses/${courseId}/lessons/${lid}`) : null;
  // لا يُرسل أي سؤال اختبار أو إجابة إلى المساعد
  const text = [`الدورة: ${c.title}`, c.summary, `الدروس: ${(c.outline || []).map((x) => x.title).join('، ')}`, l && `الدرس الحالي: ${l.title}\n${l.text || ''}`].filter(Boolean).join('\n').slice(0, 6000);
  return { key: courseId, title: l ? l.title : c.title, text };
}

export async function chatPanel() {
  const ctx = await pageContext();
  const path = `users/${uid()}/aiChats/${ctx.key}`;
  let history = (await db.tryGet(path))?.messages || [];
  const list = await models();
  const select = h('select', { 'aria-label': 'النموذج', onchange: (e) => pref(e.target.value) }, list.map((m) => h('option', { value: m.id }, m.label)));
  if (list.some((m) => m.id === pref())) select.value = pref();
  const log = h('div', { class: 'chat ai-log', 'aria-live': 'polite' });
  const draw = () => {
    clear(log, history.length ? history.map((m) => h('div', { class: `msg pre ${m.role === 'user' ? 'mine' : ''}` }, m.content, m.model && h('small', { class: 'muted' }, '\n' + m.model)))
      : h('p', { class: 'muted' }, 'اسأل عن محتوى الدرس أو اطلب شرحاً أو أمثلة أو أسئلة للمراجعة.'));
    log.scrollTop = log.scrollHeight;
  };
  const input = h('textarea', { rows: 2, placeholder: 'اكتب سؤالك…', 'aria-label': 'سؤالك', maxlength: 4000 });
  const send = async () => {
    const q = input.value.trim();
    if (!q || send.busy) return;
    if (!endpoint()) return toast('المساعد لم يُربط بعد. تضيف الإدارة رابط الخدمة من الإعدادات.', 'info');
    send.busy = true; input.value = '';
    history.push({ role: 'user', content: q }); draw();
    log.append(h('div', { class: 'msg typing' }, 'يكتب…')); log.scrollTop = log.scrollHeight;
    try {
      const r = await fetch(endpoint() + '/chat', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await state.user.getIdToken()) },
        body: JSON.stringify({ model: select.value, context: ctx.text, messages: history.slice(-10).map(({ role, content }) => ({ role, content })) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.answer) throw Object.assign(new Error(), { userMessage: d.error || 'المساعد غير متاح الآن' });
      history.push({ role: 'assistant', content: d.answer, model: list.find((m) => m.id === select.value)?.label || select.value });
      history = history.slice(-30);
      await db.set(path, { title: ctx.title, messages: history, updatedAt: db.now() });
    } catch (e) { history.pop(); input.value = q; toast(errMsg(e), 'err'); }
    send.busy = false; draw();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  draw();
  return h('div', { class: 'ai' },
    h('div', { class: 'row between' }, h('small', { class: 'muted' }, 'السياق: ' + ctx.title), h('div', { class: 'row' }, select,
      h('button', { type: 'button', class: 'btn ghost sm', onclick: async () => { history = []; await db.del(path).catch(() => {}); draw(); } }, 'محادثة جديدة'))),
    !endpoint() && h('div', { class: 'note' }, 'المساعد جاهز وينتظر الربط بخدمة Cloudflare (انظر worker/README.md).'),
    log, h('div', { class: 'composer' }, input, h('button', { type: 'button', class: 'btn', onclick: send, 'aria-label': 'إرسال' }, icon('send', 18))),
    h('small', { class: 'muted' }, 'قد يخطئ المساعد. المرجع هو المدرّب، ولا تكتب بيانات حساسة.'));
}

export async function openAssistant() {
  document.querySelector('.drawer')?.remove();
  const d = h('dialog', { class: 'drawer', 'aria-label': 'المساعد الذكي' });
  d.append(h('header', { class: 'row between' }, h('h3', {}, 'المساعد الذكي'), h('button', { class: 'btn icon ghost', 'aria-label': 'إغلاق', onclick: () => d.remove() }, icon('x-circle'))), await chatPanel());
  document.body.append(d); d.showModal();
  d.addEventListener('cancel', () => d.remove());
}
