import { grade, codeError, normCode, canEdit, nextStreak, okImage, lockedNow, bannedHit } from './logic'
const t = (n: string, c: boolean) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) process.exitCode = 1 }
const qs: any = [{ id: 'a', type: 'mcq', points: 5 }, { id: 'b', type: 'multi', points: 5 }, { id: 'c', type: 'fill', points: 5 }, { id: 'd', type: 'short', points: 5 }, { id: 'e', type: 'tf', points: 5 }, { id: 'o', type: 'order', points: 5, options: ['x', 'y', 'z'] }]
const key = { a: 1, b: [0, 2], c: 'أناناس', d: '', e: true }
const r = grade(qs, { a: 1, b: [2, 0], c: ' أناناس ', d: 'x', e: false, o: [0, 1, 2] }, key, 60)
t('grade ignores short, order-free multi, trims fill', r.percent === 80 && r.passed && r.wrong.length === 1 && r.wrong[0].qid === 'e' && r.manual.length === 1)
t('grade fail', !grade(qs, { a: 0 }, key, 60).passed)
t('norm code', normCode(' AN-1 2') === 'an-12')
const k = { status: 'active', startsAt: null, endsAt: null, maxUses: 1, uses: 0 }
t('code ok', codeError(k, 1) === null); t('code used', codeError({ ...k, uses: 1 }, 1) === 'used'); t('code paused', codeError({ ...k, status: 'paused' }, 1) === 'paused'); t('code expired', codeError({ ...k, endsAt: 5 }, 9) === 'expired'); t('code notyet', codeError({ ...k, startsAt: 5 }, 1) === 'notyet')
t('edit window', canEdit('u', 'u', 0, 14 * 60000) && !canEdit('u', 'u', 0, 16 * 60000) && !canEdit('u', 'v', 0, 1))
t('streak', nextStreak('2026-1-1', '2026-1-2', '2026-1-1', 3) === 4 && nextStreak('2026-1-2', '2026-1-2', '2026-1-1', 3) === 3 && nextStreak('2025-12-1', '2026-1-2', '2026-1-1', 3) === 1)
t('image host check', okImage('https://res.cloudinary.com/gdxfziqt/image/upload/a.webp') && !okImage('https://evil.com/a.png') && !okImage('javascript:alert(1)'))
t('order wrong', grade(qs, { o: [1, 0, 2] }, key, 60).wrong.some(w => w.qid === 'o'))
t('scheduled lock', lockedNow({ from: 10, until: 20 }, 15) && !lockedNow({ from: 10, until: 20 }, 5) && !lockedNow({ from: 10, until: 20 }, 25) && lockedNow({}, 1))
t('banned words', bannedHit('هذا سيء جداً', ['سيء']) && !bannedHit('جيد', ['سيء', ' ']))
