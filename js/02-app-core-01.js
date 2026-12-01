        // ================================================================
        // 1. إعداد Firebase & Cloudinary
        // ================================================================
        const firebaseConfig = {
            apiKey: "AIzaSyBdceNR_5ar8T04u-qQDNcmjUptd8ctP_c",
            authDomain: "ananas-academy-d09e2.firebaseapp.com",
            projectId: "ananas-academy-d09e2",
            storageBucket: "ananas-academy-d09e2.firebasestorage.app",
            messagingSenderId: "964459560905",
            appId: "1:964459560905:web:46042a3ce20a81cb027218"
        };
        firebase.initializeApp(firebaseConfig);
        const auth = firebase.auth();
        const db = firebase.firestore();
        const provider = new firebase.auth.GoogleAuthProvider();

        const CLOUDINARY_CLOUD_NAME = 'gdxfziqt';
        const CLOUDINARY_UPLOAD_PRESET = 'ananas-academy';

        async function uploadImage(file) {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
            try {
                const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`, {
                    method: 'POST',
                    body: formData
                });
                if (!response.ok) {
                    let detail = '';
                    try {
                        const errorData = await response.json();
                        detail = errorData?.error?.message || '';
                    } catch (_) {}
                    throw new Error(detail || `فشل رفع الصورة (${response.status})`);
                }
                const data = await response.json();
                return data.secure_url || null;
            } catch (error) {
                console.error('خطأ في الرفع:', error);
                return null;
            }
        }

        // ================================================================
        // 2. دوال التنبيهات والتأكيدات المخصصة (Custom Alerts & Confirms)
        // ================================================================
        function showCustomAlert(title, message, callback) {
            document.getElementById('customAlertTitle').textContent = title;
            document.getElementById('customAlertMessage').textContent = message;
            document.getElementById('customAlertModal').classList.add('active');
            const okBtn = document.getElementById('customAlertOkBtn');
            const handler = () => {
                document.getElementById('customAlertModal').classList.remove('active');
                okBtn.removeEventListener('click', handler);
                if (callback) callback();
            };
            okBtn.addEventListener('click', handler);
        }

        function showCustomConfirm(title, message, onYes, onNo) {
            document.getElementById('customConfirmTitle').textContent = title;
            document.getElementById('customConfirmMessage').textContent = message;
            document.getElementById('customConfirmModal').classList.add('active');
            
            const yesBtn = document.getElementById('customConfirmYesBtn');
            const noBtn = document.getElementById('customConfirmNoBtn');
            
            const yesHandler = () => {
                document.getElementById('customConfirmModal').classList.remove('active');
                yesBtn.removeEventListener('click', yesHandler);
                noBtn.removeEventListener('click', noHandler);
                if (onYes) onYes();
            };
            const noHandler = () => {
                document.getElementById('customConfirmModal').classList.remove('active');
                yesBtn.removeEventListener('click', yesHandler);
                noBtn.removeEventListener('click', noHandler);
                if (onNo) onNo();
            };
            
            yesBtn.addEventListener('click', yesHandler);
            noBtn.addEventListener('click', noHandler);
        }

        // ================================================================
        // 3. متغيرات الحالة والنصوص الافتراضية
        // ================================================================
        let currentUser = null;
        let currentUserProfile = {};
        let isAdmin = false;
        let currentLang = 'ar';
        let translations = {};
        let selectedAwardIcon = '';

        let editingCourseId = null; // For tracking edits
        let activeCourseId = null;
        let activeLessonId = null;
        let coursesData = []; // Local cache for Firestore data
        let courseEnrollmentStatus = {}; // Store local check to avoid re-prompting

        // Chat & Quiz State
        let activeQuizId = null;
        let activeQuizData = null;
        let currentQuestionIndex = 0;
        let quizUserAnswers = {};
        let totalXPGained = 0;
        let quizCorrections = [];

        // Chat State
        let replyToMsgId = null;
        let replyToMsgText = '';
        let replyToUser = '';
        let chatUnsubscribe = null; // Global variable for real-time listener
        let currentCoursePage = 'overview';
        let currentChatLock = null;
        let chatLockUnsubscribe = null;
        let savedLessonPosition = 0;

        // YouTube Player State
        let ytPlayer = null;
        let ytPlayerReady = false;
        let isVideoLoaded = false;
        let adSkippable = false;
        let adInterval = null;

        // ================================================================
        // 4. دوال مساعدة آمنة
        // ================================================================
        function safeSetText(id, value) { const el = document.getElementById(id); if (el) el.textContent = value; }
        function safeSetInnerHTML(id, value) { const el = document.getElementById(id); if (el) el.innerHTML = value; }
        function safeSetPlaceholder(id, value) { const el = document.getElementById(id); if (el) el.placeholder = value; }
        function safeSetTitle(id, value) { const el = document.getElementById(id); if (el) el.title = value; }
        function safeGetValue(id, fallback) { const el = document.getElementById(id); return el ? el.value.trim() : fallback || ''; }
        function safeGetFile(id) { const el = document.getElementById(id); return el ? el.files[0] : null; }
        function safeGetSelectVal(id) { const el = document.getElementById(id); return el ? el.value : ''; }

        const DEFAULT_TEXTS = {
            ar: {
                logoText: 'أناناس أكاديمي',
                authTitle: 'تسجيل الدخول', authLabel: 'تسجيل الدخول',
                profileNameLabel: 'الاسم الذي سيظهر في الموقع', profileGenderLabel: 'الجنس', profilePhoneLabel: 'رقم الهاتف (واتساب)',
                footerText: '© 2026 <span style="color:var(--accent1);">أناناس أكاديمي</span> - جميع الحقوق محفوظة',
                googleSignInLabel: 'تسجيل الدخول بحساب Google',
                autoSignUpHint: 'إذا لم يكن لديك حساب، سيتم إنشاؤه تلقائياً.',
                emailPlaceholder: 'البريد الإلكتروني', passPlaceholder: 'كلمة المرور', emailSignInLabel: 'دخول / تسجيل',
                optMale: 'ذكر', optFemale: 'أنثى',
                profilePhonePlaceholder: 'رقم الهاتف', profileNamePlaceholder: 'اسمك الكامل',
                saveProfileLabel: 'إتمام التسجيل',
                
                // Courses Page
                coursesPageTitle: 'قائمة الدورات', backToCoursesText: 'عودة للقائمة',
                cLessonsLbl: 'حصص', cHoursLbl: 'ساعات', cQuizzesLbl: 'اختبارات', cStudentsLbl: 'طلاب', cLeaderboardLbl: 'الأوائل',
                lbTitle: 'لوحة الأوائل', lessonsTitle: 'الحصص الدراسية', chatTitle: 'دردشة الدورة', chatPlaceholder: 'اكتب رسالتك هنا...',
                enrollBtn: 'اشتراك في الدورة', lesson: 'الحصة', quizLabel: 'اختبار:',
                completed: 'مكتمل', enrolledMsg: 'أنت مشترك في هذه الدورة بنجاح!',
                addCourseModalTitle: 'إضافة دورة جديدة', addCourseTitleArLbl: 'عنوان الدورة (عربي)', addCourseTitleEnLbl: 'عنوان الدورة (English)', addCourseDescArLbl: 'الوصف (عربي)', addCourseDescEnLbl: 'الوصف (English)', addCoursePriceLbl: 'السعر (ريال سعودي)', addCourseImgLbl: 'صورة الدورة', saveCourseBtn: 'حفظ الدورة',
                addLessonModalTitle: 'إضافة حصة جديدة', addLessonTitleArLbl: 'عنوان الحصة (عربي)', addLessonTitleEnLbl: 'عنوان الحصة (English)', addLessonTypeLbl: 'نوع المحتوى', lessonTypeVideo: 'فيديو', lessonTypeUrl: 'رابط', addLessonUrlLbl: 'رابط الحصة', addLessonDurationLbl: 'المدة (دقيقة)', addLessonXPLbl: 'نقاط الخبرة عند الإكمال', saveLessonBtn: 'حفظ الحصة',
                addAssignmentModalTitle: 'إضافة واجب جديد', addAssignmentTitleArLbl: 'عنوان الواجب (عربي)', addAssignmentTitleEnLbl: 'عنوان الواجب (English)', addAssignmentDescArLbl: 'الوصف (عربي)', addAssignmentDescEnLbl: 'الوصف (English)', addAssignmentXPLbl: 'نقاط الخبرة عند الموافقة', addAssignmentLessonLbl: 'ربط الواجب بحصة (اختياري)', saveAssignmentBtn: 'حفظ الواجب',
                addQuizModalTitle: 'إنشاء اختبار متقدم', addQuizTitleArLbl: 'عنوان الاختبار (عربي)', addQuizTitleEnLbl: 'عنوان الاختبار (English)', addQuizLessonLbl: 'ربط الاختبار بحصة (اختياري)', saveQuizBtn: 'حفظ الاختبار',
                manageCodesTitle: 'إدارة أكواد الاشتراك', newCodeLabel: 'إنشاء كود جديد', codeStartLabel: 'وقت البداية', codeEndLabel: 'وقت النهاية (اختياري)', createCodeBtn: 'إنشاء الكود',
                courseSuspendTitle: 'إيقاف الكود عن الدخول إلى الدورة', courseSuspendDurationLabel: 'مدة الإيقاف', suspend1d: 'يوم واحد', suspend3d: '3 أيام', suspend7d: '7 أيام', suspend30d: '30 يومًا', suspendCustom: 'حتى تاريخ ووقت محدد', suspendPermanent: 'حتى ألغي الإيقاف بنفسي', courseSuspendUntilLabel: 'ينتهي الإيقاف في', courseSuspendTimeNote: 'التاريخ والوقت حسب توقيت المملكة العربية السعودية.', courseSuspendReasonLabel: 'سبب الإيقاف (اختياري)', courseSuspendReasonPlaceholder: 'اكتب سبب الإيقاف...', confirmCourseSuspendLabel: 'إيقاف الدخول', mobileCoursesLabel: 'الدورات',
                
                editCoursePageTextsTitle: 'تعديل نصوص صفحة الدورات',
                editCPTCoursesPageTitleAr: 'عنوان الصفحة (عربي)', editCPTCoursesPageTitleEn: 'عنوان الصفحة (English)',
                editCPTBackCoursesAr: 'زر العودة (عربي)', editCPTBackCoursesEn: 'زر العودة (English)',
                editCPTLessonsLblAr: 'تسمية الحصص (عربي)', editCPTLessonsLblEn: 'تسمية الحصص (English)',
                editCPTHoursLblAr: 'تسمية الساعات (عربي)', editCPTHoursLblEn: 'تسمية الساعات (English)',
                editCPTQuizzesLblAr: 'تسمية الاختبارات (عربي)', editCPTQuizzesLblEn: 'تسمية الاختبارات (English)',
                editCPTStudentsLblAr: 'تسمية الطلاب (عربي)', editCPTStudentsLblEn: 'تسمية الطلاب (English)',
                editCPTLbTitleAr: 'عنوان الأوائل (عربي)', editCPTLbTitleEn: 'عنوان الأوائل (English)',
                editCPTLessonsTitleAr: 'عنوان الحصص (عربي)', editCPTLessonsTitleEn: 'عنوان الحصص (English)',
                editCPTChatTitleAr: 'عنوان الدردشة (عربي)', editCPTChatTitleEn: 'عنوان الدردشة (English)',
                editCPTChatPlaceholderAr: 'مكان الكتابة (عربي)', editCPTChatPlaceholderEn: 'مكان الكتابة (English)',
                editCPTEnrollBtnAr: 'زر الاشتراك (عربي)', editCPTEnrollBtnEn: 'زر الاشتراك (English)',
                editCPTLessonAr: 'كلمة حصة (عربي)', editCPTLessonEn: 'كلمة حصة (English)',
                editCPTQuizLabelAr: 'تسمية الاختبار (عربي)', editCPTQuizLabelEn: 'تسمية الاختبار (English)',
                editCPTCompletedAr: 'كلمة مكتمل (عربي)', editCPTCompletedEn: 'كلمة مكتمل (English)',
                editCPTEnrolledMsgAr: 'رسالة الاشتراك (عربي)', editCPTEnrolledMsgEn: 'رسالة الاشتراك (English)',
                editCPTAddCourseTitleAr: 'زر إضافة دورة (عربي)', editCPTAddCourseTitleEn: 'زر إضافة دورة (English)',
                editCPTManageCodesTitleAr: 'عنوان إدارة الأكواد (عربي)', editCPTManageCodesTitleEn: 'عنوان إدارة الأكواد (English)',
                saveCoursePageTextsBtn: 'حفظ التعديلات',

                // ===== NEW: Video Player Controls =====
                skipAd: 'تخطي الإعلان',
                speed: 'السرعة',
                quality: 'الجودة',
                seekFwd: 'تقديم 10 ثواني',
                seekBwd: 'ترجيع 10 ثواني',
                
                // Chat
                fullChatTitle: 'دردشة الدورة',
                
                confirmDelete: 'هل أنت متأكد من حذف هذا الإشعار؟', fillTitleBody: 'الرجاء إدخال العنوان والمحتوى', changesSaved: 'تم حفظ التعديلات بنجاح!', errorSaving: 'حدث خطأ أثناء الحفظ: '
            },
            en: {
                logoText: 'Ananas Academy',
                authTitle: 'Sign In', authLabel: 'Sign In',
                profileNameLabel: 'Display name', profileGenderLabel: 'Gender', profilePhoneLabel: 'Phone number (WhatsApp)',
                footerText: '© 2026 <span style="color:var(--accent1);">Ananas Academy</span> - All rights reserved',
                googleSignInLabel: 'Sign in with Google',
                autoSignUpHint: 'If you do not have an account, it will be created automatically.',
                emailPlaceholder: 'Email address', passPlaceholder: 'Password', emailSignInLabel: 'Login / Sign Up',
                optMale: 'Male', optFemale: 'Female',
                profilePhonePlaceholder: 'Phone number', profileNamePlaceholder: 'Full name', saveProfileLabel: 'Complete Sign Up',
                
                // Courses Page
                coursesPageTitle: 'Courses List', backToCoursesText: 'Back to List',
                cLessonsLbl: 'Lessons', cHoursLbl: 'Hours', cQuizzesLbl: 'Quizzes', cStudentsLbl: 'Students', cLeaderboardLbl: 'Leaderboard',
                lbTitle: 'Leaderboard', lessonsTitle: 'Course Lessons', chatTitle: 'Course Chat', chatPlaceholder: 'Type your message here...',
                enrollBtn: 'Enroll in Course', lesson: 'Lesson', quizLabel: 'Quiz:',
                completed: 'Completed', enrolledMsg: 'You are successfully enrolled in this course!',
                addCourseModalTitle: 'Add New Course', addCourseTitleArLbl: 'Course Title (Arabic)', addCourseTitleEnLbl: 'Course Title (English)', addCourseDescArLbl: 'Description (Arabic)', addCourseDescEnLbl: 'Description (English)', addCoursePriceLbl: 'Price (SAR)', addCourseImgLbl: 'Course Image', saveCourseBtn: 'Save Course',
                addLessonModalTitle: 'Add New Lesson', addLessonTitleArLbl: 'Lesson Title (Arabic)', addLessonTitleEnLbl: 'Lesson Title (English)', addLessonTypeLbl: 'Content Type', lessonTypeVideo: 'Video', lessonTypeUrl: 'URL', addLessonUrlLbl: 'Lesson URL', addLessonDurationLbl: 'Duration (Minutes)', addLessonXPLbl: 'XP Earned on Completion', saveLessonBtn: 'Save Lesson',
                addAssignmentModalTitle: 'Add New Assignment', addAssignmentTitleArLbl: 'Assignment Title (Arabic)', addAssignmentTitleEnLbl: 'Assignment Title (English)', addAssignmentDescArLbl: 'Description (Arabic)', addAssignmentDescEnLbl: 'Description (English)', addAssignmentXPLbl: 'XP Earned on Approval', addAssignmentLessonLbl: 'Link Assignment to Lesson (Optional)', saveAssignmentBtn: 'Save Assignment',
                addQuizModalTitle: 'Create Advanced Quiz', addQuizTitleArLbl: 'Quiz Title (Arabic)', addQuizTitleEnLbl: 'Quiz Title (English)', addQuizLessonLbl: 'Link Quiz to Lesson (Optional)', saveQuizBtn: 'Save Quiz',
                manageCodesTitle: 'Manage Enrollment Codes', newCodeLabel: 'Generate New Code', codeStartLabel: 'Start Time', codeEndLabel: 'End Time (Optional)', createCodeBtn: 'Generate Code',
                courseSuspendTitle: 'Suspend Course Access', courseSuspendDurationLabel: 'Suspension duration', suspend1d: '1 day', suspend3d: '3 days', suspend7d: '7 days', suspend30d: '30 days', suspendCustom: 'Until a specific date and time', suspendPermanent: 'Until I manually lift the suspension', courseSuspendUntilLabel: 'Suspension ends at', courseSuspendTimeNote: 'Date and time use Saudi Arabia time.', courseSuspendReasonLabel: 'Reason for suspension (optional)', courseSuspendReasonPlaceholder: 'Enter the suspension reason...', confirmCourseSuspendLabel: 'Suspend access', mobileCoursesLabel: 'Courses',
                
                editCoursePageTextsTitle: 'Edit Courses Page Texts',
                editCPTCoursesPageTitleAr: 'Page Title (Arabic)', editCPTCoursesPageTitleEn: 'Page Title (English)',
                editCPTBackCoursesAr: 'Back Button (Arabic)', editCPTBackCoursesEn: 'Back Button (English)',
                editCPTLessonsLblAr: 'Lessons Label (Arabic)', editCPTLessonsLblEn: 'Lessons Label (English)',
                editCPTHoursLblAr: 'Hours Label (Arabic)', editCPTHoursLblEn: 'Hours Label (English)',
                editCPTQuizzesLblAr: 'Quizzes Label (Arabic)', editCPTQuizzesLblEn: 'Quizzes Label (English)',
                editCPTStudentsLblAr: 'Students Label (Arabic)', editCPTStudentsLblEn: 'Students Label (English)',
                editCPTLbTitleAr: 'Leaderboard Title (Arabic)', editCPTLbTitleEn: 'Leaderboard Title (English)',
                editCPTLessonsTitleAr: 'Lessons Title (Arabic)', editCPTLessonsTitleEn: 'Lessons Title (English)',
                editCPTChatTitleAr: 'Chat Title (Arabic)', editCPTChatTitleEn: 'Chat Title (English)',
                editCPTChatPlaceholderAr: 'Chat Input (Arabic)', editCPTChatPlaceholderEn: 'Chat Input (English)',
                editCPTEnrollBtnAr: 'Enroll Button (Arabic)', editCPTEnrollBtnEn: 'Enroll Button (English)',
                editCPTLessonAr: 'Lesson (Arabic)', editCPTLessonEn: 'Lesson (English)',
                editCPTQuizLabelAr: 'Quiz Label (Arabic)', editCPTQuizLabelEn: 'Quiz Label (English)',
                editCPTCompletedAr: 'Completed (Arabic)', editCPTCompletedEn: 'Completed (English)',
                editCPTEnrolledMsgAr: 'Enrolled Message (Arabic)', editCPTEnrolledMsgEn: 'Enrolled Message (English)',
                editCPTAddCourseTitleAr: 'Add Course (Arabic)', editCPTAddCourseTitleEn: 'Add Course (English)',
                editCPTManageCodesTitleAr: 'Manage Codes (Arabic)', editCPTManageCodesTitleEn: 'Manage Codes (English)',
                saveCoursePageTextsBtn: 'Save Changes',

                // ===== NEW: Video Player Controls =====
                skipAd: 'Skip Ad',
                speed: 'Speed',
                quality: 'Quality',
                seekFwd: 'Seek Forward 10s',
                seekBwd: 'Seek Backward 10s',
                
                // Chat
                fullChatTitle: 'Course Chat',
                
                confirmDelete: 'Are you sure you want to delete this notification?', fillTitleBody: 'Please enter title and content', changesSaved: 'Changes saved successfully!', errorSaving: 'Error saving: '
            }
        };

        // ================================================================
        // 5. دوال الترجمة
        // ================================================================
        async function loadTranslations() {
            try {
                const doc = await db.collection('texts').doc('main').get();
                if (doc.exists) {
                    const remoteData = doc.data();
                    translations.ar = { ...DEFAULT_TEXTS.ar, ...(remoteData.ar || {}) };
                    translations.en = { ...DEFAULT_TEXTS.en, ...(remoteData.en || {}) };
                } else {
                    translations = JSON.parse(JSON.stringify(DEFAULT_TEXTS));
                    await db.collection('texts').doc('main').set(translations);
                }
            } catch (e) {
                console.error("Error loading translations, using defaults", e);
                translations = JSON.parse(JSON.stringify(DEFAULT_TEXTS));
            }
            applyTranslations(currentLang);
        }

        function applyTranslations(lang) {
            const t = translations[lang] || translations['ar'] || {};
            const dir = lang === 'ar' ? 'rtl' : 'ltr';
            document.documentElement.dir = dir; document.documentElement.lang = lang; document.body.dir = dir;

            safeSetText('logoText', t.logoText || 'Ananas Academy');
            
            safeSetText('authTitle', t.authTitle || 'Sign In');
            safeSetText('authLabel', t.authLabel || 'Sign In');
            safeSetText('googleSignInLabel', t.googleSignInLabel || 'Sign in with Google');
            safeSetPlaceholder('emailInput', t.emailPlaceholder || 'Email address');
            safeSetPlaceholder('passInput', t.passPlaceholder || 'Password');
            safeSetText('emailSignInBtn', t.emailSignInLabel || 'Login / Sign Up');
            safeSetText('autoSignUpHint', t.autoSignUpHint || 'If you do not have an account, it will be created automatically.');
            
            safeSetText('profileNameLabel', t.profileNameLabel || 'Display name');
            safeSetText('profileGenderLabel', t.profileGenderLabel || 'Gender');
            safeSetText('profilePhoneLabel', t.profilePhoneLabel || 'Phone number (WhatsApp)');
            safeSetText('optMale', t.optMale || 'Male'); safeSetText('optFemale', t.optFemale || 'Female');
            safeSetPlaceholder('profilePhone', t.profilePhonePlaceholder || 'Phone number');
            safeSetPlaceholder('profileName', t.profileNamePlaceholder || 'Full name');
            safeSetText('saveProfileBtn', t.saveProfileLabel || 'Complete Sign Up');

            // Courses Page
            safeSetText('coursesPageTitle', t.coursesPageTitle || 'Courses List');
            safeSetText('backToCoursesText', t.backToCoursesText || 'Back to List');
            safeSetText('cLessonsLbl', t.cLessonsLbl || 'Lessons');
            safeSetText('cHoursLbl', t.cHoursLbl || 'Hours');
            safeSetText('cQuizzesLbl', t.cQuizzesLbl || 'Quizzes');
            safeSetText('cStudentsLbl', t.cStudentsLbl || 'Students');
            safeSetText('cLeaderboardLbl', t.cLeaderboardLbl || 'Leaderboard');
            safeSetText('lbTitle', t.lbTitle || 'Leaderboard');
            safeSetText('lessonsTitle', t.lessonsTitle || 'Course Lessons');
            safeSetText('chatTitle', t.chatTitle || 'Course Chat');
            safeSetPlaceholder('fullChatInput', t.chatPlaceholder || 'Type your message here...');
            safeSetText('enrollBtn', t.enrollBtn || 'Enroll in Course');
            
            safeSetText('fullChatTitle', t.fullChatTitle || 'Course Chat');

            // Courses Admin
            safeSetText('addCourseModalTitle', t.addCourseModalTitle || 'Add New Course');
            safeSetText('addCourseTitleArLbl', t.addCourseTitleArLbl || 'Course Title (Arabic)');
            safeSetText('addCourseTitleEnLbl', t.addCourseTitleEnLbl || 'Course Title (English)');
            safeSetText('addCourseDescArLbl', t.addCourseDescArLbl || 'Description (Arabic)');
            safeSetText('addCourseDescEnLbl', t.addCourseDescEnLbl || 'Description (English)');
            safeSetText('addCoursePriceLbl', t.addCoursePriceLbl || 'Price (SAR)');
            safeSetText('addCourseImgLbl', t.addCourseImgLbl || 'Course Image');
            safeSetText('saveCourseBtn', t.saveCourseBtn || 'Save Course');

            safeSetText('addLessonModalTitle', t.addLessonModalTitle || 'Add New Lesson');
            safeSetText('addLessonTitleArLbl', t.addLessonTitleArLbl || 'Lesson Title (Arabic)');
            safeSetText('addLessonTitleEnLbl', t.addLessonTitleEnLbl || 'Lesson Title (English)');
            safeSetText('addLessonTypeLbl', t.addLessonTypeLbl || 'Content Type');
            safeSetText('lessonTypeVideo', t.lessonTypeVideo || 'Video');
            safeSetText('lessonTypeUrl', t.lessonTypeUrl || 'URL');
            safeSetText('addLessonUrlLbl', t.addLessonUrlLbl || 'Lesson URL');
            safeSetText('addLessonDurationLbl', t.addLessonDurationLbl || 'Duration (Minutes)');
            safeSetText('addLessonXPLbl', t.addLessonXPLbl || 'XP Earned');
            safeSetText('saveLessonBtn', t.saveLessonBtn || 'Save Lesson');

            safeSetText('addAssignmentModalTitle', t.addAssignmentModalTitle || 'Add New Assignment');
            safeSetText('addAssignmentTitleArLbl', t.addAssignmentTitleArLbl || 'Assignment Title (Arabic)');
            safeSetText('addAssignmentTitleEnLbl', t.addAssignmentTitleEnLbl || 'Assignment Title (English)');
            safeSetText('addAssignmentDescArLbl', t.addAssignmentDescArLbl || 'Description (Arabic)');
            safeSetText('addAssignmentDescEnLbl', t.addAssignmentDescEnLbl || 'Description (English)');
            safeSetText('addAssignmentXPLbl', t.addAssignmentXPLbl || 'XP Earned on Approval');
            safeSetText('addAssignmentLessonLbl', t.addAssignmentLessonLbl || 'Link Assignment to Lesson');
            safeSetText('saveAssignmentBtn', t.saveAssignmentBtn || 'Save Assignment');

            safeSetText('addQuizModalTitle', t.addQuizModalTitle || 'Create Advanced Quiz');
            safeSetText('addQuizTitleArLbl', t.addQuizTitleArLbl || 'Quiz Title (Arabic)');
            safeSetText('addQuizTitleEnLbl', t.addQuizTitleEnLbl || 'Quiz Title (English)');
            safeSetText('addQuizLessonLbl', t.addQuizLessonLbl || 'Link Quiz to Lesson (Optional)');
            safeSetText('saveQuizBtn', t.saveQuizBtn || 'Save Quiz');

            safeSetText('manageCodesTitle', t.manageCodesTitle || 'Manage Codes');
            safeSetText('newCodeLabel', t.newCodeLabel || 'New Code');
            safeSetText('codeStartLabel', t.codeStartLabel || 'Start Time');
            safeSetText('codeEndLabel', t.codeEndLabel || 'End Time (Optional)');
            safeSetText('createCodeBtn', t.createCodeBtn || 'Generate Code');

            safeSetText('courseSuspendTitle', t.courseSuspendTitle || 'Suspend Course Access');
            safeSetText('courseSuspendDurationLabel', t.courseSuspendDurationLabel || 'Suspension duration');
            safeSetText('suspendOpt1d', t.suspend1d || '1 day');
            safeSetText('suspendOpt3d', t.suspend3d || '3 days');
            safeSetText('suspendOpt7d', t.suspend7d || '7 days');
            safeSetText('suspendOpt30d', t.suspend30d || '30 days');
            safeSetText('suspendOptCustom', t.suspendCustom || 'Until a specific date and time');
            safeSetText('suspendOptPermanent', t.suspendPermanent || 'Until I manually lift the suspension');
            safeSetText('suspendChoice1d', t.suspend1d || 'يوم واحد');
            safeSetText('suspendChoice3d', t.suspend3d || '3 أيام');
            safeSetText('suspendChoice7d', t.suspend7d || '7 أيام');
            safeSetText('suspendChoice30d', t.suspend30d || '30 يومًا');
            safeSetText('suspendChoiceCustom', 'تاريخ ووقت محدد');
            safeSetText('suspendChoicePermanent', t.suspendPermanent || 'حتى ألغي الإيقاف بنفسي');
            safeSetText('courseSuspendUntilLabel', t.courseSuspendUntilLabel || 'Suspension ends at');
            safeSetText('courseSuspendTimeNote', t.courseSuspendTimeNote || 'Date and time use Saudi Arabia time.');
            safeSetText('courseSuspendReasonLabel', t.courseSuspendReasonLabel || 'Reason for suspension (optional)');
            safeSetPlaceholder('courseSuspendReason', t.courseSuspendReasonPlaceholder || 'Enter the suspension reason...');
            safeSetText('confirmCourseSuspendBtn', t.confirmCourseSuspendLabel || 'Suspend access');
            safeSetText('mobileCoursesLabel', t.mobileCoursesLabel || 'Courses');

            // Edit Courses Page Text Modal
            safeSetText('editCoursePageTextsTitle', t.editCoursePageTextsTitle || 'Edit Courses Page Texts');
            safeSetText('editCPTCoursesPageTitleArLabel', t.editCPTCoursesPageTitleAr || 'Page Title (Arabic)');
            safeSetText('editCPTCoursesPageTitleEnLabel', t.editCPTCoursesPageTitleEn || 'Page Title (English)');
            safeSetText('editCPTBackCoursesArLabel', t.editCPTBackCoursesAr || 'Back Button (Arabic)');
            safeSetText('editCPTBackCoursesEnLabel', t.editCPTBackCoursesEn || 'Back Button (English)');
            safeSetText('editCPTLessonsLblArLabel', t.editCPTLessonsLblAr || 'Lessons Label (Arabic)');
            safeSetText('editCPTLessonsLblEnLabel', t.editCPTLessonsLblEn || 'Lessons Label (English)');
            safeSetText('editCPTHoursLblArLabel', t.editCPTHoursLblAr || 'Hours Label (Arabic)');
            safeSetText('editCPTHoursLblEnLabel', t.editCPTHoursLblEn || 'Hours Label (English)');
            safeSetText('editCPTQuizzesLblArLabel', t.editCPTQuizzesLblAr || 'Quizzes Label (Arabic)');
            safeSetText('editCPTQuizzesLblEnLabel', t.editCPTQuizzesLblEn || 'Quizzes Label (English)');
            safeSetText('editCPTStudentsLblArLabel', t.editCPTStudentsLblAr || 'Students Label (Arabic)');
            safeSetText('editCPTStudentsLblEnLabel', t.editCPTStudentsLblEn || 'Students Label (English)');
            safeSetText('editCPTLbTitleArLabel', t.editCPTLbTitleAr || 'Leaderboard Title (Arabic)');
            safeSetText('editCPTLbTitleEnLabel', t.editCPTLbTitleEn || 'Leaderboard Title (English)');
            safeSetText('editCPTLessonsTitleArLabel', t.editCPTLessonsTitleAr || 'Lessons Title (Arabic)');
            safeSetText('editCPTLessonsTitleEnLabel', t.editCPTLessonsTitleEn || 'Lessons Title (English)');
            safeSetText('editCPTChatTitleArLabel', t.editCPTChatTitleAr || 'Chat Title (Arabic)');
            safeSetText('editCPTChatTitleEnLabel', t.editCPTChatTitleEn || 'Chat Title (English)');
            safeSetText('editCPTChatPlaceholderArLabel', t.editCPTChatPlaceholderAr || 'Chat Input (Arabic)');
            safeSetText('editCPTChatPlaceholderEnLabel', t.editCPTChatPlaceholderEn || 'Chat Input (English)');
            safeSetText('editCPTEnrollBtnArLabel', t.editCPTEnrollBtnAr || 'Enroll Button (Arabic)');
            safeSetText('editCPTEnrollBtnEnLabel', t.editCPTEnrollBtnEn || 'Enroll Button (English)');
            safeSetText('editCPTLessonArLabel', t.editCPTLessonAr || 'Lesson (Arabic)');
            safeSetText('editCPTLessonEnLabel', t.editCPTLessonEn || 'Lesson (English)');
            safeSetText('editCPTQuizLabelArLabel', t.editCPTQuizLabelAr || 'Quiz Label (Arabic)');
            safeSetText('editCPTQuizLabelEnLabel', t.editCPTQuizLabelEn || 'Quiz Label (English)');
            safeSetText('editCPTCompletedArLabel', t.editCPTCompletedAr || 'Completed (Arabic)');
            safeSetText('editCPTCompletedEnLabel', t.editCPTCompletedEn || 'Completed (English)');
            safeSetText('editCPTEnrolledMsgArLabel', t.editCPTEnrolledMsgAr || 'Enrolled Message (Arabic)');
            safeSetText('editCPTEnrolledMsgEnLabel', t.editCPTEnrolledMsgEn || 'Enrolled Message (English)');
            safeSetText('editCPTAddCourseTitleArLabel', t.editCPTAddCourseTitleAr || 'Add Course (Arabic)');
            safeSetText('editCPTAddCourseTitleEnLabel', t.editCPTAddCourseTitleEn || 'Add Course (English)');
            safeSetText('editCPTManageCodesTitleArLabel', t.editCPTManageCodesTitleAr || 'Manage Codes (Arabic)');
            safeSetText('editCPTManageCodesTitleEnLabel', t.editCPTManageCodesTitleEn || 'Manage Codes (English)');
            safeSetText('saveCoursePageTextsBtn', t.saveCoursePageTextsBtn || 'Save Changes');

            // ===== Video Player Translations =====
            document.getElementById('skipAdBtn').textContent = t.skipAd || 'Skip Ad';
            document.getElementById('speedBtn').innerHTML = '1x <i class="fas fa-caret-down"></i>';
            document.getElementById('qualityBtn').innerHTML = 'Auto <i class="fas fa-caret-down"></i>';

            safeSetInnerHTML('footerText', t.footerText || '© 2026 Ananas Academy - All rights reserved');
        }

        // ================================================================
        // 6. دوال إدارة الدورات (Logic for Admin + UI)
        // ================================================================
        // ===== Performance-optimized Courses Page =====
        // Keep course data cached in memory and never rebuild the entire grid just to update enrollment state.
        let coursesLoadInFlight = null;
        let coursesLastLoadedAt = 0;
        let coursesLastLoadedUid = null;
        let coursesRenderVersion = 0;
        let enrollmentLoadInFlight = null;
        let userEnrollmentMap = {};
        let enrollmentMapLoadedAt = 0;
        let enrollmentMapLoadedUid = null;

        async function loadCourses(force = false) {
            const uid = currentUser?.uid || null;
            const now = Date.now();
            if (!force && coursesLoadInFlight) return coursesLoadInFlight;

            // First paint: use a short-lived session cache when available, then refresh silently.
            if (!force && !coursesData?.length) {
                try {
                    const cached = JSON.parse(sessionStorage.getItem('ananas_courses_cache') || 'null');
                    if (cached && Array.isArray(cached.data) && (now - Number(cached.at || 0)) < 120000) {
                        coursesData = cached.data;
                        coursesLastLoadedAt = Number(cached.at || now);
                        coursesLastLoadedUid = uid;
                        renderCourses();
                    }
                } catch(e) { /* ignore cache errors */ }
            }

            if (!force && coursesData?.length && coursesLastLoadedUid === uid && (now - coursesLastLoadedAt) < 30000) {
                renderCourses();
                if (currentUser) refreshUserEnrollmentMap(false).then(() => updateCourseActionButtons()).catch(()=>{});
                // Do not block navigation on a refresh; only refresh in the background when stale.
                return;
            }

            if (force && coursesData?.length) renderCourses();

            coursesLoadInFlight = (async () => {
                try {
                    // Do NOT depend on createdAt/orderBy. Older courses may not have that field.
                    // Fetch the complete collection once, then sort safely in memory.
                    const snapshot = await db.collection('courses').get();
                    const nextCourses = [];
                    snapshot.forEach(doc => nextCourses.push({ id: doc.id, ...doc.data() }));
                    nextCourses.sort((a,b) => {
                        const av = a.createdAt?.seconds ? a.createdAt.seconds : (Date.parse(a.createdAt || '') || 0);
                        const bv = b.createdAt?.seconds ? b.createdAt.seconds : (Date.parse(b.createdAt || '') || 0);
                        return bv - av;
                    });
                    coursesData = nextCourses;
                    // Reconcile displayed counters with the real subcollections.
                    // Lesson count is derived from lessons; quiz count is derived from
                    // courses/{courseId}/quizzes instead of trusting the cached course.quizzes field.
                    await Promise.all(coursesData.map(async course => {
                        try {
                            const [ls, qs] = await Promise.all([
                                db.collection('courses').doc(course.id).collection('lessons').get(),
                                db.collection('courses').doc(course.id).collection('quizzes').get()
                            ]);
                            let mins = 0;
                            let lessonCount = 0;
                            ls.forEach(d => {
                                if ((d.data() || {}).deleted === true) return;
                                lessonCount++;
                                mins += getLessonDurationMinutes(d.data());
                            });
                            const liveQuizCount = qs.docs.filter(d => d.data()?.deleted !== true).length;
                            course.lessons = lessonCount;
                            course.totalMinutes = mins;
                            course.hours = mins / 60;
                            course.quizzes = liveQuizCount;
                            await db.collection('courses').doc(course.id).set({
                                lessons:lessonCount,
                                totalMinutes:mins,
                                hours:course.hours,
                                quizzes:liveQuizCount
                            },{merge:true});
                        } catch(e) {
                            console.warn('تعذر مزامنة عدادات الدورة:',course.id,e);
                        }
                    }));
                    coursesLastLoadedAt = Date.now();
                    coursesLastLoadedUid = uid;
                    try { sessionStorage.setItem('ananas_courses_cache', JSON.stringify({at:coursesLastLoadedAt,data:coursesData})); } catch(e) {}
                    renderCourses();
                } catch (error) {
                    console.error('Error loading courses:', error);
                    // Keep cached/visible cards intact on transient Firebase failures.
                    if (!coursesData?.length) renderCourses();
                } finally {
                    coursesLoadInFlight = null;
                }
            })();
            return coursesLoadInFlight;
        }

        async function refreshUserEnrollmentMap(force = false) {
            const uid = currentUser?.uid || null;
            if (!currentUser) {
                userEnrollmentMap = {};
                enrollmentMapLoadedUid = null;
                enrollmentMapLoadedAt = Date.now();
                return;
            }
            if (!force && enrollmentMapLoadedUid === uid && (Date.now() - enrollmentMapLoadedAt) < 30000) return;
            if (enrollmentLoadInFlight && !force) return enrollmentLoadInFlight;

            enrollmentLoadInFlight = (async () => {
                try {
                    const snap = await db.collection('users').doc(uid).collection('enrolledCourses').get();
                    const nextMap = {};
                    snap.forEach(doc => {
                        const data = doc.data() || {};
                        if (data.enrollmentActive === false) return;
                        nextMap[doc.id] = data;
                    });
                    userEnrollmentMap = nextMap;
                    enrollmentMapLoadedUid = uid;
                    enrollmentMapLoadedAt = Date.now();
                } catch(e) {
                    console.warn('تعذر تحميل اشتراكات المستخدم:', e);
                } finally {
                    enrollmentLoadInFlight = null;
                }
            })();
            return enrollmentLoadInFlight;
        }

        function getLessonDurationMinutes(data) {
            const l = data || {};
            if (l.deleted === true) return 0;
            const raw = l.duration ?? l.durationMinutes ?? l.minutes ?? 0;
            const minutes = Number(raw);
            return Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
        }

        function formatCourseDurationFromMinutes(minutesValue) {
            const totalMinutes = Math.max(0, Math.round(Number(minutesValue) || 0));
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;
            if (hours === 0) return `${minutes} دقيقة`;
            if (minutes === 0) return `${hours === 1 ? '1 ساعة' : hours === 2 ? 'ساعتان' : `${hours} ساعات`}`;
            const hourText = hours === 1 ? '1 ساعة' : hours === 2 ? 'ساعتان' : `${hours} ساعات`;
            return `${hourText} و ${minutes} دقيقة`;
        }

        function formatCourseDuration(hoursValue) {
            return formatCourseDurationFromMinutes((Number(hoursValue) || 0) * 60);
        }
