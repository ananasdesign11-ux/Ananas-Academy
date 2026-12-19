# ربط Firebase — خطوة بخطوة

> الكود جاهز لكنه **لم يُجرَّب على Firebase حقيقي** (لا أملك دخولاً لحسابك). نفّذ الخطوات واختبر بقائمة الفحص في النهاية.

## 0) قرار مهم: مشروع جديد أم القديم؟
القواعد الجديدة تحلّ محل قواعد الموقع القديم في المشروع نفسه (`ananas-academy-d09e2`) **فيتعطّل الموقع القديم** إن نشرتَها هناك، وهيكل البيانات مختلف. الأسلم: أنشئ مشروعاً جديداً (مثل `ananas-academy-v2`)، وغيّر اسمه في `.firebaserc` و`VITE_FB_PROJECT_ID`، وانقل البيانات لاحقاً بسكربت ترحيل. اتخذ القرار قبل الخطوة 3.

## 1) تطبيق ويب ومفاتيحه
Firebase Console ← ⚙ Project settings ← Your apps ← أضف تطبيق **Web** ← انسخ `apiKey` و`appId` (مفاتيح عامة وليست أسراراً).
انسخ `.env.example` إلى `.env` وعبّئ `VITE_FB_API_KEY` و`VITE_FB_APP_ID` (و`VITE_FB_PROJECT_ID` إن اخترت مشروعاً جديداً).

## 2) تسجيل الدخول
Authentication ← Sign-in method ← فعّل **Email/Password** و**Google**.
Settings ← Authorized domains ← أضف `اسم_حسابك.github.io` (ودومينك الخاص إن وُجد).

## 3) قاعدة البيانات
Firestore Database ← Create database ← الوضع Production ← اختر موقعاً قريباً (مثل `eur3` أو `me-central2`).

## 4) خطة Blaze
الدوال والمهام المجدولة تتطلب **Blaze** (الدفع حسب الاستخدام، وفيها حصة مجانية سخية). فعّل تنبيه ميزانية (Budget alert) بمبلغ صغير.

## 5) النشر
```
npm i -g firebase-tools
firebase login
cd functions && npm install && npm test && cd ..
firebase deploy --only firestore,functions
```
- عند أول تشغيل قد يطلب Firestore إنشاء فهارس: افتح الرابط الذي يظهر في الخطأ واضغط Create.
- المنطقة الافتراضية للدوال `europe-west1`. لتغييرها عدّلها في `functions/src/index.ts` وفي `VITE_FB_REGION`.

## 6) أول مشرف
1. سجّل في الموقع بإيميلك.
2. Project settings ← Service accounts ← Generate new private key. احفظ الملف على جهازك فقط. **لا ترفعه ولا تشاركه في أي محادثة.**
3. من مجلد `functions`:
```
set GOOGLE_APPLICATION_CREDENTIALS=C:\path\key.json      (ويندوز)
export GOOGLE_APPLICATION_CREDENTIALS=/path/key.json     (ماك/لينكس)
node scripts/make-admin.mjs you@email.com
```
4. سجّل خروجاً ثم دخولاً. ستظهر «الإدارة». لاحقاً يمكن منح مشرفين آخرين من داخل الموقع عبر الدالة `setAdmin`.

## 7) النشر على GitHub Pages
Settings ← Pages ← Source: GitHub Actions. ثم Settings ← Secrets and variables ← Actions: أضف `VITE_FB_API_KEY` و`VITE_FB_APP_ID`. ادفع إلى `main`.

## 8) رفع الصور (Cloudinary)
الـpreset `ananas-academy` غير موقّع: أي شخص يعرفه يستطيع الرفع. من إعدادات الـpreset قيّد الصيغ (webp/jpg/png) والحجم الأقصى، وحدّد المجلد. التوقيع من الخادم يأتي لاحقاً.

## ما تفعله الدوال (على الخادم)
`ensureUser` · `touch` (السلسلة اليومية) · `redeemCode` · `saveCode`/`deleteCode` (منع تكرار الأكواد ومزامنة اشتراكات الإيقاف والحظر) · `saveCourse`/`deleteCourse` (فصل المحتوى عن الإجابات، وإزالة نقاط العناصر المحذوفة عند الطلب) · `completeLesson` · `submitQuiz` (اختيار، متعدد، صح/خطأ، ملء، ترتيب، مطابقة، وحدود المحاولات، وإرسال الإجابات النصية للمراجعة) · `reviewAnswer` · `reviewSubmission` · `issueCertificate` · `courseLeaders` · `sendMessage` (القفل المجدول والكتم والوضع البطيء والكلمات الممنوعة ومنع التكرار والإرسال السريع وإشعارات الرد والإشارة والإعلان) · `patchMessage` · `clearChat` · `deleteUserMessages` · `warnUser` · `setEnrollment` · `setAdmin`/`setAdminByEmail` · `deleteAccount` · `cleanupChats` (حذف رسائل أقدم من أسبوع يومياً).

## قائمة الفحص بعد النشر
- [ ] التسجيل بإيميل وبـGoogle ثم إكمال البيانات.
- [ ] المشرف ينشئ دورة بحصة واختبار، ثم كوداً.
- [ ] طالب آخر يشترك بالكود ولا يرى المحتوى قبل الاشتراك (جرّب فتح الرابط وهو غير مشترك).
- [ ] إكمال حصة يمنح النقاط مرة واحدة، والاختبار كذلك.
- [ ] كود مستخدم/موقوف/منتهٍ يعطي الرسالة الصحيحة.
- [ ] الدردشة: إرسال، رد، تعديل خلال 15 دقيقة، حذف، تثبيت، قفل، كتم، وضع بطيء.
- [ ] الواجب: تسليم ثم اعتماد المشرف يمنح النقاط، ويظهر في المعرض.
- [ ] الشهادة بعد الاختبار النهائي، وصفحة `#/verify/الرقم`.
- [ ] إيقاف كود من «الأكواد» يُخرج مشتركيه فوراً ويعيدهم عند التفعيل، وحظر مستخدم من كود يمنعه.
- [ ] إجابة نصية في اختبار تظهر في «المراجعة» وتمنح النقاط عند التقييم وتصل الطالب بإشعار.
- [ ] كلمة ممنوعة ورسالة مكررة ورسائل سريعة تُرفض في الدردشة.
- [ ] طالب لا يستطيع تغيير نقاطه من أدوات المتصفح (جرّب `updateDoc` على `publicProfiles` للنقاط: يجب أن يُرفض).
