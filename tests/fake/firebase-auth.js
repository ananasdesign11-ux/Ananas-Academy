// محاكاة للاختبار المحلي فقط
const users = new Map(); let current = null; const subs = [];
const emit = () => subs.forEach((f) => f(current));
export const getAuth = () => ({});
export const onAuthStateChanged = (a, f) => { subs.push(f); setTimeout(() => f(current)); };
export async function createUserWithEmailAndPassword(a, email, password) {
  const user = { uid: 'u' + (users.size + 1), email, displayName: '', photoURL: '', emailVerified: false, providerData: [{ providerId: 'password' }], getIdToken: async () => 'test-token' };
  users.set(email, { user, password }); current = user; setTimeout(emit); return { user };
}
export async function signInWithEmailAndPassword(a, email, password) {
  const r = users.get(email); if (!r || r.password !== password) throw Object.assign(new Error('bad'), { code: 'auth/invalid-credential' });
  current = r.user; emit();
}
export async function updateProfile(u, p) { Object.assign(u, p); }
export async function signOut() { current = null; emit(); }
export const sendEmailVerification = async () => {};
export const setPersistence = async () => {};
export const browserLocalPersistence = 1, browserSessionPersistence = 2;
export class GoogleAuthProvider {}
