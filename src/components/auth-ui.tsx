'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, HOME, errAr } from '@/lib/auth';
import { Icon } from './ui';
const NEED: Record<string, string[]> = { stu: ['student', 'teacher', 'admin', 'org'], tch: ['teacher', 'admin'], adm: ['admin'], org: ['org', 'admin'] };
export function Guard({ area, children }: { area: string; children: any }) {
  const { user, role, loading } = useAuth(), r = useRouter(), need = NEED[area];
  const out = !!need && !loading && !user;
  if (typeof window !== 'undefined' && out) setTimeout(() => r.replace('/login'), 0);
  if (!need) return children;
  if (loading || !user) return <div className="card" style={{ textAlign: 'center' }}><p>جارٍ التحميل…</p></div>;
  if (!need.includes(role)) return <div className="card" style={{ textAlign: 'center' }}><h3>لا تملك صلاحية الوصول</h3><p style={{ margin: '8px 0 16px' }}>هذه المساحة لدور آخر. دورك الحالي: {role || 'غير محدد'}.</p><Link className="btn" href="/app">العودة إلى حسابي</Link></div>;
  return children;
}
export function UserMenu() {
  const { user, logout } = useAuth(), r = useRouter();
  return <><span className="avatar hide-m" title={user?.displayName || ''}>{(user?.displayName || user?.email || 'س')[0]}</span><button className="hide-m" type="button" aria-label="تسجيل الخروج" title="تسجيل الخروج" onClick={async () => { await logout(); r.push('/'); }}><Icon n="login" s={24} /></button></>;
}
export function AuthForm({ mode }: { mode: string }) {
  const { signIn, signUp, reset, google } = useAuth(), r = useRouter();
  const [f, setF] = useState({ name: '', email: '', pw: '' }), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const go = async (e: any) => { e.preventDefault(); setErr(''); setOk(''); setBusy(true);
    try { if (mode === 'forgot') { await reset(f.email); setOk('أرسلنا رابط الاستعادة إلى بريدك'); } else { const role = mode === 'signup' ? await signUp(f.name, f.email, f.pw) : await signIn(f.email, f.pw); r.push(HOME[role] || '/app'); } } catch (x) { setErr(errAr(x)); } setBusy(false); };
  const g = async () => { setErr(''); try { const role = await google(); r.push(HOME[role] || '/app'); } catch (x) { setErr(errAr(x)); } };
  return <form onSubmit={go}>
    {mode !== 'forgot' && <><button type="button" className="btn o full" onClick={g}><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.7-4-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>المتابعة بحساب Google</button><p style={{ textAlign: 'center', margin: '12px 0', fontSize: 13 }}>أو بالبريد الإلكتروني</p></>}
    {mode === 'signup' && <div className="fld"><label htmlFor="n">الاسم الكامل</label><input id="n" className="inp" required value={f.name} onChange={set('name')} /></div>}
    <div className="fld"><label htmlFor="e">البريد الإلكتروني</label><input id="e" className="inp" type="email" dir="ltr" required value={f.email} onChange={set('email')} /></div>
    {mode !== 'forgot' && <div className="fld"><label htmlFor="p">كلمة المرور</label><input id="p" className="inp" type="password" dir="ltr" minLength={6} required value={f.pw} onChange={set('pw')} /></div>}
    {err && <p role="alert" style={{ color: 'var(--er)', marginBottom: 12 }}>{err}</p>}{ok && <p style={{ color: 'var(--ok)', marginBottom: 12 }}>{ok}</p>}
    <button className="btn full" disabled={busy}>{busy ? 'جارٍ التنفيذ…' : mode === 'signup' ? 'إنشاء الحساب' : mode === 'forgot' ? 'إرسال الرابط' : 'دخول'}</button>
    <p style={{ marginTop: 14, fontSize: 14, textAlign: 'center' }}>{mode === 'login' ? <><Link href="/signup">إنشاء حساب</Link> · <Link href="/forgot">نسيت كلمة المرور؟</Link></> : <Link href="/login">لديك حساب؟ سجّل الدخول</Link>}</p>
  </form>;
}
