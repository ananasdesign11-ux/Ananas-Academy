import { demo } from './demo'
import { firebaseDB } from './firebase'
import { cfg, forceDemo } from '../config'
import type { DB } from './types'
export const useFirebase = !!cfg.apiKey && !forceDemo()
export const db: DB = useFirebase ? firebaseDB : demo
export * from './types'
