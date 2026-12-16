export type Role = 'student' | 'admin'
export interface User { uid: string; name: string; email: string; phone?: string; gender?: 'm' | 'f'; photo?: string; role: Role; points: number; streak: number; publicProfile: boolean; complete: boolean; createdAt: number }
export interface Lesson { id: string; title: string; titleEn?: string; type: 'video' | 'external'; url: string; sources?: { label: string; url: string }[]; durationSec: number; points: number }
export interface Question { id: string; type: 'mcq' | 'tf' | 'multi' | 'fill' | 'short' | 'essay' | 'order' | 'match'; text: string; options?: string[]; answer: any; points: number; image?: string }
export interface Quiz { id: string; lessonId?: string; title: string; passPercent: number; questions: Question[]; timerMin?: number; maxAttempts?: number; shuffle?: boolean }
export interface CFile { id: string; name: string; url: string; size: number; lessonId?: string }
export interface Assignment { id: string; title: string; desc: string; points: number; lessonId?: string }
export interface Submission { id: string; courseId: string; assignmentId: string; uid: string; name: string; photo?: string; images: string[]; status: 'pending' | 'approved' | 'rejected'; note?: string; public: boolean; createdAt: number; awarded?: boolean; category?: string }
export interface Certificate { no: string; uid: string; name: string; courseId: string; courseTitle: string; at: number }
export interface Course { id: string; assignments?: Assignment[]; finalQuizId?: string; lessonCount?: number; quizCount?: number; durationSec?: number; studentCount?: number; titleAr: string; titleEn: string; descAr: string; descEn: string; priceSAR: number; image?: string; lessons: Lesson[]; quizzes: Quiz[]; files: CFile[] }
export interface Code { id: string; code: string; norm: string; courseId: string; startsAt: number | null; endsAt: number | null; maxUses: number; uses: number; status: 'active' | 'paused' | 'disabled' | 'archived'; pausedReason?: string; pausedUntil?: number | null; usedBy: string[]; bannedUsers?: string[] }
export interface Enrollment { uid: string; courseId: string; status: 'active' | 'paused' | 'expired' | 'banned'; codeId: string; endsAt: number | null; reason?: string }
export interface Progress { lessonId: string; pos: number; done: boolean }
export interface Msg { id: string; courseId: string; uid: string; name: string; photo?: string; admin?: boolean; text: string; images?: string[]; files?: { name: string; url: string; size: number }[]; replyTo?: { id: string; name: string; text: string }; createdAt: number; editedAt?: number; deleted?: boolean; pinned?: boolean; announcement?: boolean; reactions?: Record<string, string[]>; status?: 'sending' | 'sent' | 'failed' }
export interface Restriction { muted?: { until: number; reason: string }; slowSec?: number; lastSent?: number }
export interface ChatState { locked?: { reason: string; until?: number; from?: number } | null; restrictions: Record<string, Restriction> }
export interface Level { at: number; n: string; e: string; icon: string }
export interface Award { id: string; name: string; icon: string; kind: 'level' | 'streak' | 'points'; value: number }
export interface Contact { id: string; name: string; url: string; icon: string }
export interface Site { homeTitle: string; homeSub: string; homeTitleEn: string; homeSubEn: string; cta: string; ctaEn: string; about: string; aboutEn: string; coursesTitle: string; coursesSub: string; terms: string; privacy: string; levels: Level[]; awards: Award[]; topCount: number; categories: { id: string; name: string }[]; bannedWords: string[]; contacts: Contact[]; templates: Record<string, string> }
export interface ReviewItem { id: string; courseId: string; quizId: string; qid: string; uid: string; name: string; qtext: string; points: number; answer: string; status: 'pending' | 'done'; score?: number; note?: string; createdAt: number }
export interface Report { id: string; courseId: string; msgId: string; msgText: string; msgName: string; msgUid: string; reporterName: string; at: number; status: 'open' | 'done' }
export interface Warning { text: string; at: number }
export interface AuditEntry { id: string; at: number; by: string; text: string }
export interface Notif { id: string; text: string; at: number; read: boolean; link?: string; kind?: string }
export interface QuizResult { quizId: string; percent: number; passed: boolean; wrong: { qid: string; given: any; right: any }[]; gained: number; pending?: number }
export type Unsub = () => void
export interface DB {
  mode: 'demo' | 'firebase'
  onAuth(cb: (u: User | null) => void): Unsub
  signUp(email: string, pw: string): Promise<void>
  signIn(email: string, pw: string): Promise<void>
  signInGoogle(): Promise<void>
  resetPassword(email: string): Promise<void>
  signOut(): Promise<void>
  saveProfile(u: Partial<User>): Promise<void>
  listCourses(): Promise<Course[]>
  getCourse(id: string): Promise<Course | null>
  saveCourse(c: Course, opts?: { revoke?: boolean }): Promise<void>
  deleteCourse(id: string): Promise<void>
  myEnrollments(): Promise<Enrollment[]>
  courseCount(courseId: string): Promise<number>
  redeemCode(code: string, courseId: string): Promise<{ ok: boolean; error?: string }>
  getProgress(courseId: string): Promise<Progress[]>
  saveProgress(courseId: string, p: Progress): Promise<void>
  completeLesson(courseId: string, lessonId: string): Promise<{ gained: number }>
  submitQuiz(courseId: string, quizId: string, answers: Record<string, any>): Promise<QuizResult>
  leaders(courseId?: string, n?: number): Promise<User[]>
  subscribeMessages(courseId: string, cb: (m: Msg[]) => void): Unsub
  loadOlder(courseId: string, before: number): Promise<Msg[]>
  sendMessage(courseId: string, m: Omit<Msg, 'id' | 'createdAt' | 'status'>): Promise<void>
  patchMessage(courseId: string, id: string, patch: Partial<Msg>): Promise<void>
  reactMessage(courseId: string, id: string, emoji: string): Promise<void>
  subscribeChatState(courseId: string, cb: (s: ChatState) => void): Unsub
  saveChatState(courseId: string, s: ChatState): Promise<void>
  clearChat(courseId: string): Promise<void>
  listCodes(): Promise<Code[]>
  saveCode(c: Code): Promise<{ ok: boolean; error?: string }>
  deleteCode(id: string): Promise<void>
  listUsers(): Promise<User[]>
  listSubmissions(courseId: string, mine?: boolean): Promise<Submission[]>
  saveSubmission(s: Submission): Promise<void>
  deleteSubmission(id: string): Promise<void>
  reviewSubmission(id: string, approve: boolean, note: string): Promise<void>
  issueCertificate(courseId: string): Promise<{ ok: boolean; cert?: Certificate; error?: string }>
  getCertificate(no: string): Promise<Certificate | null>
  myCertificates(): Promise<Certificate[]>
  subscribeNotifications(cb: (n: Notif[]) => void): Unsub
  markNotificationsRead(): Promise<void>
  listEnrollments(): Promise<(Enrollment & { user?: User })[]>
  setEnrollment(uid: string, courseId: string, status: Enrollment['status'] | 'remove', reason?: string): Promise<void>
  myResults(): Promise<{ quizId: string; percent: number }[]>
  listReviews(): Promise<ReviewItem[]>
  reviewAnswer(id: string, score: number, note: string): Promise<void>
  reportMessage(courseId: string, m: Msg): Promise<void>
  listReports(): Promise<Report[]>
  resolveReport(id: string): Promise<void>
  warnUser(courseId: string, uid: string, text: string): Promise<void>
  getWarning(courseId: string): Promise<Warning | null>
  dismissWarning(courseId: string): Promise<void>
  deleteUserMessages(courseId: string, uid: string): Promise<void>
  categorizeSubmission(id: string, category: string): Promise<void>
  listAudit(): Promise<AuditEntry[]>
  setAdminByEmail(email: string, admin: boolean): Promise<void>
  getSite(): Promise<Site>
  saveSite(s: Site): Promise<void>
}
export const DEFAULT_LEVELS: Level[] = [{ at: 0, n: 'مبتدئ', e: 'Beginner', icon: 'flag' }, { at: 100, n: 'متعلّم', e: 'Learner', icon: 'book' }, { at: 300, n: 'متمكّن', e: 'Skilled', icon: 'pencil' }, { at: 600, n: 'محترف', e: 'Pro', icon: 'palette' }, { at: 1000, n: 'خبير', e: 'Expert', icon: 'award' }, { at: 1500, n: 'أستاذ', e: 'Master', icon: 'crown' }, { at: 2200, n: 'أسطورة', e: 'Legend', icon: 'trophy' }]
export const DEFAULT_AWARDS: Award[] = [{ id: 'a1', name: 'متحمّس', icon: 'flame', kind: 'streak', value: 3 }, { id: 'a2', name: 'مثابر', icon: 'calendar-check', kind: 'streak', value: 7 }, { id: 'a3', name: 'جامع نقاط', icon: 'star', kind: 'points', value: 200 }, { id: 'a4', name: 'خبير', icon: 'badge-check', kind: 'level', value: 5 }]
export function defaultSite(): Site { return { homeTitle: 'تعلّم التصميم خطوة بخطوة', homeSub: 'دورات تصميم عملية بحصص مصوّرة واختبارات ودردشة مع زملائك ومتابعة من المدرّب.', homeTitleEn: 'Learn design step by step', homeSubEn: 'Practical design courses with video lessons, quizzes, and a chat with your classmates.', cta: 'ابدأ رحلتك اليوم واشترك بكود دورتك', ctaEn: 'Start today with your course code', about: 'أكاديمية أناناس: منصة عربية لتعلّم التصميم بالتطبيق والمتابعة.', aboutEn: 'Ananas Academy: an Arabic platform for learning design by doing.', coursesTitle: 'الدورات', coursesSub: 'اختر دورتك وابدأ الآن', terms: 'الاشتراك شخصي ولا يجوز مشاركة الكود. يحق للمشرف إيقاف الاشتراك عند المخالفة.', privacy: 'نحفظ بياناتك لتشغيل حسابك فقط، ولا نشارك هاتفك مع غير المشرف.', levels: DEFAULT_LEVELS, awards: DEFAULT_AWARDS, topCount: 3, categories: [{ id: 'logo', name: 'شعارات' }, { id: 'brand', name: 'هوية' }, { id: 'social', name: 'سوشيال ميديا' }], bannedWords: [], contacts: [], templates: { expiry7: 'ينتهي اشتراكك في «{course}» بعد 7 أيام', expiry1: 'ينتهي اشتراكك في «{course}» غداً', expired: 'انتهى اشتراكك في «{course}»', review: 'صدرت نتيجة مراجعة إجابتك في «{quiz}»', warning: 'وصلك تحذير من المشرف في دردشة «{course}»', mention: '{name} ذكرك في الدردشة', reply: '{name} ردّ على رسالتك' } } }
let LV: Level[] = DEFAULT_LEVELS
export const setLevels = (l: Level[]) => { LV = l && l.length ? [...l].sort((a, b) => a.at - b.at) : DEFAULT_LEVELS }
export const levelOf = (p: number) => { let i = 0; LV.forEach((l, k) => { if (p >= l.at) i = k }); return { i: i + 1, ...LV[i], next: LV[i + 1]?.at ?? null } }
export const awardsOf = (aw: Award[], u: { points: number; streak: number }) => aw.filter(a => a.kind === 'points' ? u.points >= a.value : a.kind === 'streak' ? u.streak >= a.value : levelOf(u.points).i >= a.value)
export const normCode = (s: string) => s.replace(/\s+/g, '').toLowerCase()
export const WEEK = 7 * 864e5

export const cnt = (c: Course) => ({ lessons: c.lessonCount ?? c.lessons.length, quizzes: c.quizCount ?? c.quizzes.length, seconds: c.durationSec ?? c.lessons.reduce((a, l) => a + l.durationSec, 0) })
