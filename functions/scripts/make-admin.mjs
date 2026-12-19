// الاستخدام (على جهازك فقط):
//   (من داخل مجلد functions)  set GOOGLE_APPLICATION_CREDENTIALS=C:\path\service-account.json   (أو export في لينكس/ماك)
//   cd functions && node scripts/make-admin.mjs you@email.com
// مفتاح الخدمة سرّي: لا ترفعه إلى GitHub ولا تشاركه في أي محادثة.
import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
initializeApp({ credential: applicationDefault(), projectId: 'ananas-academy-d09e2' })
const email = process.argv[2]; if (!email) { console.error('اكتب الإيميل'); process.exit(1) }
const u = await getAuth().getUserByEmail(email); await getAuth().setCustomUserClaims(u.uid, { admin: true })
console.log('تم: ' + email + ' صار مشرفاً. سجّل خروجاً ثم دخولاً ليظهر التغيير.')
