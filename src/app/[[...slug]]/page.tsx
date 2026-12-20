import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ROUTES, byPath } from '@/lib/routes';
import Shell from '@/components/Shell';
import { View } from '@/components/views';
export const dynamicParams = false;
export function generateStaticParams() { return ROUTES.map(r => ({ slug: r.path === '/' ? [] : r.path.slice(1).split('/') })); }
const pathOf = (slug?: string[]) => '/' + (slug || []).join('/');
export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }): Promise<Metadata> { const r = byPath(pathOf((await params).slug)); return { title: r?.title }; }
export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const r = byPath(pathOf((await params).slug));
  if (!r) notFound();
  return <Shell route={r}><View r={r} /></Shell>;
}
