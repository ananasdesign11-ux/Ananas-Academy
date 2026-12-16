import { Course, Certificate, Submission, DB, Msg, Site, User, Code, Enrollment, Progress, ChatState, QuizResult, Notif, ReviewItem, Report, Warning, AuditEntry, normCode, WEEK, defaultSite, setLevels } from './types'
import { gradeQuiz } from './grade'
const KEY = 'ananas-demo-v2'
const now = () => Date.now()
const uid = () => Math.random().toString(36).slice(2, 10)
const VID = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
const q = (type: any, text: string, answer: any, options?: string[], points = 5) => ({ id: uid(), type, text, answer, options, points })
function seed() {
  const mk = (id: string, ar: string, en: string, price: number, lessons: string[]): Course => ({
    id, titleAr: ar, titleEn: en, descAr: 'مسار عملي يبدأ من الأساسيات وينتهي بمشروع تطبيقي تراجعه مع المدرّب.', descEn: 'A hands-on path from fundamentals to a reviewed final project.', priceSAR: price,
    lessons: lessons.map((t, i) => ({ id: id + '-l' + (i + 1), title: t, type: 'video' as const, url: VID, durationSec: 29, points: 10 })),
    quizzes: [{ id: id + '-q1', lessonId: id + '-l1', title: 'اختبار الحصة الأولى', passPercent: 60, questions: [
      q('mcq', 'ما اللون الأساسي لهوية أناناس؟', 1, ['أحمر', 'كحلي', 'أخضر', 'أصفر']), q('tf', 'التباين العالي يحسّن قابلية القراءة.', true), q('multi', 'اختر الألوان الأساسية في الهوية:', [0, 1], ['الكحلي', 'الأبيض', 'الأحمر', 'الذهبي']), q('fill', 'اكتب اسم الثمرة التي يرمز لها الشعار بالعربية:', 'أناناس'), q('order', 'رتّب خطوات التصميم:', null, ['فهم المطلوب', 'رسم المسودة', 'التنفيذ', 'التسليم']), q('short', 'اشرح بجملة فكرة التباين في التصميم.', '')] }],
    assignments: [{ id: id + '-a1', title: 'مهمة تطبيقية', desc: 'صمّم عملك وارفع صوره (حتى 10 صور).', points: 30, lessonId: id + '-l1' }], finalQuizId: id + '-q1',
    files: [{ id: id + '-f1', name: 'دليل الدورة.pdf', url: '#', size: 1_200_000 }],
  })
  const courses = [mk('c1', 'أساسيات تصميم الهوية البصرية', 'Visual Identity Basics', 300, ['مقدمة في الهوية', 'الشعار والألوان', 'الخطوط والنظام', 'تسليم المشروع']), mk('c2', 'تصميم واجهات المستخدم UI', 'UI Design', 450, ['مبادئ الواجهات', 'الشبكات والمسافات', 'المكوّنات']), mk('c3', 'التصميم على وسائل التواصل', 'Social Media Design', 250, ['قوالب المحتوى', 'الحركة البسيطة'])]
  const mkU = (id: string, name: string, email: string, g: 'm' | 'f', pts: number, st: number, role: any = 'student'): User => ({ uid: id, name, email, phone: '05000000' + id.slice(-2), gender: g, role, points: pts, streak: st, publicProfile: true, complete: true, createdAt: now() })
  const admin = mkU('admin1', 'مشرف أناناس', 'admin@ananas.demo', 'm', 0, 0, 'admin'), s1 = mkU('stu1', 'سارة', 'sara@ananas.demo', 'f', 340, 5), s2 = mkU('stu2', 'خالد', 'khaled@ananas.demo', 'm', 520, 9), s3 = mkU('stu3', 'ليان', 'layan@ananas.demo', 'f', 150, 2)
  const codes: Code[] = [{ id: 'k1', code: 'ANANAS-2026', norm: normCode('ANANAS-2026'), courseId: 'c1', startsAt: null, endsAt: null, maxUses: 50, uses: 3, status: 'active', usedBy: ['stu1', 'stu2', 'stu3'] }, { id: 'k2', code: 'UI-START', norm: normCode('UI-START'), courseId: 'c2', startsAt: null, endsAt: null, maxUses: 1, uses: 0, status: 'active', usedBy: [] }]
  const t = now(); const m = (id: string, u: User, text: string, min: number): Msg => ({ id, courseId: 'c1', uid: u.uid, name: u.name, admin: u.role === 'admin', text, createdAt: t - min * 60000, status: 'sent' })
  return { users: { admin1: admin, stu1: s1, stu2: s2, stu3: s3 } as Record<string, User>, creds: { 'admin@ananas.demo': { pw: 'admin123', uid: 'admin1' }, 'sara@ananas.demo': { pw: '123456', uid: 'stu1' } } as Record<string, any>, session: null as string | null, courses, codes,
    enroll: ['stu1', 'stu2', 'stu3'].map(u => ({ uid: u, courseId: 'c1', status: 'active', codeId: 'k1', endsAt: null })) as Enrollment[], progress: {} as Record<string, any>, results: {} as Record<string, { percent: number; gained: number }>, done: {} as Record<string, boolean>, attempts: {} as Record<string, number>,
    msgs: { c1: [m('m1', admin, 'أهلاً بكم في دردشة الدورة 👋 اسألوا هنا أي سؤال.', 600), m('m2', s1, 'شكراً أستاذ، هل الواجب الأول متاح؟', 590), m('m3', s2, 'أنا بدأت الحصة الثانية، رائعة!', 40)] } as Record<string, Msg[]>, chat: {} as Record<string, ChatState>, subs: [] as Submission[], certs: [] as Certificate[],
    notifs: {} as Record<string, Notif[]>, reviews: [] as ReviewItem[], reports: [] as Report[], warns: {} as Record<string, Warning>, audit: [] as AuditEntry[], site: defaultSite() as Site }
}
let S: ReturnType<typeof seed> = (() => { try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (r) return r } catch {} return seed() })()
S.site = { ...defaultSite(), ...S.site }; setLevels(S.site.levels)
const save = () => localStorage.setItem(KEY, JSON.stringify(S))
const L = new Map<string, Set<() => void>>()
const on = (k: string, f: () => void) => { if (!L.has(k)) L.set(k, new Set()); L.get(k)!.add(f); return () => { L.get(k)!.delete(f) } }
const emit = (k: string) => { save(); L.get(k)?.forEach(f => f()) }
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { S = JSON.parse(e.newValue); L.forEach((set, k) => { if (k === 'auth' || k.startsWith('chat:') || k.startsWith('state:') || k === 'notif') set.forEach(f => f()) }) } })
const me = () => (S.session ? S.users[S.session] : null)
const wait = (ms = 60) => new Promise(r => setTimeout(r, ms))
const log = (text: string) => { S.audit.unshift({ id: uid(), at: now(), by: me()?.name || '', text }); S.audit = S.audit.slice(0, 200) }
const push = (u: string, text: string, kind = '', link = '') => { (S.notifs[u] ||= []).unshift({ id: uid(), text, at: now(), read: false, kind, link }); S.notifs[u] = S.notifs[u].slice(0, 60); emit('notif') }
const tpl = (k: string, v: Record<string, string>) => (S.site.templates[k] || k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '')
const codeEff = (k: Code): Code['status'] => (k.status === 'paused' && k.pausedUntil && now() > k.pausedUntil ? 'active' : k.status)
const enrEff = (e: Enrollment): Enrollment => (e.status === 'active' && e.endsAt && now() > e.endsAt ? { ...e, status: 'expired' } : e)
const purge = (cid: string) => { const a = S.msgs[cid]; if (a) S.msgs[cid] = a.filter(m => now() - m.createdAt < WEEK) }
const lockedNow = (st?: ChatState) => !!st?.locked && now() >= (st.locked.from || 0) && (!st.locked.until || now() < st.locked.until)
function syncCode(k: Code) {
  const eff = codeEff(k), ended = !!k.endsAt && now() > k.endsAt
  S.enroll.forEach(e => { if (e.codeId !== k.id) return; if (k.bannedUsers?.includes(e.uid)) e.status = 'banned'; else if (e.status === 'banned') return; else if (ended) e.status = 'expired'; else if (eff !== 'active') e.status = 'paused'; else e.status = 'active'; e.endsAt = k.endsAt })
}
export const demo: DB = {
  mode: 'demo',
  onAuth(cb) { const f = () => cb(me()); setTimeout(f, 0); return on('auth', f) },
  async signUp(email, pw) { await wait(); email = email.trim().toLowerCase(); if (S.creds[email]) throw new Error('exists'); const u = uid(); S.creds[email] = { pw, uid: u }; S.users[u] = { uid: u, name: '', email, role: 'student', points: 0, streak: 0, publicProfile: true, complete: false, createdAt: now() }; S.session = u; emit('auth') },
  async signIn(email, pw) { await wait(); const c = S.creds[email.trim().toLowerCase()]; if (!c || c.pw !== pw) throw new Error('bad'); S.session = c.uid; emit('auth') },
  async signInGoogle() { await wait(); const email = 'google.user@ananas.demo'; if (!S.creds[email]) { const u = uid(); S.creds[email] = { pw: '', uid: u }; S.users[u] = { uid: u, name: '', email, role: 'student', points: 0, streak: 0, publicProfile: true, complete: false, createdAt: now() } } S.session = S.creds[email].uid; emit('auth') },
  async resetPassword() { await wait() },
  async signOut() { S.session = null; emit('auth') },
  async saveProfile(p) { const u = me(); if (!u) return; Object.assign(u, p); emit('auth') },
  async listCourses() { return S.courses },
  async getCourse(id) { return S.courses.find(c => c.id === id) || null },
  async saveCourse(c, opts) {
    const old = S.courses.find(x => x.id === c.id)
    if (old && opts?.revoke) {
      const gone = <T extends { id: string }>(a: T[] = [], b: T[] = []) => a.filter(x => !b.some(y => y.id === x.id))
      gone(old.lessons, c.lessons).forEach(l => Object.keys(S.done).forEach(k => { if (k.endsWith(':' + l.id)) { const u = S.users[k.split(':')[0]]; if (u) u.points = Math.max(0, u.points - l.points); delete S.done[k] } }))
      gone(old.quizzes, c.quizzes).forEach(z => Object.keys(S.results).forEach(k => { if (k.endsWith(':' + z.id)) { const u = S.users[k.split(':')[0]]; if (u) u.points = Math.max(0, u.points - S.results[k].gained); delete S.results[k] } }))
      gone(old.assignments, c.assignments).forEach(a => S.subs.forEach(s => { if (s.assignmentId === a.id && s.awarded && S.users[s.uid]) { S.users[s.uid].points = Math.max(0, S.users[s.uid].points - a.points); s.awarded = false } }))
    }
    const i = S.courses.findIndex(x => x.id === c.id); if (i < 0) S.courses.push(c); else S.courses[i] = c; log('حفظ دورة: ' + c.titleAr); emit('courses'); emit('auth')
  },
  async deleteCourse(id) { S.courses = S.courses.filter(c => c.id !== id); S.enroll = S.enroll.filter(e => e.courseId !== id); log('حذف دورة ' + id); emit('courses') },
  async myEnrollments() { const u = me(); return u ? S.enroll.filter(e => e.uid === u.uid).map(enrEff) : [] },
  async courseCount(id) { return S.enroll.filter(e => e.courseId === id && enrEff(e).status === 'active').length },
  async redeemCode(raw, courseId) {
    await wait(); const u = me(); if (!u) return { ok: false, error: 'login' }
    const n = normCode(raw), k = S.codes.find(c => c.norm === n && c.courseId === courseId); if (!k) return { ok: false, error: 'invalid' }
    const st = codeEff(k)
    if (k.bannedUsers?.includes(u.uid)) return { ok: false, error: 'banned' }
    if (st === 'disabled' || st === 'archived') return { ok: false, error: 'disabled' }
    if (st === 'paused') return { ok: false, error: 'paused' }
    if (k.startsAt && now() < k.startsAt) return { ok: false, error: 'notyet' }
    if (k.endsAt && now() > k.endsAt) return { ok: false, error: 'expired' }
    if (k.uses >= k.maxUses) return { ok: false, error: 'used' }
    if (S.enroll.some(e => e.uid === u.uid && e.courseId === courseId && e.status === 'active')) return { ok: false, error: 'already' }
    S.enroll = S.enroll.filter(e => !(e.uid === u.uid && e.courseId === courseId)); k.uses++; k.usedBy.push(u.uid); S.enroll.push({ uid: u.uid, courseId, status: 'active', codeId: k.id, endsAt: k.endsAt }); emit('enroll'); return { ok: true }
  },
  async getProgress(courseId) { const u = me(); if (!u) return []; return Object.entries(S.progress).filter(([k, v]: any) => k.startsWith(u.uid + ':') && v.courseId === courseId).map(([, v]: any) => v) },
  async saveProgress(courseId, p) { const u = me(); if (!u) return; const k = u.uid + ':' + p.lessonId; S.progress[k] = { ...(S.progress[k] || {}), ...p, courseId, done: p.done || S.progress[k]?.done }; emit('progress') },
  async completeLesson(courseId, lessonId) {
    const u = me(); if (!u) return { gained: 0 }; const k = u.uid + ':' + lessonId; const l = S.courses.find(x => x.id === courseId)?.lessons.find(x => x.id === lessonId)
    S.progress[k] = { ...(S.progress[k] || { pos: 0 }), lessonId, courseId, done: true }; let gained = 0
    if (!S.done[k] && l) { S.done[k] = true; gained = l.points; u.points += gained }
    emit('auth'); emit('progress'); return { gained }
  },
  async submitQuiz(courseId, quizId, ans) {
    const u = me()!; const c = S.courses.find(x => x.id === courseId)!; const qz = c.quizzes.find(x => x.id === quizId)!; const k = u.uid + ':' + quizId
    if (qz.maxAttempts && (S.attempts[k] || 0) >= qz.maxAttempts && u.role !== 'admin') throw new Error('attempts')
    S.attempts[k] = (S.attempts[k] || 0) + 1
    const g = gradeQuiz(qz.questions, ans, x => x.answer); const passed = g.percent >= qz.passPercent; let gained = 0
    if (passed && !S.results[k]) { gained = g.tot; S.results[k] = { percent: g.percent, gained }; u.points += gained }
    g.manual.filter(m => m.text.trim()).forEach(m => S.reviews.push({ id: uid(), courseId, quizId, qid: m.q.id, uid: u.uid, name: u.name, qtext: m.q.text, points: m.q.points, answer: m.text, status: 'pending', createdAt: now() }))
    emit('auth'); emit('reviews'); return { quizId, percent: g.percent, passed, wrong: g.wrong, gained, pending: g.manual.filter(m => m.text.trim()).length }
  },
  async leaders(courseId, n = 3) { const ids = courseId ? new Set(S.enroll.filter(e => e.courseId === courseId && enrEff(e).status === 'active').map(e => e.uid)) : null; return Object.values(S.users).filter(u => u.role === 'student' && (!ids || ids.has(u.uid))).sort((a, b) => b.points - a.points).slice(0, n) },
  subscribeMessages(cid, cb) { const f = () => { purge(cid); cb([...(S.msgs[cid] || [])].sort((a, b) => a.createdAt - b.createdAt).slice(-50)) }; setTimeout(f, 30); return on('chat:' + cid, f) },
  async loadOlder(cid, before) { return (S.msgs[cid] || []).filter(m => m.createdAt < before).sort((a, b) => a.createdAt - b.createdAt).slice(-30) },
  async sendMessage(cid, m) {
    const st = S.chat[cid]; const u = me()!; const list = (S.msgs[cid] ||= [])
    if (u.role !== 'admin') {
      if (lockedNow(st)) throw new Error('locked'); const r = st?.restrictions?.[u.uid]; if (r?.muted && r.muted.until > now()) throw new Error('muted')
      if (r?.slowSec && r.lastSent && now() - r.lastSent < r.slowSec * 1000) throw new Error('slow')
      const txt = (m.text || '').toLowerCase(); if (S.site.bannedWords.some(w => w.trim() && txt.includes(w.trim().toLowerCase()))) throw new Error('banned')
      if (m.text && list.some(x => x.uid === u.uid && x.text === m.text && now() - x.createdAt < 30000)) throw new Error('dup')
      if (list.filter(x => x.uid === u.uid && now() - x.createdAt < 10000).length >= 5) throw new Error('rate')
      if (r?.slowSec) { st.restrictions[u.uid].lastSent = now() }
    }
    await wait(120); const id = uid(); list.push({ ...m, id, createdAt: now(), status: 'sent' })
    if (m.replyTo) { const o = list.find(x => x.id === m.replyTo!.id); if (o && o.uid !== u.uid) push(o.uid, tpl('reply', { name: u.name }), 'reply') }
    ;(m.text.match(/@(\S+)/g) || []).forEach(t => { const nm = t.slice(1); Object.values(S.users).forEach(x => { if (x.uid !== u.uid && x.name && x.name === nm) push(x.uid, tpl('mention', { name: u.name }), 'mention') }) })
    if (m.announcement) S.enroll.filter(e => e.courseId === cid && e.uid !== u.uid).forEach(e => push(e.uid, '📢 ' + (m.text || '').slice(0, 80), 'announce'))
    emit('chat:' + cid)
  },
  async patchMessage(cid, id, p) { const m = (S.msgs[cid] || []).find(x => x.id === id); if (m) { Object.assign(m, p); emit('chat:' + cid) } },
  async reactMessage(cid, id, emoji) { const m = (S.msgs[cid] || []).find(x => x.id === id); const u = me(); if (!m || !u) return; const rx = (m.reactions ||= {}); const a = new Set(rx[emoji] || []); a.has(u.uid) ? a.delete(u.uid) : a.add(u.uid); rx[emoji] = [...a]; if (!rx[emoji].length) delete rx[emoji]; emit('chat:' + cid) },
  subscribeChatState(cid, cb) { const f = () => cb(S.chat[cid] || { locked: null, restrictions: {} }); setTimeout(f, 20); return on('state:' + cid, f) },
  async saveChatState(cid, s) { S.chat[cid] = s; log('تغيير إعدادات دردشة ' + cid); emit('state:' + cid) },
  async clearChat(cid) { S.msgs[cid] = []; log('مسح دردشة ' + cid); emit('chat:' + cid) },
  async listCodes() { S.codes.forEach(k => { const e = codeEff(k); if (e !== k.status) { k.status = e; k.pausedUntil = null; syncCode(k) } }); return S.codes },
  async saveCode(c) { const n = normCode(c.code); if (S.codes.some(x => x.norm === n && x.id !== c.id)) return { ok: false, error: 'duplicate' }; c.norm = n; const i = S.codes.findIndex(x => x.id === c.id); if (i < 0) S.codes.push(c); else S.codes[i] = c; syncCode(c); log('حفظ كود ' + c.code); emit('codes'); emit('enroll'); return { ok: true } },
  async deleteCode(id) { const k = S.codes.find(c => c.id === id); if (k) S.enroll = S.enroll.filter(e => e.codeId !== id); S.codes = S.codes.filter(c => c.id !== id); log('حذف كود ' + (k?.code || id)); emit('codes'); emit('enroll') },
  async listUsers() { return Object.values(S.users) },
  async listSubmissions(courseId, mine) { const u = me(); return S.subs.filter(s => s.courseId === courseId && (mine ? s.uid === u?.uid : (s.status === 'approved' && s.public) || u?.role === 'admin')).sort((a, b) => b.createdAt - a.createdAt) },
  async saveSubmission(s) { const i = S.subs.findIndex(x => x.id === s.id); if (i < 0) S.subs.push(s); else if (S.subs[i].status === 'pending') S.subs[i] = s; emit('subs') },
  async deleteSubmission(id) { S.subs = S.subs.filter(s => s.id !== id || s.status !== 'pending'); emit('subs') },
  async reviewSubmission(id, approve, note) { const s = S.subs.find(x => x.id === id); if (!s || s.status !== 'pending') return; s.status = approve ? 'approved' : 'rejected'; s.note = note; if (approve && !s.awarded) { s.awarded = true; const a = S.courses.find(c => c.id === s.courseId)?.assignments?.find(x => x.id === s.assignmentId); if (a && S.users[s.uid]) S.users[s.uid].points += a.points } push(s.uid, approve ? 'اعتُمد واجبك 🎉' : 'رُفض واجبك: ' + (note || ''), 'review'); emit('subs'); emit('auth') },
  async categorizeSubmission(id, category) { const s = S.subs.find(x => x.id === id); if (s) { s.category = category; emit('subs') } },
  async issueCertificate(courseId) { const u = me(); if (!u) return { ok: false, error: 'login' }; const c = S.courses.find(x => x.id === courseId); if (!c?.finalQuizId) return { ok: false, error: 'nofinal' }; if (!S.results[u.uid + ':' + c.finalQuizId]) return { ok: false, error: 'notpassed' }; let cert = S.certs.find(x => x.uid === u.uid && x.courseId === courseId); if (!cert) { cert = { no: 'ANA-' + Math.random().toString(36).slice(2, 8).toUpperCase() + now().toString(36).slice(-3).toUpperCase(), uid: u.uid, name: u.name, courseId, courseTitle: c.titleAr, at: now() }; S.certs.push(cert); emit('certs') } return { ok: true, cert } },
  async getCertificate(no) { return S.certs.find(c => c.no.toLowerCase() === no.trim().toLowerCase()) || null },
  async myCertificates() { const u = me(); return S.certs.filter(c => c.uid === u?.uid) },
  subscribeNotifications(cb) { const f = () => { const u = me(); cb(u ? S.notifs[u.uid] || [] : []) }; setTimeout(f, 10); const a = on('notif', f), b = on('auth', f); return () => { a(); b() } },
  async markNotificationsRead() { const u = me(); if (u) { (S.notifs[u.uid] || []).forEach(n => (n.read = true)); emit('notif') } },
  async listEnrollments() { return S.enroll.map(e => ({ ...enrEff(e), user: S.users[e.uid] })) },
  async setEnrollment(u, courseId, status, reason) { if (status === 'remove') S.enroll = S.enroll.filter(e => !(e.uid === u && e.courseId === courseId)); else { const e = S.enroll.find(x => x.uid === u && x.courseId === courseId); if (e) { e.status = status; e.reason = reason } } log(`اشتراك ${S.users[u]?.name}: ${status}`); push(u, status === 'active' ? 'أُعيد تفعيل اشتراكك' : 'تغيّرت حالة اشتراكك: ' + status, 'sub'); emit('enroll') },
  async myResults() { const u = me(); return u ? Object.entries(S.results).filter(([k]) => k.startsWith(u.uid + ':')).map(([k, v]) => ({ quizId: k.split(':')[1], percent: v.percent })) : [] },
  async listReviews() { return S.reviews.filter(r => r.status === 'pending') },
  async reviewAnswer(id, score, note) { const r = S.reviews.find(x => x.id === id); if (!r || r.status === 'done') return; r.status = 'done'; r.score = Math.min(Math.max(0, score), r.points); r.note = note; if (S.users[r.uid]) S.users[r.uid].points += r.score; const qn = S.courses.find(c => c.id === r.courseId)?.quizzes.find(z => z.id === r.quizId)?.title || ''; push(r.uid, tpl('review', { quiz: qn }) + ` (${r.score}/${r.points})`, 'review'); emit('reviews'); emit('auth') },
  async reportMessage(courseId, m) { const u = me()!; S.reports.push({ id: uid(), courseId, msgId: m.id, msgText: m.text, msgName: m.name, msgUid: m.uid, reporterName: u.name, at: now(), status: 'open' }); emit('reports') },
  async listReports() { return S.reports.filter(r => r.status === 'open') },
  async resolveReport(id) { const r = S.reports.find(x => x.id === id); if (r) r.status = 'done'; emit('reports') },
  async warnUser(courseId, u, text) { S.warns[u + ':' + courseId] = { text, at: now() }; push(u, tpl('warning', { course: S.courses.find(c => c.id === courseId)?.titleAr || '' }), 'warning'); log('تحذير ' + S.users[u]?.name); emit('notif') },
  async getWarning(courseId) { const u = me(); return u ? S.warns[u.uid + ':' + courseId] || null : null },
  async dismissWarning(courseId) { const u = me(); if (u) { delete S.warns[u.uid + ':' + courseId]; emit('notif') } },
  async deleteUserMessages(courseId, u) { S.msgs[courseId] = (S.msgs[courseId] || []).map(m => (m.uid === u ? { ...m, deleted: true } : m)); log('حذف رسائل ' + S.users[u]?.name); emit('chat:' + courseId) },
  async listAudit() { return S.audit },
  async setAdminByEmail(email, admin) { const c = S.creds[email.trim().toLowerCase()]; if (!c) throw new Error('notfound'); S.users[c.uid].role = admin ? 'admin' : 'student'; log('صلاحية مشرف ' + email + ': ' + admin); emit('auth') },
  async getSite() { setLevels(S.site.levels); return S.site },
  async saveSite(s) { S.site = s; setLevels(s.levels); log('تعديل إعدادات الموقع'); emit('site') },
}
export const newId = uid
