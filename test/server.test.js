import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { createApp } from '../server/app.js';
import { contentStore } from '../server/content.js';
import { makeAdmins } from '../server/auth.js';
import { openDb } from '../server/db.js';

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
  const db = openDb(':memory:');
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
  await a('POST', `/api/attempts/${x.body.id}/submit`, {});
  assert.equal(text(await a('POST', '/api/attempts', { mock: id })), text(x));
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
