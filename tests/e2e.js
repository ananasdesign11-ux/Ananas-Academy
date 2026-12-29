// اختبار رحلة كاملة في متصفح فعلي مع فايرباس محاكى:  NODE_PATH=$(npm root -g) node tests/e2e.js [مجلد اللقطات]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); });
});
const errors = [];
(async () => {
  await new Promise((ok) => server.listen(8765, ok));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
  await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(__dirname, 'fake', r.request().url().split('/').pop())) }));
  await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(root, 'js/config.js'), 'utf8').replace(/PUT_/g, 'TEST_').replace("startsWith('TEST_')", "startsWith('NOPE')").replace("startsWith('TEST_')", "startsWith('NOPE')") }));
  await ctx.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const page = await ctx.newPage();
  let where = '';
  page.on('pageerror', (e) => errors.push(`[${where}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts|ERR_FAILED/.test(m.text())) errors.push(`[${where}] ${m.type()}: ${m.text()}`); });
  const wait = (ms = 250) => page.waitForTimeout(ms);
  const go = async (h) => { where = h; await page.evaluate((h) => { if (location.hash === '#/' + h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/' + h; }, h); await wait(); };
  const db = (fn, arg) => page.evaluate(fn, arg);
  const rows = (prefix) => db((p) => [...window.__db.entries()].filter(([k]) => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1).map(([k, v]) => ({ id: k.split('/').pop(), ...v })), prefix);
  const click = async (text, scope = 'body') => { await page.locator(scope).locator('button:visible, a:visible').filter({ hasText: text }).first().click({ timeout: 4000 }); await wait(); };
  const fill = async (vals, scope = 'main') => {
    for (const [name, v] of Object.entries(vals)) {
      const el = page.locator(`${scope} [name="${name}"]`).first();
      const tag = await el.evaluate((e) => e.tagName + ':' + e.type, null, { timeout: 4000 });
      if (tag.startsWith('SELECT')) await el.selectOption(String(v));
      else if (tag.endsWith('checkbox')) await el.setChecked(v);
      else await el.fill(String(v));
    }
  };
  const submit = async (scope = 'main') => { await page.locator(`${scope} form button[type=submit]`).first().click(); await wait(500); };
  const shot = async (name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
  const signup = async (name, email) => { await go('signup'); await fill({ name, email, password: 'password123', terms: true }); await submit(); await wait(500); };
  const logout = () => db(async () => (await import('./js/core/session.js')).signOut()).then(() => wait(500));
  const login = async (email) => { await logout(); await go('login'); await fill({ email, password: 'password123' }); await submit(); };
  const setRole = (email, role) => db(([email, role]) => { for (const [k, v] of window.__db) if (k.startsWith('users/') && k.split('/').length === 2 && v.email === email) v.role = role; }, [email, role]);
  const expect = (cond, msg) => { if (!cond) errors.push(`[${where}] EXPECT FAILED: ${msg}`); else console.log('ok -', msg); };
  const step = async (name, fn) => { try { await fn(); } catch (e) { errors.push(`[${name} @ ${where}] ${e.message.split('\n')[0]}`); await shot('fail-' + name); } };

  await page.goto('http://localhost:8765/'); await wait(1200);
  await shot('01-home-empty');

  await step('accounts', async () => {
    await signup('مدير المنصة', 'admin@t.test'); await setRole('admin@t.test', 'admin');
    await logout(); await signup('سارة المدربة', 'teach@t.test'); await setRole('teach@t.test', 'instructor');
    await logout(); await signup('أحمد الطالب', 'student@t.test');
    expect((await rows('users')).length === 3, 'three accounts created');
  });
  await step('admin-setup', async () => {
    await login('admin@t.test');
    await go('admin/catalog'); await click('التصنيفات'); await click('إضافة'); await fill({ name: 'البرمجة' }, 'dialog'); await submit('dialog');
    await click('المهارات', '.tabs'); await click('إضافة مهارة'); await fill({ name: 'أساسيات الويب' }, 'dialog'); await submit('dialog');
    expect((await rows('categories')).length === 1 && (await rows('skills')).length === 1, 'catalog created: ' + (await rows('categories')).length + '/' + (await rows('skills')).length); await shot('dbg-skill');
  });
  let cid;
  await step('course', async () => {
    await login('teach@t.test');
    await go('teach/new'); await fill({ title: 'مقدمة في تطوير الويب', summary: 'تعلّم بناء أول صفحة لك خطوة بخطوة.' }); await submit();
    cid = (await rows('courses'))[0]?.id; expect(cid, 'course draft saved');
    await go('teach/course/' + cid); await click('الدروس'); await click('درس جديد'); await fill({ title: 'ما هي صفحة الويب؟', text: 'الصفحة ملف HTML يعرضه المتصفح.' }, 'dialog'); await submit('dialog');
    expect((await rows(`courses/${cid}/lessons`)).length === 1, 'lesson saved');
    await click('الاختبارات'); await click('اختبار جديد');
    await page.click('dialog button:has-text("أضف سؤالاً")');
    await page.locator('dialog fieldset textarea').nth(0).fill('ما لغة هيكلة الصفحة؟');
    await page.locator('dialog fieldset textarea').nth(1).fill('*HTML\nCSS\nSQL');
    await fill({ title: 'اختبار الدرس الأول', showAnswers: true }, 'dialog'); await submit('dialog');
    expect((await rows(`courses/${cid}/quizzes`))[0]?.autoCount === 1, 'quiz saved with answer key');
    await go('teach/course/' + cid); await click('الواجبات'); await click('جديد', '.tab-body'); await fill({ title: 'صفحتك الأولى', description: 'أنشئ صفحة تعريفية عنك.' }, 'dialog'); await submit('dialog');
    expect((await rows(`courses/${cid}/tasks`)).length === 1, 'task saved');
    await db((cid) => Object.assign(window.__db.get('courses/' + cid), { objectives: ['بناء صفحة'], certEnabled: true }), cid);
    await db(async () => (await import('./js/core/db.js')).invalidate());
    await go('teach/course/' + cid); await shot('02-course-editor'); await click('النشر'); await click('إرسال للمراجعة');
    expect((await rows('courses'))[0].status === 'review', 'sent for review');
    await login('admin@t.test'); await go('admin/review'); await click('نشر');
    expect((await rows('courses'))[0].status === 'published', 'published by admin');
  });
  await step('learn', async () => {
    await login('student@t.test');
    await go('courses'); await shot('03-catalog');
    await go('course/' + cid); await shot('04-course'); await click('سجّل');
    expect((await rows('enrollments'))[0]?.status === 'active', 'enrolled');
    await go('learn/' + cid); await shot('05-lesson'); await click('أكملت الدرس');
    const q = (await rows(`courses/${cid}/quizzes`))[0];
    await go(`quiz/${cid}/${q.id}`); await click('ابدأ الاختبار'); await page.locator('fieldset.q').getByText('HTML', { exact: true }).click(); await click('تسليم الاختبار'); await wait(500);
    expect((await rows('attempts'))[0]?.correct === 1, 'auto graded 1/1'); await shot('06-result');
    const t = (await rows(`courses/${cid}/tasks`))[0];
    await go(`task/${cid}/${t.id}`); await fill({ text: 'هذه صفحتي الأولى.' }); await click(/^تسليم|سلّم/, 'main');
    expect((await rows('submissions'))[0]?.state === 'submitted', 'assignment submitted');
  });
  await step('grade', async () => {
    await login('teach@t.test'); await go('teach'); await shot('07-teacher');
    await go('teach/grading'); await click(/تقييم|تصحيح|فتح/, '.tab-body'); await fill({ state: 'graded', score: 90, feedback: 'عمل جيد' }, 'dialog'); await submit('dialog');
    expect((await rows('submissions'))[0].state === 'graded', 'assignment graded');
  });
  await step('certificate', async () => {
    await login('student@t.test'); await go('hub/' + cid + '?tab=cert'); await shot('08-completion'); await click(/اطلب/);
    expect((await rows('certRequests'))[0]?.status === 'pending', 'certificate requested');
    await login('teach@t.test'); await go('teach/grading'); await click('الشهادات', '.tabs'); await click(/مراجعة|فتح|عرض/, '.tab-body'); await click(/اعتماد|إصدار/, 'dialog'); await wait(400);
    const c = (await rows('certificates'))[0]; expect(c?.status === 'valid', 'certificate issued');
    await login('student@t.test'); await go('cert/' + c.id); await wait(600); await shot('09-certificate');
    await logout(); await go('verify'); await fill({ code: c.id }); await submit(); await shot('10-verify');
    expect((await page.locator('main').innerText()).includes('مقدمة في تطوير الويب'), 'guest verifies certificate');
  });
  await step('links', async () => {
    await login('student@t.test');
    await go('hub/' + cid); await shot('14-hub');
    await click('الدردشة', '.tabs'); await page.fill('textarea[aria-label="رسالة"]', 'مرحباً بالجميع'); await click('إرسال', '.tab-body'); await wait(400);
    expect((await page.locator('.chat').innerText()).includes('مرحباً بالجميع'), 'course chat shows message');
    expect(page.url().includes('tab=chat'), 'tab kept in address');
    await page.locator('.tabs button', { hasText: 'الملفات' }).click(); await wait();
    // مزامنة حية: تغيير من «جهاز آخر» يظهر دون إعادة تحميل
    await go('app/certificates');
    await db(async (cid) => { const m = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'); await m.setDoc(m.doc(null, 'certificates/LIVE-TEST'), { uid: [...window.__db].find(([k, v]) => k.startsWith('users/') && v.email === 'student@t.test')[0].split('/')[1], courseId: cid, title: 'شهادة وصلت مباشرة', type: 'completion', status: 'valid', publicName: '', public: false, skills: [], issuedAt: Date.now() }); }, cid);
    await wait(1500);
    expect((await page.locator('main').innerText()).includes('شهادة وصلت مباشرة'), 'live sync updates open page');
    await page.keyboard.press('Control+KeyK'); await page.fill('.palette input', 'الويب'); await wait(400); await shot('15-palette');
    await page.keyboard.press('Enter'); await wait(500);
    expect(page.url().includes('/course/'), 'quick search opens a course');
    await go('learn/' + cid); await shot('16-lesson');
    expect(await page.locator('.coursebar').count() === 1, 'course bar on lesson page');
    await page.click('.fab'); await wait(500); await shot('17-assistant-off');
    expect((await page.locator('.drawer').innerText()).includes('ينتظر الربط'), 'assistant explains it is not connected');
    await page.click('.drawer [aria-label="إغلاق"]');
    await ctx.route('https://ai.test/**', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(r.request().url().endsWith('/models') ? { models: [{ id: 'qwen', label: 'Qwen' }, { id: 'gemma', label: 'Gemma' }] } : { answer: 'إجابة تجريبية' }) }));
    await db(async () => { (await import('./js/core/session.js')).state.settings.aiEndpoint = 'https://ai.test'; });
    await go('app/assistant'); await page.fill('.ai textarea', 'ما HTML؟'); await page.click('.ai .composer button'); await wait(700);
    expect((await page.locator('.ai-log').innerText()).includes('إجابة تجريبية'), 'assistant answers through endpoint');
    await go(''); await shot('18-home'); expect((await page.locator('a.stat').count()) === 5, 'home stats link to their sources');
    await go('app/analytics'); await shot('19-analytics');
  });
  await step('crawl', async () => {
    const pid = (await rows('users')).find((u) => u.email === 'student@t.test').publicId;
    const guest = ['', 'courses', 'programs', 'instructors', 'events', 'library', 'help', 'search', 'community', 'opportunities', 'p/about', 'p/terms', 'login', 'forgot', 'u/' + pid, 'course/' + cid, 'diagnostics'];
    const student = ['app', 'app/courses', 'app/programs', 'app/assessments', 'app/assignments', 'app/projects', 'app/notes', 'app/favorites', 'app/library', 'app/skills', 'app/plan', 'app/calendar', 'app/achievements', 'app/analytics', 'app/identity', 'app/portfolio', 'app/certificates', 'app/settings', 'app/support', 'app/billing', 'app/assistant', 'hub/' + cid, 'onboarding', 'notifications', 'messages', 'community', 'diagnostics', 'u/' + pid, ''];
    const teacher = ['teach', 'teach/courses', 'teach/new', 'teach/grading', 'teach/students', 'teach/sessions', 'teach/analytics', 'teach/profile'];
    const admin = ['admin', 'admin/users', 'admin/review', 'admin/catalog', 'admin/content', 'admin/events', 'admin/certificates', 'admin/billing', 'admin/community', 'admin/support', 'admin/reports', 'admin/audit', 'admin/settings', 'org', 'org/members', 'org/opportunities'];
    const visit = async (list) => { for (const r of list) { await go(r); const t = await page.locator('main').innerText(); if (/هذه الصفحة غير موجودة|حدث خطأ|TypeError|undefined|NaN|\[object/.test(t)) errors.push(`[${r}] suspicious: ${t.slice(0, 160).replace(/\n/g, ' ')}`); } };
    await logout(); await visit(guest);
    await login('student@t.test'); await visit(student); await go('app'); await shot('11-student-home'); await go('app/identity'); await shot('12-identity');
    await login('teach@t.test'); await visit(teacher);
    await login('admin@t.test'); await visit(admin); await go('admin'); await shot('13-admin');
  });
  await step('incomplete account record', async () => {
    await logout();
    await db(async () => {
      const m = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      const [path, v] = [...window.__db].find(([k, v]) => k.startsWith('users/') && v.email === 'student@t.test');
      await m.setDoc(m.doc(null, path), { name: v.name, email: v.email, role: 'student' });
      (await import('./js/core/db.js')).invalidate();
    });
    await login('student@t.test');
    const u = (await rows('users')).find((x) => x.email === 'student@t.test');
    expect(u.status === 'active' && !!u.publicId && u.role === 'student', 'record without status is completed on sign in');
    expect(!(await page.locator('body').innerText()).includes('حسابك موقوف'), 'no suspended banner after repair');
  });
  await step('mobile', async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await login('student@t.test');
    for (const [r, n] of [['', 'm1-home'], ['app', 'm2-app'], ['course/' + cid, 'm3-course'], ['learn/' + cid, 'm4-lesson'], ['hub/' + cid, 'm5-hub'], ['app/analytics', 'm6-analytics']]) {
      await go(r); await shot(n);
      const over = await db(() => document.documentElement.scrollWidth - innerWidth); expect(over <= 1, `no horizontal scroll on mobile: ${r || 'home'} (${over})`);
    }
  });
  console.log('\n--- problems ---\n' + [...new Set(errors)].join('\n').slice(0, 6000));
  await browser.close(); server.close();
})();
