// رفع الملفات إلى Cloudinary + توليد PNG/PDF داخل المتصفح
import { cloudinaryConfig, cloudinaryReady } from '../config.js';
import { UserError, download } from './ui.js';
import { qrMatrix } from '../vendor/qrcode.js';

const LIMITS = { image: 10, video: 100, raw: 10 }; // حدود الخطة المجانية (ميجابايت)
const BLOCKED = /\.(exe|bat|cmd|sh|msi|apk|jar|js|html?|svg)$/i;

export function upload(file, onProgress = () => {}) {
  if (!cloudinaryReady()) return Promise.reject(new UserError('لم يُضبط Cloudinary بعد في js/config.js'));
  if (BLOCKED.test(file.name)) return Promise.reject(new UserError('هذا النوع من الملفات غير مسموح.'));
  const kind = file.type.startsWith('image/') ? 'image' : /^(video|audio)\//.test(file.type) ? 'video' : 'raw';
  if (file.size > LIMITS[kind] * 1048576) return Promise.reject(new UserError(`الحد الأقصى لهذا النوع ${LIMITS[kind]} ميجابايت.`));
  const fd = new FormData();
  fd.append('file', file);
  fd.append('upload_preset', cloudinaryConfig.uploadPreset);
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/auto/upload`);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      const r = JSON.parse(x.responseText || '{}');
      if (x.status < 300) resolve({ url: r.secure_url, name: file.name, type: file.type, size: file.size, publicId: r.public_id });
      else reject(new UserError(r.error?.message || 'فشل الرفع'));
    };
    x.onerror = () => reject(new UserError('تعذر الاتصال بخدمة الرفع'));
    x.send(fd);
  });
}
/** نسخة مصغرة ومضغوطة من صور Cloudinary */
export const thumb = (url, w = 600) => (url || '').includes('/image/upload/') ? url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${w},c_limit/`) : url;

export function qrCanvas(text, size = 512) {
  const m = qrMatrix(text), n = m.length, quiet = 4, cell = Math.floor(size / (n + quiet * 2));
  const c = document.createElement('canvas');
  c.width = c.height = cell * (n + quiet * 2);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#06283D';
  m.forEach((row, r) => row.forEach((d, i) => d && g.fillRect((i + quiet) * cell, (r + quiet) * cell, cell, cell)));
  return c;
}

/** ملف PDF من صفحة واحدة تحتوي لوحة Canvas (يدعم العربية لأنها صورة) */
export function canvasToPdf(canvas, pageW = 842, pageH = 595) {
  const jpg = atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
  const k = Math.min(pageW / canvas.width, pageH / canvas.height);
  const w = canvas.width * k, hh = canvas.height * k;
  const content = `q ${w.toFixed(2)} 0 0 ${hh.toFixed(2)} ${((pageW - w) / 2).toFixed(2)} ${((pageH - hh) / 2).toFixed(2)} cm /I Do Q`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>`,
    `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n${jpg}\nendstream`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return new Blob([Uint8Array.from(pdf, (ch) => ch.charCodeAt(0) & 255)], { type: 'application/pdf' });
}
export const savePng = (canvas, name) => canvas.toBlob((b) => download(name, b));

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

export async function certificateCanvas(c, name, verifyUrl, academy = 'أناناس أكاديمي') {
  await document.fonts?.ready;
  const W = 1684, H = 1190, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#093F61'; g.lineWidth = 14; g.strokeRect(30, 30, W - 60, H - 60);
  g.lineWidth = 2; g.strokeRect(56, 56, W - 112, H - 112);
  try { const logo = await loadImg('assets/img/logo.svg'); g.drawImage(logo, W / 2 - 75, 90, 150, 150 * 267.2 / 151.8); } catch { /* دون شعار */ }
  g.textAlign = 'center'; g.direction = 'rtl'; g.fillStyle = '#093F61';
  const line = (t, y, size, font = "'Readex Pro'", color = '#093F61', max = 1400) => { g.fillStyle = color; g.font = `${size}px ${font}, sans-serif`; g.fillText(t, W / 2, y, max); };
  line(c.typeLabel, 450, 64, "'Reem Kufi'");
  line(`تشهد ${academy} بأن`, 540, 32, undefined, '#5B6B77');
  line(name || '—', 640, 72, "'Reem Kufi'");
  line(c.reason, 720, 32, undefined, '#5B6B77');
  line(c.title, 800, 52, "'Reem Kufi'");
  if (c.skills?.length) line(`المهارات: ${c.skills.join('، ')}`, 870, 26, undefined, '#5B6B77');
  g.drawImage(qrCanvas(verifyUrl, 400), 110, 900, 200, 200);
  g.textAlign = 'right'; g.font = "28px 'Readex Pro', sans-serif"; g.fillStyle = '#093F61';
  g.fillText(`تاريخ الإصدار: ${new Date(c.issuedAt).toLocaleDateString('ar-EG')}`, W - 120, 990);
  g.fillText(`الجهة المصدرة: ${academy}`, W - 120, 1040);
  g.fillText(`رقم التحقق: ${c.id}`, W - 120, 1090);
  return cv;
}
