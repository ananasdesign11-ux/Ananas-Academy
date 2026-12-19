import { NavLink, Outlet, Link, Navigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { Toasts } from './common'
import { useAuth } from '../auth'
import { useT } from '../i18n'
import { getMode, setMode } from '../theme'
import { onNotif, notify, notifOn } from '../util'
import { db, Notif } from '../data'
import { backendDown, onBackend } from '../data/status'
export default function Layout() {
  const { t } = useT(), { user, isAdmin } = useAuth(), loc = useLocation(); const [, f] = useState(0)
  const [mode, setM] = useState(getMode()), [sn, setSn] = useState<Notif[]>([]); const unread = () => JSON.parse(localStorage.getItem('notifs') || '[]').filter((n: any) => !n.read && notifOn('expiry')).length + sn.filter(n => !n.read && notifOn(n.kind || 'sub')).length
  useEffect(() => onNotif(() => f(x => x + 1)), [])
  useEffect(() => onBackend(() => f(x => x + 1)), [])
  useEffect(() => { db.getSite().catch(() => {}) }, [])
  useEffect(() => { if (!user) { setSn([]); return } return db.subscribeNotifications(setSn) }, [user?.uid])
  const { enrolls } = useAuth()
  useEffect(() => { if (!user || !enrolls.length) return; (async () => { const cs = await db.listCourses(), site = await db.getSite(); for (const e of enrolls) { if (!e.endsAt) continue; const c = cs.find(x => x.id === e.courseId); if (!c) continue; const d = (e.endsAt - Date.now()) / 864e5; const tier = d < 0 ? 'expired' : d <= 1 ? 'expiry1' : d <= 7 ? 'expiry7' : ''; if (!tier) continue; const key = `rem:${user.uid}:${e.courseId}:${tier}`; if (localStorage.getItem(key)) continue; localStorage.setItem(key, '1'); notify((site.templates[tier] || '').replace('{course}', c.titleAr)) } })() }, [user?.uid, enrolls.length])
  if (user && !user.complete && loc.pathname !== '/complete') return <Navigate to="/complete" replace />
  const dark = document.documentElement.dataset.theme === 'dark'
  const links: [string, string, string][] = [['/', 'home', 'home'], ['/courses', 'courses', 'grid'], ['/stats', 'stats', 'chart-bar'], [user ? '/profile' : '/login', 'account', 'user']]
  return <div className="app">
    <header className="topbar"><div className="in">
      <Link to="/" className="brand"><img src={dark ? './logo-white.svg' : './logo-navy.svg'} alt="" /><span>أناناس أكاديمي</span></Link>
      <nav className="nav">{links.map(([to, k]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'on' : ''}>{t(k)}</NavLink>)}<NavLink to="/contact">{t('contact')}</NavLink>{isAdmin && <NavLink to="/admin">{t('admin')}</NavLink>}</nav>
      <div className="sp" />
      <button className="iconbtn" aria-label="theme" onClick={() => { const n = dark ? 'light' : 'dark'; setMode(n); setM(n); f(x => x + 1) }}><Icon n={dark ? 'sun' : 'moon'} /></button>
      {user && <Link to="/notifications" className="iconbtn" aria-label="notifications"><Icon n="bell" />{unread() > 0 && <span className="dot">{unread()}</span>}</Link>}
      <Link to="/settings" className="iconbtn" aria-label="settings"><Icon n="sliders" /></Link>
    </div></header>
    {backendDown() && <div className="alert err" style={{ margin: '8px 16px' }}><Icon n="wifi-off" /><div>تعذّر الاتصال بدوال الخادم. إن لم تُنشر بعد فاتبع FIREBASE_SETUP.md، أو جرّب الوضع التجريبي: <a href="?demo=1" style={{ textDecoration: 'underline' }}>تشغيل التجريبي</a></div></div>}
    <main className="main"><Outlet /></main>
    <nav className="bottomnav">{links.map(([to, k, ic]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'on' : ''}><Icon n={ic} />{t(k)}</NavLink>)}{isAdmin ? <NavLink to="/admin" className={({ isActive }) => isActive ? 'on' : ''}><Icon n="sliders" />{t('admin')}</NavLink> : <NavLink to="/contact" className={({ isActive }) => isActive ? 'on' : ''}><Icon n="message" />{t('contact')}</NavLink>}</nav>
    <Toasts /></div>
}
