import { useEffect, useRef, useState, useCallback } from 'react'
import { Icon } from './Icon'
import { fmtTime } from '../util'
import { Lesson } from '../data/types'
const embed = (u: string) => {
  let m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/); if (m) return 'https://www.youtube.com/embed/' + m[1] + '?rel=0'
  m = u.match(/vimeo\.com\/(\d+)/); if (m) return 'https://player.vimeo.com/video/' + m[1]
  m = u.match(/drive\.google\.com\/file\/d\/([^/]+)/); if (m) return 'https://drive.google.com/file/d/' + m[1] + '/preview'
  return null
}
interface Props { lesson: Lesson; startPos: number; onProgress: (pos: number, dur: number, watchedFrac: number) => void; onEnded: () => void }
export default function Player({ lesson, startPos, onProgress, onEnded }: Props) {
  const box = useRef<HTMLDivElement>(null), vid = useRef<HTMLVideoElement>(null), prevV = useRef<HTMLVideoElement>(null), bar = useRef<HTMLDivElement>(null)
  const [src, setSrc] = useState(lesson.url), [playing, setPlaying] = useState(false), [cur, setCur] = useState(0), [dur, setDur] = useState(0), [vol, setVol] = useState(1), [muted, setMuted] = useState(false)
  const [rate, setRate] = useState(1), [menu, setMenu] = useState<'' | 'speed' | 'quality'>(''), [idle, setIdle] = useState(false), [fs, setFs] = useState(false), [hover, setHover] = useState<number | null>(null), [flash, setFlash] = useState<{ k: number; side: 'l' | 'r'; txt: string } | null>(null), [fast, setFast] = useState(false)
  const watched = useRef(0), lastT = useRef(0), idleT = useRef<any>(), lastSave = useRef(0), baseRate = useRef(1), lpT = useRef<any>(), lpOn = useRef(false), lastTap = useRef({ t: 0, x: 0 }), resume = useRef(startPos)
  const iframe = embed(lesson.url)
  useEffect(() => { setSrc(lesson.url); watched.current = 0; resume.current = startPos; setCur(0); setPlaying(false) }, [lesson.id])
  const poke = useCallback(() => { setIdle(false); clearTimeout(idleT.current); idleT.current = setTimeout(() => { if (vid.current && !vid.current.paused) setIdle(true) }, 3000) }, [])
  const toggle = useCallback(() => { const v = vid.current; if (!v) return; v.paused ? v.play() : v.pause() }, [])
  const seek = useCallback((d: number) => { const v = vid.current; if (!v) return; v.currentTime = Math.min(Math.max(0, v.currentTime + d), v.duration || 1e9); setFlash({ k: Date.now(), side: d > 0 ? 'r' : 'l', txt: (d > 0 ? '+' : '') + d + 'ث' }) }, [])
  const setSpeed = (r: number) => { r = Math.min(3, Math.max(0.25, Math.round(r * 20) / 20)); baseRate.current = r; setRate(r); if (vid.current) vid.current.playbackRate = r }
  const full = useCallback(async () => { const b = box.current!; if (document.fullscreenElement) { await document.exitFullscreen(); (screen.orientation as any)?.unlock?.() } else { await b.requestFullscreen?.(); try { await (screen.orientation as any)?.lock?.('landscape') } catch {} } }, [])
  useEffect(() => { const f = () => setFs(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  useEffect(() => {
    if (iframe) return
    let sp: any; let spOn = false
    const kd = (e: KeyboardEvent) => {
      const tg = (e.target as HTMLElement)?.tagName; if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tg)) return
      if (e.code === 'Space' || e.key === 'k') { e.preventDefault(); if (e.repeat) return; sp = setTimeout(() => { spOn = true; if (vid.current) { vid.current.playbackRate = 2; setFast(true) } }, 400) }
      else if (e.key === 'ArrowRight') seek(5); else if (e.key === 'ArrowLeft') seek(-5)
      else if (e.key === 'ArrowUp') { e.preventDefault(); const n = Math.min(1, (vid.current?.volume || 0) + 0.1); if (vid.current) vid.current.volume = n; setVol(n) } else if (e.key === 'ArrowDown') { e.preventDefault(); const n = Math.max(0, (vid.current?.volume || 0) - 0.1); if (vid.current) vid.current.volume = n; setVol(n) }
      else if (e.key === 'f') full(); else if (e.key === 'm') { if (vid.current) { vid.current.muted = !vid.current.muted; setMuted(vid.current.muted) } }
      poke()
    }
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space' || e.key === 'k') { clearTimeout(sp); if (spOn) { spOn = false; if (vid.current) vid.current.playbackRate = baseRate.current; setFast(false) } else if (!['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) toggle() } }
    addEventListener('keydown', kd); addEventListener('keyup', ku); return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku) }
  }, [iframe, seek, toggle, full, poke])
  if (iframe) return <div className="player"><iframe src={iframe} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen title={lesson.title} /></div>
  const qualities = lesson.sources && lesson.sources.length > 1 ? lesson.sources : null
  const pct = dur ? cur / dur * 100 : 0
  const posFrom = (cx: number) => { const r = bar.current!.getBoundingClientRect(); return Math.min(1, Math.max(0, (cx - r.left) / r.width)) * dur }
  const onSeekDown = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); const go = (x: number) => { const p = posFrom(x); if (vid.current) vid.current.currentTime = p; setCur(p) }; go(e.clientX); const mv = (ev: PointerEvent) => go(ev.clientX); const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up) }; addEventListener('pointermove', mv); addEventListener('pointerup', up) }
  const onHover = (e: React.PointerEvent) => { const p = posFrom(e.clientX); setHover(p); if (prevV.current) prevV.current.currentTime = p }
  const areaDown = (e: React.PointerEvent) => { lpOn.current = false; clearTimeout(lpT.current); lpT.current = setTimeout(() => { lpOn.current = true; if (vid.current) { vid.current.playbackRate = 2; setFast(true) } }, 450) }
  const areaUp = (e: React.PointerEvent) => {
    clearTimeout(lpT.current); const r = box.current!.getBoundingClientRect(); const x = e.clientX - r.left
    if (lpOn.current) { lpOn.current = false; if (vid.current) vid.current.playbackRate = baseRate.current; setFast(false); return }
    const n = Date.now()
    if (n - lastTap.current.t < 300 && Math.abs(x - lastTap.current.x) < 80) { seek(x > r.width / 2 ? 10 : -10); lastTap.current.t = 0 } else { lastTap.current = { t: n, x }; setTimeout(() => { if (lastTap.current.t === n) { if (e.pointerType === 'mouse') toggle(); else setIdle(i => !i); lastTap.current.t = 0 } }, 310) }
    poke()
  }
  return <div ref={box} className={'player' + (fs ? ' fs' : '') + (idle ? ' idle' : '')} onMouseMove={poke} onContextMenu={e => e.preventDefault()} dir="ltr">
    <video ref={vid} src={src} playsInline preload="metadata" controlsList="nodownload noplaybackrate" disablePictureInPicture={false}
      onLoadedMetadata={e => { const v = e.currentTarget; setDur(v.duration); if (resume.current > 2 && resume.current < v.duration - 3) v.currentTime = resume.current; resume.current = 0; v.playbackRate = baseRate.current }}
      onPlay={() => { setPlaying(true); poke(); lastT.current = vid.current!.currentTime }} onPause={() => { setPlaying(false); setIdle(false) }}
      onTimeUpdate={e => { const v = e.currentTarget; setCur(v.currentTime); const d = v.currentTime - lastT.current; if (d > 0 && d < 1.5 * v.playbackRate + .5) watched.current += d; lastT.current = v.currentTime; const n = Date.now(); if (n - lastSave.current > 5000) { lastSave.current = n; onProgress(v.currentTime, v.duration, watched.current / (v.duration || 1)) } }}
      onEnded={() => { onProgress(dur, dur, watched.current / (dur || 1)); onEnded() }} />
    <div style={{ position: 'absolute', inset: 0 }} onPointerDown={areaDown} onPointerUp={areaUp} onPointerLeave={() => { clearTimeout(lpT.current) }} />
    {flash && <div key={flash.k} className="pflash" style={{ [flash.side === 'l' ? 'left' : 'right']: '14%' }}>{flash.txt}</div>}
    {fast && <div className="p2x">▶▶ 2x</div>}
    {!playing && <button className="pcenter" onClick={toggle} aria-label="play"><Icon n="play" s={32} /></button>}
    <div className="pctl" onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
      <div className="pseek" ref={bar} onPointerDown={onSeekDown} onPointerMove={onHover} onPointerLeave={() => setHover(null)}>
        <div className="t"><i style={{ width: pct + '%' }} /><b style={{ left: pct + '%' }} /></div>
        {hover !== null && <div className="pprev" style={{ left: `${hover / (dur || 1) * 100}%` }}><video ref={prevV} src={src} muted preload="auto" style={{ width: 120, height: 68, objectFit: 'cover', display: 'block', borderRadius: 4 }} /><div style={{ textAlign: 'center' }}>{fmtTime(hover)}</div></div>}
      </div>
      <div className="prow">
        <button className="iconbtn" onClick={toggle} aria-label="toggle"><Icon n={playing ? 'pause' : 'play'} /></button>
        <button className="iconbtn" onClick={() => seek(-10)} aria-label="back10"><Icon n="replay-10" /></button>
        <button className="iconbtn" onClick={() => seek(10)} aria-label="fwd10"><Icon n="forward-10" /></button>
        <button className="iconbtn" onClick={() => { const v = vid.current!; v.muted = !v.muted; setMuted(v.muted) }} aria-label="mute"><Icon n={muted || vol === 0 ? 'mute' : 'volume'} /></button>
        <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : vol} style={{ width: 70, accentColor: '#fff' }} onChange={e => { const n = +e.target.value; setVol(n); if (vid.current) { vid.current.volume = n; vid.current.muted = n === 0; setMuted(n === 0) } }} />
        <span className="ptime">{fmtTime(cur)} / {fmtTime(dur)}</span><span style={{ flex: 1 }} />
        <button className="iconbtn" style={{ width: 'auto', padding: '0 8px', fontSize: 13 }} onClick={() => setMenu(menu === 'speed' ? '' : 'speed')}>{rate}x</button>
        {qualities && <button className="iconbtn" onClick={() => setMenu(menu === 'quality' ? '' : 'quality')} aria-label="quality"><Icon n="hd" /></button>}
        <button className="iconbtn" onClick={full} aria-label="fullscreen"><Icon n={fs ? 'exit-fullscreen' : 'fullscreen'} /></button>
      </div>
    </div>
    {menu === 'speed' && <div className="pmenu" onPointerDown={e => e.stopPropagation()}><div className="row" style={{ justifyContent: 'space-between' }}><b>السرعة</b><button className="btn sm ghost" style={{ color: '#fff' }} onClick={() => setSpeed(1)}>إعادة</button></div><div className="row"><button className="iconbtn" style={{ color: '#fff' }} onClick={() => setSpeed(rate - 0.25)}><Icon n="minus" /></button><input type="range" min={0.25} max={3} step={0.05} value={rate} style={{ flex: 1, accentColor: '#fff' }} onChange={e => setSpeed(+e.target.value)} /><button className="iconbtn" style={{ color: '#fff' }} onClick={() => setSpeed(rate + 0.25)}><Icon n="plus" /></button></div><div style={{ textAlign: 'center' }}>{rate}x</div></div>}
    {menu === 'quality' && qualities && <div className="pmenu" onPointerDown={e => e.stopPropagation()}>{qualities.map(q => <button key={q.url} className="btn sm ghost wide" style={{ color: '#fff', justifyContent: 'space-between' }} onClick={() => { const t = vid.current!.currentTime; resume.current = t; setSrc(q.url); setMenu('') }}>{q.label}{src === q.url && <Icon n="check" s={16} />}</button>)}</div>}
  </div>
}
