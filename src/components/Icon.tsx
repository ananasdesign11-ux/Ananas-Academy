import data from '../icons.json'
const I = data as Record<string, { b: string; a: string }>
export function Icon({ n, s = 22, c }: { n: string; s?: number; c?: string }) {
  const d = I[n]
  if (!d) return <span style={{ width: s, height: s, display: 'inline-block' }} />
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={c || 'currentColor'} style={{ flex: 'none' }} aria-hidden>
      {d.b && <path fillRule="evenodd" d={d.b} />}
      {d.a && <path fillRule="evenodd" d={d.a} />}
    </svg>
  )
}
