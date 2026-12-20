import Link from 'next/link';
import { ICONS } from '@/lib/icons';
export function Icon({ n, s = 22, c }: { n: string; s?: number; c?: string }) {
  const i = ICONS[n] ?? 0;
  const z = Math.round(s * 1.45); // الرمز يشغل نحو ٥٥٪ من خلية الأطلس، فنكبّر الخلية ونعوّض بهامش سالب
  return <i className="ic" aria-hidden="true" style={{ ['--c' as any]: i % 20, ['--r' as any]: Math.floor(i / 20), ['--s' as any]: z + 'px', margin: -(z - s) / 2, color: c }} />;
}
export function Mark({ h = 42 }: { h?: number }) { return <span className="mark" role="img" aria-label="أناناس أكاديمي" style={{ width: Math.round(h * 0.566), height: h }} />; }
export const Chip = ({ k, children }: { k: string; children: any }) => <span className={`chip chip-${k}`}>{children}</span>;
export const Progress = ({ v }: { v: number }) => <div className="pg"><i style={{ width: v + '%' }} /></div>;
export const Btn = ({ href, children, o, w, sm, full, icon }: any) => <Link className={`btn${o ? ' o' : ''}${w ? ' w' : ''}${sm ? ' sm' : ''}${full ? ' full' : ''}`} href={href || '#'}>{icon && <Icon n={icon} s={20} />}{children}</Link>;
