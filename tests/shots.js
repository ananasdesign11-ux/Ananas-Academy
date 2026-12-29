// لقطات بمحتوى تجريبي لمراجعة التصميم:  NODE_PATH=$(npm root -g) node tests/shots.js <مجلد> [desktop|mobile|dark] [مسارات…]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), out = process.argv[2], mode = process.argv[3] || 'desktop', only = process.argv.slice(4);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); });
});
(async () => {
  await new Promise((ok) => server.listen(8766, ok));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: mode === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 860 }, serviceWorkers: 'block', colorScheme: mode === 'dark' ? 'dark' : 'light', reducedMotion: 'reduce' });
  await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(__dirname, 'fake', r.request().url().split('/').pop())) }));
  await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(root, 'js/config.js'), 'utf8').replace(/PUT_/g, 'TEST_').replace(/startsWith\('TEST_'\)/g, "startsWith('NOPE')") }));
  await ctx.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_FAILED/.test(m.text())) console.log('console', m.text()); });
  const wait = (ms) => page.waitForTimeout(ms);
  const go = async (h) => { await page.evaluate((h) => { location.hash = '#/' + h; }, h); await wait(500); };
  await page.goto('http://localhost:8766/'); await wait(1000);
  const signup = async (name, email) => {
    await go('signup'); await page.fill('main [name=name]', name); await page.fill('main [name=email]', email); await page.fill('main [name=password]', 'password123'); await page.check('main [type=checkbox]'); await page.click('main form button[type=submit]'); await wait(700);
    return page.evaluate(async () => (await import('./js/core/session.js')).state.user.uid);
  };
  const signOut = () => page.evaluate(async () => (await import('./js/core/session.js')).signOut()).then(() => wait(400));
  const shot = (n) => page.screenshot({ path: `${out}/${mode}-${n}.png`, fullPage: true });
  const want = (n) => !only.length || only.includes(n);
  if (want('login')) { await go('login'); await shot('login'); }
  const teacher = await signup('سارة المصري', 'teach@t.test'); await signOut();
  const admin = await signup('مدير المنصة', 'admin@t.test'); await signOut();
  const me = await signup('أحمد خالد', 'student@t.test');
  await page.evaluate(async ([teacher, admin, me]) => {
    const db = await import('./js/core/db.js');
    const now = Date.now(), day = 864e5;
    await db.update('users/' + teacher, { role: 'instructor' }); await db.update('users/' + admin, { role: 'admin' });
    await db.update('users/' + me, { onboardingDone: true });
    const cats = [['c1', 'التصميم الجرافيكي'], ['c2', 'تصميم الواجهات'], ['c3', 'الخط العربي'], ['c4', 'التصوير'], ['c5', 'الموشن جرافيك']];
    for (const [id, name] of cats) await db.set('categories/' + id, { name });
    const courses = [['d1', 'أساسيات التصميم الجرافيكي', 'التكوين واللون والخط، وتطبيقها في ملصقات حقيقية.', 'c1', 'beginner', 0, 148, 12],
      ['d2', 'تصميم واجهات التطبيقات', 'من الفكرة والرسم الأولي إلى نموذج تفاعلي قابل للاختبار.', 'c2', 'intermediate', 450, 96, 18],
      ['d3', 'الخط الكوفي للمصممين', 'ارسم الحروف على الشبكة وابنِ شعارات عربية.', 'c3', 'beginner', 0, 210, 9],
      ['d4', 'الهوية البصرية من الصفر', 'استراتيجية وشعار ونظام ألوان ودليل استخدام.', 'c1', 'advanced', 600, 57, 16],
      ['d5', 'تصوير المنتجات بالهاتف', 'إضاءة منزلية بسيطة تنتج صوراً تبيع.', 'c4', 'beginner', 0, 83, 7]];
    const units = ['البداية', 'التطبيق'];
    const titles = ['مقدمة الدورة', 'العين ترى أولاً: التكوين', 'اللون ودلالاته', 'اختيار الخط', 'الشبكة والمحاذاة', 'مشروع ملصق'];
    for (const [id, title, summary, categoryId, level, price, enrolledCount] of courses) {
      const outline = titles.map((t, i) => ({ id: 'l' + i, title: t, unit: units[i < 3 ? 0 : 1], required: true }));
      await db.set('courses/' + id, { title, summary, description: summary + ' دورة عملية بتمارين بعد كل حصة وتقييم من المدرّبة.', categoryId, level, price, duration: 8, mode: 'self', objectives: ['تبني تكويناً متوازناً', 'تختار لوحة ألوان بثقة', 'تقدم مشروعاً في ملف أعمالك'], requirements: ['حاسوب أو جهاز لوحي'], skills: [], faq: ['هل أحتاج خبرة؟|لا، نبدأ من الأساس.'], enrollmentRule: price ? 'paid' : 'open', accessDays: 0, completion: { lessons: true, quizzes: true }, certEnabled: id !== 'd5', status: 'published', ownerId: teacher, ownerName: 'سارة المصري', staffIds: [], perms: {}, staffNames: {}, outline, version: 1, enrolledCount, ratingSum: 47, ratingCount: 10, hasProjects: true, createdAt: now - 40 * day, updatedAt: now });
    }
    for (let i = 0; i < 6; i++) await db.set('courses/d1/lessons/l' + i, { title: titles[i], unit: units[i < 3 ? 0 : 1], order: i, status: 'published', required: true, text: 'التكوين هو ترتيب العناصر داخل المساحة بحيث تقود العين من الأهم إلى الأقل أهمية.\n\nابدأ بعنصر واحد واضح، ثم أضف ما يخدمه فقط.', files: i === 1 ? [{ name: 'ورقة التمرين.pdf', url: 'https://example.com/a.pdf' }] : [] });
    await db.set('courses/d1/quizzes/q1', { title: 'اختبار التكوين', lessonId: 'l1', passPct: 60, timeLimit: 10, maxAttempts: 3, autoCount: 2, questions: [{ id: 'a', type: 'single', text: 'ما أول ما تلاحظه العين في التكوين؟', options: ['العنصر الأكبر تبايناً', 'أصغر نص', 'الهامش'] }, { id: 'b', type: 'single', text: 'الشبكة تساعدك على:', options: ['المحاذاة', 'تغيير اللون', 'حفظ الملف'] }], skills: [], shuffle: false, showAnswers: true, entry: false });
    await db.set('courses/d1/keys/q1', { key: { a: 0, b: 0 }, explain: {}, raw: {} });
    await db.set('courses/d1/tasks/t1', { kind: 'project', title: 'ملصق لمعرض فني', description: 'صمم ملصقاً بمقاس A3 يطبق مبادئ التكوين.', lessonId: 'l5', dueAt: now + 5 * day, maxScore: 100, requirements: ['ملف PDF', 'لونان وخطان على الأكثر'], stages: ['رسم أولي', 'تنفيذ', 'مراجعة'], createdAt: now });
    await db.set('courses/d1/sessions/s1', { title: 'مراجعة أعمال مباشرة', startAt: now + 2 * day, minutes: 60, url: 'https://example.com' });
    await db.set(`enrollments/${me}_d1`, { uid: me, userName: 'أحمد خالد', courseId: 'd1', courseTitle: 'أساسيات التصميم الجرافيكي', createdAt: now - 10 * day, teacherId: teacher, expiresAt: 0, status: 'active' });
    await db.set(`enrollments/${me}_d3`, { uid: me, userName: 'أحمد خالد', courseId: 'd3', courseTitle: 'الخط الكوفي للمصممين', createdAt: now - 30 * day, teacherId: teacher, expiresAt: 0, status: 'active' });
    await db.set(`progress/${me}_d1`, { uid: me, courseId: 'd1', last: 'l2', lessons: { l0: { done: true, doneAt: now - 9 * day, at: now - 9 * day, secs: 900 }, l1: { done: true, doneAt: now - day, at: now - day, secs: 1500 }, l2: { at: now - 3600e3, secs: 300 } } });
    await db.set(`progress/${me}_d3`, { uid: me, courseId: 'd3', last: 'l0', lessons: { l0: { done: true, doneAt: now - 20 * day, at: now - 2 * day, secs: 800 } } });
    await db.set(`courses/d1/reviews/x1`, { name: 'منى', rating: 5, text: 'التمارين بعد كل حصة هي أكثر ما أفادني.', createdAt: now - 3 * day });
    await db.set('instructorProfiles/' + teacher, { name: 'سارة المصري', headline: 'مصممة هوية ومدرّبة', specialties: ['هوية', 'طباعة'], bio: 'عشر سنوات في تصميم الهويات.', verified: true, active: true });
    await db.set('programs/p1', { title: 'مسار مصمم الهوية', description: 'ثلاث دورات متتابعة تنتهي بمشروع هوية كامل.', courseIds: ['d1', 'd3', 'd4'], level: 'beginner', duration: '٣ أشهر', published: true });
    await db.set('events/e1', { title: 'ورشة الخط في الملصق', description: 'ورشة مباشرة', startAt: now + 9 * day, seats: 40, taken: 12, status: 'open', type: 'workshop', mode: 'online' });
    await db.set('posts/po1', { uid: me, name: 'أحمد خالد', kind: 'question', title: 'كيف أختار لونين متناسقين؟', body: 'جربت كثيراً ولا أعرف متى أتوقف.', files: [], tags: [], courseId: 'd1', lessonId: 'l2', groupId: '', likes: [], hidden: false, createdAt: now - 5 * 3600e3 });
    await db.add('notifications', { to: me, from: teacher, title: 'أضيفت جلسة مراجعة أعمال', link: 'hub/d1?tab=sessions', read: false, createdAt: now });
  }, [teacher, admin, me]);
  await page.evaluate(() => document.querySelectorAll('#toasts').forEach((t) => t.remove()));
  const run = async (list) => { for (const [n, h] of list) if (want(n)) { await go('notfound-x'); await go(h); await page.evaluate(() => document.querySelectorAll('#toasts').forEach((t) => t.remove())); await shot(n); const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 1) console.log('overflow', n, o); } };
  await run([['home', ''], ['courses', 'courses'], ['course', 'course/d1'], ['app', 'app'], ['mycourses', 'app/courses'], ['hub', 'hub/d1'], ['lesson', 'learn/d1/l1'], ['quiz', 'quiz/d1/q1'], ['task', 'task/d1/t1'], ['community', 'community'], ['identity', 'app/identity'], ['settings', 'app/settings'], ['events', 'events'], ['programs', 'programs'], ['messages', 'messages'], ['analytics', 'app/analytics']]);
  await signOut();
  if (want('guest')) { await go(''); await shot('guest'); }
  if (want('signup')) { await go('signup'); await shot('signup'); }
  const login = async (email) => { await go('login'); await page.fill('main [name=email]', email); await page.fill('main [name=password]', 'password123'); await page.click('main form button[type=submit]'); await wait(700); await page.evaluate(() => document.querySelectorAll('#toasts').forEach((t) => t.remove())); };
  if (['teach', 'editor', 'students'].some(want)) { await login('teach@t.test'); await run([['teach', 'teach'], ['editor', 'teach/course/d1'], ['students', 'teach/students']]); await signOut(); }
  if (['admin', 'users'].some(want)) { await login('admin@t.test'); await run([['admin', 'admin'], ['users', 'admin/users']]); }
  await browser.close(); server.close();
})();
