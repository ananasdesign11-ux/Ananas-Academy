// المزامنة الحية: يراقب بيانات المستخدم ودوراته، وعند أي تغيير من الخادم يمسح الذاكرة ويحدّث الصفحة المفتوحة
import * as db from './db.js';
import { state, is } from './session.js';
import { refresh } from './router.js';

let subs = [], timer, run = 0;
const bump = () => { db.invalidate(); clearTimeout(timer); timer = setTimeout(refresh, 600); };

function follow(path, where = [], then) {
  let last;
  subs.push(db.watch(path, { where }, (rows, local) => {
    const sig = JSON.stringify(rows);
    const changed = last !== undefined && sig !== last;
    last = sig;
    then?.(rows);
    if (changed && !local) bump(); // كتابات هذا الجهاز تحدّث صفحتها بنفسها
  }));
}

export async function startSync() {
  const my = ++run;
  subs.forEach((u) => u()); subs = [];
  db.invalidate();
  follow('courses', [['status', '==', 'published']]);
  const u = state.user?.uid;
  if (!u) return;
  for (const c of ['enrollments', 'progress', 'attempts', 'certificates', 'certRequests']) follow(c, [['uid', '==', u]]);
  follow('submissions', [['members', 'array-contains', u]]);
  if (!is('instructor', 'assistant', 'admin')) return;
  const [own, staff] = await Promise.all([db.list('courses', { where: [['ownerId', '==', u]] }), db.list('courses', { where: [['staffIds', 'array-contains', u]] })]).catch(() => [[], []]);
  if (my !== run) return;
  // حد أعلى حفاظاً على الحصة المجانية
  for (const id of [...new Set([...own, ...staff].map((c) => c.id))].slice(0, 8)) {
    for (const c of ['enrollments', 'submissions', 'attempts', 'certRequests']) follow(c, [['courseId', '==', id]]);
  }
}
