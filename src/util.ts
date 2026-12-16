import { getLang } from './i18n'
export const RATES: Record<string, number> = { SAR: 1, USD: 0.2667, EGP: 13.2, AED: 0.979, KWD: 0.082, EUR: 0.245 }
export const getCur = () => localStorage.getItem('cur') || 'SAR'
export const setCur = (c: string) => localStorage.setItem('cur', c)
export const fmtPrice = (sar: number) => { const c = getCur(); const v = sar * (RATES[c] || 1); const n = new Intl.NumberFormat(getLang() === 'ar' ? 'en' : 'en', { maximumFractionDigits: v < 10 ? 2 : 0 }).format(v); return (c === 'SAR' ? '' : '≈ ') + n + ' ' + c }
export const fmtTime = (s: number) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0') }
export const hhmm = (t: number) => new Date(t).toLocaleTimeString(getLang() === 'ar' ? 'ar-SA-u-nu-latn' : 'en', { hour: '2-digit', minute: '2-digit' })
export const dayLabel = (t: number) => { const d = new Date(t), n = new Date(); const y = new Date(n.getTime() - 864e5); if (d.toDateString() === n.toDateString()) return getLang() === 'ar' ? 'اليوم' : 'Today'; if (d.toDateString() === y.toDateString()) return getLang() === 'ar' ? 'أمس' : 'Yesterday'; return d.toLocaleDateString(getLang() === 'ar' ? 'ar-SA-u-nu-latn' : 'en', { day: 'numeric', month: 'long' }) }
export const initials = (n: string) => (n || '?').trim().slice(0, 1).toUpperCase()
const bus = new EventTarget()
export const toast = (m: string) => bus.dispatchEvent(new CustomEvent('toast', { detail: m }))
export const onToast = (f: (m: string) => void) => { const h = (e: any) => f(e.detail); bus.addEventListener('toast', h); return () => bus.removeEventListener('toast', h) }
export function notify(text: string) { const a = JSON.parse(localStorage.getItem('notifs') || '[]'); a.unshift({ id: Math.random().toString(36).slice(2), text, at: Date.now(), read: false }); localStorage.setItem('notifs', JSON.stringify(a.slice(0, 50))); bus.dispatchEvent(new Event('notif')) }
export const onNotif = (f: () => void) => { bus.addEventListener('notif', f); return () => bus.removeEventListener('notif', f) }
export async function compressImage(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise(r => c.toBlob(b => r(b || file), 'image/webp', 0.82))
}
export function blobToDataUrl(b: Blob): Promise<string> { return new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(b) }) }
export async function uploadImage(file: File): Promise<string> {
  const b = await compressImage(file)
  const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD || 'gdxfziqt', preset = import.meta.env.VITE_CLOUDINARY_PRESET || 'ananas-academy'
  if (!import.meta.env.VITE_FB_API_KEY) return blobToDataUrl(b)
  const fd = new FormData(); fd.append('file', b); fd.append('upload_preset', preset)
  const r = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: fd }); const j = await r.json(); if (!j.secure_url) throw new Error('upload'); return j.secure_url as string
}
export const BLOCKED_EXT = /\.(exe|js|mjs|html?|php|sh|bat|cmd|msi|apk|jar|vbs|ps1|dll|scr|com)$/i
export function uploadFile(file: File, onProgress?: (p: number) => void, kind: 'auto' | 'video' | 'raw' = 'auto'): Promise<{ url: string; duration?: number }> {
  return new Promise((res, rej) => {
    if (BLOCKED_EXT.test(file.name)) return rej(new Error('blocked'))
    if (file.size > 25 * 1024 * 1024 && kind !== 'video') return rej(new Error('size'))
    if (!import.meta.env.VITE_FB_API_KEY) { onProgress?.(1); return res({ url: URL.createObjectURL(file) }) }
    const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD || 'gdxfziqt', preset = import.meta.env.VITE_CLOUDINARY_PRESET || 'ananas-academy'
    const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', preset)
    const x = new XMLHttpRequest(); x.open('POST', `https://api.cloudinary.com/v1_1/${cloud}/${kind === 'video' ? 'video' : kind === 'raw' ? 'raw' : 'auto'}/upload`)
    x.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total)
    x.onload = () => { try { const j = JSON.parse(x.responseText); j.secure_url ? res({ url: j.secure_url, duration: j.duration }) : rej(new Error('upload')) } catch { rej(new Error('upload')) } }
    x.onerror = () => rej(new Error('network')); x.send(fd)
  })
}
export async function mediaDuration(url: string): Promise<number> {
  return new Promise(r => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => r(Math.round(v.duration) || 0); v.onerror = () => r(0); v.src = url })
}
export const NOTIF_TYPES: [string, string][] = [['reply', 'الردود على رسائلي'], ['mention', 'الإشارات @'], ['announce', 'إعلانات المشرف'], ['review', 'نتائج المراجعة'], ['warning', 'التحذيرات'], ['sub', 'حالة الاشتراك'], ['expiry', 'تذكير انتهاء الاشتراك']]
export const notifOn = (k: string) => localStorage.getItem('nt:' + k) !== '0'
export const arNorm = (s: string) => (s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, '')
