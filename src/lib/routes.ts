export type Route = { path:string; area:string; primary:string|null; sub:string|null; tab:string|null; title:string; view:string; key:string; inner:boolean; };
// path|area|primary|sub|tab|title|view|key|inner
const T = `
/|pub|الرئيسية|-|-|الرئيسية|home|C
/courses|pub|الدورات|-|-|استكشاف الدورات|courses|C
/programs|pub|المسارات|-|-|المسارات والبرامج|soon|PR
/instructors|pub|المدربون|-|-|المدربون|soon|IN
/events|pub|الفعاليات|-|-|الفعاليات|soon|EV
/community|pub|المجتمع|-|-|المجتمع|soon|PO
/pricing|pub|الأسعار|-|-|الباقات والأسعار|soon|PL
/search|pub|الدورات|-|-|نتائج البحث|soon|C
/verify|pub|-|-|-|التحقق من شهادة|soon|ver
/u|pub|-|-|-|الملف العام|pubprofile|-
/p/about|pub|-|-|-|من نحن|soon|about
/p/faq|pub|-|-|-|الأسئلة الشائعة|soon|faq
/p/privacy|pub|-|-|-|سياسة الخصوصية|soon|pv
/p/terms|pub|-|-|-|الشروط والأحكام|soon|tm
/p/refund|pub|-|-|-|الاشتراك والاسترداد|soon|rf
/p/certificate-policy|pub|-|-|-|سياسة الشهادات|soon|cp
/p/community-policy|pub|-|-|-|سياسة المجتمع|soon|cm
/p/publishing-rules|pub|-|-|-|قواعد النشر|soon|pr
/p/contact|pub|-|-|-|تواصل معنا|soon|ct
/help|pub|-|-|-|مركز المساعدة|soon|TI
/signup|auth|-|-|-|إنشاء حساب|auth|signup
/login|auth|-|-|-|تسجيل الدخول|auth|login
/verify-account|auth|-|-|-|تحقق من حسابك|soon|otp
/forgot|auth|-|-|-|استعادة الحساب|auth|forgot
/reset|auth|-|-|-|تعيين كلمة مرور جديدة|soon|rst
/onboarding|auth|-|-|-|لنعرفك أكثر|soon|ob
/app|stu|الرئيسية|home|لوحتي|لوحة الطالب|sdash|-
/app/tasks|stu|الرئيسية|home|المهام|المهام|soon|TK
/app/notifications|stu|الرئيسية|home|الإشعارات|الإشعارات|soon|PO
/app/analytics|stu|الرئيسية|home|التحليلات|التقدم والإحصاءات|soon|TK
/app/courses|stu|دوراتي|courses|دوراتي|دوراتي|mycourses|C3
/app/programs|stu|دوراتي|courses|برامجي|برامجي|soon|PR
/app/assignments|stu|دوراتي|courses|الواجبات|الواجبات|soon|TK
/app/assessments|stu|دوراتي|courses|الاختبارات|الاختبارات|soon|TK
/app/projects|stu|دوراتي|courses|المشروعات|المشروعات|soon|TK
/app/plan|stu|دوراتي|courses|خطتي|خطتي التعليمية|soon|TK
/app/calendar|stu|دوراتي|courses|التقويم|التقويم|soon|EV
/app/favorites|stu|دوراتي|courses|المفضلة|المفضلة|soon|C3
/app/library|stu|دوراتي|courses|مكتبتي|مكتبتي|soon|CE
/app/skills|stu|إنجازاتي|ach|مهاراتي|مهاراتي|soon|SK
/app/portfolio|stu|إنجازاتي|ach|ملف الأعمال|ملف الأعمال|portfolio|-
/app/portfolio/new|stu|إنجازاتي|ach|ملف الأعمال|إضافة عمل|pform|-|1
/app/certificates|stu|إنجازاتي|ach|الشهادات|الشهادات|soon|CE
/app/identity|stu|إنجازاتي|ach|الهوية الرقمية|الهوية الرقمية|identity|-
/app/achievements|stu|إنجازاتي|ach|الإنجازات|الإنجازات|soon|IN
/app/community|stu|المجتمع|comm|المنشورات|المجتمع|soon|PO
/app/community/qa|stu|المجتمع|comm|الأسئلة|الأسئلة والأجوبة|soon|PO
/app/community/groups|stu|المجتمع|comm|المجموعات|المجموعات|soon|GR
/app/messages|stu|المجتمع|comm|الرسائل|الرسائل|soon|CH
/app/assistant|stu|المجتمع|comm|المساعد الذكي|المساعد الذكي|soon|AI
/app/opportunities|stu|الفرص|opp|الفرص|الفرص المهنية|soon|OP
/app/applications|stu|الفرص|opp|طلباتي|طلبات التقديم|soon|OP2
/app/support|stu|الدعم|sup|التذاكر|الدعم الفني|soon|TI
/app/settings|stu|-|sett|الحساب|إعدادات الحساب|soon|acc
/app/settings/security|stu|-|sett|الأمان|الأمان وتسجيل الدخول|soon|sc
/app/settings/privacy|stu|-|sett|الخصوصية|الخصوصية|soon|prv
/app/settings/notifications|stu|-|sett|الإشعارات|تفضيلات الإشعارات|soon|nf
/app/settings/preferences|stu|-|sett|التفضيلات|تفضيلات التعلم واللغة|soon|pf
/app/billing|stu|-|sett|الاشتراك|الاشتراك والفواتير|soon|PL
/app/billing/checkout|stu|-|sett|الاشتراك|إتمام الدفع|soon|ck
/app/billing/invoices|stu|-|sett|الفواتير|الفواتير|soon|OR
/teach|tch|لوحتي|-|-|لوحة المدرب|tdash|RV
/teach/courses|tch|دوراتي|-|-|دوراتي|tcourses|RV
/teach/students|tch|الطلاب|tstud|الطلاب|الطلاب|soon|US
/teach/assistants|tch|الطلاب|tstud|المساعدون|المساعدون وصلاحياتهم|soon|US
/teach/grading|tch|التصحيح|-|-|التصحيح|soon|TK
/teach/sessions|tch|الجلسات|-|-|الجلسات المباشرة|soon|EV
/admin|adm|اللوحة|-|-|لوحة الإدارة|soon|US
/admin/users|adm|المستخدمون|ausers|المستخدمون|المستخدمون|ausers|US
/admin/instructors|adm|المستخدمون|ausers|المدربون|المدربون|soon|US
/admin/roles|adm|المستخدمون|ausers|الأدوار والصلاحيات|الأدوار والصلاحيات|soon|RO
/admin/organizations|adm|المستخدمون|ausers|المؤسسات|طلبات المؤسسات|soon|US
/admin/courses|adm|المحتوى|acont|الدورات|مراجعة الدورات|soon|RV
/admin/skills|adm|المحتوى|acont|المهارات|قاعدة المهارات|soon|SK
/admin/certificates|adm|المحتوى|acont|الشهادات|الشهادات|soon|CE
/admin/certificate-templates|adm|المحتوى|acont|القوالب|قوالب الشهادات|soon|CE3
/admin/identity|adm|المحتوى|acont|الهوية|الهوية وQR|soon|CE
/admin/events|adm|المحتوى|acont|الفعاليات|الفعاليات|soon|EV
/admin/pages|adm|المحتوى|acont|الصفحات|المحتوى العام|soon|CM
/admin/opportunities|adm|المحتوى|acont|الفرص|الفرص المهنية|soon|OP
/admin/moderation|adm|المجتمع والدعم|acomm|الإشراف|إدارة المجتمع|soon|PO
/admin/groups|adm|المجتمع والدعم|acomm|المجموعات|المجموعات|soon|AGR
/admin/tickets|adm|المجتمع والدعم|acomm|التذاكر|تذاكر الدعم|soon|TI
/admin/complaints|adm|المجتمع والدعم|acomm|الشكاوى|الشكاوى|soon|TI
/admin/objections|adm|المجتمع والدعم|acomm|الاعتراضات|الاعتراضات الأكاديمية|soon|TK
/admin/payments|adm|المالية|afin|المدفوعات|المدفوعات والفواتير|soon|OR
/admin/plans|adm|المالية|afin|الباقات|الباقات والأسعار|soon|PL
/admin/analytics/education|adm|التحليلات|aan|التعليمية|التحليلات التعليمية|soon|RV
/admin/analytics/operations|adm|التحليلات|aan|التشغيلية|التحليلات التشغيلية|soon|TI
/admin/analytics/finance|adm|التحليلات|aan|المالية|التحليلات المالية|soon|OR
/admin/reports|adm|التحليلات|aan|التقارير|منشئ التقارير|soon|rp
/admin/audit|adm|النظام|asys|سجل التدقيق|سجل التدقيق|soon|AU
/admin/settings|adm|النظام|asys|الإعدادات|إعدادات المنصة|soon|st
/org|org|اللوحة|-|-|لوحة المؤسسة|soon|US
/org/learners|org|المتعلمون|-|-|المتعلمون|soon|US
/org/programs|org|البرامج|-|-|البرامج المخصصة|soon|PR
/org/results|org|النتائج|-|-|النتائج|soon|CE
/org/opportunities|org|الفرص|oopp|الفرص|الفرص المنشورة|soon|OP
/org/candidates|org|الفرص|oopp|المرشحون|المرشحون|soon|US
/course|pub|الدورات|-|-|تفاصيل الدورة|course|-
/app/learn|stu|دوراتي|-|-|صفحة الدرس|learn|-|1
/teach/courses/edit|tch|دوراتي|-|-|محرر الدورة|tedit|-|1`;
const n = (v: string) => (v === '-' ? null : v);
export const ROUTES: Route[] = T.trim().split('\n').map(l => { const p = l.split('|'); return { path:p[0], area:p[1], primary:n(p[2]), sub:n(p[3]), tab:n(p[4]), title:p[5], view:p[6], key:p[7], inner:p[8]==='1' }; });
export const byPath = (p: string) => ROUTES.find(r => r.path === p);
