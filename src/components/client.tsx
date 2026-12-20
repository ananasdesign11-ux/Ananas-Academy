'use client';
import { useRouter } from 'next/navigation';
import { Icon } from './ui';
export function BackButton({ on }: { on: boolean }) { const r = useRouter(); return <button type="button" className={`back${on ? ' on' : ''}`} aria-label="رجوع" onClick={() => r.back()}><Icon n="chr" s={26} /></button>; }
export function ThemeToggle() {
  return <button type="button" aria-label="تبديل الوضع الفاتح والداكن" onClick={() => { const R = document.documentElement; const d = R.dataset.theme ? R.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; R.dataset.theme = d ? 'light' : 'dark'; try { localStorage.setItem('theme', R.dataset.theme); } catch (e) {} }}><Icon n="moon" s={24} /></button>;
}
