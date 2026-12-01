        async function recalculateCourseDuration(courseId, options = {}) {
            if (!courseId) return { lessons: 0, totalMinutes: 0, hours: 0 };
            const snap = await window.__aaGetCourseCollectionSnapshot(courseId,'lessons');
            let totalMinutes = 0;
            let lessonCount = 0;
            snap.forEach(d => {
                const minutes = getLessonDurationMinutes(d.data());
                if ((d.data() || {}).deleted === true) return;
                lessonCount++;
                totalMinutes += minutes;
            });
            const hours = totalMinutes / 60;
            const course = coursesData?.find(c => String(c.id) === String(courseId));
            if (course) {
                course.lessons = lessonCount;
                course.totalMinutes = totalMinutes;
                course.hours = hours;
            }
            if (options.persist !== false) {
                await db.collection('courses').doc(courseId).set({
                    lessons: lessonCount,
                    totalMinutes,
                    hours
                }, { merge: true });
            }
            if (options.render !== false) renderCourses?.();
            return { lessons: lessonCount, totalMinutes, hours };
        }
        window.recalculateCourseDuration = recalculateCourseDuration;

        function getCourseActionHTML(courseId) {
            if (!currentUser) return `<button type="button" class="btn btn-outline course-login-btn">تسجيل الدخول</button>`;
            const enrollment = userEnrollmentMap[courseId];
            if (enrollment && enrollment.enrollmentActive !== false) {
                const until = enrollment.subscriptionSuspendedUntil?.toDate
                    ? enrollment.subscriptionSuspendedUntil.toDate()
                    : (enrollment.subscriptionSuspendedUntil ? new Date(enrollment.subscriptionSuspendedUntil) : null);
                const suspended = enrollment.subscriptionSuspended === true &&
                    (!until || until.getTime() > Date.now());
                if (suspended) {
                    return `<button class="btn course-suspended" onclick="openCourse('${courseId}')">الاشتراك موقوف</button>`;
                }
                return `<button class="btn btn-primary" onclick="openCourse('${courseId}')">الدخول للدورة</button>`;
            }
            return `<button class="btn btn-primary" onclick="openCourse('${courseId}')">الاشتراك في الدورة</button>`;
        }

        function updateCourseActionButtons() {
            const grid = document.getElementById('coursesGridContainer');
            if (!grid) return;
            grid.querySelectorAll('.course-enroll-action[data-course-id]').forEach(slot => {
                const id = slot.dataset.courseId;
                const next = getCourseActionHTML(id);
                if (slot.innerHTML !== next) slot.innerHTML = next;
            });
        }

        function renderCourses() {
            const renderId = ++coursesRenderVersion;
            setMobileNavActive('courses');
            const grid = document.getElementById('coursesGridContainer');
            if (!grid) return;
            const t = translations[currentLang] || translations['ar'] || {};

            if (!coursesData || coursesData.length === 0) {
                if (!grid.children.length) {
                    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-muted);">${isAdmin ? '🚀 لا توجد دورات. انقر على "إضافة دورة جديدة".' : '🚀 لا توجد دورات متاحة حالياً.'}</div>`;
                }
                return;
            }

            // Build one HTML string, then commit once. This is considerably cheaper than
            // creating and inserting hundreds of individual nodes and avoids visual flicker.
            const html = coursesData.map(course => {
                const title = course.titleAr || '';
                const desc = course.descAr || '';
                const image = course.image
                    ? `<img src="${escapeHtml(course.image)}" alt="" loading="lazy" decoding="async" fetchpriority="low">`
                    : `<i class="fas ${escapeHtml(course.imgIcon || 'fa-graduation-cap')}"></i>`;
                const admin = isAdmin ? `<div class="admin-actions-overlay admin-only show" data-course-admin-actions="1" aria-label="إجراءات الدورة"><button type="button" class="btn-icon" onclick="editCourse('${course.id}')" title="تعديل الدورة" aria-label="تعديل الدورة"><i class="fas fa-pen-to-square" aria-hidden="true"></i></button><button type="button" class="btn-icon delete" onclick="deleteCourse('${course.id}')" title="حذف الدورة" aria-label="حذف الدورة"><i class="fas fa-trash-can" aria-hidden="true"></i></button></div>` : '';
                return `<div class="course-card" data-course-id="${escapeHtml(course.id)}">
                    <div class="course-img">${image}</div>${admin}
                    <div class="course-body">
                        <h3>${escapeHtml(title)}</h3>
                        <p>${escapeHtml(desc)}</p>
                        <div class="course-meta">
                            <span><i class="fas fa-book-open" aria-hidden="true"></i><span>${Math.max(0, Number(course.lessons)||0)} ${t.cLessonsLbl||'Lessons'}</span></span>
                            <span><i class="fas fa-clock" aria-hidden="true"></i><span>${formatCourseDurationFromMinutes(Number(course.totalMinutes) || (Number(course.hours)||0)*60)}</span></span>
                            <span><i class="fas fa-tasks" aria-hidden="true"></i><span>${Math.max(0, Number(course.quizzes)||0)} ${t.cQuizzesLbl||'Quizzes'}</span></span>
                        </div>
                        <span class="course-price">${escapeHtml(course.price || 0)} ر.س</span>
                        <div class="course-actions"><span class="course-enroll-action" data-course-id="${escapeHtml(course.id)}">${getCourseActionHTML(course.id)}</span></div>
                    </div>
                </div>`;
            }).join('');

            // If a newer render was requested while this one was being built, abort it.
            if (renderId !== coursesRenderVersion) return;
            if (grid.innerHTML !== html) grid.innerHTML = html;

            // Bind the dynamically-rendered course login buttons directly so
            // they always open the existing authentication popup.
            grid.querySelectorAll('.course-login-btn').forEach(button => {
                button.onclick = event => {
                    event.preventDefault();
                    event.stopPropagation();
                    window.triggerAuth?.();
                };
            });

            // Do not block the first paint on enrollment lookup.
            if (currentUser && enrollmentMapLoadedUid !== currentUser.uid) {
                refreshUserEnrollmentMap(false).then(() => updateCourseActionButtons()).catch(()=>{});
            }
        }

        function triggerAuth() {
            if (!currentUser) {
                const popup = document.getElementById('authPopup');
                if (!popup) return;
                popup.classList.add('active');
                document.getElementById('authStep1')?.style.setProperty('display', 'block');
                document.getElementById('authStep2')?.style.setProperty('display', 'none');
                const status = document.getElementById('authStatus');
                if (status) status.textContent = '';
            }
        }
        // Expose the existing login helper so dynamically-rendered course-card buttons
        // always invoke the same login flow.
        window.triggerAuth = triggerAuth;

        // Final delegated handler for course-card login buttons.
        // Use exactly the same authentication-page opener as the top navigation
        // button. Stop older document-level click handlers from touching the
        // popup, which previously caused the double/ghost transition state.
        if (!window.__aaCourseLoginDelegatedHandler) {
            window.__aaCourseLoginDelegatedHandler = true;
            document.addEventListener('click', function(event) {
                const button = event.target?.closest?.('.course-login-btn');
                if (!button) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                (window.__aaOpenAuthPopup || window.triggerAuth)?.();
            }, true);
        }

        // === إضافة / تعديل الدورة ===
        document.getElementById('addCourseBtn').addEventListener('click', () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'إضافة الدورات متاحة للمشرف فقط.');
            editingCourseId = null;
            document.getElementById('addCourseModalTitle').textContent = translations[currentLang]?.addCourseModalTitle || 'Add New Course';
            document.getElementById('addCourseTitleAr').value = '';
            document.getElementById('addCourseTitleEn').value = '';
            document.getElementById('addCourseDescAr').value = '';
            document.getElementById('addCourseDescEn').value = '';
            document.getElementById('addCoursePrice').value = '';
            document.getElementById('addCourseImg').value = '';
            document.getElementById('addCourseModal').classList.add('active');
        });

        window.editCourse = function(courseId) {
            editingCourseId = courseId;
            const course = coursesData.find(c => c.id === courseId);
            if (!course) return;
            document.getElementById('addCourseModalTitle').textContent = translations[currentLang]?.editCourseModalTitle || 'Edit Course';
            document.getElementById('addCourseTitleAr').value = course.titleAr || '';
            document.getElementById('addCourseTitleEn').value = course.titleEn || '';
            document.getElementById('addCourseDescAr').value = course.descAr || '';
            document.getElementById('addCourseDescEn').value = course.descEn || '';
            document.getElementById('addCoursePrice').value = course.price || '';
            document.getElementById('addCourseImg').value = '';
            document.getElementById('addCourseModal').classList.add('active');
        };

        window.saveCourse = async function() {
            const titleAr = safeGetValue('addCourseTitleAr');
            const titleEn = safeGetValue('addCourseTitleEn');
            const descAr = safeGetValue('addCourseDescAr');
            const descEn = safeGetValue('addCourseDescEn');
            const price = safeGetValue('addCoursePrice');
            const file = safeGetFile('addCourseImg');

            if(!titleAr) return showCustomAlert('خطأ', 'الرجاء إدخال عنوان الدورة.');

            let imageUrl = '';
            if (file) {
                imageUrl = await uploadImage(file);
                if(!imageUrl) return;
            }

            const courseData = {
                titleAr, titleEn: titleAr, descAr, descEn: descAr, price: parseFloat(price) || 0,
                imgIcon: 'fa-graduation-cap', lessons: 0, hours: 0, quizzes: 0,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            if(imageUrl) courseData.image = imageUrl;

            try {
                if(editingCourseId) {
                    await db.collection('courses').doc(editingCourseId).update(courseData);
                    try { sessionStorage.removeItem('ananas_courses_cache'); } catch(e) {}
                    showCustomAlert('تم التعديل', 'تم تعديل الدورة بنجاح!');
                } else {
                    await db.collection('courses').add(courseData);
                    try { sessionStorage.removeItem('ananas_courses_cache'); } catch(e) {}
                    showCustomAlert('تم الإضافة', 'تم إضافة الدورة بنجاح!');
                }
                document.getElementById('addCourseModal').classList.remove('active');
                loadCourses(true); // Refresh list
            } catch (error) {
                showCustomAlert('خطأ', 'حدث خطأ أثناء الحفظ: ' + error.message);
            }
        };

        window.deleteCourse = async function(courseId) {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'حذف الدورات متاح للمشرف فقط.');
            showCustomConfirm('تأكيد الحذف', 'هل أنت متأكد من حذف هذه الدورة؟ (سيتم حذف كل محتواها)', async () => {
                try {
                    await db.collection('courses').doc(courseId).delete();
                    showCustomAlert('تم الحذف', 'تم حذف الدورة.');
                    loadCourses(true);
                } catch (error) {
                    showCustomAlert('خطأ', 'خطأ أثناء الحذف: ' + error.message);
                }
            });
        };

        // === عرض تفاصيل الدورة ===
        window.openCourse = async function(courseId) {
            // Allow only if user is logged in
            if (!currentUser) { triggerAuth(); return; }

            // Explicitly entering a course from the Courses page always starts at Overview.
            // The persisted-route restoration is reserved for application/session restore.
            window.__openingCourseFromCourses = true;
            
            // ===== Skip code for Admin =====
            if (isAdmin) {
                try {
                    return await openCourseContent(courseId);
                } finally {
                    window.__openingCourseFromCourses = false;
                }
            }

            const course = coursesData.find(c => c.id === courseId);
            if (!course) { window.__openingCourseFromCourses = false; return; }

            // ===== Course access suspension check (linked to the CODE used for this enrollment) =====
            const enrollmentRef = db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId);
            const existingEnrollment = await enrollmentRef.get();
            const existingEnrollmentData = existingEnrollment.exists ? (existingEnrollment.data() || {}) : {};
            // Preserve the enrollment document after a code expires or is deleted.
            // Only an explicitly inactive record is treated as unsubscribed.
            let isEnrolled = existingEnrollment.exists && existingEnrollmentData.enrollmentActive !== false;

            if (isEnrolled) {
                const enrollment = existingEnrollmentData;
                let codeId = enrollment.codeId || null;
                // Backward compatibility: older enrollments only stored codeUsed.
                // Resolve the original code once so its suspension applies to existing subscribers too.
                if (!codeId && enrollment.codeUsed) {
                    try {
                        const legacyCodeSnap = await db.collection('courses').doc(courseId).collection('codes')
                            .where('code', '==', enrollment.codeUsed).limit(1).get();
                        if (!legacyCodeSnap.empty) {
                            codeId = legacyCodeSnap.docs[0].id;
                            try { await enrollmentRef.update({codeId}); } catch(e) {}
                        }
                    } catch(e) { console.warn('تعذر ربط الاشتراك القديم بالكود:', e); }
                }
                if (codeId) {
                    const codeRef = db.collection('courses').doc(courseId).collection('codes').doc(codeId);
                    const codeSnap = await codeRef.get();
                    if (codeSnap.exists) {
                        const codeData = codeSnap.data() || {};
                        const until = codeData.suspendedUntil?.toDate ? codeData.suspendedUntil.toDate() : (codeData.suspendedUntil ? new Date(codeData.suspendedUntil) : null);
                        const userBlock = (Array.isArray(codeData.blockedUsers)?codeData.blockedUsers:[]).find(x=>String(typeof x==='string'?x:x?.uid)===String(currentUser.uid));
                        const userBlockUntil = userBlock?.suspendedUntil ? new Date(userBlock.suspendedUntil) : null;
                        const userBlocked = !!userBlock && (!userBlockUntil || userBlockUntil.getTime()>Date.now());
                        if(userBlocked){
                            const userUntilText=userBlockUntil?userBlockUntil.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):'حتى يتم إلغاء الإيقاف يدويًا';
                            const userReason=userBlock.reason?`\nالسبب: ${userBlock.reason}`:'';
                            showCustomAlert('تم إيقاف اشتراكك',`اشتراكك في هذه الدورة موقوف حاليًا.\nينتهي الإيقاف: ${userUntilText}${userReason}`);
                            return;
                        }
                        if(userBlock && userBlockUntil && userBlockUntil.getTime()<=Date.now()){
                            try{ const remaining=(Array.isArray(codeData.blockedUsers)?codeData.blockedUsers:[]).filter(x=>String(typeof x==='string'?x:x?.uid)!==String(currentUser.uid)); await db.collection('courses').doc(courseId).collection('codes').doc(codeId).update({blockedUsers:remaining}); }catch(e){}
                        }
                        const stillBlocked = !!codeData.disabled && (!until || until.getTime() > Date.now());
                        if (stillBlocked) {
                            const untilText = until ? until.toLocaleString('ar-SA', {timeZone:'Asia/Riyadh'}) : 'حتى يتم إلغاء الإيقاف يدويًا';
                            const reasonText = codeData.suspensionReason ? `\nالسبب: ${codeData.suspensionReason}` : '';
                            showCustomAlert('تم إيقاف اشتراكك', `اشتراكك في هذه الدورة موقوف حاليًا.\nينتهي الإيقاف: ${untilText}${reasonText}`);
                            return;
                        }
                        // Expired suspension: automatically restore the code and access.
                        if (codeData.disabled && until && until.getTime() <= Date.now()) {
                            try {
                                await codeRef.update({disabled:false, suspendedUntil:null, suspensionReason:null, suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()});
                            } catch(e) { console.warn('تعذر تنظيف إيقاف الكود المنتهي:', e); }
                        }
                    }
                }
            }

            // If not enrolled, we ask for code
            if (!isEnrolled) {
                // Use our custom modal instead of prompt
                await new Promise(async (resolve) => {
                    const modal = document.getElementById('enrollCodeModal');
                    const input = document.getElementById('enrollCodeInput');
                    const submitBtn = document.getElementById('enrollCodeSubmitBtn');
                    const t = translations[currentLang] || translations['ar'] || {};
                    
                    // Reset fields and show the agreement inside the same code-entry modal.
                    input.value = '';
                    const termsBox = document.getElementById('enrollCodeTermsAgreement');
                    const termsCheck = document.getElementById('enrollCodeTermsAgree');
                    const termsLink = document.getElementById('enrollCodeTermsLink');
                    if (termsCheck) termsCheck.checked = false;
                    if (termsBox) termsBox.style.display = 'none';
                    if (termsLink) termsLink.onclick = async (ev) => {
                        ev.preventDefault();
                        window.pendingEnrollmentCourseId = courseId;
                        await openEnrollmentTermsPreview();
                    };
                    try {
                        const termsSnap = await db.collection('courses').doc(courseId).get();
                        const terms = (termsSnap.exists && Array.isArray(termsSnap.data()?.termsAndConditions)) ? termsSnap.data().termsAndConditions : [];
                        if (termsBox) termsBox.style.display = terms.length ? 'flex' : 'none';
                    } catch(e) {
                        if (termsBox) termsBox.style.display = 'none';
                    }
                    modal.classList.add('active');
                    input.focus();

                    const cleanup = () => {
                        modal.classList.remove('active');
                        submitBtn.onclick = null;
                        const termsBox = document.getElementById('enrollCodeTermsAgreement');
                        const termsCheck = document.getElementById('enrollCodeTermsAgree');
                        if (termsBox) termsBox.style.display = 'none';
                        if (termsCheck) termsCheck.checked = false;
                        resolve();
                    };

                    const handleSubmit = async () => {
                        const enteredCode = input.value.trim();
                        if (!enteredCode) {
                            showCustomAlert('تنبيه', t.enterEnrollCode || 'أدخل كود الاشتراك للوصول للدورة:');
                            return;
                        }

                        // Verify Code in Firestore
                        try {
                            const archivedInputCode = await window.isCodePermanentlyArchived(courseId,enteredCode);
                            if(archivedInputCode){
                                showCustomAlert('خطأ','هذا الكود تم حذفه أو أرشفته سابقًا ولا يمكن استخدامه للاشتراك.');
                                return;
                            }
                            const codeSnapshot = await db.collection('courses').doc(courseId).collection('codes')
                                .where('code', '==', enteredCode).get();
                            
                            if (codeSnapshot.empty) {
                                showCustomAlert('خطأ', t.invalidCode || 'الكود غير صحيح أو منتهي الصلاحية.');
                                return;
                            }

                            let validCodeFound = false;
                            let codeDoc = null;

                            codeSnapshot.forEach(doc => {
                                const data = doc.data();
                                const now = new Date();
                                const start = data.startTime ? data.startTime.toDate() : new Date(0);
                                const end = data.endTime ? data.endTime.toDate() : new Date(8640000000000000);

                                const suspensionUntil = data.suspendedUntil ? (data.suspendedUntil.toDate ? data.suspendedUntil.toDate() : new Date(data.suspendedUntil)) : null;
                                const suspensionActive = !!data.disabled && (!suspensionUntil || suspensionUntil.getTime() > now.getTime());
                                const wasRemovedFromThisCode = Array.isArray(data.revokedUsers) && data.revokedUsers.some(x => String(typeof x === 'string' ? x : x?.uid) === String(currentUser.uid));
                                if (wasRemovedFromThisCode) return;
                                if (!suspensionActive && start <= now && end >= now && (data.usedCount || 0) < (data.maxUses || 1)) {
                                    validCodeFound = true;
                                    codeDoc = doc;
                                }
                            });

                            if (!validCodeFound) {
                                showCustomAlert('خطأ', t.codeExpired || 'الكود غير صحيح أو انتهت صلاحيته أو تم استخدامه بالكامل.');
                                return;
                            }

                            // A user blocked from the course by a previously used code cannot bypass the suspension with another code.
                            const existingEnrollForBlockCheck = await db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId).get();
                            if(existingEnrollForBlockCheck.exists){
                                const previous=existingEnrollForBlockCheck.data()||{};
                                const previousCodeId=previous.codeId;
                                if(previousCodeId){
                                    try{
                                        const prevSnap=await db.collection('courses').doc(courseId).collection('codes').doc(previousCodeId).get();
                                        const prevData=prevSnap.exists?(prevSnap.data()||{}):{};
                                        const pb=(Array.isArray(prevData.blockedUsers)?prevData.blockedUsers:[]).find(x=>String(typeof x==='string'?x:x?.uid)===String(currentUser.uid));
                                        if(pb){ const pu=pb.suspendedUntil?new Date(pb.suspendedUntil):null; if(!pu||pu.getTime()>Date.now()){ const pt=pu?pu.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):'حتى يتم إلغاء الإيقاف يدويًا'; const pr=pb.reason?`\nالسبب: ${pb.reason}`:''; showCustomAlert('تم إيقاف اشتراكك',`اشتراكك في هذه الدورة موقوف حاليًا.\nينتهي الإيقاف: ${pt}${pr}`); return; } }
                                    }catch(e){}
                                }
                            }
                            // Terms must be accepted in the same code-entry modal before enrollment is finalized.
                            const termsSnap = await db.collection('courses').doc(courseId).get();
                            const courseTerms = (termsSnap.exists && Array.isArray(termsSnap.data()?.termsAndConditions)) ? termsSnap.data().termsAndConditions : [];
                            const termsAgreement = document.getElementById('enrollCodeTermsAgree');
                            if (courseTerms.length && (!termsAgreement || !termsAgreement.checked)) {
                                showCustomAlert('تنبيه','يجب الموافقة على جميع الشروط والأحكام للمتابعة.');
                                return;
                            }
                            // Process enrollment
                            const authProfile = (firebase.auth && firebase.auth().currentUser) || currentUser || {};
                            let profileName = authProfile.displayName || 'مستخدم';
                            let profileEmail = authProfile.email || '';
                            let profilePhone = '';
                            let profileGender = '';
                            try {
                                const profileSnap = await db.collection('users').doc(currentUser.uid).get();
                                if (profileSnap.exists) {
                                    const profile = profileSnap.data() || {};
                                    profileName = profile.displayName || profile.name || profileName;
                                    profileEmail = profile.email || profileEmail;
                                    profilePhone = profile.phone || '';
                                    profileGender = profile.gender || '';
                                }
                            } catch(profileError) { console.warn('تعذر تحميل بيانات الحساب للكود:', profileError); }
                            const usedByInfo = { uid: currentUser.uid, email: profileEmail, name: profileName, phone: (typeof profilePhone !== 'undefined' ? profilePhone : ''), gender: (typeof profileGender !== 'undefined' ? profileGender : '') };
                            await db.runTransaction(async transaction => {
                                const codeRef = db.collection('courses').doc(courseId).collection('codes').doc(codeDoc.id);
                                const fresh = await transaction.get(codeRef);
                                if(!fresh.exists) throw new Error('الكود غير موجود.');
                                const freshData=fresh.data()||{};
                                const freshUsed=Number(freshData.usedCount||0);
                                const freshRevoked=Array.isArray(freshData.revokedUsers)?freshData.revokedUsers:[];
                                if(freshRevoked.some(x=>String(typeof x==='string'?x:x?.uid)===String(currentUser.uid))) throw new Error('لا يمكن استخدام هذا الكود مرة أخرى لهذا الحساب.');
                                if(freshUsed>=1 || (Array.isArray(freshData.usedBy)&&freshData.usedBy.length>=1)) throw new Error('تم استخدام هذا الكود بالفعل.');
                                transaction.update(codeRef,{usedCount:1,usedBy:[currentUser.uid],usedByInfo:[usedByInfo]});
                            });

                            // Reactivate the existing enrollment instead of replacing it.
                            // This preserves all existing progress/history fields.
                            await db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId).set({
                                enrollmentActive: true,
                                enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
                                codeUsed: enteredCode,
                                codeId: codeDoc.id,
                                termsAccepted: courseTerms.length ? true : false,
                                termsAcceptedAt: courseTerms.length ? firebase.firestore.FieldValue.serverTimestamp() : null,
                                termsSnapshot: courseTerms.slice(),
                                termsVersion: termsSnap.exists ? (termsSnap.data()?.termsUpdatedAt || null) : null,
                                reactivatedAt: existingEnrollment.exists ? firebase.firestore.FieldValue.serverTimestamp() : null,
                                subscriptionEndedAt: firebase.firestore.FieldValue.delete(),
                                previousSubscriptionEndReason: firebase.firestore.FieldValue.delete(),
                                accessBlocked: firebase.firestore.FieldValue.delete(),
                                codeDeleted: firebase.firestore.FieldValue.delete(),
                                accessBlockReason: firebase.firestore.FieldValue.delete(),
                                accessUpdatedAt: firebase.firestore.FieldValue.delete(),
                                blockedUntil: firebase.firestore.FieldValue.delete(),
                                blockReason: firebase.firestore.FieldValue.delete(),
                                subscriptionSuspended: firebase.firestore.FieldValue.delete(),
                                subscriptionSuspendedUntil: firebase.firestore.FieldValue.delete(),
                                subscriptionSuspensionReason: firebase.firestore.FieldValue.delete(),
                                subscriptionSuspensionMode: firebase.firestore.FieldValue.delete(),
                                subscriptionSuspensionUpdatedAt: firebase.firestore.FieldValue.delete(),
                                subscriptionSuspensionUpdatedBy: firebase.firestore.FieldValue.delete(),
                                subscriptionDeleted: firebase.firestore.FieldValue.delete(),
                                subscriptionDeletedReason: firebase.firestore.FieldValue.delete(),
                                subscriptionDeletedAt: firebase.firestore.FieldValue.delete()
                            }, {merge:true});

                            isEnrolled = true;
                            userEnrollmentMap[courseId] = { enrolledAt: new Date(), codeUsed: enteredCode };
                            cleanup();
                            enrollmentMapLoadedAt = 0;
                            await renderCourses();
                            showCustomAlert('تم الاشتراك', t.enrollSuccess || 'تم الاشتراك بنجاح! يمكنك الآن بدء التعلم.');
                            await openCourseContent(courseId);
                            window.__openingCourseFromCourses = false;
                        } catch (error) {
                            window.__openingCourseFromCourses = false;
                            showCustomAlert('خطأ', 'حدث خطأ أثناء التحقق من الكود: ' + error.message);
                        }
                    };

                    submitBtn.onclick = handleSubmit;
                    input.addEventListener('keypress', (e) => {
                        if (e.key === 'Enter') handleSubmit();
                    });
                });
                return;
            }

            // Already enrolled, open content
            try {
                await openCourseContent(courseId);
            } finally {
                window.__openingCourseFromCourses = false;
            }
        };

        // Helper function to actually open the course content (Overview)
        async function openCourseContent(courseId) {
            const course = coursesData.find(c => c.id === courseId);
            if (!course) return;
            if (!isAdmin && currentUser) {
                const accessRef = db.collection('users').doc(currentUser.uid).collection('enrolledCourses').doc(courseId);
                const accessSnap = await accessRef.get();
                if (accessSnap.exists && accessSnap.data().accessBlocked === true) {
                    const b = accessSnap.data();
                    const until = b.blockedUntil?.toDate ? b.blockedUntil.toDate() : (b.blockedUntil ? new Date(b.blockedUntil) : null);
                    if (!until || until.getTime() > Date.now()) {
                        showCustomAlert('تم إيقاف الدخول', `تم إيقاف دخولك إلى هذه الدورة${b.blockReason ? `\nالسبب: ${b.blockReason}` : ''}`);
                        return;
                    }
                    await accessRef.update({accessBlocked:false, blockedUntil:null, blockReason:null});
                }
            }

            activeCourseId = courseId;
            document.getElementById('coursesGridContainer').style.display = 'none';
            const coursesHeader = document.getElementById('coursesListPageHeader');
            if (coursesHeader) coursesHeader.classList.add('course-list-header-hidden');
            const view = document.getElementById('courseDetailView');
            if (view) view.style.display = 'flex';
            setMobileNavActive('overview');
            
            const t = translations[currentLang] || translations['ar'] || {};
            document.getElementById('courseDetailTitle').textContent = course.titleAr || '';
            document.getElementById('courseDetailSubtitle').textContent = course.descAr || '';
            
            // Update Overview Stats
            document.getElementById('overviewTitle').textContent = course.titleAr || '';
            document.getElementById('overviewDesc').textContent = course.descAr || '';
            const imgEl = document.getElementById('overviewImg');
            if (course.image) { imgEl.src = course.image; } else { imgEl.src = 'https://i.postimg.cc/q7Frnj7k/image.png'; }
            document.getElementById('ovLessons').textContent = Math.max(0, Number(course.lessons) || 0);
            document.getElementById('ovHours').textContent = formatCourseDurationFromMinutes(Number(course.totalMinutes) || (Number(course.hours)||0)*60);
            const ovHoursLabel = document.getElementById('cHoursLbl');
            if (ovHoursLabel) ovHoursLabel.textContent = '';
            // The authoritative quiz count comes from the actual quizzes subcollection.
            const cachedQuizCount = Math.max(0, Number(course.quizzes) || 0);
            document.getElementById('ovQuizzes').textContent = cachedQuizCount;
            recalculateCourseDuration(courseId, { render: false }).then(result => {
                course.lessons = result.lessons;
                course.totalMinutes = result.totalMinutes;
                course.hours = result.hours;
                document.getElementById('ovLessons').textContent = result.lessons;
                document.getElementById('ovHours').textContent = formatCourseDurationFromMinutes(result.totalMinutes);
                const card = document.querySelector(`.course-card[data-course-id=\"${CSS.escape(String(courseId))}\"]`);
                const meta = card?.querySelector('.fa-clock')?.parentElement;
                if (meta) meta.innerHTML = `<i class=\"fas fa-clock\"></i> ${formatCourseDurationFromMinutes(result.totalMinutes)}`;
                try { sessionStorage.setItem('ananas_courses_cache', JSON.stringify({at:Date.now(),data:coursesData})); } catch(e) {}
            }).catch(e => console.warn('تعذر تحديث مدة الدورة مباشرة:', courseId, e));
            try {
                const quizCountSnap = await window.__aaGetCourseCollectionSnapshot(courseId,'quizzes');
                const liveQuizCount = quizCountSnap.docs.filter(d => d.data()?.deleted !== true).length;
                document.getElementById('ovQuizzes').textContent = liveQuizCount;
                if (Number(course.quizzes) !== liveQuizCount) {
                    course.quizzes = liveQuizCount;
                    await db.collection('courses').doc(courseId).set({quizzes:liveQuizCount},{merge:true}).catch(()=>{});
                    try { sessionStorage.setItem('ananas_courses_cache', JSON.stringify({at:Date.now(),data:coursesData})); } catch(e) {}
                }
            } catch(e) {
                console.warn('تعذر تحديث عداد اختبارات الدورة:', courseId, e);
            }
            
            // Switch Views: always reset every course sub-view before showing the overview.
            // This prevents a previously-open dashboard/page from remaining visible underneath
            // the overview when entering another course.
            const overviewView = document.getElementById('courseOverviewContainer');
            const dashboardView = document.getElementById('courseDashboard');
            if (overviewView) overviewView.style.display = 'block';
            if (dashboardView) dashboardView.style.display = 'none';
            document.getElementById('courseLearningView').classList.remove('active');
            document.getElementById('fullChatPage').classList.remove('active');
            document.getElementById('courseLessonsPage').classList.remove('active');
            document.getElementById('courseLessonPlayerPage').classList.remove('active');
            document.getElementById('courseQuizzesPage').style.display = 'none';
            document.getElementById('courseAssignmentsPage').style.display = 'none';
            document.getElementById('courseChatPage').style.display = 'none';
            document.getElementById('courseAssignmentDetailPage')?.classList.remove('active');
            currentCoursePage = 'overview';
            
            // Reset video & sidebar
            if(ytPlayer) {
                ytPlayer.destroy();
                ytPlayer = null;
                ytPlayerReady = false;
                isVideoLoaded = false;
            }
            document.getElementById('activeLessonQuizzes').innerHTML = '';

            const enrollActionContainer=document.getElementById('enrollActionContainer'); if(enrollActionContainer) enrollActionContainer.innerHTML = `<span style="color: var(--text-muted);">${t.enrolledMsg || 'You are enrolled!'} ✅</span>`;
        }

        // === بدء التعلم (Switch to Split View) ===
        document.getElementById('startLearningBtn').addEventListener('click', function() {
            if (!activeCourseId) return;
            // Use the single course-page switcher so the overview can never remain visible.
            switchCoursePage('dashboard');
            setMobileNavActive('dashboard');
        });
