# أناناس أكاديمي (Ananas Academy)

موقع ثابت (Next.js) يُنشر على **GitHub Pages**، والحسابات والبيانات على **Firebase** (Auth + Firestore)، والصور والملفات والفيديو على **Cloudinary**.
عنوان النشر: `https://ananasdesign11-ux.github.io/Ananas-Academy/`

## قبل أول نشر (مرة واحدة)
**Firebase (لوحة المشروع ananas-academy-35cd3):**
1. Authentication ← Sign-in method ← فعّل **Email/Password** و**Google** (اختر بريد الدعم عند التفعيل).
2. Authentication ← Settings ← Authorized domains ← أضف `ananasdesign11-ux.github.io`.
3. Firestore Database ← **Rules** ← الصق محتوى `firestore.rules` ثم **Publish** (يستبدل وضع الاختبار).
4. أنشئ أول مدير: سجّل حساباً من الموقع، ثم افتح Firestore ← مجموعة `users` ← وثيقة حسابك ← غيّر الحقل `role` إلى `admin`. (الأدوار الأخرى: `teacher`, `org`, `student`.) لا يستطيع أحد رفع دوره من الموقع، ويضبطه المدير فقط.

**Cloudinary:** الـpreset غير الموقَّع `ananas` على الحساب `dt4f1p6v` (مضبوط في `src/lib/cloudinary.ts`). حدّد صيغ الرفع وأقصى حجم من إعدادات الـpreset.

**GitHub:** Settings ← Pages ← Source: **GitHub Actions**.

## الرفع
```bash
git init && git add . && git commit -m "init" && git branch -M main
git remote add origin https://github.com/ananasdesign11-ux/Ananas-Academy.git
git push -u origin main
```
بعد كل `push` على `main` يبني `.github/workflows/deploy.yml` الموقع وينشره تلقائياً (تابع تبويب Actions).

## التطوير المحلي
```bash
npm install && npm run dev      # http://localhost:3000
NEXT_PUBLIC_BASE_PATH=/Ananas-Academy npm run build   # محاكاة نشر GitHub Pages في مجلد out
```

## الهيكل
- `src/lib/routes.ts` جدول المسارات الـ١٢٥ (إضافة صفحة = سطر واحد). `nav.ts` التنقل. `data.ts` البيانات التجريبية.
- `src/lib/auth.tsx` الحسابات والأدوار. `firebase.ts` الإعدادات. `cloudinary.ts` الرفع.
- `src/components/` `Shell` الإطار الموحد · `views.tsx` أنواع العرض · `data-ui.tsx` الأجزاء المرتبطة بالبيانات (ملف الأعمال، الهوية).
- `public/brand` أصول الهوية الأصلية. `firestore.rules` قواعد الأمان.

## ملاحظات أمان
- إعدادات Firebase ومفتاح الـpreset علنيان بطبيعتهما؛ الحماية في `firestore.rules`. لا تضع API Secret لـCloudinary في الكود.
- حماية الصفحات في المتصفح تخفي الواجهة فقط؛ المنع الحقيقي من القواعد.
- ثبّت قيود Cloudinary (الصيغ والحجم) لأن الرفع بلا توقيع.

## كيف تعمل المنصة الآن
1. سجّل حسابك (Google أو البريد) ← تصبح «طالباً».
2. من حسابك المدير: **/admin/users/** ← غيّر دور من تشاء إلى «مدرّب».
3. المدرّب: **/teach/courses/** ← إنشاء دورة ← أضف بياناتها وغلافها ودروسها (رابط YouTube أو رفع فيديو إلى Cloudinary) ← **نشر الدورة**.
4. الطالب: **/courses/** ← يفتح الدورة ← «سجّل في الدورة» ← يتابع الدروس ويُحفظ تقدمه.
لا توجد بيانات وهمية: كل ما يظهر يأتي من Firestore، والصفحات غير المبنية تعرض «قيد البناء».
