export type Route = { path:string; area:string; primary:string|null; sub:string|null; tab:string|null; title:string; view:string; key:string; inner:boolean; };
// path|area|primary|sub|tab|title|view|key|inner
const T = `
/|pub|الرئيسية|-|-|الرئيسية|home|C
/courses|pub|الدورات|-|-|استكشاف الدورات|grid|C
/courses/design-ui|pub|الدورات|-|-|تصميم واجهات التطبيقات|detail|CD
/programs|pub|المسارات|-|-|المسارات والبرامج|grid|PR
/programs/brand-identity|pub|المسارات|-|-|مسار مصمم هوية بصرية|detail|PD
/instructors|pub|المدربون|-|-|المدربون|grid|IN
/instructors/layla-alharbi|pub|المدربون|-|-|د. ليلى الحربي|detail|ID
/events|pub|الفعاليات|-|-|الفعاليات|grid|EV
/events/arabic-calligraphy|pub|الفعاليات|-|-|ورشة الخط العربي|detail|ED
/community|pub|المجتمع|-|-|المجتمع|feed|PO
/community/q-colors|pub|المجتمع|-|-|سؤال من المجتمع|feed|PO2
/pricing|pub|الأسعار|-|-|الباقات والأسعار|pricing|PL
/search|pub|الدورات|-|-|نتائج البحث|grid|C
/verify|pub|-|-|-|التحقق من شهادة|auth|ver
/verify/ANA-2026-0412|pub|-|-|-|نتيجة التحقق من الشهادة|cert|ok
/u|pub|-|-|-|الملف العام|pubprofile|-
/p/about|pub|-|-|-|من نحن|article|about
/p/faq|pub|-|-|-|الأسئلة الشائعة|article|faq
/p/privacy|pub|-|-|-|سياسة الخصوصية|article|pv
/p/terms|pub|-|-|-|الشروط والأحكام|article|tm
/p/refund|pub|-|-|-|الاشتراك والاسترداد|article|rf
/p/certificate-policy|pub|-|-|-|سياسة الشهادات|article|cp
/p/community-policy|pub|-|-|-|سياسة المجتمع|article|cm
/p/publishing-rules|pub|-|-|-|قواعد النشر|article|pr
/p/contact|pub|-|-|-|تواصل معنا|form|ct
/help|pub|-|-|-|مركز المساعدة|table|TI
/help/get-certificate|pub|-|-|-|كيف أحصل على شهادتي؟|article|hp
/signup|auth|-|-|-|إنشاء حساب|auth|signup
/login|auth|-|-|-|تسجيل الدخول|auth|login
/verify-account|auth|-|-|-|تحقق من حسابك|auth|otp
/forgot|auth|-|-|-|استعادة الحساب|auth|forgot
/reset|auth|-|-|-|تعيين كلمة مرور جديدة|auth|rst
/onboarding|auth|-|-|-|لنعرفك أكثر|auth|ob
/app|stu|الرئيسية|home|لوحتي|لوحة الطالب|dash0|-
/app/tasks|stu|الرئيسية|home|المهام|المهام|table|TK
/app/notifications|stu|الرئيسية|home|الإشعارات|الإشعارات|feed|PO
/app/analytics|stu|الرئيسية|home|التحليلات|التقدم والإحصاءات|dash|TK
/app/courses|stu|دوراتي|courses|دوراتي|دوراتي|grid|C3
/app/programs|stu|دوراتي|courses|برامجي|برامجي|grid|PR
/app/assignments|stu|دوراتي|courses|الواجبات|الواجبات|table|TK
/app/assignments/design-login-screen|stu|دوراتي|course|الواجبات|تفاصيل الواجب|detail|S3|1
/app/assessments|stu|دوراتي|courses|الاختبارات|الاختبارات|table|TK
/app/assessments/unit-3|stu|دوراتي|course|الاختبارات|اختبار الوحدة الثالثة|exam|-|1
/app/assessments/unit-3/result|stu|دوراتي|course|الاختبارات|نتيجة الاختبار|detail|NS|1
/app/projects|stu|دوراتي|courses|المشروعات|المشروعات|table|TK
/app/projects/brand-final|stu|دوراتي|course|المشروعات|مشروع الهوية النهائي|detail|S3|1
/app/plan|stu|دوراتي|courses|خطتي|خطتي التعليمية|table|TK
/app/calendar|stu|دوراتي|courses|التقويم|التقويم|table|EV
/app/favorites|stu|دوراتي|courses|المفضلة|المفضلة|grid|C3
/app/library|stu|دوراتي|courses|مكتبتي|مكتبتي|table|CE
/app/learn/design-ui/lesson-7|stu|دوراتي|course|الدروس|صفحة الدرس|lesson|-|1
/app/skills|stu|إنجازاتي|ach|مهاراتي|مهاراتي|table|SK
/app/skills/logo-design|stu|إنجازاتي|ach|مهاراتي|تفاصيل المهارة|detail|SKD|1
/app/portfolio|stu|إنجازاتي|ach|ملف الأعمال|ملف الأعمال|portfolio|-
/app/portfolio/new|stu|إنجازاتي|ach|ملف الأعمال|إضافة عمل|pform|-|1
/app/certificates|stu|إنجازاتي|ach|الشهادات|الشهادات|table|CE
/app/certificates/ANA-2026-0412|stu|إنجازاتي|ach|الشهادات|عرض الشهادة|cert|c|1
/app/identity|stu|إنجازاتي|ach|الهوية الرقمية|الهوية الرقمية|identity|-
/app/identity/preview|stu|إنجازاتي|ach|الهوية الرقمية|معاينة الملف العام|profile|SK|1
/app/achievements|stu|إنجازاتي|ach|الإنجازات|الإنجازات|grid|IN
/app/community|stu|المجتمع|comm|المنشورات|المجتمع|feed|PO
/app/community/qa|stu|المجتمع|comm|الأسئلة|الأسئلة والأجوبة|feed|PO
/app/community/groups|stu|المجتمع|comm|المجموعات|المجموعات|grid|GR
/app/community/groups/ui-designers|stu|المجتمع|comm|المجموعات|مجموعة مصممي الواجهات|feed|PO|1
/app/messages|stu|المجتمع|comm|الرسائل|الرسائل|chat|CH|1
/app/assistant|stu|المجتمع|comm|المساعد الذكي|المساعد الذكي|chat|AI|1
/app/opportunities|stu|الفرص|opp|الفرص|الفرص المهنية|grid|OP
/app/opportunities/noon-ui-intern|stu|الفرص|opp|الفرص|تفاصيل الفرصة|detail|OPD|1
/app/applications|stu|الفرص|opp|طلباتي|طلبات التقديم|table|OP2
/app/support|stu|الدعم|sup|التذاكر|الدعم الفني|table|TI
/app/support/new|stu|الدعم|sup|التذاكر|تذكرة جديدة|form|tk|1
/app/support/321|stu|الدعم|sup|التذاكر|تفاصيل التذكرة|chat|CH|1
/app/settings|stu|-|sett|الحساب|إعدادات الحساب|form|acc
/app/settings/security|stu|-|sett|الأمان|الأمان وتسجيل الدخول|form|sc
/app/settings/privacy|stu|-|sett|الخصوصية|الخصوصية|form|prv
/app/settings/notifications|stu|-|sett|الإشعارات|تفضيلات الإشعارات|form|nf
/app/settings/preferences|stu|-|sett|التفضيلات|تفضيلات التعلم واللغة|form|pf
/app/billing|stu|-|sett|الاشتراك|الاشتراك والفواتير|pricing|PL
/app/billing/checkout|stu|-|sett|الاشتراك|إتمام الدفع|form|ck|1
/app/billing/invoices|stu|-|sett|الفواتير|الفواتير|table|OR
/teach|tch|لوحتي|-|-|لوحة المدرب|dash|RV
/teach/courses|tch|دوراتي|-|-|دوراتي|table|RV
/teach/courses/new|tch|دوراتي|tcourse|المحتوى|إنشاء دورة جديدة|form|crs|1
/teach/courses/design-ui/edit|tch|دوراتي|tcourse|المحتوى|محرر الدورة|form|crs
/teach/courses/design-ui/assessments|tch|دوراتي|tcourse|الاختبارات|منشئ الاختبارات|form|ex|1
/teach/courses/design-ui/criteria|tch|دوراتي|tcourse|المعايير|معايير المشروع|table|TK
/teach/students|tch|الطلاب|tstud|الطلاب|الطلاب|table|US
/teach/students/sara|tch|الطلاب|tstud|الطلاب|ملف الطالب|profile|SK
/teach/assistants|tch|الطلاب|tstud|المساعدون|المساعدون وصلاحياتهم|table|US
/teach/grading|tch|التصحيح|-|-|التصحيح|table|TK
/teach/grading/s-1|tch|التصحيح|-|-|تصحيح تسليم|detail|CRT|1
/teach/sessions|tch|الجلسات|-|-|الجلسات المباشرة|table|EV
/admin|adm|اللوحة|-|-|لوحة الإدارة|dash|US
/admin/users|adm|المستخدمون|ausers|المستخدمون|المستخدمون|table|US
/admin/users/882|adm|المستخدمون|ausers|المستخدمون|ملف مستخدم|profile|SK
/admin/instructors|adm|المستخدمون|ausers|المدربون|المدربون|table|US
/admin/roles|adm|المستخدمون|ausers|الأدوار والصلاحيات|الأدوار والصلاحيات|table|RO
/admin/organizations|adm|المستخدمون|ausers|المؤسسات|طلبات المؤسسات|table|US
/admin/courses|adm|المحتوى|acont|الدورات|مراجعة الدورات|table|RV
/admin/skills|adm|المحتوى|acont|المهارات|قاعدة المهارات|table|SK
/admin/certificates|adm|المحتوى|acont|الشهادات|الشهادات|table|CE
/admin/certificate-templates|adm|المحتوى|acont|القوالب|قوالب الشهادات|grid|CE3
/admin/identity|adm|المحتوى|acont|الهوية|الهوية وQR|table|CE
/admin/events|adm|المحتوى|acont|الفعاليات|الفعاليات|table|EV
/admin/pages|adm|المحتوى|acont|الصفحات|المحتوى العام|table|CM
/admin/opportunities|adm|المحتوى|acont|الفرص|الفرص المهنية|table|OP
/admin/moderation|adm|المجتمع والدعم|acomm|الإشراف|إدارة المجتمع|feed|PO
/admin/groups|adm|المجتمع والدعم|acomm|المجموعات|المجموعات|table|AGR
/admin/tickets|adm|المجتمع والدعم|acomm|التذاكر|تذاكر الدعم|table|TI
/admin/complaints|adm|المجتمع والدعم|acomm|الشكاوى|الشكاوى|table|TI
/admin/objections|adm|المجتمع والدعم|acomm|الاعتراضات|الاعتراضات الأكاديمية|table|TK
/admin/payments|adm|المالية|afin|المدفوعات|المدفوعات والفواتير|table|OR
/admin/plans|adm|المالية|afin|الباقات|الباقات والأسعار|pricing|PL
/admin/analytics/education|adm|التحليلات|aan|التعليمية|التحليلات التعليمية|dash|RV
/admin/analytics/operations|adm|التحليلات|aan|التشغيلية|التحليلات التشغيلية|dash|TI
/admin/analytics/finance|adm|التحليلات|aan|المالية|التحليلات المالية|dash|OR
/admin/reports|adm|التحليلات|aan|التقارير|منشئ التقارير|form|rp
/admin/audit|adm|النظام|asys|سجل التدقيق|سجل التدقيق|table|AU
/admin/settings|adm|النظام|asys|الإعدادات|إعدادات المنصة|form|st
/org|org|اللوحة|-|-|لوحة المؤسسة|dash|US
/org/learners|org|المتعلمون|-|-|المتعلمون|table|US
/org/programs|org|البرامج|-|-|البرامج المخصصة|grid|PR
/org/results|org|النتائج|-|-|النتائج|table|CE
/org/opportunities|org|الفرص|oopp|الفرص|الفرص المنشورة|table|OP
/org/candidates|org|الفرص|oopp|المرشحون|المرشحون|table|US`;
const n = (v: string) => (v === '-' ? null : v);
export const ROUTES: Route[] = T.trim().split('\n').map(l => { const p = l.split('|'); return { path:p[0], area:p[1], primary:n(p[2]), sub:n(p[3]), tab:n(p[4]), title:p[5], view:p[6], key:p[7], inner:p[8]==='1' }; });
export const byPath = (p: string) => ROUTES.find(r => r.path === p);
