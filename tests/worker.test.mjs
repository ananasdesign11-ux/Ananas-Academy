// node tests/worker.test.mjs
import w from '../worker/index.js';
const { subtle } = globalThis.crypto;
const pair = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }));
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = async (over = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: 'k1' })}.${enc({ aud: 'p', iss: 'https://securetoken.google.com/p', sub: 'u1', iat: now, exp: now + 600, ...over })}`;
  return `${body}.${Buffer.from(await subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(body))).toString('base64url')}`;
};
const env = { FIREBASE_PROJECT_ID: 'p', ALLOWED_ORIGINS: 'https://me.github.io', PER_MINUTE: '3', AI: { run: async () => ({ choices: [{ message: { content: '<think>x</think>أهلاً' } }] }) } };
const call = async (t, origin = 'https://me.github.io', body = { model: 'gemma', messages: [{ role: 'user', content: 'سؤال' }] }) => {
  const r = await w.fetch(new Request('https://x/chat', { method: 'POST', headers: { origin, authorization: 'Bearer ' + t }, body: JSON.stringify(body) }), env);
  return [r.status, await r.json()];
};
let failed = 0;
const check = (ok, name) => { console.log(ok ? 'ok -' : 'FAIL -', name); if (!ok) failed++; };
const good = await token();
let [s, b] = await call(good);
check(s === 200 && b.answer === 'أهلاً' && b.model === 'gemma', 'valid request answers');
check((await call(await token({ aud: 'other' })))[0] === 401, 'other project rejected');
check((await call(await token({ exp: 1 })))[0] === 401, 'expired token rejected');
check((await call(good.slice(0, -6) + 'AAAAAA'))[0] === 401, 'bad signature rejected');
check((await call(good, 'https://evil.example'))[0] === 403, 'other origin rejected');
check((await call(good, undefined, { messages: [{ role: 'system', content: 'x' }] }))[0] === 400, 'system role ignored');
await call(good); await call(good);
check((await call(good))[0] === 429, 'per-minute limit');
const m = await (await w.fetch(new Request('https://x/models'), env)).json();
check(m.models.length === 5 && !('model' in m.models[0]), 'model list without internals');
process.exit(failed ? 1 : 0);
