import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { Certificate } from '../data'
import { Icon } from './Icon'
import { toast } from '../util'
function jpegToPdf(dataUrl: string, w: number, h: number): Blob {
  const jpg = Uint8Array.from(atob(dataUrl.split(',')[1]), c => c.charCodeAt(0)); const enc = new TextEncoder(); const parts: (Uint8Array | string)[] = []; const offs: number[] = []; let len = 0
  const add = (x: Uint8Array | string) => { parts.push(x); len += typeof x === 'string' ? enc.encode(x).length : x.length }
  const PW = 842, PH = Math.round(842 * h / w)
  add('%PDF-1.4\n'); offs[1] = len; add('1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'); offs[2] = len; add('2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n')
  offs[3] = len; add(`3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</Im 4 0 R>>>>/Contents 5 0 R>>endobj\n`)
  offs[4] = len; add(`4 0 obj<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`); add(jpg); add('\nendstream endobj\n')
  const cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im Do Q`; offs[5] = len; add(`5 0 obj<</Length ${cs.length}>>stream\n${cs}\nendstream endobj\n`)
  const x = len; add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(i => String(offs[i]).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`)
  return new Blob(parts.map(p => (typeof p === 'string' ? enc.encode(p) : p)) as BlobPart[], { type: 'application/pdf' })
}
export default function CertCard({ cert }: { cert: Certificate }) {
  const ref = useRef<HTMLCanvasElement>(null), url = `${location.origin}${location.pathname}#/verify/${cert.no}`
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!; c.width = 1600; c.height = 1131
    const draw = (img?: HTMLImageElement, qr?: HTMLImageElement) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 1600, 1131); g.strokeStyle = '#093F61'; g.lineWidth = 14; g.strokeRect(40, 40, 1520, 1051); g.lineWidth = 3; g.strokeRect(70, 70, 1460, 991)
      if (img) g.drawImage(img, 800 - 70, 120, 140, 250); g.textAlign = 'center'; g.fillStyle = '#093F61'
      g.font = '700 84px "Reem Kufi", serif'; g.fillText('شهادة إتمام', 800, 470); g.font = '400 36px "Readex Pro", sans-serif'; g.fillText('تشهد أكاديمية أناناس بأن', 800, 550)
      g.font = '700 96px "Reem Kufi", serif'; g.fillText(cert.name, 800, 680); g.font = '400 36px "Readex Pro", sans-serif'; g.fillText('قد أتمّ بنجاح دورة', 800, 760)
      g.font = '700 60px "Reem Kufi", serif'; g.fillText(cert.courseTitle, 800, 850)
      g.font = '400 28px "Readex Pro", sans-serif'; g.fillStyle = '#5B6B77'; g.fillText(new Date(cert.at).toLocaleDateString('ar-SA-u-nu-latn') + '  ·  ' + cert.no, 800, 960)
      if (qr) { g.drawImage(qr, 1280, 840, 190, 190); g.font = '400 20px "Readex Pro", sans-serif'; g.fillText('امسح للتحقق', 1375, 1050) }
    }
    draw(); const loadI = (src: string) => new Promise<HTMLImageElement | undefined>(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(undefined); i.src = src })
    ;(async () => { const [l, q] = await Promise.all([loadI('./logo-navy.svg'), QRCode.toDataURL(url, { margin: 1, width: 380, color: { dark: '#093F61', light: '#ffffff' } }).then(loadI)]); draw(l, q) })()
  }, [cert.no])
  const dl = (kind: 'png' | 'pdf') => { const c = ref.current!; const a = document.createElement('a'); if (kind === 'png') a.href = c.toDataURL('image/png'); else a.href = URL.createObjectURL(jpegToPdf(c.toDataURL('image/jpeg', 0.92), c.width, c.height)); a.download = cert.no + '.' + kind; a.click() }
  const share = async () => { const d = { title: 'شهادة ' + cert.courseTitle, text: 'شهادتي من أكاديمية أناناس', url }; if ((navigator as any).share) { try { await (navigator as any).share(d) } catch {} } else { await navigator.clipboard?.writeText(url); toast('نُسخ رابط التحقق') } }
  return <div className="col"><canvas ref={ref} style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 12 }} /><div className="row wrap"><button className="btn" onClick={() => dl('pdf')}><Icon n="download" />PDF</button><button className="btn sec" onClick={() => dl('png')}><Icon n="image" />PNG</button><button className="btn sec" onClick={share}><Icon n="share" />مشاركة</button></div></div>
}
