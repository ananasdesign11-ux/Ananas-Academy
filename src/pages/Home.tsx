import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, Course, Site, User, Submission, levelOf, cnt, defaultSite } from '../data'
import { useAuth } from '../auth'
import { useT } from '../i18n'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/common'
import { CourseCard } from './Courses'
export default function Home() {
  const { t, pick, lang } = useT(), { user } = useAuth(); const [site, setSite] = useState<Site>(defaultSite()), [cs, setCs] = useState<Course[]>([]), [top, setTop] = useState<User[]>([]), [n, setN] = useState(0), [works, setWorks] = useState<Submission[]>([])
  useEffect(() => { db.getSite().then(s => { setSite(s); db.leaders(undefined, s.topCount || 3).then(setTop) }); db.listCourses().then(async c => { setCs(c); const w: Submission[] = []; for (const x of c.slice(0, 5)) { try { w.push(...(await db.listSubmissions(x.id)).filter(s => s.status === 'approved' && s.public)) } catch {} } setWorks(w.slice(0, 8)) }); db.listUsers().then(u => setN(u.filter(x => x.role === 'student').length)).catch(() => {}) }, [])
  const lessons = cs.reduce((a, c) => a + cnt(c).lessons, 0)
  return <div className="col" style={{ gap: 28 }}>
    <section className="hero"><div className="col"><h1>{pick(site.homeTitle, site.homeTitleEn)}</h1><p>{pick(site.homeSub, site.homeSubEn)}</p><div className="row wrap"><Link to="/courses" className="btn"><Icon n="grid" />{t('courses')}</Link>{!user && <Link to="/login" className="btn sec" style={{ color: '#fff', borderColor: '#fff', background: 'transparent' }}>{t('login')}</Link>}</div></div></section>
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>{[[n || '—', t('students'), 'users'], [cs.length, t('courses'), 'book'], [lessons, t('lessonsCount'), 'video']].map(([v, l, ic]) => <div className="card row" key={String(l)}><Icon n={String(ic)} s={30} /><div><b style={{ fontSize: 24 }}>{v}</b><div className="hint">{l}</div></div></div>)}</div>
    <section className="col"><div className="row" style={{ justifyContent: 'space-between' }}><h2>{t('featured')}</h2><Link to="/courses" className="btn sm ghost">{t('viewAll')}<Icon n={lang === 'ar' ? 'chevron-left' : 'chevron-right'} s={18} /></Link></div><div className="grid">{cs.slice(0, 3).map(c => <CourseCard key={c.id} c={c} />)}</div></section>
    {works.length > 0 && <section className="col"><h2>{lang === 'ar' ? 'أعمال مختارة من الطلاب' : 'Featured student work'}</h2><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>{works.map(w => <Link to={'/profile/' + w.uid} key={w.id} className="card col" style={{ padding: 8 }}><img src={w.images[0]} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 }} /><b style={{ fontSize: 14 }}>{w.name}</b></Link>)}</div></section>}
    {top.length > 0 && <section className="col"><h2>{t('platformLeaders')}</h2><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>{top.map((u, i) => <Link to={'/profile/' + u.uid} key={u.uid} className="card row"><span className="chip" style={{ background: i === 0 ? 'var(--warn)' : undefined, color: i === 0 ? 'var(--on-warn)' : undefined }}>{i + 1}</span><Avatar u={u} s={44} /><div style={{ flex: 1 }}><b>{u.name}</b><div className="hint">{pick(levelOf(u.points).n, levelOf(u.points).e)}</div></div><b>{u.points}</b></Link>)}</div></section>}
    <section className="surface col" style={{ alignItems: 'flex-start' }}><b style={{ fontFamily: 'var(--head)', fontSize: 20 }}>{pick(site.cta, site.ctaEn)}</b><div className="hint">{pick(site.about, site.aboutEn)}</div><div className="row wrap"><Link className="btn sm sec" to="/page/about">{t('about')}</Link><Link className="btn sm ghost" to="/page/terms">{t('termsPage')}</Link><Link className="btn sm ghost" to="/page/privacy">{t('privacyPage')}</Link></div></section>
  </div>
}
