import { useEffect, useMemo, useRef, useState } from 'react'
import { db, Course, Quiz as Q, QuizResult, Question } from '../data'
import { Icon } from './Icon'
import { useT } from '../i18n'
import { notify, toast, fmtTime } from '../util'
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
const split = (o: string) => { const i = o.indexOf('|'); return i < 0 ? [o, ''] : [o.slice(0, i), o.slice(i + 1)] }
const show = (q: Question, v: any) => {
  if (v === undefined || v === null || v === '') return '—'
  if (q.type === 'mcq') return q.options![v]; if (q.type === 'tf') return v ? 'صح' : 'خطأ'
  if (q.type === 'multi') return (v as number[]).map(i => q.options![i]).join('، ')
  if (q.type === 'order') return (v as number[]).map(i => q.options![i]).join(' ← ')
  if (q.type === 'match') return (v as number[]).map((r, i) => split(q.options![i])[0] + ' ↔ ' + (r >= 0 ? split(q.options![r])[1] : '؟')).join(' | ')
  return String(v)
}
export default function Quiz({ course, quiz, onClose }: { course: Course; quiz: Q; onClose: () => void }) {
  const { t } = useT(); const [i, setI] = useState(-1), [ans, setAns] = useState<Record<string, any>>({}), [res, setRes] = useState<QuizResult | null>(null), [busy, setBusy] = useState(false), [left, setLeft] = useState(0)
  const qs = useMemo(() => (quiz.shuffle ? shuffle(quiz.questions) : quiz.questions), [quiz.id, i === -1])
  const disp = useMemo(() => { const m: Record<string, number[]> = {}; quiz.questions.forEach(q => { if (q.type === 'order' || q.type === 'match') m[q.id] = shuffle((q.options || []).map((_, k) => k)) }); return m }, [quiz.id, i === -1])
  const done = useRef(false)
  const start = () => { setI(0); done.current = false; const init: Record<string, any> = {}; quiz.questions.forEach(q => { if (q.type === 'order') init[q.id] = [...disp[q.id]]; if (q.type === 'match') init[q.id] = (q.options || []).map(() => -1) }); setAns(init); if (quiz.timerMin) setLeft(quiz.timerMin * 60) }
  const finish = async (a = ans) => { if (done.current) return; done.current = true; setBusy(true); try { const r = await db.submitQuiz(course.id, quiz.id, a); setRes(r); if (r.gained) { toast(`+${r.gained} ${t('points')}`); notify(`نجحت في «${quiz.title}» وحصلت على ${r.gained} نقطة`) } } catch (e: any) { toast(e.message === 'attempts' ? 'استنفدت محاولاتك' : 'تعذّر إرسال الإجابات'); done.current = false } setBusy(false) }
  useEffect(() => { if (i < 0 || res || !quiz.timerMin) return; const id = setInterval(() => setLeft(l => { if (l <= 1) { clearInterval(id); setTimeout(() => finish(), 0); return 0 } return l - 1 }), 1000); return () => clearInterval(id) }, [i < 0, !!res])
  if (res) return <div className="col"><div className="surface col" style={{ alignItems: 'center' }}><h2>{res.percent}%</h2><span className={'chip ' + (res.passed ? 'ok' : 'err')}>{res.passed ? t('passed') : t('failed')}</span>{res.gained > 0 && <span className="chip warn"><Icon n="trophy" s={16} />+{res.gained} {t('points')}</span>}{!!res.pending && <div className="hint">{res.pending} إجابة نصية ستُراجَع من المشرف وتصلك نتيجتها بإشعار.</div>}</div>
    {res.wrong.length > 0 && <div className="col"><b>تصحيح الأخطاء</b>{res.wrong.map(w => { const q = quiz.questions.find(x => x.id === w.qid)!; return <div key={w.qid} className="card"><div>{q.text}</div><div className="errtxt">إجابتك: {show(q, w.given)}</div><div style={{ color: 'var(--ok)' }}>الصحيح: {show(q, w.right)}</div></div> })}</div>}
    <div className="row"><button className="btn sec" onClick={() => { setRes(null); setI(-1); setAns({}) }}>{t('retry')}</button><button className="btn" onClick={onClose}>{t('cancel')}</button></div></div>
  if (i < 0) return <div className="surface col"><h3>{quiz.title}</h3><div className="hint">{quiz.questions.length} أسئلة · درجة النجاح {quiz.passPercent}%{quiz.timerMin ? ` · ${quiz.timerMin} دقيقة` : ''}{quiz.maxAttempts ? ` · ${quiz.maxAttempts} محاولات` : ''}</div><button className="btn" onClick={start}>{t('quizStart')}</button><button className="btn ghost" onClick={onClose}>{t('cancel')}</button></div>
  const q = qs[i], v = ans[q.id], set = (x: any) => setAns(a => ({ ...a, [q.id]: x }))
  const mv = (k: number, d: number) => { const a = [...(v as number[])]; const j = k + d; if (j < 0 || j >= a.length) return; [a[k], a[j]] = [a[j], a[k]]; set(a) }
  return <div className="col"><div className="row"><div className="bar" style={{ flex: 1 }}><i style={{ width: (i + 1) / qs.length * 100 + '%' }} /></div>{quiz.timerMin ? <span className={'chip ' + (left < 30 ? 'err' : '')}><Icon n="timer" s={14} />{fmtTime(left)}</span> : null}</div><div className="hint">{i + 1} / {qs.length} · {q.points} {t('points')}</div>
    <h3 dir="auto">{q.text}</h3>{q.image && <img src={q.image} alt="" style={{ maxWidth: '100%', borderRadius: 12 }} />}
    {q.type === 'mcq' && q.options!.map((o, k) => <label key={k} className="lesson" style={{ borderColor: v === k ? 'var(--primary)' : undefined }}><input type="radio" checked={v === k} onChange={() => set(k)} />{o}</label>)}
    {q.type === 'multi' && q.options!.map((o, k) => <label key={k} className="lesson" style={{ borderColor: (v || []).includes(k) ? 'var(--primary)' : undefined }}><input type="checkbox" checked={(v || []).includes(k)} onChange={e => set(e.target.checked ? [...(v || []), k] : (v || []).filter((x: number) => x !== k))} />{o}</label>)}
    {q.type === 'tf' && <div className="row"><button className={'btn ' + (v === true ? '' : 'sec')} onClick={() => set(true)}>صح</button><button className={'btn ' + (v === false ? '' : 'sec')} onClick={() => set(false)}>خطأ</button></div>}
    {q.type === 'fill' && <input className="input" value={v || ''} onChange={e => set(e.target.value)} />}
    {(q.type === 'short' || q.type === 'essay') && <textarea className="input" style={{ minHeight: q.type === 'essay' ? 160 : 90 }} value={v || ''} onChange={e => set(e.target.value)} />}
    {q.type === 'order' && <div className="col"><div className="hint">رتّب العناصر بالأسهم</div>{(v as number[]).map((o, k) => <div key={o} className="lesson"><b style={{ width: 22 }}>{k + 1}</b><span style={{ flex: 1 }}>{q.options![o]}</span><button className="iconbtn" onClick={() => mv(k, -1)}><Icon n="arrow-up" s={18} /></button><button className="iconbtn" onClick={() => mv(k, 1)}><Icon n="arrow-down" s={18} /></button></div>)}</div>}
    {q.type === 'match' && <div className="col">{(q.options || []).map((o, k) => <div key={k} className="row"><b style={{ flex: 1 }}>{split(o)[0]}</b><select className="input" style={{ flex: 1 }} value={v?.[k] ?? -1} onChange={e => { const a = [...(v || [])]; a[k] = +e.target.value; set(a) }}><option value={-1}>اختر...</option>{disp[q.id].map(r => <option key={r} value={r}>{split(q.options![r])[1]}</option>)}</select></div>)}</div>}
    <div className="row"><button className="btn sec" disabled={i === 0} onClick={() => setI(i - 1)}>{t('prev')}</button><span style={{ flex: 1 }} />{i < qs.length - 1 ? <button className="btn" onClick={() => setI(i + 1)}>{t('next')}</button> : <button className="btn ok" disabled={busy} onClick={() => finish()}>{t('finish')}</button>}</div></div>
}
