        // تحديث زر إضافة الاختبار
        document.getElementById('addQuizBtn').addEventListener('click', async () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'إضافة الاختبارات متاحة للمشرف فقط.');
            if(!activeCourseId) return showCustomAlert('تنبيه', 'الرجاء فتح الدورة أولاً.');
            
            // Reset Form
            document.getElementById('addQuizTitleAr').value = '';
            document.getElementById('addQuizTitleEn').value = '';
            document.getElementById('questionsContainer').innerHTML = '';
            document.getElementById('addQuizLessonId').value = '';

            await populateQuizLessonSelect(activeCourseId,'');
            
            // Add one default question
            addQuestionToForm();

            document.getElementById('addQuizModalTitle').textContent = translations[currentLang]?.addQuizModalTitle || 'Create Advanced Quiz';
            document.getElementById('addQuizModal').classList.add('active');

            // Reset the save function
            const originalSave = window.saveQuiz;
            window.saveQuiz = async function() {
                if(!isAdmin) return showCustomAlert('غير مسموح', 'حفظ الاختبارات متاح للمشرف فقط.');
                const titleAr = safeGetValue('addQuizTitleAr');
                const titleEn = safeGetValue('addQuizTitleEn');
                const lessonId = safeGetSelectVal('addQuizLessonId') || null;
                if(!titleAr) return showCustomAlert('خطأ', 'الرجاء إدخال عنوان الاختبار.');
                
                // Collect questions
                const container = document.getElementById('questionsContainer');
                const questionItems = container.querySelectorAll('.question-item');
                const finalQuestions = [];
                for(let item of questionItems) {
                    const qAr = item.querySelector('.q-ar').value.trim();
                    const qEn = qAr;
                    const type = item.querySelector('.q-type').value;
                    
                    // Get correct answer from radio buttons
                    const selectedRadio = item.querySelector('input.correct-answer:checked');
                    const checkedRow = selectedRadio?.closest('.quiz-option-row');
                    let correctAnswer = checkedRow
                        ? (checkedRow.querySelector('.q-option')?.value || '').trim()
                        : (selectedRadio?.value || '').trim();
                    if(type === 'truefalse' && selectedRadio) correctAnswer = selectedRadio.value;

                    const xpReward = parseInt(item.querySelector('.q-xp').value) || 0;
                    const fileInput = item.querySelector('.q-image');
                    let imageUrl = '';
                    if(fileInput && fileInput.files && fileInput.files[0]) {
                        imageUrl = await uploadImage(fileInput.files[0]);
                        if(!imageUrl) return showCustomAlert('خطأ', 'خطأ في رفع صورة السؤال.');
                    }
                    
                    // Build Options
                    const options = [];
                    if(type === 'mcq') {
                        const optInputs = item.querySelectorAll('.q-option');
                        optInputs.forEach(inp => {
                            const val = inp.value.trim();
                            if(val) options.push(val);
                        });
                        if(options.length < 2) return showCustomAlert('خطأ', 'يجب إضافة خيارين على الأقل لأسئلة الاختيار من متعدد.');
                        if(!selectedRadio || !String(correctAnswer).trim()) return showCustomAlert('خطأ', 'الرجاء تحديد الإجابة الصحيحة لسؤال الاختيار من متعدد.');
                    }
                    if(!qAr) {
                        showCustomAlert('خطأ', 'الرجاء ملء نص السؤال بالعربية.');
                        return;
                    }
                    finalQuestions.push({
                        questionAr: qAr, questionEn: qEn, type, options, correctAnswer, xpReward, image: imageUrl
                    });
                }
                if(finalQuestions.length === 0) return showCustomAlert('خطأ', 'يجب إضافة سؤال واحد على الأقل.');
                
                try {
                    const quizData = { titleAr, titleEn: titleAr, lessonId, questions: finalQuestions };
                    await db.collection('courses').doc(activeCourseId).collection('quizzes').add(quizData);
                    
                    await db.collection('courses').doc(activeCourseId).update({
                        quizzes: firebase.firestore.FieldValue.increment(1)
                    });
                    
                    document.getElementById('addQuizModal').classList.remove('active');
                    window.__aaInvalidateCourseReadCache?.(activeCourseId,'quizzes');
                    loadQuizzesForCourse(activeCourseId);
                    loadQuizzesPage(activeCourseId);
                    if(activeLessonId) loadQuizzesForLesson(activeCourseId, activeLessonId);
                    loadCourses();
                    showCustomAlert('تم الحفظ', 'تم حفظ الاختبار بنجاح!');
                } catch (error) { showCustomAlert('خطأ', 'خطأ: ' + error.message); }
            };
        });

        document.getElementById('addQuestionBtn').addEventListener('click', function() {
            addQuestionToForm();
        });

        function addQuestionToForm(data, idx) {
            const container=document.getElementById('questionsContainer');
            const div=document.createElement('div');
            div.className='question-item quiz-builder-card';
            div.dataset.correctGroup='correct-radio-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
            const type=data?.type||'mcq', qAr=data?.questionAr||'', qEn=data?.questionAr||data?.questionEn||'', xp=data?.xpReward??10, opts=Array.isArray(data?.options)?[...data.options]:[];
            let correct=data?.correctAnswer||'';
            const group=div.dataset.correctGroup;
            const inputValue=v=>escapeHtml(String(v??''));
            let html=`
              <div class="quiz-builder-head"><div><span class="quiz-builder-index"></span><strong>السؤال</strong></div><button type="button" class="quiz-builder-remove" title="حذف السؤال"> <i class="fas fa-trash"></i> </button></div>
              <div class="quiz-builder-grid">
                <div><label>السؤال بالعربية</label><textarea class="q-ar" rows=3 placeholder="اكتب نص السؤال بالعربية">${inputValue(qAr)}</textarea></div>
                
                <div><label>نوع السؤال</label><select class="q-type"><option value="mcq" ${type==='mcq'?'selected':''}>اختيار من متعدد</option><option value="truefalse" ${type==='truefalse'?'selected':''}>صح / خطأ</option></select></div>
                <div><label>نقاط الخبرة</label><input type="number" min="0" class="q-xp" value="${Number(xp)||0}" placeholder="10"></div>
              </div>
              <div class="options-wrapper"></div>
              <div class="quiz-builder-image"><label>صورة السؤال (اختياري)</label><input type="file" class="q-image" accept="image/*"></div>
            `;
            div.innerHTML=html;
            container.appendChild(div);
            const typeSelect=div.querySelector('.q-type');
            const renderOptions=()=>{
                const wrap=div.querySelector('.options-wrapper');
                if(typeSelect.value==='truefalse') wrap.innerHTML=`<div class="quiz-options-title"><span>الإجابة الصحيحة</span><small>اختر إجابة واحدة</small></div><div class="truefalse-grid"><label class="correct-choice"><input class="correct-answer" type="radio" name="${group}" value="صح" ${correct==='صح'?'checked':''}><span><i class="fas fa-check"></i> صح</span></label><label class="correct-choice"><input class="correct-answer" type="radio" name="${group}" value="خطأ" ${correct==='خطأ'?'checked':''}><span><i class="fas fa-xmark"></i> خطأ</span></label></div>`;
                else {
                    const values=opts.length?opts:['',''];
                    wrap.innerHTML=`<div class="quiz-options-title"><span>الخيارات</span><small>اختر الدائرة بجانب الإجابة الصحيحة</small></div><div class="options-list"></div><button type="button" class="quiz-add-option"><i class="fas fa-plus"></i> إضافة خيار</button>`;
                    const list=wrap.querySelector('.options-list');
                    values.forEach(v=>addQuizOptionRow(list,group,v,v===correct));
                    wrap.querySelector('.quiz-add-option').onclick=()=>addQuizOptionRow(list,group,'',false,true);
                }
            };
            typeSelect.onchange=()=>{correct='';opts.length=0;renderOptions();};
            div.querySelector('.quiz-builder-remove').onclick=()=>{div.remove();refreshQuizBuilderIndexes();};
            renderOptions();
            refreshQuizBuilderIndexes();
        }
        function addQuizOptionRow(list,group,value='',checked=false,focusNew=false){
            const row=document.createElement('div');row.className='quiz-option-row';
            row.innerHTML=`<label class="quiz-radio"><input class="correct-answer" type="radio" name="${group}" value="${escapeHtml(value)}" ${checked?'checked':''}><span></span></label><input type="text" class="q-option" value="${escapeHtml(value)}" placeholder="اكتب الخيار هنا"><button type="button" class="quiz-remove-option" title="حذف الخيار"><i class="fas fa-trash"></i></button>`;
            const text=row.querySelector('.q-option'),radio=row.querySelector('.correct-answer');
            const selectThis=()=>{ radio.checked=true; radio.value=text.value.trim(); row.classList.add('is-correct'); list.querySelectorAll('.quiz-option-row').forEach(r=>{if(r!==row)r.classList.remove('is-correct');}); };
            row.addEventListener('click',e=>{if(e.target.closest('.quiz-remove-option'))return;selectThis();});
            text.addEventListener('input',()=>{if(radio.checked)radio.value=text.value.trim();});
            radio.addEventListener('change',selectThis);
            row.querySelector('.quiz-remove-option').onclick=()=>{row.remove();};
            list.appendChild(row);
            if(checked) selectThis();
            if(focusNew)requestAnimationFrame(()=>text.focus());
        }
        function refreshQuizBuilderIndexes(){document.querySelectorAll('#questionsContainer .question-item').forEach((el,i)=>{const x=el.querySelector('.quiz-builder-index');if(x)x.textContent=`${i+1}`;});}

        /* Keep backward compatibility for any inline handlers from older stored DOM. */
        window.toggleOptions=function(select){const item=select.closest('.question-item');if(!item)return;const type=select.value;item.querySelector('.q-type').value=type;item.querySelector('.options-wrapper').innerHTML='';item.dataset.correctGroup=item.dataset.correctGroup||('correct-radio-'+Date.now());if(type==='mcq'){const wrap=item.querySelector('.options-wrapper');wrap.innerHTML=`<div class="quiz-options-title"><span>الخيارات</span><small>اختر الإجابة الصحيحة</small></div><div class="options-list"></div><button type="button" class="quiz-add-option"><i class="fas fa-plus"></i> إضافة خيار</button>`;const list=wrap.querySelector('.options-list');addQuizOptionRow(list,item.dataset.correctGroup);addQuizOptionRow(list,item.dataset.correctGroup);wrap.querySelector('.quiz-add-option').onclick=()=>addQuizOptionRow(list,item.dataset.correctGroup,'',false,true);}else{item.querySelector('.options-wrapper').innerHTML=`<div class="quiz-options-title"><span>الإجابة الصحيحة</span></div><div class="truefalse-grid"><label class="correct-choice"><input class="correct-answer" type="radio" name="${item.dataset.correctGroup}" value="صح"><span>صح</span></label><label class="correct-choice"><input class="correct-answer" type="radio" name="${item.dataset.correctGroup}" value="خطأ"><span>خطأ</span></label></div>`;}};
        window.addOption=function(btn){const item=btn.closest('.question-item');const list=item?.querySelector('.options-list');if(item&&list)addQuizOptionRow(list,item.dataset.correctGroup,'',false,true);};

        // === إدارة الواجبات (Original Sidebar) ===
        async function loadAssignmentsForCourse(courseId) {
            const container = document.getElementById('assignmentsListContainer');
            const t = translations[currentLang] || translations['ar'] || {};
            container.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;"><h4 style="font-weight:700; margin:0;">الواجبات والتصاميم</h4></div>`;
            try {
                const snap = await window.__aaGetCourseCollectionSnapshot(courseId,'assignments');
                const liveAssignmentDocs=snap.docs.filter(d=>d.data()?.deleted!==true).sort((a,b)=>{const av=a.data()?.createdAt;const bv=b.data()?.createdAt;const am=typeof av?.toMillis==='function'?av.toMillis():(av?Date.parse(av):0);const bm=typeof bv?.toMillis==='function'?bv.toMillis():(bv?Date.parse(bv):0);return bm-am;});
                if(!liveAssignmentDocs.length) {
                    container.innerHTML += `<p style="color:var(--text-muted);">لا توجد واجبات مضافة بعد.</p>`;
                    return;
                }
                liveAssignmentDocs.forEach(doc => {
                    const a = doc.data();
                    const item = document.createElement('div'); 
                    item.className = 'sidebar-lesson-item';
                    item.style.cursor = 'default';
                    item.style.flexDirection = 'column';
                    item.style.alignItems = 'flex-start';
                    item.innerHTML = `
                        <div style="width:100%; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div class="l-title">${a.titleAr || 'واجب'}</div>
                                <div class="l-dur">${a.descAr || a.descEn || ''} | XP: ${a.xpReward || 0}</div>
                            </div>
                            ${isAdmin ? `
                            <div class="admin-actions">
                                <button onclick="event.stopPropagation(); deleteAssignment('${courseId}', '${doc.id}')" class="delete"><i class="fas fa-trash"></i></button>
                            </div>` : ''}
                        </div>
                        <div style="width:100%; margin-top:10px; border-top:1px solid var(--border); padding-top:10px;">
                            <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:10px;"><strong>التصميمات المرفوعة:</strong></p>
                            <div class="submissions-grid" style="display:flex; flex-wrap:wrap; gap:10px;">
                    `;
                    
                    // Render submissions if exist
                    const submissions = (Array.isArray(a.submissions)?a.submissions:[]).filter(sub=>sub&&sub.deleted!==true);
                    if(submissions.length === 0) {
                        item.innerHTML += `<p style="color:var(--text-muted); font-size:0.8rem;">لا توجد أعمال مرفوعة بعد.</p>`;
                    } else {
                        submissions.forEach(sub => {
                            if(!isAdmin && sub.userId !== currentUser?.uid) return;
                            if(!sub.approved && !isAdmin) {
                                if(sub.userId === currentUser?.uid) {
                                    item.innerHTML += `
                                        <div style="background:var(--bg-secondary); padding:10px; border-radius:var(--radius); border:1px solid var(--border); width:120px; text-align:center;">
                                            <div style="font-weight:600; font-size:0.8rem; margin-bottom:5px;">${sub.userName || 'طالب'} (قيد المراجعة)</div>
                                            <button type="button" onclick="openPlatformImageViewer('${sub.imageUrl}','${(sub.userName||'عمل مرفوع').replace(/'/g,"\'")}')" style="display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in;"><img src="${sub.imageUrl}" style="width:100%; height:auto; border-radius:8px; max-height:100px; object-fit:cover;"></button>
                                        </div>
                                    `;
                                }
                            } else if(sub.approved || isAdmin) {
                                item.innerHTML += `
                                    <div style="background:var(--bg-secondary); padding:10px; border-radius:var(--radius); border:1px solid var(--border); width:120px; text-align:center;">
                                        <div style="font-weight:600; font-size:0.8rem; margin-bottom:5px;">${sub.userName || 'طالب'} ${sub.approved ? '✅' : ''}</div>
                                        <button type="button" onclick="openPlatformImageViewer('${sub.imageUrl}','${(sub.userName||'عمل مرفوع').replace(/'/g,"\'")}')" style="display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in;"><img src="${sub.imageUrl}" style="width:100%; height:auto; border-radius:8px; max-height:100px; object-fit:cover;"></button>
                                        ${isAdmin && !sub.approved ? `<button onclick="approveSubmission('${courseId}', '${doc.id}', '${sub.userId}')" class="btn" style="margin-top:5px; padding:4px 10px; font-size:0.7rem; background:#2ecc71; color:#fff; border:none; border-radius:10px; cursor:pointer;">موافقة</button>` : ''}
                                    </div>
                                `;
                            }
                        });
                    }
                    item.innerHTML += `
                            </div>
                            ${currentUser ? `
                            <div style="margin-top:10px; width:100%;">
                                <input type="file" id="uploadDesign_${doc.id}" accept="image/*" style="display:none;">
                                <button onclick="document.getElementById('uploadDesign_${doc.id}').click()" class="btn btn-outline" style="padding:8px 16px; font-size:0.85rem;"><i class="fas fa-cloud-upload-alt"></i> رفع صورة الواجب</button>
                                <span id="uploadStatus_${doc.id}" style="font-size:0.8rem; color:var(--text-muted); margin-right:10px;"></span>
                            </div>` : ''}
                        </div>
                    `;
                    container.appendChild(item);

                    // Handle file upload for student
                    const fileInput = document.getElementById(`uploadDesign_${doc.id}`);
                    if(fileInput) {
                        fileInput.onchange = async (e) => {
                            const file = e.target.files[0];
                            if(!file) return;
                            const statusEl = document.getElementById(`uploadStatus_${doc.id}`);
                            statusEl.textContent = 'جاري الرفع...';
                            const url = await uploadImage(file);
                            if(url) {
                                const assignmentRef = db.collection('courses').doc(courseId).collection('assignments').doc(doc.id);
                                await assignmentRef.update({
                                    submissions: firebase.firestore.FieldValue.arrayUnion({
                                        userId: currentUser.uid,
                                        userName: currentUser.displayName || 'زائر',
                                        imageUrl: url,
                                        approved: false
                                    })
                                });
                                statusEl.textContent = 'تم الرفع بنجاح!';
                                window.__aaInvalidateCourseReadCache?.(courseId,'assignments');
                                loadAssignmentsForCourse(courseId);
                                loadAssignmentsPage(courseId);
                            } else {
                                statusEl.textContent = 'فشل الرفع.';
                            }
                        };
                    }
                });
            } catch(e) { console.error(e); }
        }

        window.deleteAssignment = async function(courseId, assignId) {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'حذف الواجبات متاح للمشرف فقط.');
            showCustomConfirm('تأكيد الحذف', 'هل أنت متأكد من حذف هذا الواجب؟', async () => {
                await db.collection('courses').doc(courseId).collection('assignments').doc(assignId).delete();
                document.querySelector(`#fullPageAssignmentsContainer .assignment-full-card[data-id="${assignId}"]`)?.remove();
                if(!document.querySelector('#fullPageAssignmentsContainer .assignment-full-card')) document.getElementById('fullPageAssignmentsContainer').innerHTML='<p style="color:var(--text-muted);text-align:center;padding:60px 20px;">لا توجد واجبات مضافة بعد.</p>';
                window.__aaInvalidateCourseReadCache?.(courseId,'assignments');
                loadAssignmentsForCourse(courseId);
            });
        };

        document.getElementById('addAssignmentBtn').addEventListener('click', async () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'إضافة الواجبات متاحة للمشرف فقط.');
            if(!activeCourseId) return showCustomAlert('تنبيه', 'الرجاء فتح الدورة أولاً.');
            
            document.getElementById('addAssignmentModalTitle').textContent = translations[currentLang]?.addAssignmentModalTitle || 'Add New Assignment';
            document.getElementById('addAssignmentTitleAr').value = '';
            document.getElementById('addAssignmentTitleEn').value = '';
            document.getElementById('addAssignmentDescAr').value = '';
            document.getElementById('addAssignmentDescEn').value = '';
            document.getElementById('addAssignmentXP').value = 50;
            
            // Populate Lessons Dropdown
            const select = document.getElementById('addAssignmentLessonId');
            select.innerHTML = '<option value="">بدون حصة</option>';
            const snap = await db.collection('courses').doc(activeCourseId).collection('lessons').orderBy('order', 'asc').get();
            snap.forEach(d => {
                const l = d.data();
                const opt = document.createElement('option');
                opt.value = d.id;
                opt.textContent = currentLang === 'ar' ? l.titleAr : l.titleEn;
                select.appendChild(opt);
            });
            
            document.getElementById('addAssignmentModal').classList.add('active');

            const originalSave = window.saveAssignment;
            window.saveAssignment = async function() {
                if(!isAdmin) return showCustomAlert('غير مسموح', 'حفظ الواجبات متاح للمشرف فقط.');
            if(!isAdmin) return showCustomAlert('غير مسموح', 'حفظ الواجبات متاح للمشرف فقط.');
                const titleAr = safeGetValue('addAssignmentTitleAr');
                const titleEn = safeGetValue('addAssignmentTitleEn');
                const descAr = safeGetValue('addAssignmentDescAr');
                const descEn = safeGetValue('addAssignmentDescEn');
                const xpReward = parseInt(safeGetValue('addAssignmentXP')) || 50;
                const lessonId = safeGetSelectVal('addAssignmentLessonId') || null;

                if(!titleAr) return showCustomAlert('خطأ', 'الرجاء إدخال عنوان الواجب.');

                try {
                    const assignData = { 
                        titleAr, titleEn: titleAr, descAr, descEn: descAr, 
                        xpReward: xpReward,
                        lessonId: lessonId,
                        submissions: [],
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    };
                    await db.collection('courses').doc(activeCourseId).collection('assignments').add(assignData);
                    document.getElementById('addAssignmentModal').classList.remove('active');
                    window.__aaInvalidateCourseReadCache?.(activeCourseId,'assignments');
                    loadAssignmentsForCourse(activeCourseId);
                    loadAssignmentsPage(activeCourseId);
                    window.saveAssignment = originalSave;
                    showCustomAlert('تم الحفظ', 'تم حفظ الواجب بنجاح!');
                } catch (error) { showCustomAlert('خطأ', 'خطأ: ' + error.message); }
            };
        });

        // === إدارة الأكواد ===
        function ensureCodeEndFieldVisible(){
            const modal=document.getElementById('manageCodesModal');
            if(!modal) return;
            let end=document.getElementById('codeEndDate');
            const start=document.getElementById('codeStartDate');
            const grid=start?.closest('div[style*="grid-template-columns"]');
            if(!end && grid){
                const cell=document.createElement('div');
                cell.innerHTML='<label id="codeEndLabel">وقت النهاية (اختياري)</label><input type="datetime-local" id="codeEndDate">';
                grid.appendChild(cell);
                end=cell.querySelector('#codeEndDate');
            }
            if(end){
                end.style.removeProperty('display');
                end.style.visibility='visible';
                end.style.opacity='1';
                end.disabled=false;
                const label=end.parentElement?.querySelector('#codeEndLabel');
                if(label){
                    label.style.removeProperty('display');
                    label.style.visibility='visible';
                    label.textContent=currentLang==='en'?'End Time (Optional)':'وقت النهاية (اختياري)';
                }
                const cell=end.parentElement;
                if(cell){
                    cell.style.removeProperty('display');
                    cell.style.visibility='visible';
                    cell.style.opacity='1';
                }
            }
        }
        document.getElementById('manageCodesBtn').addEventListener('click', () => {
            if(!isAdmin) return showCustomAlert('غير مسموح', 'إدارة الأكواد متاحة للمشرف فقط.');
            if(!activeCourseId) return showCustomAlert('تنبيه', 'الرجاء فتح الدورة أولاً.');
            ensureCodeEndFieldVisible();
            document.getElementById('manageCodesModal').classList.add('active');
            requestAnimationFrame(ensureCodeEndFieldVisible);
            loadCodesForCourse(activeCourseId);
        });

        async function loadCodesForCourse(courseId) {
            if (!isAdmin) return;
            const tbody = document.getElementById('codesTableBody');
            try {
                const snap = await db.collection('courses').doc(courseId).collection('codes').orderBy('createdAt', 'desc').get();
                if(snap.empty) {
                    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--text-muted);">لا توجد أكواد بعد.</td></tr>';
                    return;
                }
                let html = '';
                snap.forEach(doc => {
                    const c = doc.data() || {};
                    const start = c.startTime ? (c.startTime.toDate ? c.startTime.toDate() : new Date(c.startTime)).toLocaleString('ar-SA') : '-';
                    const end = c.endTime ? (c.endTime.toDate ? c.endTime.toDate() : new Date(c.endTime)).toLocaleString('ar-SA') : '-';
                    const expired = c.endTime && (c.endTime.toDate ? c.endTime.toDate() : new Date(c.endTime)).getTime() < Date.now();
                    const disabled = !!c.disabled;
                    const blockedUsersCount = Array.isArray(c.blockedUsers) ? c.blockedUsers.filter(x=>x && x.uid).length : 0;
                    const suspendedUntil = c.suspendedUntil ? (c.suspendedUntil.toDate ? c.suspendedUntil.toDate() : new Date(c.suspendedUntil)) : null;
                    const suspensionActive = disabled && (!suspendedUntil || suspendedUntil.getTime() > Date.now());
                    const full = (c.usedCount || 0) >= (c.maxUses || 1);
                    const status = suspensionActive ? `<span style="color:#e74c3c;font-weight:700">موقوف للجميع${suspendedUntil ? ' حتى '+suspendedUntil.toLocaleString('ar-SA') : ''}</span>` : blockedUsersCount ? `<span style="color:#e67e22;font-weight:700">موقوف جزئيًا (${blockedUsersCount})</span>` : expired ? '<span style="color:#e67e22">منتهي</span>' : full ? '<span style="color:#e67e22">مكتمل الاستخدام</span>' : '<span style="color:#16a085">نشط</span>';
                    const toggleLabel = suspensionActive ? 'إلغاء الإيقاف' : 'إيقاف';
                    const toggleClass = suspensionActive ? 'success' : 'danger';
                    html += `<tr data-code-row="${doc.id}">
                        <td><strong>${String(c.code || '').replace(/</g,'&lt;')}</strong></td>
                        <td>${start}</td><td>${end}</td>
                        <td>${c.usedCount || 0}/${c.maxUses || 1}</td>
                        <td>${status}</td>
                        <td><div class="code-actions">
                            <button class="code-action-btn ${toggleClass}" onclick="toggleEnrollmentCode('${doc.id}', ${suspensionActive})">${toggleLabel}</button>
                            ${(c.usedBy && c.usedBy.length) ? `<button class="code-action-btn" onclick="manageCodeUsers('${doc.id}')">المستخدمون (${c.usedBy.length})</button>` : ''}
                            <button class="code-action-btn danger" onclick="deleteEnrollmentCode('${doc.id}')">حذف</button>
                        </div></td>
                    </tr>`;
                });
                tbody.innerHTML = html;
            } catch(e) { console.error(e); showCustomAlert('خطأ','تعذر تحميل الأكواد.'); }
        }

        window.deleteEnrollmentCode = async function(codeId) {
            if (!isAdmin || !activeCourseId) return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
            showCustomConfirm('حذف الكود', 'هل أنت متأكد من حذف هذا الكود نهائيًا؟ لن يستطيع أي شخص استخدامه بعد الحذف.', async () => {
                try {
                    await db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId).delete();
                    const row = document.querySelector(`[data-code-row="${codeId}"]`);
                    if (row) row.remove();
                    const body = document.getElementById('codesTableBody');
                    if (body && !body.querySelector('tr[data-code-row]')) body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">لا توجد أكواد بعد.</td></tr>';
                    showCustomAlert('تم الحذف','تم حذف الكود نهائيًا.');
                } catch(e) { showCustomAlert('خطأ','تعذر حذف الكود: '+e.message); }
            });
        };

        let courseSuspendTargetCodeId = null;
        let courseSuspendEditing = false;
        let courseSuspendUsersCache = [];
        window.toggleEnrollmentCode = async function(codeId, currentlySuspended) {
            if (!isAdmin || !activeCourseId) return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
            const codeRef = db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId);
            if (currentlySuspended) {
                try {
                    await codeRef.update({disabled:false,suspendedUntil:null,suspensionReason:null,suspensionUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),blockedUsers:[]});
                    await loadCodesForCourse(activeCourseId);
                    showCustomAlert('تم الإلغاء','تم إلغاء إيقاف الكود بالكامل.');
                } catch(e) { showCustomAlert('خطأ','تعذر إلغاء إيقاف الكود: '+e.message); }
                return;
            }
            courseSuspendTargetCodeId = codeId;
            courseSuspendEditing = false;
            const codeSnap = await codeRef.get();
            if (!codeSnap.exists) return showCustomAlert('خطأ','الكود غير موجود.');
            const code = codeSnap.data() || {};
            document.getElementById('suspendCodeLabel').textContent = `الكود: ${code.code || codeId}`;
            document.getElementById('courseSuspendDuration').value = '1d';
            document.querySelectorAll('.suspend-duration-choice').forEach(b=>b.classList.toggle('active',b.dataset.duration==='1d'));
            document.getElementById('courseSuspendUntil').value = '';
            document.getElementById('courseSuspendReason').value = code.suspensionReason || '';
            document.getElementById('courseSuspendCustomWrap').style.display = 'none';
            const users = Array.isArray(code.usedByInfo) ? code.usedByInfo : [];
            courseSuspendUsersCache = users.filter(u=>u && u.uid);
            renderSuspendUserChoices(code.blockedUsers || []);
            document.getElementById('courseAccessSuspendModal').classList.add('active');
        };

        function renderSuspendUserChoices(existingBlocked=[]) {
            const list=document.getElementById('codeSuspendUsersList');
            const count=document.getElementById('codeSuspendSelectedCount');
            if(!list) return;
            if(!courseSuspendUsersCache.length){
                list.innerHTML='<div style="padding:12px;text-align:center;color:var(--text-muted)">لا يوجد حسابات استخدمت هذا الكود بعد.</div>';
                if(count) count.textContent='تم تحديد 0 حساب';
                return;
            }
            const blockedSet=new Set((existingBlocked||[]).map(x=>typeof x==='string'?x:x?.uid).filter(Boolean));
            list.innerHTML=courseSuspendUsersCache.map((u,i)=>{
                const uid=String(u.uid);
                const name=String(u.name||'مستخدم').replace(/</g,'&lt;');
                const email=String(u.email||'لا يوجد بريد').replace(/</g,'&lt;');
                return `<label class="code-suspend-user"><input type="checkbox" class="suspend-user-check" value="${uid}" ${blockedSet.has(uid)?'checked':''}><span class="code-suspend-user-meta"><strong>${name}</strong><small>${email}</small></span></label>`;
            }).join('');
            list.querySelectorAll('.suspend-user-check').forEach(x=>x.addEventListener('change',updateSuspendSelectedCount));
            updateSuspendSelectedCount();
        }
        function updateSuspendSelectedCount(){
            const n=document.querySelectorAll('#codeSuspendUsersList .suspend-user-check:checked').length;
            const total=document.querySelectorAll('#codeSuspendUsersList .suspend-user-check').length;
            const el=document.getElementById('codeSuspendSelectedCount');
            if(el) el.textContent=`تم تحديد ${n} من ${total} حساب`;
        }
        document.getElementById('suspendSelectAllBtn')?.addEventListener('click',function(){
            const boxes=[...document.querySelectorAll('#codeSuspendUsersList .suspend-user-check')];
            const all=boxes.length && boxes.every(x=>x.checked);
            boxes.forEach(x=>x.checked=!all); this.textContent=all?'تحديد الكل':'إلغاء تحديد الكل'; updateSuspendSelectedCount();
        });

        window.manageCodeUsers = async function(codeId) {
            if (!isAdmin || !activeCourseId) return showCustomAlert('غير مسموح','هذه العملية للمشرف فقط.');
            const modal = document.getElementById('codeUsersModal');
            const list = document.getElementById('codeUsersList');
            list.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-muted)">جاري تحميل المستخدمين...</div>';
            modal.classList.add('active');
            try {
                const codeSnap = await db.collection('courses').doc(activeCourseId).collection('codes').doc(codeId).get();
                if (!codeSnap.exists) return showCustomAlert('خطأ','الكود غير موجود.');
                const code = codeSnap.data() || {};
                const users = Array.isArray(code.usedBy) ? code.usedBy : [];
                const info = Array.isArray(code.usedByInfo) ? code.usedByInfo : [];
                if (!users.length) { list.innerHTML='<div style="text-align:center;padding:20px;color:var(--text-muted)">لم يستخدم أحد هذا الكود حتى الآن.</div>'; return; }
                const blockedUsers = Array.isArray(code.blockedUsers) ? code.blockedUsers : [];
                const blockedMap = new Map(blockedUsers.map(x => { const v=typeof x==='string'?{uid:x}:x; return [String(v?.uid||''), v||{}]; }));
                const rows = await Promise.all(users.map(async uid => {
                    const cached = info.find(x => x && x.uid === uid) || {};
                    const block = blockedMap.get(String(uid));
                    const blockUntil = block?.suspendedUntil ? new Date(block.suspendedUntil) : null;
                    const blockActive = !!block && (!blockUntil || blockUntil.getTime() > Date.now());
                    let name = cached.name || 'مستخدم';
                    let email = cached.email || '';
                    let phone = cached.phone || '';
                    let gender = cached.gender || '';
                    try {
                        const userSnap = await db.collection('users').doc(uid).get();
                        if (userSnap.exists) { const u=userSnap.data()||{}; name=u.displayName||u.name||name; email=u.email||email; }
                    } catch(e) {}
                    return `<div class="code-user-row" data-code-user="${uid}">
                        <div class="code-user-meta"><strong>${String(name).replace(/</g,'&lt;')}</strong><div class="code-user-info"><span><i class="fas fa-envelope"></i> ${String(email || 'لا يوجد بريد').replace(/</g,'&lt;')}</span><span><i class="fas fa-id-card"></i> ${String(uid).replace(/</g,'&lt;')}</span><span><i class="fas fa-phone"></i> ${String(phone||'لا يوجد').replace(/</g,'&lt;')}</span><span><i class="fas fa-venus-mars"></i> ${String(genderText).replace(/</g,'&lt;')}</span></div><div class="code-user-status ${blockActive?'danger':'active'}">${blockActive?'موقوف عن الدخول':'استخدم الكود بنجاح'}</div>
                        ${blockActive ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;"><small style="color:var(--text-muted);">${blockUntil?`ينتهي: ${blockUntil.toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}`:'حتى إلغاء الإيقاف'}${block?.reason?` — السبب: ${String(block.reason).replace(/</g,'&lt;')}`:''}</small><button type="button" class="code-action-btn success" onclick="cancelCodeUserSuspension('${codeId}','${String(uid).replace(/'/g,"\\'")}')">إلغاء الإيقاف</button></div>` : ''}
                        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;"><button type="button" class="code-action-btn danger" onclick="removeCodeUserEnrollment('${codeId}','${String(uid).replace(/'/g,"\\'")}')"><i class="fas fa-user-minus"></i> إلغاء الاشتراك</button></div></div>
                    </div>`;
                }));
                list.innerHTML = rows.join('');
            } catch(e) { console.error(e); list.innerHTML='<div style="color:#e74c3c;text-align:center;padding:20px">تعذر تحميل المستخدمين.</div>'; }
        };

        document.querySelectorAll('.suspend-duration-choice').forEach(btn=>btn.addEventListener('click',function(){
            const value=this.dataset.duration;
            const select=document.getElementById('courseSuspendDuration');
            if(select) select.value=value;
            document.querySelectorAll('.suspend-duration-choice').forEach(b=>b.classList.toggle('active',b===this));
            const customWrap=document.getElementById('courseSuspendCustomWrap');
            if(customWrap) customWrap.style.display=value==='custom'?'block':'none';
        }));
