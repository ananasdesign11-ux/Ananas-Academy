# المساعد الذكي (Cloudflare Workers AI)

## النشر
1. أنشئ حساباً مجانياً على Cloudflare.
2. في `wrangler.toml` ضع معرّف مشروع Firebase وأصل موقعك (`https://USERNAME.github.io`).
3. من داخل هذا المجلد:
   ```bash
   npx wrangler login
   npx wrangler deploy
   ```
4. انسخ الرابط الناتج (مثل `https://ananas-ai.NAME.workers.dev`) وضعه في المنصة: **الإدارة ← الإعدادات ← رابط المساعد**.

## النماذج
`Qwen 3` و`Gemma 4` و`GPT-OSS 120B` و`Llama 3.3 70B` و`GLM 4.7 Flash`، وكلها من Cloudflare ولا تحتاج مفاتيح.
لإضافة Gemini أو Groq أو OpenRouter: أزل التعليق عن `EXTRA_MODELS`، واكتب اسم النموذج الحالي من موقع المزود، وأضف المفتاح كسرّ:
```bash
npx wrangler secret put GEMINI_API_KEY
```
عناوين المزودين المتوافقة: Groq `https://api.groq.com/openai/v1/chat/completions`، وOpenRouter `https://openrouter.ai/api/v1/chat/completions`.

**لا تضع أي مفتاح في `js/config.js` ولا في المستودع.**

## الحصة المجانية
١٠٬٠٠٠ «نيورون» يومياً للحساب كله، تتجدد ٠٠:٠٠ بتوقيت UTC. تقديرياً، لسؤال متوسط (٢٠٠٠ رمز دخل و٦٠٠ خرج):
Qwen قرابة ٣٠٠ سؤال، وGemma قرابة ٢٨٠، وGPT-OSS قرابة ٩٥، وLlama 70B قرابة ٥٥. هذا حساب من جدول الأسعار، لا قياس فعلي.
الحد لكل مستخدم (`PER_MINUTE` و`PER_DAY`) يمنع استهلاك الحصة من شخص واحد. الحد اليومي يحتاج ربط KV.
