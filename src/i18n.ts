import { useEffect, useState } from 'react'
export type Lang = 'ar' | 'en'
const D: Record<string, Record<Lang, string>> = {
  home:{ar:'الرئيسية',en:'Home'}, courses:{ar:'الدورات',en:'Courses'}, stats:{ar:'إحصائياتي',en:'My stats'}, account:{ar:'حسابي',en:'Account'}, contact:{ar:'تواصل',en:'Contact'}, admin:{ar:'الإدارة',en:'Admin'},
  login:{ar:'تسجيل الدخول',en:'Sign in'}, signup:{ar:'إنشاء حساب',en:'Create account'}, logout:{ar:'تسجيل الخروج',en:'Sign out'}, email:{ar:'الإيميل',en:'Email'}, password:{ar:'كلمة السر',en:'Password'}, google:{ar:'المتابعة بحساب Google',en:'Continue with Google'}, forgot:{ar:'نسيت كلمة السر؟',en:'Forgot password?'},
  completeTitle:{ar:'أكمل بياناتك',en:'Complete your profile'}, name:{ar:'الاسم الظاهر (حتى 20 حرفاً)',en:'Display name (max 20)'}, gender:{ar:'الجنس',en:'Gender'}, male:{ar:'ذكر',en:'Male'}, female:{ar:'أنثى',en:'Female'}, phone:{ar:'رقم الهاتف',en:'Phone'}, save:{ar:'حفظ',en:'Save'}, cancel:{ar:'إلغاء',en:'Cancel'}, delete:{ar:'حذف',en:'Delete'}, edit:{ar:'تعديل',en:'Edit'}, copy:{ar:'نسخ',en:'Copy'}, reply:{ar:'رد',en:'Reply'},
  subscribe:{ar:'اشترك بكود',en:'Subscribe with code'}, enterCode:{ar:'أدخل كود الاشتراك',en:'Enter subscription code'}, terms:{ar:'أوافق على شروط الاشتراك',en:'I agree to the subscription terms'}, continueWhere:{ar:'تابع من حيث توقفت',en:'Continue where you left off'},
  overview:{ar:'نظرة عامة',en:'Overview'}, lessons:{ar:'الحصص',en:'Lessons'}, quizzes:{ar:'الاختبارات',en:'Quizzes'}, assignments:{ar:'الواجبات',en:'Assignments'}, files:{ar:'الملفات',en:'Files'}, chat:{ar:'الدردشة',en:'Chat'}, top3:{ar:'أوائل الدورة',en:'Course leaders'},
  hours:{ar:'ساعة',en:'h'}, lessonsCount:{ar:'حصة',en:'lessons'}, quizzesCount:{ar:'اختبار',en:'quizzes'}, students:{ar:'طالب',en:'students'}, points:{ar:'نقطة',en:'pts'}, level:{ar:'المستوى',en:'Level'},
  theme:{ar:'المظهر',en:'Appearance'}, light:{ar:'فاتح',en:'Light'}, dark:{ar:'داكن',en:'Dark'}, auto:{ar:'تلقائي',en:'Auto'}, language:{ar:'اللغة',en:'Language'}, currency:{ar:'العملة',en:'Currency'},
  send:{ar:'إرسال',en:'Send'}, typeMsg:{ar:'اكتب رسالة...',en:'Type a message...'}, edited:{ar:'معدّلة',en:'edited'}, deleted:{ar:'رسالة محذوفة',en:'Deleted message'}, newMsgs:{ar:'رسائل جديدة',en:'New messages'}, pin:{ar:'تثبيت',en:'Pin'}, unpin:{ar:'إلغاء التثبيت',en:'Unpin'}, mute:{ar:'كتم',en:'Mute'}, lockChat:{ar:'قفل الدردشة',en:'Lock chat'}, unlock:{ar:'فتح الدردشة',en:'Unlock chat'}, slow:{ar:'وضع بطيء',en:'Slow mode'}, report:{ar:'إبلاغ',en:'Report'},
  quizStart:{ar:'ابدأ الاختبار',en:'Start quiz'}, next:{ar:'التالي',en:'Next'}, prev:{ar:'السابق',en:'Previous'}, finish:{ar:'إنهاء',en:'Finish'}, passed:{ar:'نجحت',en:'Passed'}, failed:{ar:'لم تنجح',en:'Not passed'}, retry:{ar:'إعادة المحاولة',en:'Retry'},
  done:{ar:'مكتملة',en:'Done'}, watching:{ar:'قيد المشاهدة',en:'In progress'}, notStarted:{ar:'لم تبدأ',en:'Not started'}, markDone:{ar:'تحديد كمكتملة',en:'Mark complete'},
  siteTitle:{ar:'تعلّم التصميم خطوة بخطوة',en:'Learn design step by step'}, siteSub:{ar:'دورات تصميم عملية بحصص مصوّرة واختبارات ودردشة مع زملائك ومتابعة من المدرّب.',en:'Practical design courses with video lessons, quizzes, and a chat with your classmates.'},
  featured:{ar:'دورات مميزة',en:'Featured courses'}, viewAll:{ar:'عرض الكل',en:'View all'}, platformLeaders:{ar:'أوائل المنصة',en:'Platform leaders'}, needLogin:{ar:'سجّل دخولك أولاً',en:'Please sign in first'}, notSubscribed:{ar:'هذا المحتوى للمشتركين فقط',en:'Subscribers only'},
  about:{ar:'عن الأكاديمية',en:'About'}, termsPage:{ar:'شروط الاشتراك',en:'Subscription terms'}, privacyPage:{ar:'الخصوصية',en:'Privacy'}, awards:{ar:'الجوائز',en:'Awards'}, works:{ar:'الأعمال',en:'Works'}, avg:{ar:'متوسط الاختبارات',en:'Quiz average'},
  settings:{ar:'الإعدادات',en:'Settings'}, notifications:{ar:'الإشعارات',en:'Notifications'}, privacy:{ar:'ملفي عام',en:'Public profile'}, exportData:{ar:'تصدير بياناتي',en:'Export my data'}, deleteAccount:{ar:'حذف حسابي',en:'Delete my account'}, version:{ar:'الإصدار',en:'Version'},
}
let lang: Lang = (localStorage.getItem('lang') as Lang) || 'ar'
const subs = new Set<() => void>()
export function setLang(l: Lang) { lang = l; localStorage.setItem('lang', l); apply(); subs.forEach(f => f()) }
export function apply() { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr' }
export const getLang = () => lang
export function useT() {
  const [, force] = useState(0)
  useEffect(() => { const f = () => force(x => x + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  return { t: (k: string) => D[k]?.[lang] ?? k, lang, setLang, pick: (ar: string, en?: string) => (lang === 'en' && en ? en : ar) }
}
apply()
