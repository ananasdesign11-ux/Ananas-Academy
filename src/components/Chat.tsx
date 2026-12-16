import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { db, Msg, ChatState, User } from '../data'
import { useAuth } from '../auth'
import { useT } from '../i18n'
import { Icon } from './Icon'
import { Avatar, Modal, UserCard } from './common'
import { hhmm, dayLabel, toast, uploadImage } from '../util'
const EMO = '😀😂😍🥰😎🤔😅😭👍👏🙏🔥🎉💡❤️✅❌⭐🚀📌📎✏️🎨'.match(/\p{Extended_Pictographic}\uFE0F?/gu) || []
const EDIT_MS = 15 * 60000
export default function Chat({ courseId }: { courseId: string }) {
  const { user, isAdmin } = useAuth(), { t } = useT(); const me = user!
  const [live, setLive] = useState<Msg[]>([]), [older, setOlder] = useState<Msg[]>([]), [pend, setPend] = useState<Msg[]>([]), [st, setSt] = useState<ChatState>({ restrictions: {} })
  const [text, setText] = useState(() => localStorage.getItem('draft:' + courseId) || ''), [imgs, setImgs] = useState<string[]>([]), [reply, setReply] = useState<Msg | null>(null), [edit, setEdit] = useState<Msg | null>(null), [emoji, setEmoji] = useState(false), [busy, setBusy] = useState(false)
  const [ann, setAnn] = useState(false), [search, setSearch] = useState<string | null>(null), [ctx, setCtx] = useState<{ m: Msg; x: number; y: number } | null>(null), [hl, setHl] = useState(''), [newCount, setNewCount] = useState(0), [card, setCard] = useState<User | null>(null), [light, setLight] = useState<{ m: Msg; i: number; z: boolean } | null>(null), [dlg, setDlg] = useState<{ kind: 'mute' | 'slow' | 'lock' | 'warn'; m?: Msg } | null>(null), [pinI, setPinI] = useState(0), [tick, setTick] = useState(0), [drag, setDrag] = useState(false)
  const list = useRef<HTMLDivElement>(null), atBottom = useRef(true), lastRead = useRef(+(localStorage.getItem('lastread:' + courseId) || 0)), loadingOld = useRef(false), firstLoad = useRef(true), ta = useRef<HTMLTextAreaElement>(null)
  useEffect(() => db.subscribeMessages(courseId, m => setLive(m)), [courseId])
  useEffect(() => db.subscribeChatState(courseId, setSt), [courseId])
  const need = useRef(false)
  useEffect(() => { const i = setInterval(() => { if (need.current) setTick(x => x + 1) }, 1000); return () => clearInterval(i) }, [])
  const all = useMemo(() => { const map = new Map<string, Msg>(); [...older, ...live, ...pend].forEach(m => map.set(m.id, m)); return [...map.values()].sort((a, b) => a.createdAt - b.createdAt) }, [older, live, pend])
  const scrollDown = useCallback((smooth = false) => { const el = list.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); atBottom.current = true; setNewCount(0); lastRead.current = Date.now(); localStorage.setItem('lastread:' + courseId, String(lastRead.current)) }, [courseId])
  const prevLen = useRef(0)
  useEffect(() => {
    if (firstLoad.current && live.length) { firstLoad.current = false; const u = all.find(m => m.createdAt > lastRead.current && m.uid !== me.uid); if (u) { setTimeout(() => document.getElementById('newsep')?.scrollIntoView({ block: 'center' }), 50) } else setTimeout(() => scrollDown(), 30); prevLen.current = all.length; return }
    if (all.length > prevLen.current) { const last = all[all.length - 1]; if (atBottom.current || last.uid === me.uid) setTimeout(() => scrollDown(true), 30); else setNewCount(c => c + (all.length - prevLen.current)) }
    prevLen.current = all.length
  }, [all.length])
  const onScroll = async () => {
    const el = list.current!; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; if (atBottom.current && newCount) { setNewCount(0); lastRead.current = Date.now(); localStorage.setItem('lastread:' + courseId, String(lastRead.current)) }
    if (el.scrollTop < 40 && !loadingOld.current && all.length) { loadingOld.current = true; const h = el.scrollHeight; const o = await db.loadOlder(courseId, all[0].createdAt); if (o.length) { setOlder(p => [...o, ...p]); requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - h }) } loadingOld.current = false }
  }
  useEffect(() => { localStorage.setItem('draft:' + courseId, text) }, [text, courseId])
  useEffect(() => { const e = ta.current; if (e) { e.style.height = 'auto'; e.style.height = Math.min(140, e.scrollHeight) + 'px' } }, [text])
  const r = st.restrictions[me.uid]; const muted = !isAdmin && r?.muted && r.muted.until > Date.now(); const locked = !isAdmin && st.locked && Date.now() >= (st.locked.from || 0) && (!st.locked.until || st.locked.until > Date.now())
  const slowLeft = !isAdmin && r?.slowSec && r.lastSent ? Math.max(0, Math.ceil((r.lastSent + r.slowSec * 1000 - Date.now()) / 1000)) : 0; void tick
  const blocked = !!muted || !!locked
  need.current = slowLeft > 0 || !!muted || !!st.locked?.until
  const addFiles = async (files: FileList | File[]) => { setBusy(true); try { for (const f of Array.from(files)) { if (!f.type.startsWith('image/')) { toast('الملفات: قريباً'); continue } setImgs(p => [...p, '']); const u = await uploadImage(f); setImgs(p => { const a = [...p]; a[a.lastIndexOf('')] = u; return a.filter((x, i) => x || i < a.length) }) } } catch { toast('تعذّر رفع الصورة') } setBusy(false) }
  const send = async (retry?: Msg) => {
    const body = retry ? retry.text : text.trim(), im = retry ? retry.images || [] : imgs.filter(Boolean); if (!body && !im.length) return; if (blocked || slowLeft) return
    if (edit && !retry) { await db.patchMessage(courseId, edit.id, { text: body, editedAt: Date.now() }); setEdit(null); setText(''); return }
    const temp: Msg = { id: 'tmp' + Math.random(), courseId, uid: me.uid, name: me.name, photo: me.photo, admin: isAdmin, announcement: isAdmin && ann && !retry ? true : retry?.announcement, text: body, images: im, replyTo: retry ? retry.replyTo : reply ? { id: reply.id, name: reply.name, text: reply.text.slice(0, 80) || '📷' } : undefined, createdAt: Date.now(), status: 'sending' }
    if (!retry) { setText(''); setImgs([]); setReply(null); setEmoji(false) } else setPend(p => p.filter(x => x.id !== retry.id))
    setPend(p => [...p, temp])
    try { const { id, createdAt, status, ...rest } = temp; await db.sendMessage(courseId, JSON.parse(JSON.stringify(rest))); setPend(p => p.filter(x => x.id !== temp.id)) } catch (e: any) { setPend(p => p.map(x => x.id === temp.id ? { ...x, status: 'failed' } : x)); toast(({ slow: 'وضع بطيء: انتظر قليلاً', banned: 'رسالتك تحتوي كلمة ممنوعة', dup: 'لا تكرر الرسالة نفسها', rate: 'أنت ترسل بسرعة كبيرة، انتظر قليلاً', locked: 'الدردشة مقفلة', muted: 'أنت مكتوم الآن' } as any)[e.message] || 'تعذّر الإرسال') }
  }
  const jump = (id: string) => { const el = document.getElementById('m-' + id); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setHl(id); setTimeout(() => setHl(''), 1600) } }
  const openCtx = (m: Msg, x: number, y: number) => setCtx({ m, x: Math.min(x, innerWidth - 190), y: Math.min(y, innerHeight - 340) })
  const react = async (m: Msg, e: string) => { await db.reactMessage(courseId, m.id, e) }
  const act = async (k: string, m: Msg) => {
    setCtx(null)
    if (k === 'reply') { setReply(m); ta.current?.focus() } else if (k === 'copy') { navigator.clipboard?.writeText(m.text); toast('تم النسخ') }
    else if (k === 'edit') { setEdit(m); setText(m.text); ta.current?.focus() } else if (k === 'del') await db.patchMessage(courseId, m.id, { deleted: true })
    else if (k === 'pin') await db.patchMessage(courseId, m.id, { pinned: !m.pinned }); else if (k === 'report') { await db.reportMessage(courseId, m); toast('تم إرسال البلاغ للمشرف') } else if (k === 'delall') { if (confirm('حذف كل رسائل ' + m.name + '؟')) { await db.deleteUserMessages(courseId, m.uid); toast('تم') } }
    else if (k === 'mute' || k === 'slow' || k === 'warn') setDlg({ kind: k as any, m })
  }
  const pins = all.filter(m => m.pinned && !m.deleted)
  const items: any[] = []; let prev: Msg | null = null, sepDone = false
  const bg = localStorage.getItem('chatbg')
  ;(search ? all.filter(m => m.text.toLowerCase().includes(search.toLowerCase())) : all).forEach(m => {
    if (!prev || dayLabel(prev.createdAt) !== dayLabel(m.createdAt)) items.push({ sep: dayLabel(m.createdAt), k: 'd' + m.id })
    if (!sepDone && m.createdAt > lastRead.current && m.uid !== me.uid && !m.id.startsWith('tmp') && lastRead.current > 0) { sepDone = true; items.push({ nsep: true, k: 'n' }) }
    items.push({ m, head: !prev || prev.uid !== m.uid || m.createdAt - prev.createdAt > 5 * 60000 || dayLabel(prev.createdAt) !== dayLabel(m.createdAt), k: m.id }); prev = m
  })
  return <div>
    <div className="row" style={{ marginBottom: 8 }}>{search === null ? <button className="btn sm ghost" onClick={() => setSearch('')}><Icon n="search" s={16} />بحث في الدردشة</button> : <><input className="input" style={{ minHeight: 38 }} autoFocus placeholder="ابحث في الرسائل المحمّلة..." value={search} onChange={e => setSearch(e.target.value)} /><button className="iconbtn" onClick={() => setSearch(null)}><Icon n="close" s={18} /></button></>}</div>
    {isAdmin && <div className="row wrap" style={{ marginBottom: 8 }}>{st.locked ? <button className="btn sm warn" onClick={() => db.saveChatState(courseId, { ...st, locked: null })}><Icon n="unlock" s={18} />{t('unlock')}</button> : <button className="btn sm sec" onClick={() => setDlg({ kind: 'lock' })}><Icon n="lock" s={18} />{t('lockChat')}</button>}<button className="btn sm err" onClick={() => { if (confirm('مسح كل رسائل الدردشة؟')) db.clearChat(courseId) }}><Icon n="trash" s={18} />مسح الدردشة</button></div>}
    <div className="chatwrap" onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }} style={drag ? { outline: '3px dashed var(--primary)' } : undefined}>
      {pins.length > 0 && <div className="pinbar" onClick={() => { const p = pins[pinI % pins.length]; jump(p.id); setPinI(i => i + 1) }}><Icon n="pin" s={18} /><b>{pins[pinI % pins.length].name}:</b><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pins[pinI % pins.length].text || '📷'}</span>{pins.length > 1 && <span className="chip">{(pinI % pins.length) + 1}/{pins.length}</span>}</div>}
      {st.locked && <div className="alert warn" style={{ margin: 8 }}><Icon n="lock" />الدردشة مقفلة: {st.locked.reason}</div>}
      <div className="chatlist chatbg" ref={list} onScroll={onScroll} style={bg ? { backgroundImage: `linear-gradient(var(--surface),var(--surface)),url(${bg})`, backgroundBlendMode: 'soft-light' } : undefined}>
        {items.map(it => it.sep ? <div key={it.k} className="datesep">{it.sep}</div> : it.nsep ? <div key={it.k} id="newsep" className="newsep"><span>{t('newMsgs')}</span></div> : <Bubble key={it.k} m={it.m} head={it.head} meUid={me.uid} isAdmin={isAdmin} hl={hl === it.m.id} t={t} onCtx={openCtx} onReply={setReply} onJump={jump} onCard={setCard} onLight={(m: Msg, i: number) => setLight({ m, i, z: false })} onReact={react} onRetry={(m: Msg) => { setPend(p => p.filter(x => x.id !== m.id)); send(m) }} />)}
        {newCount > 0 && <button className="btn sm jump" onClick={() => scrollDown(true)}><Icon n="arrow-down" s={18} />{newCount}</button>}
      </div>
      {reply && <div className="pinbar"><Icon n="reply" s={18} /><b>{reply.name}</b><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{reply.text || '📷'}</span><button className="iconbtn" onClick={() => setReply(null)}><Icon n="close" s={18} /></button></div>}
      {edit && <div className="pinbar"><Icon n="pencil" s={18} /><b>{t('edit')}</b><span style={{ flex: 1 }} /><button className="iconbtn" onClick={() => { setEdit(null); setText('') }}><Icon n="close" s={18} /></button></div>}
      {imgs.length > 0 && <div className="thumbs">{imgs.map((u, i) => <div className="t" key={i}>{u ? <img src={u} alt="" /> : <div className="avatar" style={{ borderRadius: 8, width: 56, height: 56 }}>…</div>}<button onClick={() => setImgs(p => p.filter((_, k) => k !== i))}>×</button></div>)}</div>}
      {emoji && <div className="emoji">{EMO.map(e => <button key={e} onClick={() => setText(x => x + e)}>{e}</button>)}</div>}
      {blocked ? <div className="alert err" style={{ margin: 8 }}><Icon n="ban" />{muted ? `أنت مكتوم: ${r!.muted!.reason}` : 'الدردشة مقفلة الآن'}</div> :
        <div className="composer">
          <label className="iconbtn"><Icon n="image" /><input type="file" accept="image/*" multiple hidden onChange={e => { e.target.files && addFiles(e.target.files); e.target.value = '' }} /></label>
          <button className="iconbtn" onClick={() => setEmoji(v => !v)} aria-label="emoji"><Icon n="smile" /></button>
          {isAdmin && <label className="iconbtn" title="إرسال كإعلان" style={{ background: ann ? 'var(--warn)' : undefined, color: ann ? 'var(--on-warn)' : undefined }}><Icon n="megaphone" /><input type="checkbox" hidden checked={ann} onChange={e => setAnn(e.target.checked)} /></label>}
          <textarea ref={ta} dir="auto" rows={1} value={text} placeholder={t('typeMsg')} onChange={e => setText(e.target.value)} onPaste={e => { const f = Array.from(e.clipboardData.files); if (f.length) { e.preventDefault(); addFiles(f) } }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover:hover)').matches) { e.preventDefault(); send() } }} />
          <button className="btn" style={{ minWidth: 48, padding: '0 14px' }} disabled={busy || slowLeft > 0 || (!text.trim() && !imgs.filter(Boolean).length)} onClick={() => send()} aria-label="send">{slowLeft > 0 ? slowLeft : <Icon n={edit ? 'check' : 'send'} />}</button>
        </div>}
    </div>
    {ctx && <><div style={{ position: 'fixed', inset: 0, zIndex: 65 }} onClick={() => setCtx(null)} onContextMenu={e => { e.preventDefault(); setCtx(null) }} /><div className="ctx" style={{ left: ctx.x, top: ctx.y }}>
      {!ctx.m.deleted && <div className="row" style={{ justifyContent: 'space-around', padding: 4 }}>{['👍', '❤️', '😂', '🎉'].map(e => <button key={e} style={{ width: 'auto', fontSize: 20, padding: 4 }} onClick={() => { react(ctx.m, e); setCtx(null) }}>{e}</button>)}</div>}
      {!ctx.m.deleted && <button onClick={() => act('reply', ctx.m)}><Icon n="reply" s={18} />{t('reply')}</button>}
      {ctx.m.text && <button onClick={() => act('copy', ctx.m)}><Icon n="copy" s={18} />{t('copy')}</button>}
      {ctx.m.uid === me.uid && !ctx.m.deleted && Date.now() - ctx.m.createdAt < EDIT_MS && <button onClick={() => act('edit', ctx.m)}><Icon n="pencil" s={18} />{t('edit')}</button>}
      {(ctx.m.uid === me.uid || isAdmin) && !ctx.m.deleted && <button onClick={() => act('del', ctx.m)}><Icon n="trash" s={18} />{t('delete')}</button>}
      {isAdmin && <button onClick={() => act('pin', ctx.m)}><Icon n="pin" s={18} />{ctx.m.pinned ? t('unpin') : t('pin')}</button>}
      {isAdmin && ctx.m.uid !== me.uid && <><button onClick={() => act('mute', ctx.m)}><Icon n="mic-off" s={18} />{t('mute')}</button><button onClick={() => act('slow', ctx.m)}><Icon n="hourglass" s={18} />{t('slow')}</button><button onClick={() => act('warn', ctx.m)}><Icon n="alert" s={18} />تحذير</button><button onClick={() => act('delall', ctx.m)}><Icon n="trash" s={18} />حذف كل رسائله</button></>}
      {ctx.m.uid !== me.uid && <button onClick={() => act('report', ctx.m)}><Icon n="siren" s={18} />{t('report')}</button>}
    </div></>}
    {card && <UserCard u={card} onClose={() => setCard(null)} />}
    {light && (() => { const im = light.m.images!; const go = (d: number) => setLight({ ...light, i: (light.i + d + im.length) % im.length, z: false }); return <div className="lightbox" onClick={() => setLight(null)}>
      <img src={im[light.i]} alt="" style={{ transform: light.z ? 'scale(2)' : 'none', cursor: light.z ? 'zoom-out' : 'zoom-in' }} onClick={e => { e.stopPropagation(); setLight({ ...light, z: !light.z }) }} />
      <div className="row" style={{ position: 'absolute', top: 12, insetInline: 12, justifyContent: 'space-between', color: '#fff' }} onClick={e => e.stopPropagation()}><span>{light.m.name} · {light.i + 1}/{im.length}</span><span className="row"><a className="iconbtn" style={{ color: '#fff' }} href={im[light.i]} download><Icon n="download" /></a><button className="iconbtn" style={{ color: '#fff' }} onClick={() => setLight(null)}><Icon n="close" /></button></span></div>
      {im.length > 1 && <div className="row" style={{ position: 'absolute', bottom: 20 }} onClick={e => e.stopPropagation()}><button className="btn sm" onClick={() => go(-1)}><Icon n="chevron-right" /></button><button className="btn sm" onClick={() => go(1)}><Icon n="chevron-left" /></button></div>}</div> })()}
    {dlg && <AdminDlg d={dlg} onClose={() => setDlg(null)} onOk={async (v: any) => {
      if (dlg.kind === 'lock') await db.saveChatState(courseId, { ...st, locked: { reason: v.reason, from: v.from || undefined, until: v.until || (v.mins ? Date.now() + v.mins * 60000 : undefined) } })
      else if (dlg.kind === 'warn' && dlg.m) await db.warnUser(courseId, dlg.m.uid, v.reason)
      else if (dlg.m) { const rs = { ...st.restrictions }; const cur = { ...(rs[dlg.m.uid] || {}) }; if (dlg.kind === 'mute') cur.muted = { until: Date.now() + v.mins * 60000, reason: v.reason }; else cur.slowSec = v.mins; rs[dlg.m.uid] = cur; await db.saveChatState(courseId, { ...st, restrictions: rs }) }
      setDlg(null); toast('تم')
    }} />}
  </div>
}
const RIYADH = 3 * 3600000
const fromLocal = (v: string) => (v ? Date.parse(v + ':00Z') - RIYADH : 0)
function AdminDlg({ d, onClose, onOk }: { d: { kind: string; m?: Msg }; onClose: () => void; onOk: (v: any) => void }) {
  const [reason, setReason] = useState(''), [mins, setMins] = useState(d.kind === 'slow' ? 30 : 10), [from, setFrom] = useState(''), [until, setUntil] = useState('')
  const label = d.kind === 'mute' ? 'مدة الكتم (دقائق)' : d.kind === 'slow' ? 'الفاصل بين رسائل الطالب (ثوانٍ)' : 'مدة القفل الفورية (دقائق، 0 = حتى الفتح)'
  return <Modal onClose={onClose} title={d.kind === 'mute' ? 'كتم ' + (d.m?.name || '') : d.kind === 'slow' ? 'وضع بطيء ' + (d.m?.name || '') : d.kind === 'warn' ? 'تحذير ' + (d.m?.name || '') : 'قفل الدردشة'}>
    {d.kind !== 'slow' && <div className="field"><label>{d.kind === 'warn' ? 'نص التحذير' : 'السبب'}</label><input className="input" value={reason} onChange={e => setReason(e.target.value)} /></div>}
    {d.kind !== 'warn' && <div className="field"><label>{label}</label><input className="input" type="number" min={d.kind === 'lock' ? 0 : 1} value={mins} onChange={e => setMins(+e.target.value)} /></div>}
    {d.kind === 'lock' && <><div className="hint">أو جدولة بتوقيت الرياض (يتجاوز المدة أعلاه):</div><div className="row"><input className="input" type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} /><input className="input" type="datetime-local" value={until} onChange={e => setUntil(e.target.value)} /></div></>}
    <div style={{ height: 8 }} /><button className="btn wide" onClick={() => onOk({ reason, mins, from: fromLocal(from), until: fromLocal(until) })}>تأكيد</button></Modal>
}
interface BP { m: Msg; head: boolean; meUid: string; isAdmin: boolean; hl: boolean; t: (k: string) => string; onCtx: (m: Msg, x: number, y: number) => void; onReply: (m: Msg) => void; onJump: (id: string) => void; onCard: (u: User) => void; onLight: (m: Msg, i: number) => void; onReact: (m: Msg, e: string) => void; onRetry: (m: Msg) => void }
function Bubble({ m, head, meUid, isAdmin, hl, t, onCtx, onReply, onJump, onCard, onLight, onReact, onRetry }: BP) {
  const mine = m.uid === meUid, dx = useRef(0), sx = useRef(0), lp = useRef<any>(), el = useRef<HTMLDivElement>(null), hidden = m.deleted && !isAdmin
  const down = (e: React.PointerEvent) => { sx.current = e.clientX; dx.current = 0; lp.current = setTimeout(() => onCtx(m, e.clientX, e.clientY), 450) }
  const move = (e: React.PointerEvent) => { const d = e.clientX - sx.current; if (Math.abs(d) > 8) clearTimeout(lp.current); if (e.pointerType !== 'mouse' && Math.abs(d) > 8) { dx.current = d; if (el.current) el.current.style.transform = `translateX(${Math.max(-70, Math.min(70, d))}px)` } }
  const up = () => { clearTimeout(lp.current); if (Math.abs(dx.current) > 60 && !m.deleted) onReply(m); dx.current = 0; if (el.current) el.current.style.transform = '' }
  return <div id={'m-' + m.id} ref={el} className={'msg' + (mine ? ' me' : '') + (hl ? ' hl' : '') + (m.deleted ? ' del' : '') + (m.announcement ? ' ann' : '')} style={{ marginTop: head ? 8 : 0, alignSelf: mine ? 'flex-end' : 'flex-start' }} onContextMenu={e => { e.preventDefault(); onCtx(m, e.clientX, e.clientY) }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    {head && !mine && <div className="nm" onClick={() => onCard({ uid: m.uid, name: m.name, photo: m.photo, points: 0, email: '', role: m.admin ? 'admin' : 'student', streak: 0, publicProfile: true, complete: true, createdAt: 0 })}><Avatar u={m} s={20} />{m.name}{m.admin && <span className="chip warn" style={{ padding: '0 8px', fontSize: 11 }}>مشرف</span>}</div>}
    {m.announcement && !hidden && <div className="chip warn" style={{ marginBottom: 4 }}>📢 إعلان</div>}{m.replyTo && !hidden && <div className="quote" onClick={e => { e.stopPropagation(); onJump(m.replyTo!.id) }}><b>{m.replyTo.name}</b><div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.replyTo.text}</div></div>}
    {hidden ? <span>{t('deleted')}</span> : <>
      {m.deleted && <div className="chip err" style={{ marginBottom: 4 }}>{t('deleted')}</div>}
      {m.images?.map((u, i) => <img key={i} className="mi" src={u} alt="" onClick={() => onLight(m, i)} />)}
      {m.text && <div dir="auto">{m.text.split(/(@\S+)/g).map((p, i) => p.startsWith('@') ? <b key={i}>{p}</b> : p)}</div>}
      {m.reactions && <div className="row wrap" style={{ gap: 4, marginTop: 4 }}>{Object.entries(m.reactions).map(([e, u]) => <span key={e} className="chip" style={{ padding: '0 8px', cursor: 'pointer', color: 'var(--text)' }} onClick={() => onReact(m, e)}>{e} {u.length}</span>)}</div>}
    </>}
    <div className="tm">{m.editedAt && <span>{t('edited')}</span>}{hhmm(m.createdAt)}{mine && (m.status === 'sending' ? <Icon n="clock" s={12} /> : m.status === 'failed' ? <span style={{ cursor: 'pointer', color: 'var(--warn)' }} onClick={() => onRetry(m)}>↻ فشل</span> : <Icon n="check" s={12} />)}</div>
  </div>
}
