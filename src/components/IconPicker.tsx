import { useState } from 'react'
import icons from '../icons.json'
import { Icon } from './Icon'
const NAMES = Object.keys(icons as any)
export default function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false)
  return <div className="col" style={{ gap: 6 }}><button type="button" className="btn sec sm" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(!open)}><Icon n={value || 'star'} s={18} />{value || 'اختر أيقونة'}</button>
    {open && <><input className="input" placeholder="بحث (بالإنجليزية)..." value={q} onChange={e => setQ(e.target.value)} /><div className="iconpick">{NAMES.filter(n => n.includes(q.toLowerCase())).map(n => <button type="button" key={n} title={n} className={n === value ? 'on' : ''} onClick={() => { onChange(n); setOpen(false) }}><Icon n={n} /></button>)}</div></>}</div>
}
