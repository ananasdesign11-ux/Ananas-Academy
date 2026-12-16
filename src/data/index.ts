import { demo } from './demo'
import { firebaseDB } from './firebase'
import type { DB } from './types'
export const useFirebase = !!import.meta.env.VITE_FB_API_KEY
export const db: DB = useFirebase ? firebaseDB : demo
export * from './types'
