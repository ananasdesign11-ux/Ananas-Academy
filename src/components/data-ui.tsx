'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { collection, addDoc, getDocs, query, where, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import QRCode from 'qrcode';
import { db } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { DATA } from '@/lib/data';
import { SITE } from '@/lib/base';
import { Icon, Chip, Btn, Progress } from './ui';
import { Profile } from './views-shared';
const Head = ({ t, href }: { t: string; href?: string }) => <div className="pagehead"><h1>{t}</h1>{href && <a className="btn" href={href}><Icon n="plus" s={20} />إضافة عمل</a>}</div>;
type Item = { id: string; title: string; description: string; url: string; kind: string };
export function PortfolioList() {
  const { user } = useAuth(); const [items, setItems] = useState<Item[] | null>(null); const [err, setErr] = useState('');
  useEffect(() => { if (!user) return; getDocs(query(collection(db, 'portfolio'), where('uid', '==', user.uid))).then(s => setItems(s.docs.map(d => ({ id: d.id, ...(d.data() as any) })))).catch(() => { setErr('تعذّر تحميل أعمالك. تأكد من نشر قواعد Firestore.'); setItems([]); }); }, [user]);
  return <><Head t="ملف الأعمال" href="/app/portfolio/new/" />{err && <p style={{ color: 'var(--er)' }}>{err}</p>}
    {items === null ? <p>جارٍ التحميل…</p> : items.length === 0 ? <div className="card" style={{ textAlign: 'center' }}><Icon n="folder" s={40} /><h3 style={{ margin: '8px 0' }}>لا توجد أعمال بعد</h3><p style={{ marginBottom: 14 }}>أضف أول عمل لك ليظهر في ملفك الرقمي.</p><Btn href="/app/portfolio/new/">إضافة عمل</Btn></div> :
      <div className="grid3">{items.map(i => <div className="card" key={i.id}>{i.kind === 'image' ? <img src={i.url} alt={i.title} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 12, marginBottom: 14 }} /> : <div className="thumb" />}<h3 style={{ margin: '0 0 4px' }}>{i.title}</h3><p style={{ fontSize: 13 }}>{i.description}</p><a href={i.url} target="_blank" rel="noopener" style={{ display: 'inline-block', marginTop: 10, fontWeight: 600 }}>فتح الملف</a></div>)}</div>}</>;
}
export function PortfolioForm() {
  const { user } = useAuth(), r = useRouter(); const ref = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ title: '', description: '' }), [file, setFile] = useState<File | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const save = async (e: any) => { e.preventDefault(); if (!user) return; setErr(''); setBusy(true);
    try { let url = '', kind = 'none', name = ''; if (file) { const u = await uploadToCloudinary(file); url = u.url; kind = u.type; name = u.name; }
      await addDoc(collection(db, 'portfolio'), { uid: user.uid, title: f.title, description: f.description, url, kind, fileName: name, isPublic: true, createdAt: serverTimestamp() }); r.push('/app/portfolio'); }
    catch (x: any) { setErr(x?.message || 'تعذّر الحفظ'); } setBusy(false); };
  return <form className="card" onSubmit={save}><h1 style={{ fontSize: 26, marginBottom: 16 }}>إضافة عمل</h1>
    <div className="fld"><label htmlFor="t">عنوان العمل</label><input id="t" className="inp" required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
    <div className="fld"><label htmlFor="d">الوصف</label><textarea id="d" className="inp" style={{ height: 110, padding: 14 }} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
    <div className="fld"><label>الملف (صورة أو فيديو أو PDF)</label><input ref={ref} type="file" accept="image/*,video/*,application/pdf" hidden onChange={e => setFile(e.target.files?.[0] || null)} /><button type="button" className="btn o" onClick={() => ref.current?.click()}><Icon n="upload" s={20} />{file ? file.name : 'اختر ملفاً'}</button></div>
    {err && <p role="alert" style={{ color: 'var(--er)', marginBottom: 12 }}>{err}</p>}
    <div style={{ display: 'flex', gap: 12 }}><button className="btn" disabled={busy}>{busy ? 'جارٍ الرفع والحفظ…' : 'حفظ'}</button><Btn o href="/app/portfolio/">إلغاء</Btn></div></form>;
}
export function IdentityView() {
  const { user } = useAuth(); const [svg, setSvg] = useState(''); const link = user ? `${SITE || (typeof window !== 'undefined' ? window.location.origin : '')}/u/?id=${user.uid}` : '';
  useEffect(() => { if (link) QRCode.toString(link, { type: 'svg', margin: 0, color: { dark: '#093F61', light: '#FFFFFF' } }).then(setSvg); }, [link]);
  const name = user?.displayName || user?.email || 'اسمك';
  return <><Head t="الهوية الرقمية" /><div className="grid2" style={{ alignItems: 'start' }}><div className="col"><div className="hero" style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}><div className="qr" dangerouslySetInnerHTML={{ __html: svg }} /><div><p style={{ color: '#dce9f1', fontSize: 13 }}>بطاقة الهوية الرقمية</p><h2 style={{ fontSize: 30 }}>{name}</h2><bdi dir="ltr" style={{ display: 'inline-block', marginTop: 8, background: 'rgba(255,255,255,.16)', padding: '4px 14px', borderRadius: 99, fontSize: 12, wordBreak: 'break-all' }}>{link}</bdi></div></div>
    <div className="grid2"><button type="button" className="btn" onClick={() => { const a = document.createElement('a'); a.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); a.download = 'ananas-qr.svg'; a.click(); }}><Icon n="dl" s={20} />تنزيل QR</button><button type="button" className="btn o" onClick={() => navigator.clipboard?.writeText(link)}><Icon n="link" s={20} />نسخ الرابط</button><button type="button" className="btn o" onClick={() => window.print()}><Icon n="print" s={20} />طباعة</button></div></div>
    <div className="card"><h3>ما يظهر في ملفي العام</h3>{['النبذة والتخصصات', 'المهارات الموثقة', 'الشهادات', 'المشروعات والأعمال', 'روابط التواصل المهنية', 'الدورات التي أتممتها'].map((t, i) => <div className="tg" key={t}><div style={{ flex: 1 }}><b>{t}</b><p style={{ fontSize: 12 }}>{i < 4 ? 'يظهر للجميع' : 'مخفي'}</p></div><span className={`sw${i < 4 ? ' on' : ''}`} /></div>)}</div></div></>;
}
function PubInner() {
  const id = useSearchParams().get('id'); const [p, setP] = useState<any>(undefined);
  useEffect(() => { if (!id) { setP(null); return; } getDoc(doc(db, 'publicProfiles', id)).then(s => setP(s.exists() ? s.data() : null)).catch(() => setP(null)); }, [id]);
  if (p === undefined) return <p>جارٍ التحميل…</p>;
  if (!p) return <div className="card" style={{ textAlign: 'center' }}><h3>لم نجد هذا الملف</h3><p>تحقق من الرابط أو رمز QR.</p></div>;
  return <Profile name={p.name} headline={p.headline || 'متعلّم في أناناس أكاديمي'} />;
}
export const PubProfile = () => <Suspense fallback={<p>جارٍ التحميل…</p>}><PubInner /></Suspense>;
