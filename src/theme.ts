export type Mode = 'light' | 'dark' | 'auto'
export const getMode = (): Mode => (localStorage.getItem('mode') as Mode) || 'auto'
export function applyMode(m: Mode = getMode()) {
  const dark = m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#06283D' : '#093F61')
}
export function setMode(m: Mode) { localStorage.setItem('mode', m); applyMode(m) }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyMode())
applyMode()
