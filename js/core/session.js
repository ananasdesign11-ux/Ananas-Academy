// حالة الجلسة والدور والحساب
import * as db from './db.js';
import { UserError } from './ui.js';

export const state = { user: null, profile: null, ready: false };
const listeners = new Set();
export const onSession = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((f) => f(state));

export const ROLES = { student: 'طالب', instructor: 'مدرب', assistant: 'مساعد تعليمي', supervisor: 'مشرف تعليمي', content: 'مدير محتوى', support: 'فريق الدعم', admin: 'مدير المنصة', org: 'مؤسسة' };
export const role = () => state.profile?.role || (state.user ? 'student' : 'guest');
export const is = (...r) => r.includes(role());
export const uid = () => state.user?.uid;
export const myName = () => state.profile?.name || state.user?.displayName || 'مستخدم';

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
export const randomId = (n = 12) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHA[b % ALPHA.length]).join('');

let pendingSignup = null;

export async function ensureProfile(user, extra = {}) {
  const existing = await db.get(`users/${user.uid}`);
  if (existing?.publicId) return existing;
  if (existing) {
    try { return await repairProfile(user, existing); } catch (e) { console.error('تعذر استكمال الحساب (هل نُشرت قواعد الأمان الأخيرة؟)', e); return existing; }
  }
  const publicId = randomId(12);
  const name = extra.name || user.displayName || user.email.split('@')[0];
  const profile = { name, email: user.email, role: 'student', status: 'active', publicId, createdAt: db.now(), onboardingDone: false, ...(extra.requestedRole ? { requestedRole: extra.requestedRole } : {}), termsAcceptedAt: extra.termsAcceptedAt || db.now() };
  await db.batch([['set', `users/${user.uid}`, profile], ...identityOps(user, publicId, name)]);
  return { id: user.uid, ...profile };
}

const identityOps = (user, publicId, name) => [
  ['set', `identities/${publicId}`, { uid: user.uid, createdAt: db.now(), status: 'active' }],
  ['set', `publicProfiles/${publicId}`, { uid: user.uid, name, photo: user.photoURL || '', bio: '', headline: '', specialties: [], links: [], visible: true, searchable: false, allowMessages: true, show: { bio: true, skills: true, certificates: true, portfolio: true, courses: false, achievements: true, links: true } }],
];

/** سجل ناقص (من موقع سابق أو أُنشئ يدوياً): يُستكمل دون تغيير الدور الصحيح أو رفع الإيقاف */
async function repairProfile(user, old) {
  const publicId = randomId(12);
  const name = old.name || user.displayName || user.email.split('@')[0];
  const fix = {
    name, email: user.email, publicId,
    role: Object.hasOwn(ROLES, old.role || '') ? old.role : 'student',
    status: ['suspended', 'closed'].includes(old.status) ? old.status : 'active',
    createdAt: old.createdAt || db.now(), onboardingDone: old.onboardingDone || false, termsAcceptedAt: old.termsAcceptedAt || db.now(),
  };
  await db.batch([['update', `users/${user.uid}`, fix], ...identityOps(user, publicId, name)]);
  return { ...old, ...fix, id: user.uid };
}

export function startSession() {
  const { A, auth } = db.authApi();
  return new Promise((resolve) => {
    A.onAuthStateChanged(auth, async (user) => {
      const changed = state.user?.uid !== user?.uid;
      state.user = user; state.profile = null;
      if (user) {
        try {
          state.profile = await ensureProfile(user, pendingSignup || {});
          pendingSignup = null;
        } catch (e) { console.error(e); state.error = e; }
      }
      const first = !state.ready; state.ready = true;
      if (first) resolve();
      else if (changed) emit();
    });
  });
}
export async function reloadProfile() { if (state.user) { state.profile = await db.get(`users/${uid()}`); emit(); } }

const A_ = () => db.authApi();
export async function signUp({ name, email, password, requestedRole }) {
  if (password.length < 8) throw new UserError('كلمة المرور ٨ أحرف على الأقل.');
  const { A, auth } = A_();
  pendingSignup = { name, requestedRole: requestedRole === 'student' ? '' : requestedRole, termsAcceptedAt: db.now() };
  const cred = await A.createUserWithEmailAndPassword(auth, email, password);
  await A.updateProfile(cred.user, { displayName: name });
  A.sendEmailVerification(cred.user).catch(() => {});
}
export async function signIn({ email, password, remember }) {
  const { A, auth } = A_();
  await A.setPersistence(auth, remember ? A.browserLocalPersistence : A.browserSessionPersistence);
  await A.signInWithEmailAndPassword(auth, email, password);
}
export async function signInGoogle() { const { A, auth } = A_(); await A.signInWithPopup(auth, new A.GoogleAuthProvider()); }
export async function resetPassword(email) { const { A, auth } = A_(); await A.sendPasswordResetEmail(auth, email); }
export async function resendVerification() { const { A } = A_(); await A.sendEmailVerification(state.user); }
export async function signOut() { const { A, auth } = A_(); await A.signOut(auth); }
async function reauth(password) {
  const { A } = A_();
  await A.reauthenticateWithCredential(state.user, A.EmailAuthProvider.credential(state.user.email, password));
}
export const hasPassword = () => state.user?.providerData?.some((p) => p.providerId === 'password');
export async function changePassword(current, next) { if (next.length < 8) throw new UserError('كلمة المرور ٨ أحرف على الأقل.'); await reauth(current); await A_().A.updatePassword(state.user, next); }
export async function changeEmail(current, email) { await reauth(current); await A_().A.verifyBeforeUpdateEmail(state.user, email); }

/** إشعار داخل المنصة (لا يُفشل العملية الأصلية) */
export function notify(to, title, link = '') {
  if (!to || to === uid()) return Promise.resolve();
  return db.add('notifications', { to, from: uid(), title: title.slice(0, 200), link, read: false, createdAt: db.now() }).catch(() => {});
}
export const audit = (action, target, details = '') => db.add('auditLog', { actor: uid(), actorName: myName(), action, target, details: String(details).slice(0, 900), createdAt: db.now() }).catch((e) => console.warn('audit', e));
