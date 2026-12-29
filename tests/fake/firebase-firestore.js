// قاعدة بيانات في الذاكرة للاختبار المحلي فقط: لا تطبّق قواعد الأمان (عدا محاكاة التصحيح الآلي)
const data = new Map(); const watchers = new Set();
window.__db = data;
const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
let n = 0; const autoId = () => 'auto' + (++n).toString().padStart(4, '0');
export const initializeFirestore = () => ({});
export const getFirestore = () => ({});
export const persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({});
export const doc = (a, path) => (path ? { path, id: path.split('/').pop() } : { path: a.path + '/' + autoId(), get id() { return this.path.split('/').pop(); } });
export const collection = (db, path) => ({ path, filters: [] });
export const where = (f, op, v) => ({ f, op, v });
export const limit = (l) => ({ limit: l });
export const orderBy = (f, d) => ({ order: f, d });
export const query = (col, ...c) => ({ path: col.path, filters: c.filter((x) => x.f), lim: c.find((x) => x.limit)?.limit, ord: c.find((x) => x.order) });
const snapDoc = (path) => { const d = data.get(path); return { id: path.split('/').pop(), exists: () => d !== undefined, data: () => clone(d) }; };
export const getDoc = async (r) => snapDoc(r.path);
const run = (q) => {
  const depth = q.path.split('/').length + 1;
  let docs = [...data.keys()].filter((k) => k.startsWith(q.path + '/') && k.split('/').length === depth);
  for (const { f, op, v } of q.filters || []) docs = docs.filter((k) => { const x = data.get(k)[f]; return op === '==' ? x === v : op === 'array-contains' ? x?.includes(v) : (() => { throw new Error('op ' + op); })(); });
  if (q.ord) docs.sort((a, b) => (data.get(a)[q.ord.order] - data.get(b)[q.ord.order]) * (q.ord.d === 'desc' ? -1 : 1));
  if (q.lim) docs = docs.slice(0, q.lim);
  return { docs: docs.map(snapDoc) };
};
export const getDocs = async (q) => run(q);
const op = (kind, v) => ({ __op: kind, v });
export const increment = (x) => op('inc', x), arrayUnion = (...x) => op('union', x), arrayRemove = (...x) => op('remove', x);
const check = (v, path) => {
  if (v === undefined) throw new Error('Firestore: undefined value at ' + path);
  if (Array.isArray(v)) v.forEach((x, i) => { if (Array.isArray(x)) throw new Error('Firestore: nested array at ' + path); check(x, `${path}.${i}`); });
  else if (v && typeof v === 'object') { if (![Object.prototype, null].includes(Object.getPrototypeOf(v))) throw new Error('Firestore: custom object at ' + path); for (const k in v) check(v[k], `${path}.${k}`); }
};
function apply(target, key, val) {
  if (val?.__op === 'inc') target[key] = (target[key] || 0) + val.v;
  else if (val?.__op === 'union') target[key] = [...new Set([...(target[key] || []), ...val.v])];
  else if (val?.__op === 'remove') target[key] = (target[key] || []).filter((x) => !val.v.includes(x));
  else target[key] = clone(val);
}
const changed = () => watchers.forEach((w) => w());
function write(path, val, merge) { check(val, path); const t = merge ? clone(data.get(path) || {}) : {}; for (const k in val) apply(t, k, val[k]); data.set(path, t); }
function patch(path, val) {
  check(val, path);
  if (!data.has(path)) throw Object.assign(new Error('not-found ' + path), { code: 'not-found' });
  const t = clone(data.get(path));
  if (path.startsWith('attempts/') && Object.keys(val).join() === 'correct') {
    const key = data.get(`courses/${t.courseId}/keys/${t.quizId}`).key;
    const right = Object.keys(key).filter((k) => JSON.stringify(key[k]) === JSON.stringify(t.answers[k])).length;
    if (val.correct !== right) throw Object.assign(new Error('denied'), { code: 'permission-denied' });
  }
  for (const k in val) { const parts = k.split('.'); const last = parts.pop(); let o = t; for (const p of parts) o = o[p] ||= {}; apply(o, last, val[k]); }
  data.set(path, t);
}
export async function setDoc(r, v, o) { write(r.path, v, o?.merge); changed(); }
export async function updateDoc(r, v) { patch(r.path, v); changed(); }
export async function deleteDoc(r) { data.delete(r.path); changed(); }
export async function addDoc(c, v) { const path = c.path + '/' + autoId(); write(path, v); changed(); return { id: path.split('/').pop() }; }
export function writeBatch() {
  const ops = [];
  return { set: (r, v, o) => ops.push(() => write(r.path, v, o?.merge)), update: (r, v) => ops.push(() => patch(r.path, v)), delete: (r) => ops.push(() => data.delete(r.path)), commit: async () => { ops.forEach((f) => f()); changed(); } };
}
export async function runTransaction(db, fn) {
  const b = writeBatch();
  const r = await fn({ get: getDoc, set: b.set, update: b.update, delete: b.delete }); await b.commit(); return r;
}
export function onSnapshot(q, cb) { const w = () => cb(run(q)); watchers.add(w); setTimeout(w); return () => watchers.delete(w); }
