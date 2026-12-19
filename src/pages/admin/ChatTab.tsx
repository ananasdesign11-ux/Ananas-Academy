import { useEffect, useState } from 'react'
import { db, Report, Site, defaultSite } from '../../data'
import { Icon } from '../../components/Icon'
import { toast } from '../../util'
export default function ChatTab() {
  const [rs, setRs] = useState<Report[]>([]), [site, setSite] = useState<Site>(defaultSite()), [words, setWords] = useState('')
  const load = () => { db.listReports().then(setRs); db.getSite().then(s => { setSite(s); setWords(s.bannedWords.join('\n')) }) }
  useEffect(load, [])
  return <div className="col"><h3>البلاغات المفتوحة ({rs.length})</h3>{rs.length === 0 && <div className="hint">لا بلاغات</div>}
    {rs.map(r => <div key={r.id} className="card col"><div className="row" style={{ justifyContent: 'space-between' }}><b>{r.msgName}</b><span className="hint">بلّغ: {r.reporterName}</span></div><div className="surface" style={{ whiteSpace: 'pre-wrap' }}>{r.msgText || '📷'}</div><div className="row wrap"><button className="btn sm err" onClick={async () => { await db.patchMessage(r.courseId, r.msgId, { deleted: true }); await db.resolveReport(r.id); toast('حُذفت الرسالة'); load() }}><Icon n="trash" s={16} />حذف الرسالة</button><button className="btn sm warn" onClick={async () => { const t = prompt('نص التحذير للطالب:'); if (t) { await db.warnUser(r.courseId, r.msgUid, t); await db.resolveReport(r.id); load() } }}><Icon n="alert" s={16} />تحذير</button><button className="btn sm sec" onClick={async () => { await db.resolveReport(r.id); load() }}>تجاهل</button></div></div>)}
    <h3>الكلمات الممنوعة</h3><div className="hint">كل كلمة في سطر. تُرفض الرسالة التي تحتويها تلقائياً، إضافة إلى منع التكرار والإرسال السريع.</div><textarea className="input" value={words} onChange={e => setWords(e.target.value)} /><button className="btn" style={{ alignSelf: 'flex-start' }} onClick={async () => { await db.saveSite({ ...site, bannedWords: words.split('\n').map(w => w.trim()).filter(Boolean) }); toast('تم الحفظ'); load() }}>حفظ</button></div>
}
