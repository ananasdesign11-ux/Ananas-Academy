// محوّل Firebase الآمن: القراءة المباشرة من Firestore حسب القواعد، وكل ما يمسّ النقاط والاشتراكات والإجابات والرسائل عبر Cloud Functions.
import { initializeApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, signOut as fbOut } from 'firebase/auth'
import { getFirestore, doc, getDoc, setDoc, getDocs, collection, query, orderBy, limit, where, onSnapshot, deleteDoc, updateDoc, endBefore, limitToLast } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { Certificate, Code, Course, DB, Enrollment, Msg, Notif, Progress, Report, ReviewItem, Site, Submission, User, Warning, AuditEntry, defaultSite, setLevels } from './types'
import { cfg } from '../config'
import { setBackendDown } from './status'
let _app: any, _auth: any, _fs: any, _fn: any, adminFlag = false
const getApp = () => (_app ||= initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, storageBucket: cfg.storageBucket, messagingSenderId: cfg.messagingSenderId, appId: cfg.appId }))
const A = () => (_auth ||= getAuth(getApp())), F = () => (_fs ||= getFirestore(getApp())), FN = () => (_fn ||= getFunctions(getApp(), cfg.region))
const call = async (name: string, data: any = {}) => { try { return (await httpsCallable(FN(), name)(data)).data as any } catch (e: any) { throw new Error(String(e.message || e.code || 'error').replace(/^.*?:\s*/, '')) } }
const me = () => A().currentUser!.uid
const strip = <T,>(o: T): T => JSON.parse(JSON.stringify(o))
const toUser = (p: any): User => ({ uid: p.uid, name: p.name || '', photo: p.photo || '', points: p.points || 0, streak: p.streak || 0, email: '', role: 'student', publicProfile: p.publicProfile !== false, complete: true, createdAt: p.createdAt || 0 })
const toCourse = (m: any, c?: any, a?: any): Course => ({ ...m, lessons: c?.lessons || [], files: c?.files || [], assignments: c?.assignments || [], finalQuizId: c?.finalQuizId || undefined, quizzes: (c?.quizzes || []).map((q: any) => ({ ...q, questions: (q.questions || []).map((x: any) => ({ ...x, answer: a?.[x.id] })) })) })
export const firebaseDB: DB = {
  mode: 'firebase',
  onAuth(cb) {
    let uP = () => {}, uU = () => {}
    const off = onAuthStateChanged(A(), async fu => {
      uP(); uU(); if (!fu) { adminFlag = false; return cb(null) }
      try { await call('ensureUser'); setBackendDown(false) } catch { setBackendDown(true) }
      call('touch').catch(() => {})
      const tok = await fu.getIdTokenResult(); adminFlag = !!tok.claims.admin
      let pub: any, priv: any
      const emit = () => { if (!pub || !priv) return; cb({ uid: fu.uid, email: fu.email || '', name: pub.name || priv.name || '', photo: pub.photo || priv.photo || '', phone: priv.phone || '', gender: priv.gender || undefined, role: adminFlag ? 'admin' : 'student', points: pub.points || 0, streak: pub.streak || 0, publicProfile: pub.publicProfile !== false, complete: !!priv.complete, createdAt: priv.createdAt || 0 }) }
      uP = onSnapshot(doc(F(), 'publicProfiles', fu.uid), s => { pub = s.data() || {}; emit() })
      uU = onSnapshot(doc(F(), 'users', fu.uid), s => { priv = s.data() || {}; emit() })
    })
    return () => { off(); uP(); uU() }
  },
  async signUp(e, p) { await createUserWithEmailAndPassword(A(), e, p) },
  async signIn(e, p) { await signInWithEmailAndPassword(A(), e, p) },
  async signInGoogle() { await signInWithPopup(A(), new GoogleAuthProvider()) },
  resetPassword: e => sendPasswordResetEmail(A(), e),
  signOut: () => fbOut(A()),
  async saveProfile(p) {
    const priv: any = {}, pub: any = {}
    for (const k of ['name', 'phone', 'gender', 'photo', 'complete', 'publicProfile']) if (k in p) priv[k] = (p as any)[k]
    for (const k of ['name', 'photo', 'publicProfile']) if (k in p) pub[k] = (p as any)[k]
    await Promise.all([Object.keys(priv).length && updateDoc(doc(F(), 'users', me()), strip(priv)), Object.keys(pub).length && updateDoc(doc(F(), 'publicProfiles', me()), strip(pub))])
  },
  async listCourses() { return (await getDocs(collection(F(), 'courses'))).docs.map(d => toCourse(d.data())) },
  async getCourse(id) {
    const m = await getDoc(doc(F(), 'courses', id)); if (!m.exists()) return null
    const c = await getDoc(doc(F(), 'courses', id, 'content', 'main')).then(s => s.data()).catch(() => undefined)
    const a = adminFlag ? await getDoc(doc(F(), 'courses', id, 'private', 'answers')).then(s => s.data()?.answers).catch(() => undefined) : undefined
    return toCourse(m.data(), c, a)
  },
  async saveCourse(c, opts) { await call('saveCourse', { course: strip(c), revoke: !!opts?.revoke }) },
  async deleteCourse(id) { await call('deleteCourse', { id }) },
  async myEnrollments() { return (await getDocs(query(collection(F(), 'enrollments'), where('uid', '==', me())))).docs.map(d => d.data() as Enrollment) },
  async courseCount(id) { return (await getDoc(doc(F(), 'courses', id))).data()?.studentCount || 0 },
  async redeemCode(code, courseId) { try { return await call('redeemCode', { code, courseId }) } catch { return { ok: false, error: 'invalid' } } },
  async getProgress(courseId) { return (await getDocs(query(collection(F(), 'progress'), where('uid', '==', me()), where('courseId', '==', courseId)))).docs.map(d => { const x = d.data(); return { lessonId: x.lessonId, pos: x.pos || 0, done: !!x.done } as Progress }) },
  async saveProgress(courseId, p) { await setDoc(doc(F(), 'progress', me() + '_' + p.lessonId), { uid: me(), courseId, lessonId: p.lessonId, pos: Math.floor(p.pos), updatedAt: Date.now() }, { merge: true }) },
  async completeLesson(courseId, lessonId) { try { return await call('completeLesson', { courseId, lessonId }) } catch { return { gained: 0 } } },
  async submitQuiz(courseId, quizId, answers) { return call('submitQuiz', { courseId, quizId, answers: strip(answers) }) },
  async leaders(courseId, n = 3) {
    if (courseId) return ((await call('courseLeaders', { courseId, n })) as any[]).map(toUser)
    return (await getDocs(query(collection(F(), 'publicProfiles'), orderBy('points', 'desc'), limit(n)))).docs.map(d => toUser(d.data())).filter(u => u.points > 0 || n > 0)
  },
  subscribeMessages(cid, cb) { return onSnapshot(query(collection(F(), 'chats', cid, 'messages'), orderBy('createdAt'), limitToLast(50)), s => cb(s.docs.map(d => ({ ...(d.data() as Msg), id: d.id })))) },
  async loadOlder(cid, before) { return (await getDocs(query(collection(F(), 'chats', cid, 'messages'), orderBy('createdAt'), endBefore(before), limitToLast(30)))).docs.map(d => ({ ...(d.data() as Msg), id: d.id })) },
  async sendMessage(cid, m) { await call('sendMessage', { courseId: cid, text: m.text, images: m.images || [], files: m.files || [], replyTo: m.replyTo || null, announcement: !!m.announcement }) },
  async patchMessage(cid, id, p) { const kind = p.deleted ? 'delete' : 'pinned' in p ? 'pin' : p.editedAt ? 'edit' : ''; if (kind) await call('patchMessage', { courseId: cid, id, kind, text: p.text }) },
  async reactMessage(cid, id, emoji) { await call('patchMessage', { courseId: cid, id, kind: 'react', emoji }) },
  subscribeChatState(cid, cb) { return onSnapshot(doc(F(), 'chatState', cid), s => cb((s.data() as any) || { locked: null, restrictions: {} }), () => cb({ locked: null, restrictions: {} })) },
  async saveChatState(cid, s) { await setDoc(doc(F(), 'chatState', cid), strip(s)) },
  async clearChat(cid) { await call('clearChat', { courseId: cid }) },
  async listCodes() { return (await getDocs(collection(F(), 'codes'))).docs.map(d => d.data() as Code) },
  async saveCode(c) { return call('saveCode', strip(c)) },
  async deleteCode(id) { await call('deleteCode', { id }) },
  async listUsers() {
    const pubs = (await getDocs(collection(F(), 'publicProfiles'))).docs.map(d => toUser(d.data()))
    if (!adminFlag) return pubs
    const priv = new Map((await getDocs(collection(F(), 'users'))).docs.map(d => [d.id, d.data()])); return pubs.map(u => ({ ...u, email: priv.get(u.uid)?.email || '', phone: priv.get(u.uid)?.phone || '', gender: priv.get(u.uid)?.gender || undefined, complete: !!priv.get(u.uid)?.complete }))
  },
  async listSubmissions(courseId, mine) {
    const c = collection(F(), 'submissions'); const q = mine ? query(c, where('courseId', '==', courseId), where('uid', '==', me())) : adminFlag ? query(c, where('courseId', '==', courseId)) : query(c, where('courseId', '==', courseId), where('status', '==', 'approved'), where('public', '==', true))
    return (await getDocs(q)).docs.map(d => d.data() as Submission).sort((a, b) => b.createdAt - a.createdAt)
  },
  async saveSubmission(s) { await setDoc(doc(F(), 'submissions', s.id), strip(s)) },
  async deleteSubmission(id) { await deleteDoc(doc(F(), 'submissions', id)) },
  async reviewSubmission(id, approve, note) { await call('reviewSubmission', { id, approve, note }) },
  async issueCertificate(courseId) { return call('issueCertificate', { courseId }) },
  async getCertificate(no) { const s = await getDoc(doc(F(), 'certByNo', no.trim().toUpperCase())); return s.exists() ? ({ ...(s.data() as any), uid: '', courseId: '' } as Certificate) : null },
  async myCertificates() { return (await getDocs(query(collection(F(), 'certificates'), where('uid', '==', me())))).docs.map(d => d.data() as Certificate) },
  async getSite() { const d = (await getDoc(doc(F(), 'site', 'main'))).data() as Partial<Site> | undefined; const x = { ...defaultSite(), ...(d || {}) }; setLevels(x.levels); return x },
  subscribeNotifications(cb) { return onSnapshot(query(collection(F(), 'users', me(), 'notifications'), orderBy('at', 'desc'), limit(60)), s => cb(s.docs.map(d => ({ ...(d.data() as Notif), id: d.id })))) },
  async markNotificationsRead() { const s = await getDocs(query(collection(F(), 'users', me(), 'notifications'), where('read', '==', false))); await Promise.all(s.docs.map(d => updateDoc(d.ref, { read: true }))) },
  async listEnrollments() { const [e, u] = await Promise.all([getDocs(collection(F(), 'enrollments')), this.listUsers()]); const m = new Map<string, User>(u.map(x => [x.uid, x] as [string, User])); return e.docs.map(d => ({ ...(d.data() as Enrollment), user: m.get(d.data().uid) })) },
  async setEnrollment(uid, courseId, status, reason) { await call('setEnrollment', { uid, courseId, status, reason: reason || '' }) },
  async myResults() { return (await getDocs(query(collection(F(), 'results'), where('uid', '==', me())))).docs.map(d => ({ quizId: d.data().quizId, percent: d.data().percent })) },
  async listReviews() { return (await getDocs(query(collection(F(), 'reviews'), where('status', '==', 'pending')))).docs.map(d => d.data() as ReviewItem) },
  async reviewAnswer(id, score, note) { await call('reviewAnswer', { id, score, note }) },
  async reportMessage(courseId, m) { const id = Math.random().toString(36).slice(2, 10); const me2 = (await getDoc(doc(F(), 'publicProfiles', me()))).data() as any; await setDoc(doc(F(), 'reports', id), { id, courseId, msgId: m.id, msgText: m.text.slice(0, 200), msgName: m.name, msgUid: m.uid, reporterName: me2?.name || '', reporterUid: me(), at: Date.now(), status: 'open' }) },
  async listReports() { return (await getDocs(query(collection(F(), 'reports'), where('status', '==', 'open')))).docs.map(d => d.data() as Report) },
  async resolveReport(id) { await updateDoc(doc(F(), 'reports', id), { status: 'done' }) },
  async warnUser(courseId, uid, text) { await call('warnUser', { courseId, uid, text }) },
  async getWarning(courseId) { const s = await getDoc(doc(F(), 'warnings', me() + '_' + courseId)); return s.exists() ? (s.data() as Warning) : null },
  async dismissWarning(courseId) { await deleteDoc(doc(F(), 'warnings', me() + '_' + courseId)) },
  async deleteUserMessages(courseId, uid) { await call('deleteUserMessages', { courseId, uid }) },
  async categorizeSubmission(id, category) { await updateDoc(doc(F(), 'submissions', id), { category }) },
  async listAudit() { return (await getDocs(query(collection(F(), 'audit'), orderBy('at', 'desc'), limit(100)))).docs.map(d => ({ ...(d.data() as AuditEntry), id: d.id })) },
  async setAdminByEmail(email, admin) { await call('setAdminByEmail', { email, admin }) },
  async saveSite(s) { await setDoc(doc(F(), 'site', 'main'), strip(s)) },
}
