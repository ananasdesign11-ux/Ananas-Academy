// طبقة واحدة للوصول إلى Firebase: كل الصفحات تمر من هنا
import { firebaseConfig, FIREBASE_VERSION as V } from '../config.js';

const base = `https://www.gstatic.com/firebasejs/${V}`;
let F, A, app, fs, auth;

export async function initFirebase() {
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  F = fsMod; A = authMod;
  // اسم خاص للتطبيق: جلسة أي موقع آخر على نفس النطاق (USERNAME.github.io) لا تنتقل إلى المنصة
  app = appMod.initializeApp(firebaseConfig, 'ananas-academy');
  auth = A.getAuth(app);
  try {
    // تخزين محلي: يسمح بالقراءة دون اتصال ويقلل استهلاك الحصة المجانية
    fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch { fs = F.getFirestore(app); }
}
export const authApi = () => ({ A, auth });

const ref = (path) => F.doc(fs, path);
const col = (path) => F.collection(fs, path);
const snap = (d) => (d.exists() ? { id: d.id, ...d.data() } : null);

/* ذاكرة قصيرة العمر: تنقّل فوري وقراءات أقل من الحصة. أي كتابة محلية أو تغيير حي يمسحها */
const cache = new Map();
export const invalidate = () => cache.clear();
function cached(key, load, ttl = 20000) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.p.then(copy);
  const p = load();
  cache.set(key, { at: Date.now(), p });
  p.catch(() => cache.delete(key));
  return p.then(copy);
}
const copy = (v) => (v == null ? v : structuredClone(v));
const writing = async (op) => { cache.clear(); try { return await op(); } finally { cache.clear(); } };

export function get(path) { return cached('d:' + path, async () => snap(await F.getDoc(ref(path)))); }

/** القراءة دون رفع خطأ (للوثائق التي قد لا يُسمح بقراءتها) */
export async function tryGet(path) { try { return await get(path); } catch { return null; } }

function q(path, where = [], limit, order) {
  const c = where.map(([f, op, v]) => F.where(f, op, v));
  if (order) c.push(F.orderBy(...order));
  if (limit) c.push(F.limit(limit));
  return c.length ? F.query(col(path), ...c) : col(path);
}
export function list(path, { where = [], limit, sort, desc, order } = {}) {
  return cached('l:' + JSON.stringify([path, where, limit, order]), async () => {
    const s = await F.getDocs(q(path, where, limit, order));
    return s.docs.map((d) => ({ id: d.id, ...d.data() }));
  }).then((rows) => (sort ? sortBy(rows, sort, desc) : rows));
}
export function sortBy(rows, key, desc) {
  const val = (r) => r[key]?.toMillis?.() ?? r[key] ?? 0;
  return rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * (desc ? -1 : 1));
}
export function watch(path, opts, cb, onError) {
  return F.onSnapshot(q(path, opts.where, opts.limit, opts.order), (s) => {
    const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    cb(opts.sort ? sortBy(rows, opts.sort, opts.desc) : rows, !!s.metadata?.hasPendingWrites);
  }, onError || ((e) => console.warn(path, e)));
}
export const newId = (path) => F.doc(col(path)).id;
export const add = (path, data) => writing(async () => (await F.addDoc(col(path), data)).id);
export const set = (path, data, merge = false) => writing(() => F.setDoc(ref(path), data, { merge }));
export const update = (path, data) => writing(() => F.updateDoc(ref(path), data));
export const del = (path) => writing(() => F.deleteDoc(ref(path)));
export const inc = (n) => F.increment(n);
export const union = (...v) => F.arrayUnion(...v);
export const without = (...v) => F.arrayRemove(...v);
export const now = () => Date.now();

/** عمليات ذرّية: ops = [['set'|'update'|'delete', path, data, merge]] */
export async function batch(ops) {
  cache.clear();
  const b = F.writeBatch(fs);
  for (const [op, path, data, merge] of ops) {
    if (op === 'delete') b.delete(ref(path));
    else if (op === 'set') b.set(ref(path), data, { merge: !!merge });
    else b.update(ref(path), data);
  }
  await b.commit();
  cache.clear();
}
export const transaction = (fn) => writing(() => F.runTransaction(fs, (tx) => fn({
  get: async (p) => snap(await tx.get(ref(p))),
  set: (p, d) => tx.set(ref(p), d),
  update: (p, d) => tx.update(ref(p), d),
  delete: (p) => tx.delete(ref(p)),
})));
