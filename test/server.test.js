import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { createApp } from '../server/app.js';
import { contentStore } from '../server/content.js';
import { makeAdmins } from '../server/auth.js';
import { openDb, openTurso } from '../server/db.js';
import { Worker } from 'node:worker_threads';

const root = path.resolve(import.meta.dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'content-'));
fs.mkdirSync(path.join(dir, 'mocks'));
fs.copyFileSync(path.join(root, 'fixtures/exams.json'), path.join(dir, 'exams.json'));
const free = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/mocks/sample-bank-01.json')));
fs.writeFileSync(path.join(dir, 'mocks/free.json'), JSON.stringify(free));
fs.writeFileSync(path.join(dir, 'mocks/paid.json'), JSON.stringify({ ...free, id: 'paid-01', free: false }));
fs.writeFileSync(path.join(dir, 'mocks/broken.json'), '{');

const razorpay = { keyId: 'k', keySecret: 'secret', webhookSecret: 'hook' };
async function site(provider, from = dir, extra = {}) {
  // TURSO=1 runs every test through the web database that Vercel uses.
  let turso = null, db;
  if (process.env.TURSO) { turso = new Worker(new URL('../fixtures/turso-server.js', import.meta.url), { workerData: { file: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'turso-')), 'site.db') } }); db = openTurso(await new Promise((ok) => turso.once('message', ok)), 'secret'); turso.unref(); }
  else db = openDb(':memory:');
  const app = createApp({ db, content: contentStore(from), provider, config: { root, production: false, razorpay, upi: { id: 'shop@upi', name: 'Shop', qrFile: '' }, adminMobiles: ['9000000001'], ...extra } });
  const server = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    return async (method, url, body, headers = {}) => {
      const r = await fetch(base + url, { method, headers: { 'x-app': '1', 'content-type': 'application/json', cookie, ...headers }, body: typeof body === 'string' ? body : body && JSON.stringify(body) });
      const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
      return { status: r.status, body: await r.json().catch(() => null) };
    };
  };
  return { db, client, close: () => { server.close(); server.closeAllConnections(); } };
}
const joinAdmin = async (s, c) => { const [a] = await makeAdmins(s.db, ['9000000001']); assert.equal((await c('POST', '/api/login', a)).status, 200); };
const join = (c, mobile = '9876543210') => c('POST', '/api/register', { name: 'Asha', mobile, password: 'long-enough' });

test('buy, sit and mark a paper', async (t) => {
  const s = await site('test'); t.after(s.close);
  const c = s.client();
  const cat = await c('GET', '/api/catalogue');
  assert.equal(cat.body.mocks.filter((m) => !m.personal).length, 2);
  assert.equal((await c('POST', '/api/attempts', { mock: 'paid-01' })).status, 401);
  assert.equal((await join(c)).status, 200);
  assert.equal((await c('POST', '/api/attempts', { mock: 'paid-01' })).status, 403);
  const o = await c('POST', '/api/orders', { mocks: ['paid-01'] });
  assert.equal(o.body.amount, 2000);
  assert.equal((await c('POST', `/api/orders/${o.body.id}/confirm`)).status, 200);
  assert.equal((await c('POST', '/api/orders', { mocks: ['paid-01'] })).status, 409);
  assert.equal((await c('PUT', '/api/schedules/paid-01', { at: Date.now() + 3600000 })).status, 200);
  const a = await c('POST', '/api/attempts', { mock: 'paid-01' });
  assert.ok(!JSON.stringify(a.body.paper).includes('explanation'));
  assert.equal((await c('GET', `/api/attempts/${a.body.id}/result`)).status, 409);
  await c('PUT', `/api/attempts/${a.body.id}`, { answers: { 'sb1-1': 1 } });
  assert.deepEqual((await c('POST', '/api/attempts', { mock: 'paid-01' })).body.state.answers, { 'sb1-1': 1 });
  await c('POST', `/api/attempts/${a.body.id}/submit`, { answers: { 'sb1-1': 1, 'sb1-2': 0 } });
  await c('POST', `/api/attempts/${a.body.id}/submit`, { answers: { 'sb1-1': 1, 'sb1-2': 2 } });
  const r = await c('GET', `/api/attempts/${a.body.id}/result`);
  assert.equal(r.body.marks.score, 0.75);
  assert.equal((await c('GET', '/api/mistakes')).body.items.length, 1);
  const other = s.client(); await join(other, '9876543211');
  assert.equal((await other('GET', `/api/attempts/${a.body.id}/result`)).status, 404);
  assert.equal((await other('GET', '/api/admin')).status, 404);
});

test('a paper never handed in is marked from the last saved answers', async (t) => {
  const s = await site('test'); t.after(s.close);
  const c = s.client(); await join(c);
  const a = await c('POST', '/api/attempts', { mock: 'sample-bank-01' });
  await c('PUT', `/api/attempts/${a.body.id}`, { answers: { 'sb1-1': 1 } });
  s.db.run('UPDATE attempts SET started = started - 7200000, ends = ends - 7200000');
  const me = await c('GET', '/api/me');
  assert.equal(me.body.attempts[0].score, 1);
  assert.ok(me.body.attempts[0].submitted);
});

test('razorpay: only a valid signature unlocks the mock', async (t) => {
  const s = await site('razorpay'); t.after(s.close);
  const c = s.client(); await join(c);
  s.db.run("INSERT INTO orders (id, user_id, mocks, amount, provider, provider_order, created) VALUES ('o1', 1, '[\"paid-01\"]', 2000, 'razorpay', 'order_x', 1)");
  const sign = (text, key) => crypto.createHmac('sha256', key).update(text).digest('hex');
  assert.equal((await c('POST', '/api/orders/o1/confirm', { payment: 'pay_1', signature: 'nope' })).status, 402);
  assert.equal((await c('POST', '/api/orders/o1/confirm')).status, 402);
  const hook = (amount) => JSON.stringify({ event: 'order.paid', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_x', amount } } } });
  assert.equal((await c('POST', '/api/webhooks/razorpay', hook(2000), { 'x-razorpay-signature': 'bad' })).status, 400);
  await c('POST', '/api/webhooks/razorpay', hook(100), { 'x-razorpay-signature': sign(hook(100), 'hook') });
  assert.deepEqual((await c('GET', '/api/me')).body.owned, []);
  assert.equal((await c('POST', '/api/orders/o1/confirm', { payment: 'pay_1', signature: sign('order_x|pay_1', 'secret') })).status, 200);
  await c('POST', '/api/webhooks/razorpay', hook(2000), { 'x-razorpay-signature': sign(hook(2000), 'hook') });
  assert.deepEqual((await c('GET', '/api/me')).body.owned, ['paid-01']);
});

test('accounts: wrong password, repeat number, cross-site posts, try limit', async (t) => {
  const s = await site(null); t.after(s.close);
  const c = s.client();
  assert.equal((await join(c, '12345')).status, 400);
  await join(c, '+91 98765 43210');
  assert.equal((await join(s.client())).status, 409);
  assert.equal((await c('POST', '/api/logout', {}, { 'x-app': '' })).status, 403);
  assert.equal((await c('POST', '/api/orders', { mocks: ['paid-01'] })).status, 503);
  const x = s.client();
  assert.equal((await x('POST', '/api/login', { mobile: '9876543210', password: 'long-enough' })).status, 200);
  let last; for (let i = 0; i < 11; i++) last = await x('POST', '/api/login', { mobile: '9876543210', password: 'wrong' });
  assert.equal(last.status, 429);
});

test('admin sees sales', async (t) => {
  const s = await site('test'); t.after(s.close);
  const c = s.client(); await joinAdmin(s, c);
  const o = await c('POST', '/api/orders', { mocks: ['paid-01'] });
  await c('POST', `/api/orders/${o.body.id}/confirm`);
  const a = (await c('GET', '/api/admin')).body;
  assert.equal(a.revenue.all, 20); assert.equal(a.exams[0].exam, 'sbi-clerk-pre'); assert.equal(a.problems[0].file, 'broken.json');
});

test('an admin number cannot be registered by a visitor', async (t) => {
  const s = await site('upi'); t.after(s.close);
  for (const m of ['9000000001', '+91 90000 00001']) assert.equal((await join(s.client(), m)).status, 409);
  await joinAdmin(s, s.client());
  assert.equal((await makeAdmins(s.db, ['9000000001'])).length, 0);
});

test('every student gets a different free set, and keeps it', async (t) => {
  const s = await site(null); t.after(s.close);
  const [a, b] = [s.client(), s.client()]; await join(a); await join(b, '9876543211');
  const id = (await a('GET', '/api/catalogue')).body.mocks.find((m) => m.personal).id;
  const text = (r) => JSON.stringify(r.body.paper.sections.map((x) => x.questions.map((q) => [q.text.en, q.options])));
  const [x, y] = [await a('POST', '/api/attempts', { mock: id }), await b('POST', '/api/attempts', { mock: id })];
  assert.notEqual(text(x), text(y));
  assert.ok(!/"(answer|explanation|past_year)"/.test(JSON.stringify(x.body.paper)));
  assert.equal(text(await a('POST', '/api/attempts', { mock: id })), text(x));
  await a('POST', `/api/attempts/${x.body.id}/submit`, {});
  assert.equal((await a('POST', '/api/attempts', { mock: id })).status, 409, 'a free set is taken once too');
  assert.equal((await a('GET', `/api/attempts/${x.body.id}/result`)).body.standing, null);
  for (const bad of ['free-1-nothing', 'free-9-sbi-clerk-pre', 'free-0-sbi-clerk-pre']) assert.equal((await a('GET', `/api/papers/${bad}/cover`)).status, 404);
  const second = await a('POST', '/api/attempts', { mock: id.replace('free-1', 'free-2') });
  const ask = (r) => r.body.paper.sections.flatMap((x) => x.questions.filter((q) => !q.group_id).map((q) => q.text.en + q.options.map((o) => o.en).sort()));
  const seen = new Set(ask(x)); assert.equal(ask(second).filter((q) => seen.has(q)).length, 0);
});

test('upi: a mock opens only after an admin approves the reference', async (t) => {
  const s = await site('upi'); t.after(s.close);
  const c = s.client(), other = s.client(), admin = s.client(); await join(c); await join(other, '9876543211'); await joinAdmin(s, admin);
  const o = (await c('POST', '/api/orders', { mocks: ['paid-01'] })).body;
  const pay = (await c('GET', `/api/orders/${o.id}/upi`)).body;
  assert.match(pay.link, /pa=shop%40upi.*am=20\.00/); assert.match(pay.qr, /^data:image\/svg/);
  assert.equal((await other('GET', `/api/orders/${o.id}/upi`)).status, 404);
  assert.equal((await c('POST', `/api/orders/${o.id}/confirm`)).status, 402);
  assert.equal((await c('POST', `/api/orders/${o.id}/utr`, { utr: '123' })).status, 400);
  assert.equal((await c('POST', `/api/orders/${o.id}/utr`, { utr: '1234 5678 9012' })).status, 200);
  assert.deepEqual((await c('GET', '/api/me')).body.owned, []);
  const o2 = (await other('POST', '/api/orders', { mocks: ['paid-01'] })).body;
  assert.equal((await other('POST', `/api/orders/${o2.id}/utr`, { utr: '123456789012' })).status, 409);
  assert.equal((await c('POST', `/api/admin/orders/${o.id}/approve`)).status, 404);
  assert.equal((await admin('GET', '/api/admin')).body.checking[0].utr, '123456789012');
  assert.equal((await admin('POST', `/api/admin/orders/${o.id}/approve`)).status, 200);
  assert.deepEqual((await c('GET', '/api/me')).body.owned, ['paid-01']);
  assert.equal((await admin('GET', '/api/admin')).body.revenue.all, 20);
});

test('every buyer gets a full mock of their own, and one student never sees a question twice', async (t) => {
  const extra = fs.mkdtempSync(path.join(os.tmpdir(), 'bank-')); fs.mkdirSync(path.join(extra, 'mocks')); fs.mkdirSync(path.join(extra, 'own'));
  const exam = { id: 'sbi-clerk-pre', category: 'banking', name: 'SBI', price_inr: 19, full_mocks: 2, languages: ['en'], duration_min: 20, total_marks: 10, options_per_question: 4, section_mode: 'free', sections: [{ id: 'eng', name: 'E', questions: 10, marks_per_q: 1, negative: 0 }], weightage: [{ section: 'eng', topic: 'Error Detection', min: 1, max: 1 }] };
  fs.writeFileSync(path.join(extra, 'exams.json'), JSON.stringify({ exams: [exam] }));
  fs.writeFileSync(path.join(extra, 'own/e.mjs'), "export default (k) => Array.from({ length: 120 }, (_, i) => ({ id: `e${i}`, kind: 'errors', level: ['easy', 'medium', 'hard'][i % 3], for: ['bank'], make: k.fixed({ topic: 'Errors', level: 'easy', en: `Question ${i}`, right: 'a', wrong: ['b', 'c', 'd', 'e'], why: 'x' }) }));");
  const s = await site('test', extra); t.after(s.close);
  const [a, b] = [s.client(), s.client()]; await join(a); await join(b, '9876543211');
  const ids = ['sbi-clerk-pre-01', 'sbi-clerk-pre-02'], text = (r) => r.body.paper.sections.flatMap((x) => x.questions.map((q) => q.text.en));
  assert.equal((await a('GET', '/api/papers/sbi-clerk-pre-01/cover')).status, 403);
  for (const c of [a, b]) { const o = await c('POST', '/api/orders', { mocks: ids }); assert.equal((await c('POST', `/api/orders/${o.body.id}/confirm`)).status, 200); }
  const [a1, a2, b1] = [await a('POST', '/api/attempts', { mock: ids[0] }), await a('POST', '/api/attempts', { mock: ids[1] }), await b('POST', '/api/attempts', { mock: ids[0] })];
  assert.equal(text(a1).length, 10); assert.ok(!JSON.stringify(a1.body.paper).includes('bank'));
  assert.equal(new Set([...text(a1), ...text(a2)]).size, 20, 'no repeats for one student');
  assert.equal(new Set([...text(a1), ...text(a2), ...text(b1)]).size, 30, 'the least used questions go first');
  assert.deepEqual(text(await a('POST', '/api/attempts', { mock: ids[0] })), text(a1), 'the paper is kept');
});

test('the cart stays with the account, and empties when the mocks are paid for', async (t) => {
  const s = await site('upi'); t.after(s.close);
  const c = s.client(), other = s.client(), admin = s.client();
  assert.equal((await c('PUT', '/api/cart', { mocks: ['paid-01'] })).status, 401);
  await join(c); await joinAdmin(s, admin);
  assert.deepEqual((await c('PUT', '/api/cart', { mocks: ['paid-01', 'paid-01', 'no-such', free.id] })).body.cart, ['paid-01']);
  await other('POST', '/api/login', { mobile: '9876543210', password: 'long-enough' });
  assert.deepEqual((await other('GET', '/api/me')).body.cart, ['paid-01']);
  const o = await c('POST', '/api/orders', { mocks: ['paid-01'] });
  assert.equal((await c('POST', `/api/orders/${o.body.id}/utr`, { utr: '412345678901' })).status, 200);
  assert.equal((await c('POST', '/api/orders', { mocks: ['paid-01'] })).status, 409, 'nobody pays twice while a payment is being checked');
  assert.equal((await admin('POST', `/api/admin/orders/${o.body.id}/approve`)).status, 200);
  const me = (await other('GET', '/api/me')).body;
  assert.deepEqual(me.owned, ['paid-01']); assert.deepEqual(me.cart, []);
});

test('google sign-in: only a token from Google for this site works, and it replaces mobile sign-up', async (t) => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const token = (over = {}, key = privateKey) => { const x = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: 'https://accounts.google.com', aud: 'my-site', sub: '1', email: 'asha@example.com', email_verified: true, name: 'Asha Kumari', iat: now, exp: now + 3600, ...over })}`; return `${x}.${crypto.sign('RSA-SHA256', Buffer.from(x), key).toString('base64url')}`; };
  const s = await site('upi', dir, { googleClientId: 'my-site', googleKeys: async () => [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }); t.after(s.close);
  const c = s.client(), admin = s.client(), login = (x, tok) => x('POST', '/api/google', { credential: tok });
  for (const bad of ['x.y.z', token({ aud: 'other-site' }), token({ iss: 'evil.com' }), token({ exp: now - 999 }), token({ email_verified: false }), token({}, other.privateKey), `${b64({ alg: 'none' })}.${b64({ sub: '1', aud: 'my-site' })}.`]) assert.equal((await login(c, bad)).status, 401);
  assert.equal((await join(c)).status, 403);
  assert.equal((await login(c, token())).status, 200);
  const me = (await c('GET', '/api/me')).body; assert.equal(me.user.name, 'Asha Kumari'); assert.equal(me.user.mobile, null);
  const again = s.client(); await login(again, token()); assert.equal(s.db.get('SELECT COUNT(*) n FROM profiles').n, 1);
  await joinAdmin(s, admin); assert.equal((await admin('GET', '/api/admin')).status, 200);
  assert.equal((await c('GET', '/api/admin')).status, 404);
});

test('leaderboard: marks and practice days count, repeats and empty papers do not, and a student can hide', async (t) => {
  const s = await site(null); t.after(s.close);
  const [a, b] = [s.client(), s.client()]; await join(a); await b('POST', '/api/register', { name: 'Ravi Shankar Verma', mobile: '9876543211', password: 'long-enough' });
  assert.equal((await s.client()('GET', '/api/leaders')).status, 401);
  const id = (m) => s.db.get('SELECT id FROM users WHERE mobile = ?', m).id, day = 86400000;
  const add = (user, exam, ago, pct, counts = 1) => { const k = crypto.randomUUID(); s.db.run('INSERT INTO attempts (id, user_id, mock_id, started, ends, submitted) VALUES (?,?,?,?,?,?)', k, user, 'x', 0, 0, 1); s.db.run('INSERT INTO results VALUES (?,?,?,?,?,?,?,?,?,?)', k, user, exam, Date.now() - ago * day, pct, 1, 1, 25, counts, '[]'); };
  const [x, y] = [id('9876543210'), id('9876543211')], exam = (await a('GET', '/api/catalogue')).body.exams[0].id;
  for (const d of [0, 0, 0]) add(x, exam, d, 80); for (const d of [0, 1, 2, 3, 4, 5]) add(y, exam, d, 76); add(x, exam, 1, 100, 0); add(x, exam, 45, 100);
  const l = (await a('GET', `/api/leaders?exams=${exam}`)).body;
  assert.deepEqual(l.top.map((r) => [r.rank, r.name, r.points, r.me]), [[1, 'Ravi V.', 62.2, false], [2, 'Asha', 57.5, true]]);
  assert.ok(!/9876543|user/.test(JSON.stringify(l))); assert.equal(l.me.rank, 2);
  await b('PUT', '/api/profile', { hidden: true });
  assert.deepEqual((await a('GET', '/api/leaders')).body.top.map((r) => r.name), ['Asha']);
  assert.equal((await a('GET', '/api/progress')).body.rows.length, 5);
});

/** A small exam whose questions are all rules, so that new numbers never run out. */
function ruleContent() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'coach-')); fs.mkdirSync(path.join(d, 'mocks')); fs.mkdirSync(path.join(d, 'own'));
  const exam = { id: 'sbi-clerk-pre', category: 'banking', name: 'SBI', price_inr: 19, languages: ['en'], duration_min: 60, total_marks: 100, options_per_question: 4, section_mode: 'locked', cutoff: { cutoffs: { UR: 60, SC: 45 } },
    sections: [{ id: 'num', name: 'Maths', questions: 100, marks_per_q: 1, negative: 0.25, duration_min: 60 }], weightage: [{ section: 'num', topic: 'Percentage', min: 60, max: 60 }, { section: 'num', topic: 'Profit and loss', min: 40, max: 40 }] };
  fs.writeFileSync(path.join(d, 'exams.json'), JSON.stringify({ exams: [exam] }));
  fs.writeFileSync(path.join(d, 'own/e.mjs'), "export default (k) => ['percentage', 'profit'].flatMap((kind) => Array.from({ length: 80 }, (_, i) => ({ id: `${kind}${i}`, kind, level: ['easy', 'medium', 'hard'][i % 3], for: ['sbi-clerk-pre'], make: (r, n) => { const a = r.int(100, 9999), b = r.int(100, 9999); return k.mcq(r, n, { topic: kind, en: `Rule ${i}: ${a} + ${b}?`, right: String(a + b), wrong: [1, 2, 3, 4].map((x) => String(a + b + x)), why: 'Add.' }); } })))");
  return d;
}
const ist = (day, time) => Date.parse(`${day}T${time}:00+05:30`);
/** Answers a paper: `right` of every ten are right and the rest wrong. */
const fill = (body, share, sure) => { const out = { answers: {}, times: {}, sure: {} }; body.sections.flatMap((s) => s.questions).forEach((q, i) => { const [, a, b] = /: (\d+) \+ (\d+)\?/.exec(q.text.en), good = q.options.findIndex((o) => o.en === String(Number(a) + Number(b))); out.answers[q.id] = i % 10 < share ? good : (good + 1) % 4; out.times[q.id] = 20; if (sure) out.sure[q.id] = i % 10 < share; }); return out; };

test('5 am test: opens at five, same paper for all, answers and ranks only after everyone is done', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: ist('2026-06-10', '04:59') });
  const s = await site(null, ruleContent()); t.after(s.close);
  const [a, b, late] = [s.client(), s.client(), s.client()]; await join(a, '9876500001'); await join(b, '9876500002'); await join(late, '9876500003');
  const lobby = (await a('GET', '/api/daily/sbi-clerk-pre')).body, id = 'daily-20260610-sbi-clerk-pre';
  assert.equal(lobby.id, id); assert.equal(lobby.state, 'before'); assert.equal(lobby.questions, 25);
  assert.equal((await a('POST', '/api/attempts', { mock: id })).status, 403);
  assert.equal((await a('GET', `/api/papers/${id}/cover`)).status, 403);
  t.mock.timers.setTime(ist('2026-06-10', '05:02'));
  const one = (await a('POST', '/api/attempts', { mock: id })).body, two = (await b('POST', '/api/attempts', { mock: id })).body;
  assert.deepEqual(one.paper, two.paper); assert.equal(one.ends - one.started, 15 * 60000); assert.ok(!/"(bank|pat|area|answer)"/.test(JSON.stringify(one.paper)));
  t.mock.timers.setTime(ist('2026-06-10', '05:10'));
  await a('POST', `/api/attempts/${one.id}/submit`, fill(one.paper, 9)); await b('POST', `/api/attempts/${two.id}/submit`, fill(two.paper, 5));
  const early = (await a('GET', `/api/attempts/${one.id}/result`)).body;
  assert.equal(early.waiting, ist('2026-06-10', '05:35')); assert.ok(!early.solutions);
  assert.equal((await a('GET', '/api/mistakes')).body.items.length, 0);
  t.mock.timers.setTime(ist('2026-06-10', '05:20'));
  const three = (await late('POST', '/api/attempts', { mock: id })).body;
  await late('POST', `/api/attempts/${three.id}/submit`, fill(three.paper, 10));
  t.mock.timers.setTime(ist('2026-06-10', '05:36'));
  const done = (await a('GET', `/api/attempts/${one.id}/result`)).body;
  assert.equal(done.board.count, 2); assert.equal(done.board.mine.rank, 1); assert.equal((await b('GET', `/api/attempts/${two.id}/result`)).body.board.mine.rank, 2);
  assert.equal((await late('GET', `/api/attempts/${three.id}/result`)).body.board.mine, null);
  assert.equal((await a('GET', '/api/daily/sbi-clerk-pre')).body.mornings, 1);
  // Yesterday's paper is closed for good, and tomorrow's cannot be asked for.
  t.mock.timers.setTime(ist('2026-06-11', '09:00'));
  const c = s.client(); await join(c, '9876500004');
  assert.equal((await c('POST', '/api/attempts', { mock: 'daily-20260609-sbi-clerk-pre' })).status, 404);
  assert.equal((await c('POST', '/api/attempts', { mock: 'daily-20260612-sbi-clerk-pre' })).status, 403);
  assert.equal((await c('GET', '/api/daily/sbi-clerk-pre')).body.last.count, 2);
});

test('mistakes come back after 1, 3 and 7 days with new numbers, and a wrong answer starts again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: ist('2026-06-10', '10:00') });
  const s = await site(null, ruleContent()); t.after(s.close); const c = s.client(); await join(c);
  const a = (await c('POST', '/api/attempts', { mock: 'free-1-sbi-clerk-pre' })).body, state = fill(a.paper, 10), first = a.paper.sections[0].questions[0];
  state.answers[first.id] = (state.answers[first.id] + 1) % 4; await c('POST', `/api/attempts/${a.id}/submit`, state);
  const solve = (q) => { const [, x, y] = /: (\d+) \+ (\d+)\?/.exec(q.text.en); return q.options.findIndex((o) => o.en === String(Number(x) + Number(y))); };
  const at = async (day) => { t.mock.timers.setTime(ist(day, '08:00')); return (await c('GET', '/api/reviews')).body; };
  assert.equal((await c('GET', '/api/reviews')).body.items.length, 0);
  let r = await at('2026-06-11'); const texts = [first.text.en];
  assert.equal(r.items.length, 1); assert.ok(r.items[0].fresh); assert.ok(!('answer' in r.items[0].question)); assert.ok(!texts.includes(r.items[0].question.text.en)); texts.push(r.items[0].question.text.en);
  assert.equal((await c('GET', '/api/reviews')).body.items[0].question.text.en, texts[1]);
  assert.equal((await c('POST', `/api/reviews/${r.items[0].id}`, { answer: solve(r.items[0].question) })).body.days, 3);
  assert.equal((await c('POST', `/api/reviews/${r.items[0].id}`, { answer: 0 })).status, 409);
  assert.equal((await at('2026-06-13')).items.length, 0);
  r = await at('2026-06-14'); assert.ok(!texts.includes(r.items[0].question.text.en));
  assert.equal((await c('POST', `/api/reviews/${r.items[0].id}`, { answer: (solve(r.items[0].question) + 1) % 4 })).body.days, 1);
  for (const [day, days] of [['2026-06-15', 3], ['2026-06-18', 7]]) { r = await at(day); assert.equal((await c('POST', `/api/reviews/${r.items[0].id}`, { answer: solve(r.items[0].question) })).body.days, days); }
  r = await at('2026-06-25'); const last = (await c('POST', `/api/reviews/${r.items[0].id}`, { answer: solve(r.items[0].question) })).body;
  assert.equal(last.closed, true); assert.equal((await at('2026-07-30')).items.length, 0);
  const other = s.client(); await join(other, '9876500009'); assert.equal((await other('POST', `/api/reviews/${r.items[0].id}`, { answer: 0 })).status, 409);
});

test('the gap, topic practice, guesses, and the 30-day plan', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: ist('2026-06-10', '10:00') });
  const s = await site(null, ruleContent()); t.after(s.close); const c = s.client(); await join(c);
  assert.equal((await c('GET', '/api/today')).body.target, null);
  assert.equal((await c('PUT', '/api/target', { exam: 'sbi-clerk-pre', marks: 500 })).status, 400);
  await c('PUT', '/api/target', { exam: 'sbi-clerk-pre', category: 'UR' });
  assert.equal((await c('GET', '/api/today')).body.gap.aim, 60);
  assert.equal((await c('POST', '/api/attempts', { mock: 'check-1-sbi-clerk-pre' })).status, 404);
  const day1 = (await c('POST', '/api/journey', { exam: 'sbi-clerk-pre' })).body.mock, a = (await c('POST', '/api/attempts', { mock: day1 })).body;
  assert.equal(a.paper.sections[0].questions.length, 50); assert.equal(a.ends - a.started, 30 * 60000);
  t.mock.timers.setTime(ist('2026-06-10', '10:25'));
  await c('POST', `/api/attempts/${a.id}/submit`, fill(a.paper, 5, true));
  const g = (await c('GET', `/api/attempts/${a.id}/result`)).body.guess;
  assert.deepEqual([g.guessed, g.right, g.wrong, g.net, g.breakEven, g.sure, g.sureWrong], [25, 0, 25, -6.25, 20, 25, 0]);
  let now = (await c('GET', '/api/today')).body;
  assert.equal(now.gap.now.marks, 38); assert.equal(now.gap.short, 22); assert.ok(now.gap.gain >= 22); assert.equal(now.gap.topics[0].topic, 'Percentage'); assert.equal(now.journey.day, 1);
  const drill = (await c('POST', '/api/drill', { exam: 'sbi-clerk-pre', topic: 'Percentage' })).body.mock, d = (await c('POST', '/api/attempts', { mock: drill })).body;
  assert.equal(d.paper.sections[0].questions.length, 10); assert.equal((await c('POST', '/api/drill', { exam: 'sbi-clerk-pre', topic: 'Profit and loss' })).status, 429);
  t.mock.timers.setTime(ist('2026-06-10', '10:35')); await c('POST', `/api/attempts/${d.id}/submit`, fill(d.paper, 10));
  assert.equal((await c('GET', '/api/today')).body.gap.now.marks, 38, 'topic practice does not move the estimate');
  assert.equal((await c('POST', '/api/attempts', { mock: 'check-30-sbi-clerk-pre' })).status, 403);
  t.mock.timers.setTime(ist('2026-07-09', '10:00')); await c('POST', '/api/login', { mobile: '9876543210', password: 'long-enough' });
  const z = (await c('POST', '/api/attempts', { mock: 'check-30-sbi-clerk-pre' })).body; t.mock.timers.setTime(ist('2026-07-09', '10:25'));
  assert.ok(!z.paper.sections[0].questions.some((q) => a.paper.sections[0].questions.some((y) => y.text.en === q.text.en)));
  await c('POST', `/api/attempts/${z.id}/submit`, fill(z.paper, 8));
  now = (await c('GET', '/api/today')).body; assert.ok(now.journey.final > now.journey.base); 
  const proof = (await c('GET', '/api/proof')).body; assert.equal(proof.average, undefined); assert.equal(proof.finished, 1);
});

test('a paper belongs to the email that paid for it, on every device, and is taken once', async (t) => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const token = (sub, email) => { const x = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: 'https://accounts.google.com', aud: 'my-site', sub, email, email_verified: true, name: 'Asha Kumari', iat: now, exp: now + 3600 })}`; return `${x}.${crypto.sign('RSA-SHA256', Buffer.from(x), privateKey).toString('base64url')}`; };
  const s = await site('upi', dir, { googleClientId: 'my-site', adminEmails: ['owner@example.com'], googleKeys: async () => [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }); t.after(s.close);
  const [phone, laptop, friend, owner] = [0, 1, 2, 3].map(() => s.client()), login = (c, sub, email) => c('POST', '/api/google', { credential: token(sub, email) });
  await login(phone, '1', 'asha@example.com'); await login(friend, '2', 'ravi@example.com'); await login(owner, '9', 'Owner@example.com');
  assert.equal((await phone('GET', '/api/me')).body.target, null, 'a new account has to choose an exam first');
  assert.equal((await phone('PUT', '/api/profile', { name: '  Asha  K ' })).status, 200); assert.equal((await phone('PUT', '/api/profile', { name: 'x' })).status, 400);
  const o = (await phone('POST', '/api/orders', { mocks: ['paid-01'] })).body;
  await phone('POST', `/api/orders/${o.id}/utr`, { utr: '412345678902' });
  assert.equal((await friend('GET', '/api/admin')).status, 404);
  const seen = (await owner('GET', '/api/admin')).body.checking[0]; assert.equal(seen.contact, 'asha@example.com'); assert.equal(seen.name, 'Asha K');
  await owner('POST', `/api/admin/orders/${o.id}/approve`);
  await login(laptop, '1', 'asha@example.com');
  const me = (await laptop('GET', '/api/me')).body; assert.deepEqual(me.owned, ['paid-01']); assert.equal(me.user.email, 'asha@example.com');
  assert.equal((await friend('POST', '/api/attempts', { mock: 'paid-01' })).status, 403);
  const a = (await laptop('POST', '/api/attempts', { mock: 'paid-01' })).body;
  assert.equal((await phone('POST', '/api/attempts', { mock: 'paid-01' })).body.id, a.id, 'the same paper goes on from another device');
  assert.equal((await phone('GET', '/api/papers/paid-01/cover')).body.done, null);
  await laptop('POST', `/api/attempts/${a.id}/submit`, { answers: { 'sb1-1': 1 } });
  const again = await phone('POST', '/api/attempts', { mock: 'paid-01' }); assert.equal(again.status, 409); assert.match(again.body.error, /once/);
  assert.equal((await phone('GET', '/api/papers/paid-01/cover')).body.done, a.id);
  assert.equal((await phone('PUT', '/api/schedules/paid-01', { at: Date.now() + 3600000 })).status, 409);
  assert.equal((await phone('POST', '/api/orders', { mocks: ['paid-01'] })).status, 409, 'nobody pays for it twice');
  assert.equal((await phone('GET', `/api/attempts/${a.id}/result`)).status, 200);
});

test('the owner sees every student, gives a mock, refunds and changes prices', async (t) => {
  const s = await site('upi'); t.after(s.close);
  const c = s.client(), other = s.client(), admin = s.client(); await join(c); await join(other, '9876543211'); await joinAdmin(s, admin);
  for (const [m, u] of [['GET', '/students'], ['GET', '/students/1'], ['POST', '/students/1/mocks'], ['DELETE', '/students/1/mocks/paid-01'], ['GET', '/payments'], ['POST', '/orders/x/refund'], ['GET', '/settings'], ['PUT', '/settings']]) assert.equal((await c(m, `/api/admin${u}`, m === 'GET' ? undefined : {})).status, 404, `${m} ${u} is for the owner only`);
  await c('GET', '/api/me');
  const buy = async (x, utr) => { const o = (await x('POST', '/api/orders', { mocks: ['paid-01'] })).body; assert.equal((await x('POST', `/api/orders/${o.id}/utr`, { utr })).status, 200); return o; };
  const o = await buy(c, '512345678901'), act = (id, what) => admin('POST', `/api/admin/orders/${id}/${what}`);
  assert.equal((await act(o.id, 'refund')).status, 409, 'nothing to refund yet');
  assert.equal((await act(o.id, 'reject')).status, 200); assert.equal((await act(o.id, 'approve')).status, 200, 'a rejected payment can still be approved');
  let list = (await admin('GET', '/api/admin/students?q=9876543210')).body; assert.equal(list.total, 1);
  const me = list.rows[0]; assert.equal(me.paid, 20); assert.equal(me.mocks, 1); assert.ok(me.seen);
  assert.equal((await admin('GET', '/api/admin/students?show=paid')).body.total, 1); assert.equal((await admin('GET', '/api/admin/students?q=%25')).body.total, 0, 'a percent sign is only a letter');
  assert.equal((await admin('GET', '/api/admin/payments?q=5123&status=paid')).body.amount, 20);
  const a = (await c('POST', '/api/attempts', { mock: 'paid-01' })).body; assert.equal((await admin('GET', `/api/admin/students/${me.id}`)).body.owned[0].state, 'running');
  await c('POST', `/api/attempts/${a.id}/submit`, { answers: {} });
  const one = (await admin('GET', `/api/admin/students/${me.id}`)).body; assert.equal(one.owned[0].state, 'done'); assert.equal(one.attempts.length, 1); assert.ok(one.attempts[0].total > 0);
  assert.equal((await admin('DELETE', `/api/admin/students/${me.id}/mocks/paid-01`)).status, 409, 'a bought mock is not taken back');
  assert.equal((await act(o.id, 'refund')).status, 200); assert.equal((await act(o.id, 'refund')).status, 409); assert.equal((await act(o.id, 'approve')).status, 409);
  assert.deepEqual((await c('GET', '/api/me')).body.owned, []); assert.equal((await admin('GET', '/api/admin')).body.revenue.all, 0); assert.equal((await c('GET', `/api/attempts/${a.id}/result`)).status, 200, 'the result stays');
  const two = (await admin('GET', '/api/admin/students?q=9876543211')).body.rows[0].id, gift = (m) => admin('POST', `/api/admin/students/${two}/mocks`, { mock: m });
  assert.equal((await gift('nope')).status, 400); assert.equal((await gift('paid-01')).status, 200); assert.equal((await gift('paid-01')).status, 409); assert.deepEqual((await other('GET', '/api/me')).body.owned, ['paid-01']);
  assert.equal((await admin('DELETE', `/api/admin/students/${two}/mocks/paid-01`)).status, 200); assert.deepEqual((await other('GET', '/api/me')).body.owned, []);
  const exam = (await admin('GET', '/api/admin/settings')).body.prices[0].exam, set = (b) => admin('PUT', '/api/admin/settings', b);
  for (const bad of [0, 1.5, '20', 10000, null]) assert.equal((await set({ prices: { [exam]: bad } })).status, 400);
  assert.equal((await set({ support: 'not an email' })).status, 400);
  assert.equal((await set({ prices: { [exam]: 35 }, support: 'help@example.com', notice: ' New  mock ' })).status, 200);
  const cat = (await c('GET', '/api/catalogue')).body; assert.equal(cat.mocks.find((m) => m.id === 'paid-01').price, 35); assert.equal(cat.support, 'help@example.com'); assert.equal(cat.notice, 'New mock');
  assert.equal((await other('POST', '/api/orders', { mocks: ['paid-01'] })).body.amount, 3500);
  await set({ paused: true }); assert.equal((await other('POST', '/api/orders', { mocks: ['paid-01'] })).status, 503); assert.equal((await c('GET', '/api/catalogue')).body.payments, null);
  await set({ paused: false, prices: { [exam]: 20 } }); assert.equal((await other('POST', '/api/orders', { mocks: ['paid-01'] })).body.amount, 2000);
});

test('passes, practice rounds, the deep report, past papers, invites, the road and the reason', async (t) => {
  const from = fs.mkdtempSync(path.join(os.tmpdir(), 'content-')); fs.cpSync(dir, from, { recursive: true }); fs.mkdirSync(path.join(from, 'past'));
  const ex = JSON.parse(fs.readFileSync(path.join(from, 'exams.json'))), E = ex.exams[0].id; Object.assign(ex.exams[0], { full_mocks: 5, pass_price: 60 }); fs.writeFileSync(path.join(from, 'exams.json'), JSON.stringify(ex));
  fs.writeFileSync(path.join(from, 'past/p.json'), JSON.stringify({ ...free, id: 'past-x-2024', free: true, past: { year: 2024, name: 'Old exam', of: 150, cutoffs: { UR: 91 }, source: 'https://example.com', paper: 'https://example.com' } }));
  const s = await site('test', from); t.after(s.close);
  const c = s.client(), d = s.client(); await join(c);
  const cat = (await c('GET', '/api/catalogue')).body, pass = cat.passes.find((p) => p.id === `pass-exam-${E}`); assert.ok(pass, 'the pass is on sale'); assert.equal(pass.price, 60);
  const sit = async (who, mock, answers, again) => { const a = (await who('POST', '/api/attempts', { mock, again })).body; assert.ok(a.id, JSON.stringify(a)); const given = answers ?? Object.fromEntries(a.paper.sections.flatMap((x) => x.questions).map((q) => [q.id, q.type === 'numeric' ? '1' : 0])); await who('POST', `/api/attempts/${a.id}/submit`, { answers: given, visited: Object.keys(given) }); return (await who('GET', `/api/attempts/${a.id}/result`)).body; };

  // A free paper: full feedback and every answer, and only numbers from the deep report.
  const past = await sit(c, 'past-x-2024'); assert.equal(past.past.year, 2024); assert.ok(past.feedback.head); assert.equal(Object.keys(past.solutions).length, past.marks.questions.length);
  assert.equal(past.deep, null); assert.deepEqual(Object.keys(past.deepOffer).sort(), ['aim', 'could', 'questions', 'quick']);

  assert.equal((await c('POST', '/api/attempts', { mock: 'paid-01' })).status, 403);
  const o = (await c('POST', '/api/orders', { mocks: [pass.id] })).body; assert.equal(o.amount, 6000);
  assert.equal((await c('POST', `/api/orders/${o.id}/confirm`)).status, 200);
  const me = (await c('GET', '/api/me')).body; assert.ok(me.owned.includes('paid-01')); assert.equal(me.passes.length, 1);

  const r = await sit(c, 'paid-01', undefined); assert.equal(r.deepOffer, null);
  const lost = r.deep.causes.reduce((a, x) => a + x.marks, 0); assert.ok(Math.abs(lost - (r.marks.max - r.marks.score)) < 0.01, 'the causes add up to every lost mark');
  assert.ok(r.deep.plan.length && r.deep.plan.length <= 7); assert.ok((await c('GET', `/api/attempts/${past.attempt.id}/result`)).body.deep, 'a pass opens the report on a paper taken before it');

  // Practice: same paper again, nothing else changes.
  const before = s.db.get('SELECT COUNT(*) n FROM results').n, p2 = await sit(c, 'paid-01', { 'sb1-1': 1 }, true); assert.equal(p2.attempt.first, false); assert.equal(s.db.get('SELECT COUNT(*) n FROM results').n, before);

  // The pass ends: papers already taken stay open with their report, new ones close.
  s.db.run('UPDATE passes SET until = ?', Date.now() - 1); const old = (await c('GET', `/api/attempts/${r.attempt.id}/result`)).body; assert.ok(old.deep); assert.ok(old.solutions);
  assert.equal((await c('GET', '/api/me')).body.passes.length, 0);

  // Invite: both get one mock, once the friend has really sat the Day 1 test.
  const code = (await c('GET', '/api/invite')).body.code; await c('POST', '/api/invite', { code }); assert.equal((await c('GET', '/api/invite')).body.joined, 0, 'nobody invites themselves');
  await join(d, '9876543212'); await d('POST', '/api/invite', { code }); assert.equal((await c('GET', '/api/invite')).body.joined, 1); assert.equal((await d('GET', '/api/me')).body.credits, 0);
  await d('POST', '/api/journey', { exam: E }); await sit(d, `check-1-${E}`); assert.equal((await d('GET', '/api/me')).body.credits, 1); assert.equal((await c('GET', '/api/me')).body.credits, 1);
  assert.equal((await d('POST', '/api/credits', { mock: 'paid-01' })).status, 200); assert.deepEqual((await d('GET', '/api/me')).body.owned, ['paid-01']); assert.equal((await d('POST', '/api/credits', { mock: 'paid-01' })).status, 409);

  assert.equal((await d('PUT', `/api/road/${E}`, { stage: 'nope' })).status, 400); assert.equal((await d('PUT', `/api/road/${E}`, { stage: 'papers', done: ['papers-0', 'junk'] })).status, 200);
  const place = (await d('GET', `/api/road/${E}`)).body; assert.equal(place.stage, 'papers'); assert.deepEqual(place.done, ['papers-0']); assert.equal((await c('GET', `/api/road/${E}`)).body.stage, 'prepare');
  await d('PUT', '/api/reason', { text: '  For my mother ' }); assert.equal((await d('GET', '/api/me')).body.reason, 'For my mother'); assert.ok(!(await c('GET', '/api/me')).body.reason);
});
