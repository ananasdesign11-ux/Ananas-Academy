// منطق نقي (بلا Firebase) لسهولة الاختبار
export const normCode = (s: string) => String(s || '').replace(/\s+/g, '').toLowerCase()
export interface CodeDoc { status: string; startsAt: number | null; endsAt: number | null; maxUses: number; uses: number }
export function codeError(k: CodeDoc, now: number): string | null {
  if (k.status === 'disabled' || k.status === 'archived') return 'disabled'
  if (k.status === 'paused') return 'paused'
  if (k.startsAt && now < k.startsAt) return 'notyet'
  if (k.endsAt && now > k.endsAt) return 'expired'
  if (k.uses >= k.maxUses) return 'used'
  return null
}
export interface Q { id: string; type: 'mcq' | 'tf' | 'multi' | 'fill' | 'short' | 'essay' | 'order' | 'match'; points: number; options?: string[] }
export const MANUAL = (t: string) => t === 'short' || t === 'essay'
export function isRight(q: Q, g: any, key: any): boolean {
  if (q.type === 'mcq' || q.type === 'tf') return g === key
  if (q.type === 'multi') return Array.isArray(g) && Array.isArray(key) && JSON.stringify([...g].sort()) === JSON.stringify([...key].sort())
  if (q.type === 'fill') return typeof g === 'string' && normCode(g) === normCode(String(key))
  if (q.type === 'order' || q.type === 'match') return Array.isArray(g) && g.length === (q.options || []).length && g.every((v: any, i: number) => v === i)
  return false
}
export function grade(questions: Q[], answers: Record<string, any>, key: Record<string, any>, passPercent: number) {
  let got = 0, tot = 0; const wrong: { qid: string; given: any; right: any }[] = []; const manual: { q: Q; text: string }[] = []
  for (const q of questions) {
    if (MANUAL(q.type)) { manual.push({ q, text: String(answers[q.id] || '') }); continue }
    tot += q.points; const a = key[q.id]
    if (isRight(q, answers[q.id], a)) got += q.points; else wrong.push({ qid: q.id, given: answers[q.id], right: q.type === 'order' || q.type === 'match' ? (q.options || []).map((_, i) => i) : a })
  }
  const percent = tot ? Math.round(got / tot * 100) : 100
  return { percent, passed: percent >= passPercent, wrong, total: tot, manual }
}
export const EDIT_MS = 15 * 60000
export const WEEK = 7 * 864e5
export function canEdit(ownerUid: string, uid: string, createdAt: number, now: number) { return ownerUid === uid && now - createdAt < EDIT_MS }
export const okImage = (u: string) => /^https:\/\/res\.cloudinary\.com\/[\w-]+\//.test(u)
export function nextStreak(last: string | null, today: string, yesterday: string, cur: number) { return last === today ? cur : last === yesterday ? cur + 1 : 1 }
export const riyadhOffset = 3 * 3600000
export function lockedNow(l: { from?: number; until?: number } | null | undefined, now: number) { return !!l && now >= (l.from || 0) && (!l.until || now < l.until) }
export function bannedHit(text: string, words: string[]) { const t = (text || '').toLowerCase(); return words.some(w => w.trim() && t.includes(w.trim().toLowerCase())) }
