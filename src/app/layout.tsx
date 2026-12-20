import './globals.css';
import fs from 'fs';
import path from 'path';
import type { Metadata, Viewport } from 'next';
import { BASE } from '@/lib/base';
import { AuthProvider } from '@/lib/auth';
export const metadata: Metadata = { title: { default: 'أناناس أكاديمي', template: '%s | أناناس أكاديمي' }, description: 'دورات تصميم عملية بمشروعات وتقييم من المدرّبين وشهادات موثقة.', manifest: BASE + '/manifest.webmanifest', icons: { icon: BASE + '/icons/icon-navy.png', apple: BASE + '/icons/icon-navy.png' } };
export const viewport: Viewport = { themeColor: '#093F61', width: 'device-width', initialScale: 1, viewportFit: 'cover' };
// الخطوط ومتغيرات الأصول تُحقن هنا لتتضمن مسار الاستضافة الفرعي (GitHub Pages)
const css = fs.readFileSync(path.join(process.cwd(), 'src/app/fonts.css'), 'utf8').replaceAll('/fonts/', BASE + '/fonts/') + `:root{--atlas:url(${BASE}/brand/icons-atlas.png);--mark:url(${BASE}/brand/mark.png);--pat:url(${BASE}/brand/pattern.png)}`;
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl" suppressHydrationWarning><head><style dangerouslySetInnerHTML={{ __html: css }} /><script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}" }} /></head><body><AuthProvider>{children}</AuthProvider></body></html>;
}
