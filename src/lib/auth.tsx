'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, signOut, sendPasswordResetEmail, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
type Ctx = { user: User | null; role: string; loading: boolean; signIn: (e: string, p: string) => Promise<string>; signUp: (n: string, e: string, p: string) => Promise<string>; reset: (e: string) => Promise<void>; google: () => Promise<string>; logout: () => Promise<void> };
const C = createContext<Ctx>(null as any);
export const useAuth = () => useContext(C);
export const HOME: Record<string, string> = { student: '/app', teacher: '/teach', admin: '/admin', org: '/org' };
async function ensureProfile(u: User, name?: string) {
  const ref = doc(db, 'users', u.uid), snap = await getDoc(ref);
  if (snap.exists()) return snap.data().role as string;
  const n = name || u.displayName || (u.email || '').split('@')[0];
  await setDoc(ref, { name: n, email: u.email, role: 'student', createdAt: serverTimestamp() });
  await setDoc(doc(db, 'publicProfiles', u.uid), { name: n, headline: '', createdAt: serverTimestamp() }, { merge: true });
  return 'student';
}
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null), [role, setRole] = useState(''), [loading, setLoading] = useState(true);
  useEffect(() => onAuthStateChanged(auth, async u => { setUser(u); setRole(u ? await ensureProfile(u).catch(() => '') : ''); setLoading(false); }), []);
  const signIn = async (e: string, p: string) => { const c = await signInWithEmailAndPassword(auth, e, p); const r = await ensureProfile(c.user); setRole(r); return r; };
  const signUp = async (n: string, e: string, p: string) => { const c = await createUserWithEmailAndPassword(auth, e, p); await updateProfile(c.user, { displayName: n }); const r = await ensureProfile(c.user, n); setRole(r); return r; };
  const google = async () => { const c = await signInWithPopup(auth, new GoogleAuthProvider()); const r = await ensureProfile(c.user); setRole(r); return r; };
  return <C.Provider value={{ user, role, loading, signIn, signUp, google, reset: e => sendPasswordResetEmail(auth, e), logout: () => signOut(auth) }}>{children}</C.Provider>;
}
export const errAr = (e: any) => ({ 'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة', 'auth/user-not-found': 'لا يوجد حساب بهذا البريد', 'auth/wrong-password': 'كلمة المرور غير صحيحة', 'auth/email-already-in-use': 'هذا البريد مسجّل مسبقاً', 'auth/weak-password': 'كلمة المرور ضعيفة (٦ أحرف على الأقل)', 'auth/invalid-email': 'صيغة البريد غير صحيحة', 'auth/too-many-requests': 'محاولات كثيرة، حاول لاحقاً', 'auth/operation-not-allowed': 'فعّل تسجيل البريد وكلمة المرور من لوحة Firebase', 'auth/popup-closed-by-user': 'أُغلقت نافذة Google قبل إكمال الدخول', 'auth/unauthorized-domain': 'أضف نطاق الموقع إلى Authorized domains في Firebase' } as any)[e?.code] || 'حدث خطأ، حاول مرة أخرى';
