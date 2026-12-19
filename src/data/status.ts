let down = false; const subs = new Set<() => void>()
export const backendDown = () => down
export const setBackendDown = (v: boolean) => { if (down !== v) { down = v; subs.forEach(f => f()) } }
export const onBackend = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
