import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, Course, Site, cnt, defaultSite } from '../data'
import { useAuth } from '../auth'
import { useT } from '../i18n'
import { fmtPrice } from '../util'
import { Icon } from '../components/Icon'
export function CourseCard({ c }: { c: Course }) {
  const { t, pick } = useT(), { enrolledIn, user } = useAuth(); const k = cnt(c), hrs = Math.max(1, Math.round(k.seconds / 3600 * 10) / 10)
  return <Link to={'/course/' + c.id} className="card col" style={{ gap: 10 }}><div className="cthumb">{c.image ? <img src={c.image} alt="" /> : <Icon n="palette" s={40} />}</div>
    <h3>{pick(c.titleAr, c.titleEn)}</h3><div className="row wrap hint"><span className="row" style={{ gap: 4 }}><Icon n="video" s={16} />{k.lessons} {t('lessonsCount')}</span><span className="row" style={{ gap: 4 }}><Icon n="clock" s={16} />{hrs} {t('hours')}</span><span className="row" style={{ gap: 4 }}><Icon n="quiz" s={16} />{k.quizzes} {t('quizzesCount')}</span></div>
    <div className="row" style={{ justifyContent: 'space-between' }}><b>{fmtPrice(c.priceSAR)}</b>{user && enrolledIn(c.id) && <span className="chip ok"><Icon n="check" s={14} />{t('subscribe')}</span>}</div></Link>
}
export default function Courses() { const { t } = useT(); const [cs, setCs] = useState<Course[]>([]), [q, setQ] = useState(''), [site, setSite] = useState<Site>(defaultSite())
  useEffect(() => { db.listCourses().then(setCs); db.getSite().then(setSite) }, [])
  return <div className="col"><h1>{site.coursesTitle || t('courses')}</h1><div className="hint">{site.coursesSub}</div><div className="row"><Icon n="search" /><input className="input" placeholder="..." value={q} onChange={e => setQ(e.target.value)} /></div><div className="grid">{cs.filter(c => (c.titleAr + c.titleEn).toLowerCase().includes(q.toLowerCase())).map(c => <CourseCard key={c.id} c={c} />)}</div></div>
}
