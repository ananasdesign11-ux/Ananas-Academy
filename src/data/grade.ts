import { Question, normCode } from './types'
export const MANUAL = (t: string) => t === 'short' || t === 'essay'
export function isRight(q: Question, g: any, key: any): boolean {
  if (q.type === 'mcq' || q.type === 'tf') return g === key
  if (q.type === 'multi') return Array.isArray(g) && JSON.stringify([...g].sort()) === JSON.stringify([...key].sort())
  if (q.type === 'fill') return typeof g === 'string' && normCode(g) === normCode(String(key))
  if (q.type === 'order' || q.type === 'match') return Array.isArray(g) && g.length === (q.options || []).length && g.every((v, i) => v === i)
  return false
}
export function gradeQuiz(qs: Question[], answers: Record<string, any>, key: (q: Question) => any) {
  let got = 0, tot = 0; const wrong: { qid: string; given: any; right: any }[] = []; const manual: { q: Question; text: string }[] = []
  for (const q of qs) {
    if (MANUAL(q.type)) { manual.push({ q, text: String(answers[q.id] || '') }); continue }
    tot += q.points; const k = key(q)
    if (isRight(q, answers[q.id], k)) got += q.points; else wrong.push({ qid: q.id, given: answers[q.id], right: q.type === 'order' || q.type === 'match' ? (q.options || []).map((_, i) => i) : k })
  }
  return { got, tot, percent: tot ? Math.round(got / tot * 100) : 100, wrong, manual }
}
