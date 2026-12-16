import { onCall, HttpsError, CallableRequest } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { setGlobalOptions } from 'firebase-functions/v2'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import { grade, codeError, normCode, canEdit, okImage, nextStreak, WEEK, lockedNow, bannedHit } from './logic'
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 })
initializeApp()
const db = getFirestore(), auth = getAuth()
const need = (r: CallableRequest) => { if (!r.auth) throw new HttpsError('unauthenticated', 'login'); return r.auth.uid }
const isAdmin = (r: CallableRequest) => r.auth?.token.admin === true
const adminOnly = (r: CallableRequest) => { need(r); if (!isAdmin(r)) throw new HttpsError('permission-denied', 'admin only') }
const enrolledOrAdmin = async (r: CallableRequest, courseId: string) => {
  const uid = need(r); if (isAdmin(r)) return
  const e = await db.doc(`enrollments/${uid}_${courseId}`).get()
  if (!e.exists || e.data()!.status !== 'active') throw new HttpsError('permission-denied', 'not enrolled')
  const end = e.data()!.endsAt; if (end && Date.now() > end) throw new HttpsError('permission-denied', 'expired')
}
const addPoints = (uid: string, n: number) => db.doc(`publicProfiles/${uid}`).set({ points: FieldValue.increment(n) }, { merge: true })
const dayKey = (d: Date) => d.toISOString().slice(0, 10)
const siteDoc = async () => ((await db.doc('site/main').get()).data() || {}) as any
const notify = (uid: string, text: string, kind = '', link = '') => db.collection(`users/${uid}/notifications`).add({ text, at: Date.now(), read: false, kind, link })
const tpl = (site: any, k: string, v: Record<string, string>, fb: string) => String((site.templates || {})[k] || fb).replace(/\{(\w+)\}/g, (_: string, x: string) => v[x] ?? '')
const audit = async (r: CallableRequest, text: string) => { const p = (await db.doc(`publicProfiles/${r.auth!.uid}`).get()).data(); await db.collection('audit').add({ at: Date.now(), by: p?.name || r.auth!.uid, text }) }
const effStatus = (k: any) => (k.status === 'paused' && k.pausedUntil && Date.now() > k.pausedUntil ? 'active' : k.status)
async function syncCode(id: string) {
  const ks = await db.doc(`codes/${id}`).get(); if (!ks.exists) return; const k = ks.data()!, eff = effStatus(k), ended = !!k.endsAt && Date.now() > k.endsAt
  const en = await db.collection('enrollments').where('codeId', '==', id).get(); const touched = new Set<string>()
  for (const d of en.docs) { const e = d.data(); let st = 'active'; if ((k.bannedUsers || []).includes(e.uid)) st = 'banned'; else if (e.status === 'banned') continue; else if (ended) st = 'expired'; else if (eff !== 'active') st = 'paused'; if (st !== e.status || (e.endsAt || null) !== (k.endsAt || null)) { await d.ref.update({ status: st, endsAt: k.endsAt || null }); touched.add(e.courseId) } }
  for (const c of touched) { const n = (await db.collection('enrollments').where('courseId', '==', c).where('status', '==', 'active').get()).size; await db.doc(`courses/${c}`).set({ studentCount: n }, { merge: true }) }
}

export const ensureUser = onCall(async r => {
  const uid = need(r), t = r.auth!.token
  const u = db.doc(`users/${uid}`), p = db.doc(`publicProfiles/${uid}`)
  const [a, b] = await Promise.all([u.get(), p.get()])
  const name = String(t.name || '').slice(0, 20)
  if (!a.exists) await u.set({ uid, email: t.email || '', name, phone: '', gender: '', photo: t.picture || '', complete: false, publicProfile: true, createdAt: Date.now() })
  if (!b.exists) await p.set({ uid, name, photo: t.picture || '', points: 0, streak: 0, publicProfile: true, lastDay: null, createdAt: Date.now() })
  return { ok: true }
})
export const touch = onCall(async r => {
  const uid = need(r), ref = db.doc(`publicProfiles/${uid}`), s = await ref.get(); if (!s.exists) return { ok: false }
  const now = new Date(), y = new Date(now.getTime() - 864e5), d = s.data()!, today = dayKey(now)
  if (d.lastDay !== today) await ref.update({ lastDay: today, streak: nextStreak(d.lastDay || null, today, dayKey(y), d.streak || 0) })
  return { ok: true }
})
export const setAdmin = onCall(async r => { adminOnly(r); const { uid, admin } = r.data; await auth.setCustomUserClaims(uid, { admin: !!admin }); return { ok: true } })
export const deleteAccount = onCall(async r => {
  const uid = need(r)
  for (const col of ['progress', 'submissions', 'results']) { const q = await db.collection(col).where('uid', '==', uid).get(); await Promise.all(q.docs.map(d => d.ref.delete())) }
  const en = await db.collection('enrollments').where('uid', '==', uid).get(); await Promise.all(en.docs.map(async d => { await db.doc(`courses/${d.data().courseId}`).set({ studentCount: FieldValue.increment(-1) }, { merge: true }); await d.ref.delete() }))
  await Promise.all([db.doc(`users/${uid}`).delete(), db.doc(`publicProfiles/${uid}`).delete()]); await auth.deleteUser(uid); return { ok: true }
})
// ---------- الأكواد والاشتراك
export const redeemCode = onCall(async r => {
  const uid = need(r), { code, courseId } = r.data as { code: string; courseId: string }, n = normCode(code)
  if (!n || !courseId) return { ok: false, error: 'invalid' }
  const qs = await db.collection('codes').where('norm', '==', n).where('courseId', '==', courseId).limit(1).get()
  if (qs.empty) return { ok: false, error: 'invalid' }
  const ref = qs.docs[0].ref, eref = db.doc(`enrollments/${uid}_${courseId}`)
  return db.runTransaction(async tx => {
    const [ks, es] = await Promise.all([tx.get(ref), tx.get(eref)]); const k = ks.data()!
    if ((k.bannedUsers || []).includes(uid)) return { ok: false, error: 'banned' }
    if (es.exists && es.data()!.status === 'active') return { ok: false, error: 'already' }
    const e = codeError({ ...k, status: effStatus(k) } as any, Date.now()); if (e) return { ok: false, error: e }
    tx.update(ref, { uses: FieldValue.increment(1), usedBy: FieldValue.arrayUnion(uid) })
    tx.set(eref, { uid, courseId, status: 'active', codeId: ks.id, endsAt: k.endsAt || null, createdAt: Date.now() })
    tx.set(db.doc(`courses/${courseId}`), { studentCount: FieldValue.increment(1) }, { merge: true })
    return { ok: true }
  })
})
export const saveCode = onCall(async r => {
  adminOnly(r); const c = r.data as any, n = normCode(c.code); if (!n) return { ok: false, error: 'empty' }
  const id = String(c.id)
  const res = await db.runTransaction(async tx => {
    const nref = db.doc(`codeNorms/${n}`), ns = await tx.get(nref), old = await tx.get(db.doc(`codes/${id}`))
    if (ns.exists && ns.data()!.id !== id) return { ok: false, error: 'duplicate' }
    if (old.exists && old.data()!.norm !== n) tx.delete(db.doc(`codeNorms/${old.data()!.norm}`))
    tx.set(db.doc(`codes/${id}`), { ...c, norm: n, uses: old.exists ? old.data()!.uses : c.uses || 0, usedBy: old.exists ? old.data()!.usedBy : c.usedBy || [] }); tx.set(nref, { id }); return { ok: true }
  })
  if (res.ok) { await syncCode(id); await audit(r, 'حفظ كود ' + c.code) }
  return res
})
export const deleteCode = onCall(async r => {
  adminOnly(r); const id = String(r.data.id), s = await db.doc(`codes/${id}`).get(); if (!s.exists) return { ok: true }
  const en = await db.collection('enrollments').where('codeId', '==', id).get()
  for (const d of en.docs) { await db.doc(`courses/${d.data().courseId}`).set({ studentCount: FieldValue.increment(-1) }, { merge: true }); await d.ref.delete() }
  await db.doc(`codeNorms/${s.data()!.norm}`).delete(); await s.ref.delete(); return { ok: true }
})
// ---------- الدورات (المحتوى للمشتركين والإجابات للمشرف فقط)
export const saveCourse = onCall(async r => {
  adminOnly(r); const c = r.data.course as any; if (!c?.id) throw new HttpsError('invalid-argument', 'id')
  const answers: Record<string, any> = {}
  const quizzes = (c.quizzes || []).map((q: any) => ({ ...q, questions: (q.questions || []).map((x: any) => { const { answer, ...rest } = x; answers[x.id] = answer; return rest }) }))
  if (r.data.revoke) {
    const old = (await db.doc(`courses/${c.id}/content/main`).get()).data() as any
    const gone = (a: any[] = [], b: any[] = []) => a.filter(x => !b.some(y => y.id === x.id))
    for (const l of gone(old?.lessons, c.lessons)) { const q = await db.collection('progress').where('lessonId', '==', l.id).get(); for (const d of q.docs) { if (d.data().awarded) await addPoints(d.data().uid, -(l.points || 0)); await d.ref.delete() } }
    for (const z of gone(old?.quizzes, quizzes)) { const q = await db.collection('results').where('quizId', '==', z.id).get(); for (const d of q.docs) { await addPoints(d.data().uid, -(d.data().gained || 0)); await d.ref.delete() } }
    for (const a of gone(old?.assignments, c.assignments)) { const q = await db.collection('submissions').where('assignmentId', '==', a.id).get(); for (const d of q.docs) { if (d.data().awarded) await addPoints(d.data().uid, -(a.points || 0)); await d.ref.update({ awarded: false }) } }
  }
  const meta = { id: c.id, titleAr: c.titleAr || '', titleEn: c.titleEn || '', descAr: c.descAr || '', descEn: c.descEn || '', priceSAR: Number(c.priceSAR) || 0, image: c.image || null, lessonCount: (c.lessons || []).length, quizCount: quizzes.length, durationSec: (c.lessons || []).reduce((a: number, l: any) => a + (l.durationSec || 0), 0) }
  const batch = db.batch()
  batch.set(db.doc(`courses/${c.id}`), meta, { merge: true })
  batch.set(db.doc(`courses/${c.id}/content/main`), { lessons: c.lessons || [], files: c.files || [], assignments: c.assignments || [], finalQuizId: c.finalQuizId || null, quizzes })
  batch.set(db.doc(`courses/${c.id}/private/answers`), { answers }); await batch.commit(); await audit(r, 'حفظ دورة ' + (c.titleAr || c.id)); return { ok: true }
})
export const deleteCourse = onCall(async r => { adminOnly(r); const id = String(r.data.id); await db.recursiveDelete(db.doc(`courses/${id}`)); return { ok: true } })
const loadContent = async (courseId: string) => { const s = await db.doc(`courses/${courseId}/content/main`).get(); if (!s.exists) throw new HttpsError('not-found', 'course'); return s.data() as any }
export const completeLesson = onCall(async r => {
  const uid = need(r), { courseId, lessonId } = r.data; await enrolledOrAdmin(r, courseId)
  const lesson = (await loadContent(courseId)).lessons.find((l: any) => l.id === lessonId); if (!lesson) throw new HttpsError('not-found', 'lesson')
  const ref = db.doc(`progress/${uid}_${lessonId}`), s = await ref.get(), p = s.data() || {}
  if (lesson.type === 'video' && !isAdmin(r) && (p.pos || 0) < 0.8 * (lesson.durationSec || 0)) throw new HttpsError('failed-precondition', 'incomplete')
  if (p.awarded) { await ref.set({ done: true }, { merge: true }); return { gained: 0 } }
  await ref.set({ uid, courseId, lessonId, done: true, awarded: true, pos: p.pos || 0 }, { merge: true }); await addPoints(uid, lesson.points || 0); return { gained: lesson.points || 0 }
})
export const submitQuiz = onCall(async r => {
  const uid = need(r), { courseId, quizId, answers } = r.data; await enrolledOrAdmin(r, courseId)
  const content = await loadContent(courseId), quiz = content.quizzes.find((q: any) => q.id === quizId); if (!quiz) throw new HttpsError('not-found', 'quiz')
  const aref = db.doc(`attempts/${uid}_${quizId}`), at = ((await aref.get()).data()?.n as number) || 0
  if (quiz.maxAttempts && at >= quiz.maxAttempts && !isAdmin(r)) throw new HttpsError('failed-precondition', 'attempts')
  await aref.set({ uid, quizId, n: at + 1 })
  const key = (await db.doc(`courses/${courseId}/private/answers`).get()).data()?.answers || {}
  const g = grade(quiz.questions, answers || {}, key, quiz.passPercent || 60); let gained = 0
  if (g.passed) { const rr = db.doc(`results/${uid}_${quizId}`); if (!(await rr.get()).exists) { gained = g.total; await rr.set({ uid, courseId, quizId, percent: g.percent, gained, at: Date.now() }); await addPoints(uid, gained) } }
  const prof = (await db.doc(`publicProfiles/${uid}`).get()).data() || {}; let pending = 0
  for (const m of g.manual) { if (!m.text.trim()) continue; pending++; const id = db.collection('reviews').doc().id; await db.doc(`reviews/${id}`).set({ id, courseId, quizId, qid: m.q.id, uid, name: prof.name || '', qtext: (quiz.questions.find((x: any) => x.id === m.q.id)?.text || '').slice(0, 300), points: m.q.points, answer: m.text.slice(0, 4000), status: 'pending', createdAt: Date.now() }) }
  return { quizId, percent: g.percent, passed: g.passed, wrong: g.wrong, gained, pending }
})
export const reviewAnswer = onCall(async r => {
  adminOnly(r); const { id, score, note } = r.data, ref = db.doc(`reviews/${id}`), s = await ref.get(); if (!s.exists || s.data()!.status === 'done') return { ok: true }
  const it = s.data()!, sc = Math.min(Math.max(0, Number(score) || 0), it.points)
  await ref.update({ status: 'done', score: sc, note: String(note || '').slice(0, 300) }); await addPoints(it.uid, sc)
  const site = await siteDoc(), c = (await loadContent(it.courseId)), qn = c.quizzes.find((z: any) => z.id === it.quizId)?.title || ''
  await notify(it.uid, tpl(site, 'review', { quiz: qn }, 'صدرت نتيجة مراجعة إجابتك') + ` (${sc}/${it.points})`, 'review'); await audit(r, 'مراجعة إجابة ' + it.name); return { ok: true }
})
export const setEnrollment = onCall(async r => {
  adminOnly(r); const { uid, courseId, status, reason } = r.data, ref = db.doc(`enrollments/${uid}_${courseId}`)
  if (status === 'remove') await ref.delete(); else await ref.set({ status, reason: String(reason || '') }, { merge: true })
  const n = (await db.collection('enrollments').where('courseId', '==', courseId).where('status', '==', 'active').get()).size; await db.doc(`courses/${courseId}`).set({ studentCount: n }, { merge: true })
  await notify(uid, status === 'active' ? 'أُعيد تفعيل اشتراكك' : 'تغيّرت حالة اشتراكك: ' + status, 'sub'); await audit(r, `اشتراك ${uid}: ${status}`); return { ok: true }
})
export const warnUser = onCall(async r => {
  adminOnly(r); const { courseId, uid, text } = r.data; await db.doc(`warnings/${uid}_${courseId}`).set({ text: String(text).slice(0, 500), at: Date.now() })
  const site = await siteDoc(), c = (await db.doc(`courses/${courseId}`).get()).data(); await notify(uid, tpl(site, 'warning', { course: c?.titleAr || '' }, 'وصلك تحذير'), 'warning'); await audit(r, 'تحذير ' + uid); return { ok: true }
})
export const deleteUserMessages = onCall(async r => {
  adminOnly(r); const { courseId, uid } = r.data; const q = await db.collection(`chats/${courseId}/messages`).where('uid', '==', uid).get(); await Promise.all(q.docs.map(d => d.ref.update({ deleted: true }))); await audit(r, 'حذف رسائل ' + uid); return { ok: true }
})
export const setAdminByEmail = onCall(async r => { adminOnly(r); const u = await auth.getUserByEmail(String(r.data.email)); await auth.setCustomUserClaims(u.uid, { admin: !!r.data.admin }); await audit(r, 'صلاحية مشرف ' + r.data.email); return { ok: true } })
export const reviewSubmission = onCall(async r => {
  adminOnly(r); const { id, approve, note } = r.data, ref = db.doc(`submissions/${id}`)
  await db.runTransaction(async tx => {
    const s = await tx.get(ref); if (!s.exists || s.data()!.status !== 'pending') return; const sub = s.data()!
    tx.update(ref, { status: approve ? 'approved' : 'rejected', note: String(note || '').slice(0, 300), awarded: !!approve })
    if (approve) { const c = (await tx.get(db.doc(`courses/${sub.courseId}/content/main`))).data() as any; const a = (c?.assignments || []).find((x: any) => x.id === sub.assignmentId); if (a?.points) tx.set(db.doc(`publicProfiles/${sub.uid}`), { points: FieldValue.increment(a.points) }, { merge: true }) }
  }); return { ok: true }
})
export const issueCertificate = onCall(async r => {
  const uid = need(r), { courseId } = r.data; await enrolledOrAdmin(r, courseId)
  const content = await loadContent(courseId); if (!content.finalQuizId) return { ok: false, error: 'nofinal' }
  if (!(await db.doc(`results/${uid}_${content.finalQuizId}`).get()).exists) return { ok: false, error: 'notpassed' }
  const ref = db.doc(`certificates/${uid}_${courseId}`), ex = await ref.get(); if (ex.exists) return { ok: true, cert: ex.data() }
  const [u, c] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc(`courses/${courseId}`).get()])
  const no = 'ANA-' + Math.random().toString(36).slice(2, 8).toUpperCase() + Date.now().toString(36).slice(-3).toUpperCase()
  const cert = { no, uid, name: u.data()?.name || '', courseId, courseTitle: c.data()?.titleAr || '', at: Date.now() }
  await ref.set(cert); await db.doc(`certByNo/${no}`).set({ no, name: cert.name, courseTitle: cert.courseTitle, at: cert.at }); return { ok: true, cert }
})
export const courseLeaders = onCall(async r => {
  const { courseId, n = 3 } = r.data; need(r); const en = await db.collection('enrollments').where('courseId', '==', courseId).where('status', '==', 'active').get()
  const ids = en.docs.map(d => d.data().uid); const out: any[] = []
  for (let i = 0; i < ids.length; i += 30) { const q = await db.collection('publicProfiles').where('uid', 'in', ids.slice(i, i + 30)).get(); out.push(...q.docs.map(d => d.data())) }
  return out.sort((a, b) => b.points - a.points).slice(0, Math.min(n, 100))
})
// ---------- الدردشة
export const sendMessage = onCall(async r => {
  const uid = need(r), { courseId, text, images, files, replyTo, announcement } = r.data; await enrolledOrAdmin(r, courseId); const admin = isAdmin(r)
  const body = String(text || '').slice(0, 4000), imgs: string[] = (images || []).slice(0, 10); const fls: any[] = (files || []).slice(0, 5)
  if (!body.trim() && !imgs.length && !fls.length) throw new HttpsError('invalid-argument', 'empty')
  if (imgs.some(u => !okImage(u)) || fls.some((f: any) => !okImage(String(f.url)))) throw new HttpsError('invalid-argument', 'image host')
  const site = await siteDoc(), sref = db.doc(`chatState/${courseId}`), prof = (await db.doc(`publicProfiles/${uid}`).get()).data() || {}
  if (!admin) {
    if (bannedHit(body, site.bannedWords || [])) throw new HttpsError('failed-precondition', 'banned')
    const recent = await db.collection(`chats/${courseId}/messages`).where('uid', '==', uid).where('createdAt', '>', Date.now() - 30000).get()
    if (body && recent.docs.some(d => d.data().text === body)) throw new HttpsError('failed-precondition', 'dup')
    if (recent.docs.filter(d => d.data().createdAt > Date.now() - 10000).length >= 5) throw new HttpsError('failed-precondition', 'rate')
  }
  const mref = db.collection(`chats/${courseId}/messages`).doc()
  await db.runTransaction(async tx => {
    const st = (await tx.get(sref)).data() || { restrictions: {} }, now = Date.now()
    if (!admin) {
      if (lockedNow(st.locked, now)) throw new HttpsError('failed-precondition', 'locked')
      const rs = st.restrictions?.[uid]; if (rs?.muted && rs.muted.until > now) throw new HttpsError('failed-precondition', 'muted')
      if (rs?.slowSec) { if (rs.lastSent && now - rs.lastSent < rs.slowSec * 1000) throw new HttpsError('failed-precondition', 'slow'); tx.set(sref, { restrictions: { [uid]: { lastSent: now } } }, { merge: true }) }
    }
    tx.set(mref, { courseId, uid, name: prof.name || '', photo: prof.photo || '', admin, text: body, images: imgs, files: fls, replyTo: replyTo ? { id: String(replyTo.id), name: String(replyTo.name).slice(0, 40), text: String(replyTo.text).slice(0, 80) } : null, announcement: admin && !!announcement, createdAt: now, status: 'sent' })
  })
  if (replyTo?.id) { const o = (await db.doc(`chats/${courseId}/messages/${replyTo.id}`).get()).data(); if (o && o.uid !== uid) await notify(o.uid, tpl(site, 'reply', { name: prof.name || '' }, 'ردّ على رسالتك'), 'reply') }
  for (const t of (body.match(/@(\S+)/g) || []).slice(0, 5)) { const q = await db.collection('publicProfiles').where('name', '==', t.slice(1)).limit(1).get(); if (!q.empty && q.docs[0].id !== uid) await notify(q.docs[0].id, tpl(site, 'mention', { name: prof.name || '' }, 'ذكرك في الدردشة'), 'mention') }
  if (admin && announcement) { const en = await db.collection('enrollments').where('courseId', '==', courseId).where('status', '==', 'active').get(); await Promise.all(en.docs.filter(d => d.data().uid !== uid).slice(0, 500).map(d => notify(d.data().uid, '📢 ' + body.slice(0, 80), 'announce'))) }
  return { id: mref.id }
})
export const patchMessage = onCall(async r => {
  const uid = need(r), { courseId, id, kind, text, emoji } = r.data; await enrolledOrAdmin(r, courseId); const ref = db.doc(`chats/${courseId}/messages/${id}`), s = await ref.get(); if (!s.exists) throw new HttpsError('not-found', 'msg'); const m = s.data()!
  if (kind === 'edit') { if (!canEdit(m.uid, uid, m.createdAt, Date.now()) || m.deleted) throw new HttpsError('permission-denied', 'edit'); await ref.update({ text: String(text).slice(0, 4000), editedAt: Date.now() }) }
  else if (kind === 'delete') { if (m.uid !== uid && !isAdmin(r)) throw new HttpsError('permission-denied', 'delete'); await ref.update({ deleted: true }) }
  else if (kind === 'pin') { if (!isAdmin(r)) throw new HttpsError('permission-denied', 'pin'); await ref.update({ pinned: !m.pinned }) }
  else if (kind === 'react') { const e = String(emoji).slice(0, 8), a: string[] = m.reactions?.[e] || []; await ref.update({ [`reactions.${e}`]: a.includes(uid) ? FieldValue.arrayRemove(uid) : FieldValue.arrayUnion(uid) }) }
  return { ok: true }
})
export const clearChat = onCall(async r => { adminOnly(r); await db.recursiveDelete(db.collection(`chats/${r.data.courseId}/messages`)); return { ok: true } })
// حذف رسائل الدردشة الأقدم من أسبوع يومياً
export const cleanupChats = onSchedule({ schedule: 'every day 03:00', timeZone: 'Asia/Riyadh' }, async () => {
  const cutoff = Date.now() - WEEK
  for (;;) { const q = await db.collectionGroup('messages').where('createdAt', '<', cutoff).limit(400).get(); if (q.empty) break; const b = db.batch(); q.docs.forEach(d => b.delete(d.ref)); await b.commit() }
})
