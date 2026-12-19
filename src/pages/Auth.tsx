import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { db } from '../data'
import { useAuth } from '../auth'
import { useT } from '../i18n'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/common'
import { compressImage, blobToDataUrl, toast } from '../util'
const msg = (e: any) => ({ exists: 'هذا الإيميل مسجّل مسبقاً', bad: 'الإيميل أو كلمة السر غير صحيحة' } as any)[e.message] || (/auth\/(invalid|wrong|user-not)/.test(e.code || '') ? 'الإيميل أو كلمة السر غير صحيحة' : /email-already/.test(e.code || '') ? 'هذا الإيميل مسجّل مسبقاً' : /weak/.test(e.code || '') ? 'كلمة السر ضعيفة (6 أحرف على الأقل)' : 'حدث خطأ، حاول مرة أخرى')
export function Login() {
  const { t } = useT(), { user } = useAuth(); const [sign, setSign] = useState(false), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (user) return <Navigate to="/" replace />
  const go = async (f: () => Promise<void>) => { setBusy(true); setErr(''); try { await f() } catch (e: any) { setErr(msg(e)) } setBusy(false) }
  return <div className="col" style={{ maxWidth: 420, margin: '0 auto' }}><h1>{sign ? t('signup') : t('login')}</h1>
    <button className="btn sec wide" onClick={() => go(db.signInGoogle)}><Icon n="globe" />{t('google')}</button>
    <div className="field"><label>{t('email')}</label><input className="input" dir="ltr" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
    <div className="field"><label>{t('password')}</label><input className="input" dir="ltr" type="password" value={pw} onChange={e => setPw(e.target.value)} />{err && <div className="errtxt">{err}</div>}</div>
    <button className="btn wide" disabled={busy || !email || pw.length < 6} onClick={() => go(() => sign ? db.signUp(email, pw) : db.signIn(email, pw))}>{sign ? t('signup') : t('login')}</button>
    {!sign && <button className="btn ghost sm" onClick={() => email ? db.resetPassword(email).then(() => toast('أُرسل رابط الاستعادة')) : toast('اكتب الإيميل أولاً')}>{t('forgot')}</button>}
    <button className="btn ghost" onClick={() => setSign(!sign)}>{sign ? t('login') : t('signup')}</button>
    {db.mode === 'demo' && <div className="alert"><Icon n="info" /><div>وضع تجريبي: sara@ananas.demo / 123456 · مشرف: admin@ananas.demo / admin123</div></div>}</div>
}
export function Complete() {
  const { t } = useT(), { user } = useAuth(), nav = useNavigate(); const [name, setName] = useState(user?.name || ''), [g, setG] = useState<'m' | 'f' | ''>(user?.gender || ''), [ph, setPh] = useState(user?.phone || ''), [photo, setPhoto] = useState(user?.photo || ''), [err, setErr] = useState('')
  if (!user) return <Navigate to="/login" replace />
  const ok = name.trim().length > 0 && name.length <= 20 && g && /^[+\d][\d\s-]{6,}$/.test(ph)
  return <div className="col" style={{ maxWidth: 420, margin: '0 auto' }}><h1>{t('completeTitle')}</h1>
    <label className="row" style={{ cursor: 'pointer' }}><Avatar u={{ name, photo }} s={64} /><span className="btn sec sm">صورة (اختيارية)</span><input type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) setPhoto(await blobToDataUrl(await compressImage(f, 400))) }} /></label>
    <div className="field"><label>{t('name')}</label><input className="input" maxLength={20} value={name} onChange={e => setName(e.target.value)} /></div>
    <div className="field"><label>{t('gender')}</label><div className="row"><button className={'btn ' + (g === 'm' ? '' : 'sec')} onClick={() => setG('m')}>{t('male')}</button><button className={'btn ' + (g === 'f' ? '' : 'sec')} onClick={() => setG('f')}>{t('female')}</button></div></div>
    <div className="field"><label>{t('phone')}</label><input className="input" dir="ltr" inputMode="tel" value={ph} onChange={e => setPh(e.target.value)} />{err && <div className="errtxt">{err}</div>}</div>
    <button className="btn wide" disabled={!ok} onClick={async () => { await db.saveProfile({ name: name.trim(), gender: g as any, phone: ph, photo, complete: true }); nav('/') }}>{t('save')}</button></div>
}
