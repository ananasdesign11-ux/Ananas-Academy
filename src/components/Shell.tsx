import Link from 'next/link';
import { Route, ROUTES } from '@/lib/routes';
import { PRI, MOB, MORE, SUBS, COURSE_CTX, hrefOfPrimary } from '@/lib/nav';
import { Icon, Mark } from './ui';
import { BackButton, ThemeToggle } from './client';
import { Guard, UserMenu } from './auth-ui';
const MOREHREF: Record<string,string> = { stu:'/app/opportunities', tch:'/teach/sessions', adm:'/admin/payments', org:'/org/opportunities', pub:'/login', auth:'/login' };
const tabHref = (r: Route, t: string) => (ROUTES.find(x => x.area === r.area && x.sub === r.sub && x.tab === t) || r).path;
export default function Shell({ route: r, children }: { route: Route; children: any }) {
  const a = r.area, pub = a === 'pub' || a === 'auth';
  const home = hrefOfPrimary(a, PRI[a][0]);
  const act = (MORE[a] && r.primary && MORE[a][r.primary]) || r.primary;
  const isCtx = r.sub && COURSE_CTX.includes(r.sub);
  const tabs = r.sub ? SUBS[r.sub].map(t => <Link key={t} href={tabHref(r, t)} className={`tab${t === r.tab ? ' on' : ''}`}>{t}</Link>) : null;
  return (<>
    <header className={`hdr${r.inner ? ' inner' : ''}`}>
      <BackButton on={r.inner} />
      <Link href={home} className="mark-link" aria-label="أناناس أكاديمي"><Mark h={42} /></Link>
      <nav className="pnav" aria-label="الأقسام الرئيسية">{PRI[a].map(p => <Link key={p} href={hrefOfPrimary(a, p)} className={p === r.primary ? 'on' : ''}>{p}</Link>)}</nav>
      <h2 className="title-m">{r.title}</h2>
      <div className="hr">
        <Icon n="search" s={24} />
        {pub ? <><Link className="btn sm hide-m" style={{ background: 'transparent', color: 'var(--tx)' }} href="/login">دخول</Link><Link className="btn sm" href="/signup">ابدأ الآن</Link></> :
          <><Link href="/app/notifications" aria-label="الإشعارات"><Icon n="bell" s={26} /></Link><span className="hide-m"><ThemeToggle /></span><UserMenu /></>}
      </div>
    </header>
    {isCtx ? <div className="ctx"><div className="row1"><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Icon n="chr" s={22} /><h2 style={{ fontSize: 20 }}>{a === 'tch' ? 'إنشاء وإدارة الدورة' : 'تصميم واجهات التطبيقات'}</h2></div>{r.sub === 'course' && <div style={{ width: 240, display: 'flex', gap: 10, alignItems: 'center' }}><div className="pg" style={{ flex: 1 }}><i style={{ width: '58%' }} /></div><b style={{ fontSize: 13 }}>٥٨٪</b></div>}</div><div className="tabs">{tabs}</div></div> : r.sub ? <div className="sub">{tabs}</div> : null}
    <main className={`main${r.inner ? ' nonav' : ''}`}><Guard area={a}>{children}</Guard></main>
    {!r.inner && <nav className="bnav" aria-label="التنقل">{MOB[a].map(([ic, label]) => { const href = label === 'المزيد' || label === 'حسابي' ? MOREHREF[a] : hrefOfPrimary(a, label); return <Link key={label} href={href} aria-label={label} title={label} className={label === act ? 'on' : ''}><Icon n={ic} s={26} /></Link>; })}</nav>}
  </>);
}
