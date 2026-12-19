import { ReactNode, useEffect, useState } from 'react'
import { Icon } from './Icon'
import { onToast, initials } from '../util'
import { User } from '../data/types'
export function Toasts() { const [m, setM] = useState(''); useEffect(() => onToast(x => { setM(x); setTimeout(() => setM(''), 2200) }), []); return m ? <div className="toast" role="status">{m}</div> : null }
export function Modal({ children, onClose, title }: { children: ReactNode; onClose: () => void; title?: string }) {
  return <div className="modalbg" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}>{title && <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}><h3>{title}</h3><button className="iconbtn" onClick={onClose}><Icon n="close" /></button></div>}{children}</div></div>
}
export function Avatar({ u, s = 36 }: { u: { name: string; photo?: string }; s?: number }) { return <div className="avatar" style={{ width: s, height: s, fontSize: s / 2.4 }}>{u.photo ? <img src={u.photo} alt="" /> : initials(u.name)}</div> }
export function Empty({ icon = 'inbox', text }: { icon?: string; text: string }) { return <div className="col" style={{ alignItems: 'center', padding: 32, color: 'var(--muted)' }}><Icon n={icon} s={40} /><div>{text}</div></div> }
export function UserCard({ u, onClose }: { u: User; onClose: () => void }) { return <Modal onClose={onClose}><div className="col" style={{ alignItems: 'center' }}><Avatar u={u} s={72} /><h3>{u.name}</h3><div className="chip"><Icon n="trophy" s={16} />{u.points}</div><a className="btn sec sm" href={`#/profile/${u.uid}`} onClick={onClose}>الملف الشخصي</a></div></Modal>
}
