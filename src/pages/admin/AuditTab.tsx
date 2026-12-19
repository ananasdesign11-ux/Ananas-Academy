import { useEffect, useState } from 'react'
import { db, AuditEntry } from '../../data'
import { toast } from '../../util'
export default function AuditTab() {
  const [a, setA] = useState<AuditEntry[]>([]), [email, setEmail] = useState('')
  useEffect(() => { db.listAudit().then(setA) }, [])
  const set = async (admin: boolean) => { try { await db.setAdminByEmail(email, admin); toast(admin ? 'صار مشرفاً (يلزمه تسجيل خروج ودخول)' : 'أُزيلت الصلاحية'); db.listAudit().then(setA) } catch { toast('لم يُعثر على المستخدم') } }
  return <div className="col"><h3>المشرفون المساعدون</h3><div className="row wrap"><input className="input" style={{ maxWidth: 280 }} dir="ltr" placeholder="إيميل المستخدم المسجّل" value={email} onChange={e => setEmail(e.target.value)} /><button className="btn sm" disabled={!email} onClick={() => set(true)}>منح صلاحية مشرف</button><button className="btn sm sec" disabled={!email} onClick={() => set(false)}>سحب الصلاحية</button></div>
    <h3>سجل الإجراءات الإدارية</h3>{a.length === 0 && <div className="hint">لا إجراءات مسجّلة</div>}{a.map(x => <div key={x.id} className="card row"><span style={{ flex: 1 }}>{x.text}</span><span className="hint">{x.by} · {new Date(x.at).toLocaleString('ar-SA-u-nu-latn')}</span></div>)}</div>
}
