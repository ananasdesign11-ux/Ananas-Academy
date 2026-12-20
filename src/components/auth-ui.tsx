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
  const { signIn, signUp, reset } = useAuth(), r = useRouter();
  const [f, setF] = useState({ name: '', email: '', pw: '' }), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const go = async (e: any) => { e.preventDefault(); setErr(''); setOk(''); setBusy(true);
    try { if (mode === 'forgot') { await reset(f.email); setOk('أرسلنا رابط الاستعادة إلى بريدك'); } else { const role = mode === 'signup' ? await signUp(f.name, f.email, f.pw) : await signIn(f.email, f.pw); r.push(HOME[role] || '/app'); } } catch (x) { setErr(errAr(x)); } setBusy(false); };
  return <form onSubmit={go}>
    {mode === 'signup' && <div className="fld"><label htmlFor="n">الاسم الكامل</label><input id="n" className="inp" required value={f.name} onChange={set('name')} /></div>}
    <div className="fld"><label htmlFor="e">البريد الإلكتروني</label><input id="e" className="inp" type="email" dir="ltr" required value={f.email} onChange={set('email')} /></div>
    {mode !== 'forgot' && <div className="fld"><label htmlFor="p">كلمة المرور</label><input id="p" className="inp" type="password" dir="ltr" minLength={6} required value={f.pw} onChange={set('pw')} /></div>}
    {err && <p role="alert" style={{ color: 'var(--er)', marginBottom: 12 }}>{err}</p>}{ok && <p style={{ color: 'var(--ok)', marginBottom: 12 }}>{ok}</p>}
    <button className="btn full" disabled={busy}>{busy ? 'جارٍ التنفيذ…' : mode === 'signup' ? 'إنشاء الحساب' : mode === 'forgot' ? 'إرسال الرابط' : 'دخول'}</button>
    <p style={{ marginTop: 14, fontSize: 14, textAlign: 'center' }}>{mode === 'login' ? <><Link href="/signup">إنشاء حساب</Link> · <Link href="/forgot">نسيت كلمة المرور؟</Link></> : <Link href="/login">لديك حساب؟ سجّل الدخول</Link>}</p>
  </form>;
}
