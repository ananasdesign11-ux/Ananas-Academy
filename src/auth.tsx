import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react'
import { db, Enrollment, User } from './data'
interface Ctx { user: User | null; loading: boolean; enrolls: Enrollment[]; refresh: () => void; isAdmin: boolean; enrolledIn: (id: string) => boolean }
const C = createContext<Ctx>({} as Ctx)
export const useAuth = () => useContext(C)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null), [loading, setLoading] = useState(true), [enrolls, setEnrolls] = useState<Enrollment[]>([])
  const refresh = useCallback(() => { db.myEnrollments().then(setEnrolls).catch(() => setEnrolls([])) }, [])
  useEffect(() => db.onAuth(u => { setUser(u ? { ...u } : null); setLoading(false); if (u) refresh(); else setEnrolls([]) }), [refresh])
  const isAdmin = user?.role === 'admin'
  return <C.Provider value={{ user, loading, enrolls, refresh, isAdmin, enrolledIn: id => isAdmin || enrolls.some(e => e.courseId === id && e.status === 'active') }}>{children}</C.Provider>
}
