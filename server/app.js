import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { attemptLength, buildResult, cleanState, mark, priceFor, publicPaper, sectionWindows, allQuestions, withExamRules } from '../shared/engine.js';
import QRCode from 'qrcode';
import { catalogue } from './content.js';
import { buildFull, buildSet, FREE_SETS } from './questions/index.js';
import { checkPassword, cleanMobile, hashPassword, limiter, sessions } from './auth.js';
import { adminRoutes, siteSettings } from './admin.js';
import { coach } from './coach.js';
import { road } from './road.js';
import { passOf } from '../shared/pass.js';
import { googleUser } from './google.js';
import { aimOf, dailyTimes, guessReport, special, total } from '../shared/coach.js';
import { deepReport, peek } from '../shared/deep.js';
import { BOARD, feedback, points, streak, summary } from '../shared/progress.js';
import { checkoutSignatureOk, createRazorpayOrder, webhookSignatureOk } from './payments.js';

const MIN = 60000;
const RANK_GRACE = 2 * MIN;   // answers that reach us this late still count for the rank
const SYNC_GRACE = 30 * MIN;  // a student who lost the network can still hand in within this time
const RANK_MIN = 30;          // no percentile until this many students have taken a mock

class Oops extends Error { constructor(status, message) { super(message); this.status = status; } }

export function createApp({ db, content, config, provider }) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  const auth = sessions(db, { secure: config.production });
  const loginTries = limiter(10, 15 * MIN), ipTries = limiter(100, 15 * MIN), reportTries = limiter(30, 60 * MIN), utrTries = limiter(10, 60 * MIN);
  const settings = siteSettings(db, content), path_ = road({ db, content, settings, Oops });
  const id = () => crypto.randomBytes(12).toString('base64url');

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' https://checkout.razorpay.com https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: https://*.razorpay.com; font-src 'self'; connect-src 'self' https://*.razorpay.com https://accounts.google.com/gsi/; frame-src https://*.razorpay.com https://accounts.google.com/gsi/; object-src 'none'; base-uri 'none'",
      // Google's sign-in window has to be able to answer this page.
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    });
    if (config.production) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });

  // Needs the raw body for its signature, so it comes before the JSON parser.
  app.post('/api/webhooks/razorpay', express.raw({ type: '*/*', limit: '200kb' }), (req, res) => {
    if (!webhookSignatureOk(config.razorpay.webhookSecret, req.body, req.get('x-razorpay-signature'))) return res.sendStatus(400);
    const e = JSON.parse(req.body.toString('utf8'));
    const pay = e.payload?.payment?.entity;
    if ((e.event === 'order.paid' || e.event === 'payment.captured') && pay?.order_id) {
      const order = db.get('SELECT * FROM orders WHERE provider_order = ?', pay.order_id);
      if (order && pay.amount === order.amount) settle(order, pay.id);
    }
    res.sendStatus(200);
  });

  app.use('/api', express.json({ limit: '300kb' }), (req, res, next) => {
    // Browsers cannot send this header from another site without our permission.
    if (req.method !== 'GET' && req.get('x-app') !== '1') return res.status(403).json({ error: 'Please reload the page and try again.' });
    res.set('Cache-Control', 'no-store');
    req.user = auth.user(req);
    // With Google sign-in on, an older mobile login no longer counts, except for the admin.
    if (req.user && config.googleClientId && !config.adminMobiles.includes(req.user.mobile) && !db.get('SELECT google FROM profiles WHERE user_id = ?', req.user.id)?.google) { req.unlinked = req.user; req.user = null; }
    next();
  });

  const need = (req) => { if (!req.user) throw new Oops(401, 'Please log in first.'); return req.user; };
  const isAdmin = (u) => config.adminMobiles.includes(u.mobile) || !!(u.google && config.adminEmails?.includes(String(u.email).toLowerCase()));
  const needAdmin = (req) => { const u = need(req); if (!isAdmin(u)) throw new Oops(404, 'Not found.'); return u; };
  /** Bought or given one by one, or open through a pass for its exam. */
  const holds = (userId, mockId) => { if (db.get('SELECT 1 ok FROM entitlements WHERE user_id = ? AND mock_id = ?', userId, mockId)) return true; const m = content.mock(mockId); return !!m && !m.free && path_.has(userId, m.exam_id); };
  /** A paper by id. Free sets and full mocks are written once for each student, from questions that student has never had, and then kept. */
  function paperFor(userId, mockId, create = false) {
    const extra = special(mockId);
    if (extra?.kind === 'daily') return daily.daily(mockId, create);
    const [, no, freeExam] = /^free-(\d)-(.+)$/.exec(mockId) || [], listed = freeExam || extra ? null : content.mock(mockId);
    if (!freeExam && !extra && !listed?.personal) return listed;
    const examId = freeExam || extra?.exam_id || listed.exam_id;
    const saved = db.get('SELECT body FROM papers WHERE user_id = ? AND mock_id = ?', userId, mockId);
    if (saved) return withExamRules(JSON.parse(saved.body), content.exam(examId));
    if (extra) { const set = create && daily.personal(userId, mockId); if (!set) return null; daily.keep(userId, set); return paperFor(userId, mockId); }
    if (!freeExam && !holds(userId, mockId)) return listed;
    const exam = create && (!freeExam || (no >= 1 && no <= FREE_SETS)) && content.exam(examId);
    if (!exam) return null;
    const opts = { patterns: content.patterns(exam.id), bank: content.bank(exam.id), uses: daily.uses(), id: mockId, title: freeExam ? `Free set ${no}` : listed.title }, write = (avoid) => (freeExam ? buildSet : buildFull)(exam, crypto.randomUUID(), { ...opts, avoid });
    let set;
    // Nothing this student has had. If daily practice used up too much, at least nothing from their other full mocks.
    try { set = write(daily.hadBy(userId)); } catch (e) { if (freeExam) throw e; set = write(daily.hadBy(userId, `${exam.id}-__`)); }
    daily.keep(userId, set);
    return paperFor(userId, mockId);
  }
  const needMock = (mockId, user) => { const five = dailyTimes(String(mockId)); if (five && Date.now() < five.opens) throw new Oops(403, 'The 5 AM test opens at 5:00 am, Indian time.'); const m = paperFor(user.id, String(mockId), true); if (!m) throw new Oops(404, 'This mock is not available.'); return m; };
  const owns = (user, mock) => mock.free || holds(user.id, mock.id);
  const parse = (a) => ({ ...a, state: JSON.parse(a.state) });

  function settle(order, payment) {
    db.tx(() => {
      const now = Date.now();
      if (!db.run("UPDATE orders SET status = 'paid', payment = ?, paid = ? WHERE id = ? AND status NOT IN ('paid', 'refunded')", payment, now, order.id).changes) return;
      for (const m of JSON.parse(order.mocks)) {
        if (passOf(m)) { path_.open(order.user_id, m, order.id, now); continue; }
        db.run('INSERT OR IGNORE INTO entitlements VALUES (?,?,?,?)', order.user_id, m, order.id, now);
        db.run('DELETE FROM carts WHERE user_id = ? AND mock_id = ?', order.user_id, m);
      }
    });
  }

  function finish(a, mock, now = Date.now()) {
    const r = mark(mock, a.state.answers, a.state.times);
    const submitted = Math.min(now, a.ends), five = dailyTimes(mock.id);
    // The 5 AM rank is only for those who started between 5:00 and 5:15.
    const live = five ? a.started >= five.opens && a.started < five.closes : !mock.free;
    const saved = db.run('UPDATE attempts SET submitted = ?, score = ?, max = ?, ranked = ?, state = ? WHERE id = ? AND submitted IS NULL',
      submitted, r.score, r.max, a.first && live && now <= a.ends + RANK_GRACE ? 1 : 0, JSON.stringify(a.state), a.id);
    // A practice round teaches the student and changes nothing else: no rank, no estimate, no board.
    if (saved.changes && a.first) { daily.after(a.user_id, mock, r, keepResult(mock, r, { ...a, submitted })); path_.after(a.user_id, mock, r); }
  }
  function keepResult(mock, marks, a) {
    const x = summary(mock, marks, a);
    db.run('INSERT OR IGNORE INTO results VALUES (?,?,?,?,?,?,?,?,?,?)', a.id, a.user_id, x.exam_id, x.submitted, x.pct, x.right, x.wrong, x.total, x.counts ? 1 : 0, JSON.stringify(x.topics));
    return x;
  }

  /** Marks papers whose time ended and that were never handed in. */
  function closeExpired(userId) {
    for (const row of db.all('SELECT * FROM attempts WHERE user_id = ? AND submitted IS NULL AND ends < ?', userId, Date.now() - SYNC_GRACE)) {
      const mock = paperFor(userId, row.mock_id);
      if (mock) finish(parse(row), mock, row.ends);
    }
  }

  function standing(a) {
    if (!a.ranked) return null;
    const { n, below, above } = db.get(
      'SELECT COUNT(*) n, SUM(score < ?) below, SUM(score > ?) above FROM attempts WHERE mock_id = ? AND ranked = 1', a.score, a.score, a.mock_id);
    if (n < RANK_MIN) return { count: n, needed: RANK_MIN };
    return { count: n, rank: above + 1, percentile: Math.round((below / n) * 1000) / 10 };
  }

  const resultsOf = (userId) => db.all('SELECT r.*, a.mock_id FROM results r JOIN attempts a ON a.id = r.attempt_id WHERE r.user_id = ? ORDER BY r.submitted DESC LIMIT 200', userId).map((x) => ({ ...x, topics: JSON.parse(x.topics) }));
  const daily = coach({ db, content, Oops, resultsOf, hasPass: path_.has });
  // Papers marked before results were kept.
  for (const row of db.all('SELECT a.* FROM attempts a LEFT JOIN results r ON r.attempt_id = a.id WHERE a.submitted IS NOT NULL AND a.first = 1 AND r.attempt_id IS NULL LIMIT 5000')) {
    const m = paperFor(row.user_id, row.mock_id), a = parse(row);
    if (m?.sections.length) keepResult(m, mark(m, a.state.answers, a.state.times), a);
  }

  app.get('/api/catalogue', (req, res) => {
    const set = settings.all(), c = catalogue(content), price = Object.fromEntries(c.exams.map((e) => [e.id, settings.price(e.id, set)]));
    res.json({ exams: c.exams.map((e) => ({ ...e, price_inr: price[e.id] })), mocks: c.mocks.map((m) => (m.free ? m : { ...m, price: price[m.exam_id] })), payments: set.paused ? null : provider, paused: !!set.paused, passes: path_.sale(set), google: config.googleClientId || null, support: set.support || null, notice: set.notice || null });
  });

  app.get('/api/me', (req, res) => {
    if (!req.user) return res.json({ user: null });
    const u = req.user;
    closeExpired(u.id);
    const passes = path_.mine(u.id);
    // The last visit, for the Admin page. Once in ten minutes is enough.
    db.run('INSERT INTO seen VALUES (?,?) ON CONFLICT (user_id) DO UPDATE SET at = excluded.at WHERE at < excluded.at - 600000', u.id, Date.now());
    res.json({
      user: { name: u.name, email: u.email || null, mobile: cleanMobile(u.mobile), admin: isAdmin(u), hidden: !!db.get('SELECT hide FROM profiles WHERE user_id = ?', u.id)?.hide },
      owned: [...new Set([...db.all('SELECT mock_id FROM entitlements WHERE user_id = ? ORDER BY created DESC', u.id).map((r) => r.mock_id), ...passes.flatMap((p) => path_.mocksOf(p.exam_id).map((m) => m.id))])],
      passes, credits: path_.credits(u.id), reason: path_.reason(u.id),
      cart: db.all('SELECT mock_id FROM carts WHERE user_id = ? ORDER BY created, mock_id', u.id).map((r) => r.mock_id),
      schedules: Object.fromEntries(db.all('SELECT mock_id, at FROM schedules WHERE user_id = ?', u.id).map((r) => [r.mock_id, r.at])),
      attempts: db.all('SELECT id, mock_id, started, ends, submitted, score, max, first FROM attempts WHERE user_id = ? ORDER BY started DESC LIMIT 200', u.id),
      checking: db.all("SELECT id, mocks, amount, payment utr FROM orders WHERE user_id = ? AND provider = 'upi' AND status = 'review' ORDER BY created DESC", u.id).map((o) => ({ ...o, mocks: JSON.parse(o.mocks) })),
      target: daily.targetOf(u.id), now: Date.now(),
    });
  });

  app.post('/api/google', async (req, res) => {
    if (!config.googleClientId) throw new Oops(404, 'Google sign-in is not open yet.');
    if (!ipTries(req.ip)) throw new Oops(429, 'Too many tries. Please wait 15 minutes.');
    let g;
    try { g = await googleUser(req.body?.credential, config.googleClientId, config.googleKeys); } catch (e) { console.error(e.message); throw new Oops(502, 'Google did not respond. Please try again.'); }
    if (!g) throw new Oops(401, 'Google could not confirm this sign-in. Please try again.');
    const userId = db.tx(() => {
      const known = db.get('SELECT user_id FROM profiles WHERE google = ?', g.sub);
      if (known) { db.run('UPDATE profiles SET email = ? WHERE user_id = ?', g.email, known.user_id); return known.user_id; }
      // Someone still logged in the old way keeps their papers: the Google account is joined to that account.
      const user = req.unlinked?.id ?? Number(db.run('INSERT INTO users (name, mobile, pass, created) VALUES (?,?,?,?)', g.name, `google:${g.sub}`, '', Date.now()).lastInsertRowid);
      db.run('INSERT INTO profiles (user_id, google, email) VALUES (?,?,?) ON CONFLICT (user_id) DO UPDATE SET google = excluded.google, email = excluded.email', user, g.sub, g.email);
      return user;
    });
    auth.start(res, userId);
    res.json({ ok: true });
  });

  app.put('/api/profile', (req, res) => {
    const u = need(req), { hidden, name } = req.body || {};
    if (name !== undefined) {
      const clean = String(name).replace(/\s+/g, ' ').trim().slice(0, 60);
      if (clean.length < 2) throw new Oops(400, 'Please enter your name.');
      db.run('UPDATE users SET name = ? WHERE id = ?', clean, u.id);
    }
    if (hidden !== undefined) db.run('INSERT INTO profiles (user_id, hide) VALUES (?,?) ON CONFLICT (user_id) DO UPDATE SET hide = excluded.hide', u.id, hidden ? 1 : 0);
    boards.clear();
    res.json({ ok: true });
  });

  /** Everyone who practised in the chosen exams over the last 30 days. Names are cut to a first name and an initial. */
  const boards = new Map();
  function board(ids) {
    const key = ids.join(), old = boards.get(key);
    if (old && old.until > Date.now()) return old.list;
    const by = new Map();
    for (const x of db.all('SELECT user_id, exam_id, submitted, pct, total, counts FROM results WHERE counts = 1 AND submitted > ?', Date.now() - BOARD.days * 86400000)) if (!ids.length || ids.includes(x.exam_id)) by.set(x.user_id, [...(by.get(x.user_id) || []), x]);
    const rows = [...by].map(([user, list]) => ({ user, ...points(list) })).filter((x) => x.points !== null).sort((a, b) => b.points - a.points || b.marks - a.marks || a.user - b.user);
    let rank = 0;
    const list = rows.map((x) => { const u = db.get('SELECT u.name, u.mobile, p.hide, p.google, p.email FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?', x.user); return { ...x, u }; }).filter((x) => x.u && !x.u.hide && !isAdmin(x.u)).map(({ u, ...x }, i, all) => { rank = i && all[i - 1].points === x.points ? rank : i + 1; const [first, ...rest] = u.name.split(/\s+/); return { ...x, rank, name: rest.length ? `${first} ${rest.at(-1)[0].toUpperCase()}.` : first }; });
    if (boards.size > 200) boards.clear();
    boards.set(key, { list, until: Date.now() + 60000 });
    return list;
  }
  app.get('/api/leaders', (req, res) => {
    const u = need(req), ids = [...new Set(String(req.query.exams || '').split(',').filter((x) => content.exam(x)))].sort();
    const list = board(ids), mine = resultsOf(u.id).filter((x) => !ids.length || ids.includes(x.exam_id));
    const show = ({ user, ...x }) => ({ ...x, me: user === u.id });
    res.json({ total: list.length, top: list.slice(0, 50).map(show), me: { ...points(mine), rank: list.find((x) => x.user === u.id)?.rank ?? null } });
  });

  /** For the student alone. */
  app.get('/api/progress', (req, res) => {
    const u = need(req), rows = resultsOf(u.id);
    res.json({ rows: rows.map(({ user_id, attempt_id, ...x }) => x), streak: streak(rows) });
  });

  app.get('/api/today', (req, res) => { const u = need(req); closeExpired(u.id); res.json(daily.today(u.id)); });
  app.put('/api/target', (req, res) => { const u = need(req); daily.setTarget(u.id, req.body); res.json({ target: daily.targetOf(u.id) }); });
  app.get('/api/daily/:exam', (req, res) => { const u = need(req), exam = content.exam(req.params.exam); if (!exam) throw new Oops(404, 'Exam not found.'); closeExpired(u.id); res.json(daily.dailyState(u.id, exam)); });
  app.post('/api/journey', (req, res) => { const u = need(req); res.json({ mock: daily.startJourney(u.id, String(req.body?.exam ?? '')) }); });
  app.post('/api/drill', (req, res) => { const u = need(req), exam = content.exam(String(req.body?.exam ?? '')); if (!exam) throw new Oops(404, 'Exam not found.'); res.json({ mock: daily.drill(u.id, exam, String(req.body?.topic ?? '')) }); });
  app.get('/api/reviews', (req, res) => { const u = need(req); res.json(daily.reviews(u.id, (m) => paperFor(u.id, m))); });
  app.post('/api/reviews/:id', (req, res) => { const u = need(req); res.json(daily.answerReview(u.id, Number(req.params.id), req.body?.answer)); });
  app.get('/api/invite', (req, res) => res.json(path_.invite(need(req).id)));
  app.post('/api/invite', (req, res) => { const u = need(req); res.json({ ok: path_.claim(u, req.body?.code) }); });
  app.post('/api/credits', (req, res) => { const u = need(req); path_.useCredit(u.id, req.body?.mock); res.json({ ok: true }); });
  app.get('/api/road/:exam', (req, res) => { const u = need(req); if (!content.exam(req.params.exam)) throw new Oops(404, 'Exam not found.'); res.json(path_.place(u.id, req.params.exam)); });
  app.put('/api/road/:exam', (req, res) => { const u = need(req); res.json(path_.move(u.id, req.params.exam, req.body)); });
  app.put('/api/reason', (req, res) => { const u = need(req); res.json({ reason: path_.setReason(u.id, req.body?.text) }); });
  app.get('/api/proof', (req, res) => res.json(daily.proofPage()));

  app.post('/api/register', async (req, res) => {
    if (config.googleClientId) throw new Oops(403, 'Please sign in with Google.');
    if (!ipTries(req.ip)) throw new Oops(429, 'Too many tries. Please wait 15 minutes.');
    const name = String(req.body?.name ?? '').trim().slice(0, 60), mobile = cleanMobile(req.body?.mobile), pass = String(req.body?.password ?? '');
    if (name.length < 2) throw new Oops(400, 'Please enter your name.');
    if (!mobile) throw new Oops(400, 'Please enter a 10-digit Indian mobile number.');
    if (pass.length < 8 || pass.length > 100) throw new Oops(400, 'Choose a password of at least 8 characters.');
    // Numbers are not checked by OTP, so nobody may claim an admin number here. The server makes those accounts itself.
    if (config.adminMobiles.includes(mobile) || db.get('SELECT 1 ok FROM users WHERE mobile = ?', mobile)) throw new Oops(409, 'This number already has an account. Please log in.');
    const hashed = await hashPassword(pass);
    let r;
    try { r = db.run('INSERT INTO users (name, mobile, pass, created) VALUES (?,?,?,?)', name, mobile, hashed, Date.now()); }
    catch { throw new Oops(409, 'This number already has an account. Please log in.'); }
    auth.start(res, Number(r.lastInsertRowid));
    res.json({ ok: true });
  });

  app.post('/api/login', async (req, res) => {
    const mobile = cleanMobile(req.body?.mobile);
    if (!ipTries(req.ip) || !loginTries(mobile || req.ip)) throw new Oops(429, 'Too many tries. Please wait 15 minutes.');
    if (config.googleClientId && !config.adminMobiles.includes(mobile)) throw new Oops(403, 'Please sign in with Google.');
    const u = mobile && db.get('SELECT * FROM users WHERE mobile = ?', mobile);
    if (!(await checkPassword(String(req.body?.password ?? '').slice(0, 100), u?.pass))) throw new Oops(401, 'The mobile number or password is not right.');
    auth.start(res, u.id);
    res.json({ ok: true });
  });

  app.post('/api/logout', (req, res) => { auth.end(req, res); res.json({ ok: true }); });

  /** The cart is kept with the account, so it is the same on every device. */
  app.put('/api/cart', (req, res) => {
    const u = need(req), ids = [...new Set(Array.isArray(req.body?.mocks) ? req.body.mocks.map(String) : [])].slice(0, 100);
    const mocks = ids.map((m) => content.mock(m)).filter((m) => m && !owns(u, m));
    db.tx(() => {
      db.run('DELETE FROM carts WHERE user_id = ?', u.id);
      mocks.forEach((m, i) => db.run('INSERT INTO carts VALUES (?,?,?)', u.id, m.id, i));
    });
    res.json({ cart: mocks.map((m) => m.id) });
  });

  app.post('/api/orders', async (req, res) => {
    const u = need(req);
    const set = settings.all();
    if (!provider || set.paused) throw new Oops(503, set.paused ? 'Payments are closed for a short time. Please try again later.' : 'Payments are not open yet.');
    const ids = [...new Set(Array.isArray(req.body?.mocks) ? req.body.mocks.map(String) : [])].slice(0, 100);
    const pass = ids.map(passOf).find(Boolean);
    if (pass && ids.length > 1) throw new Oops(400, 'Buy a pass by itself.');
    if (pass) return buyPass(u, pass, set).then((x) => res.json(x));
    const wanted = ids.map((m) => needMock(m, u)).filter((m) => !owns(u, m));
    if (!wanted.length) throw new Oops(409, 'You already own this.');
    const checking = new Set(db.all("SELECT mocks FROM orders WHERE user_id = ? AND status = 'review'", u.id).flatMap((o) => JSON.parse(o.mocks)));
    const mocks = wanted.filter((m) => !checking.has(m.id));
    if (!mocks.length) throw new Oops(409, 'We are already checking your payment for this. Please do not pay again.');
    const prices = mocks.map((m) => settings.price(m.exam_id, set));
    if (prices.some((p) => !(p > 0))) throw new Oops(409, 'This mock has no price yet.');
    res.json(await placeOrder(u, mocks.map((m) => m.id), priceFor(prices).amount));
  });
  async function buyPass(u, pass, set) {
    const offer = path_.onSale(pass.exam_id, set).find((p) => p.id === pass.id);
    if (!offer) throw new Oops(409, 'This pass is not on sale now.');
    if (path_.mine(u.id).some((p) => p.exam_id === pass.exam_id && (p.kind === pass.kind || p.kind === 'exam'))) throw new Oops(409, 'You already have a pass for this exam.');
    if (db.all("SELECT mocks FROM orders WHERE user_id = ? AND status = 'review'", u.id).some((o) => JSON.parse(o.mocks).includes(pass.id))) throw new Oops(409, 'We are already checking your payment for this. Please do not pay again.');
    return placeOrder(u, [pass.id], offer.price);
  }
  async function placeOrder(u, items, rupees) {
    const amount = rupees * 100, orderId = id();
    let providerOrder = null;
    if (provider === 'razorpay') {
      try { providerOrder = await createRazorpayOrder(config.razorpay, { amount, receipt: orderId }); }
      catch (e) { console.error(e.message); throw new Oops(502, 'The payment service did not respond. No money was taken. Please try again.'); }
    }
    db.run('INSERT INTO orders (id, user_id, mocks, amount, provider, provider_order, created) VALUES (?,?,?,?,?,?,?)',
      orderId, u.id, JSON.stringify(items), amount, provider, providerOrder, Date.now());
    return { id: orderId, amount, provider, providerOrder, key: provider === 'razorpay' ? config.razorpay.keyId : null };
  }

  const upiLink = (o) => `upi://pay?${new URLSearchParams({ pa: config.upi.id, pn: config.upi.name, am: (o.amount / 100).toFixed(2), cu: 'INR', tn: `Order ${o.id.slice(0, 8)}` }).toString().replace(/\+/g, '%20')}`;

  /** What the student needs to pay by UPI: a QR code with the amount in it, or your own QR picture. */
  app.get('/api/orders/:id/upi', async (req, res) => {
    const u = need(req), o = db.get("SELECT * FROM orders WHERE id = ? AND user_id = ? AND provider = 'upi'", req.params.id, u.id);
    if (!o) throw new Oops(404, 'Order not found.');
    if (config.upi.id) return res.json({ id: config.upi.id, name: config.upi.name, link: upiLink(o), qr: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await QRCode.toString(upiLink(o), { type: 'svg', margin: 1 }))}` });
    if (!fs.existsSync(config.upi.qrFile)) throw new Oops(503, 'Payments are not open yet.');
    const type = path.extname(config.upi.qrFile).toLowerCase() === '.png' ? 'png' : 'jpeg';
    res.json({ id: null, name: config.upi.name, link: null, qr: `data:image/${type};base64,${fs.readFileSync(config.upi.qrFile).toString('base64')}` });
  });

  /** The student gives the 12-digit UPI reference. The mock opens after you match it with your bank and approve it. */
  app.post('/api/orders/:id/utr', (req, res) => {
    const u = need(req), utr = String(req.body?.utr ?? '').replace(/\s/g, '');
    if (!utrTries(String(u.id))) throw new Oops(429, 'Too many tries. Please wait an hour.');
    if (!/^\d{12}$/.test(utr)) throw new Oops(400, 'The UPI reference number (UTR) has 12 digits. You can find it in the payment details of your UPI app.');
    const o = db.get("SELECT * FROM orders WHERE id = ? AND user_id = ? AND provider = 'upi'", req.params.id, u.id);
    if (!o) throw new Oops(404, 'Order not found.');
    if (o.status !== 'created') throw new Oops(409, 'We already have the payment details for this order.');
    try { db.run("UPDATE orders SET payment = ?, status = 'review' WHERE id = ? AND status = 'created'", utr, o.id); }
    catch { throw new Oops(409, 'This UPI reference has already been used. Please check the number.'); }
    res.json({ ok: true });
  });

  app.post('/api/orders/:id/confirm', (req, res) => {
    const u = need(req);
    const order = db.get('SELECT * FROM orders WHERE id = ? AND user_id = ?', req.params.id, u.id);
    if (!order) throw new Oops(404, 'Order not found.');
    if (order.status !== 'paid') {
      if (order.provider === 'test' && provider === 'test') settle(order, 'test');
      else if (order.provider === 'razorpay' && checkoutSignatureOk(config.razorpay.keySecret, order.provider_order, req.body?.payment, req.body?.signature)) settle(order, String(req.body.payment));
      else throw new Oops(402, 'We could not confirm this payment. If money left your account, your mock will appear in a few minutes.');
    }
    res.json({ ok: true });
  });

  app.put('/api/schedules/:mock', (req, res) => {
    const u = need(req), mock = needMock(req.params.mock, u);
    if (!owns(u, mock)) throw new Oops(403, 'Buy this mock first.');
    const at = req.body?.at;
    if (at !== null && sat(u.id, mock.id)) throw new Oops(409, 'You have already taken this paper.');
    if (at === null) db.run('DELETE FROM schedules WHERE user_id = ? AND mock_id = ?', u.id, mock.id);
    else {
      if (!Number.isInteger(at) || at < Date.now() - MIN || at > Date.now() + 366 * 86400000) throw new Oops(400, 'Pick a time in the next 12 months.');
      db.run('INSERT INTO schedules VALUES (?,?,?) ON CONFLICT (user_id, mock_id) DO UPDATE SET at = excluded.at', u.id, mock.id, at);
    }
    res.json({ ok: true });
  });

  app.get('/api/papers/:mock/cover', (req, res) => {
    const u = need(req), mock = needMock(req.params.mock, u);
    if (!owns(u, mock) && !sat(u.id, mock.id)) throw new Oops(403, 'Buy this mock first.');
    const p = publicPaper(mock);
    const open = db.get('SELECT id FROM attempts WHERE user_id = ? AND mock_id = ? AND submitted IS NULL AND ends > ?', u.id, mock.id, Date.now());
    res.json({ ...p, resume: !!open, done: open ? null : sat(u.id, mock.id), sections: p.sections.map(({ questions, groups, ...s }) => ({ ...s, count: questions.length, marks: [...new Set(questions.map((q) => q.marks))], negative: [...new Set(questions.map((q) => q.negative))], numeric: questions.some((q) => q.type === 'numeric') })) });
  });

  app.post('/api/attempts', (req, res) => {
    const u = need(req), mock = needMock(req.body?.mock, u), now = Date.now(), done = sat(u.id, mock.id);
    let a = db.get('SELECT * FROM attempts WHERE user_id = ? AND mock_id = ? AND submitted IS NULL', u.id, mock.id);
    // A paper already opened or taken stays open to the student, even after a pass ends.
    if (!a && !done && !owns(u, mock)) throw new Oops(403, 'Buy this mock first.');
    if (a && a.ends <= now) { finish(parse(a), mock, a.ends); a = null; }
    if (!a) {
      // The first sitting is the real one. Later rounds are practice, and the 5 AM test has none.
      const first = sat(u.id, mock.id) ? 0 : 1;
      if (!first && (req.body?.again !== true || dailyTimes(mock.id))) throw new Oops(409, 'You have already taken this paper. It counts once. Your result and the answers are in My mocks.');
      a = { id: id(), started: now, ends: now + attemptLength(mock), state: '{}', first };
      db.run('INSERT INTO attempts (id, user_id, mock_id, started, ends, first) VALUES (?,?,?,?,?,?)', a.id, u.id, mock.id, a.started, a.ends, first);
      db.run('DELETE FROM schedules WHERE user_id = ? AND mock_id = ?', u.id, mock.id);
    }
    res.json({ id: a.id, started: a.started, ends: a.ends, now: Date.now(), state: cleanState(mock, JSON.parse(a.state)), windows: sectionWindows(mock), paper: publicPaper(mock) });
  });

  /** Every paper is sat once. The result and the worked answers stay open. */
  const sat = (userId, mockId) => db.get('SELECT id FROM attempts WHERE user_id = ? AND mock_id = ? AND submitted IS NOT NULL ORDER BY first DESC, submitted LIMIT 1', userId, mockId)?.id || null;

  const myAttempt = (req) => {
    const u = need(req);
    const a = db.get('SELECT * FROM attempts WHERE id = ? AND user_id = ?', req.params.id, u.id);
    if (!a) throw new Oops(404, 'Attempt not found.');
    return parse(a);
  };

  app.put('/api/attempts/:id', (req, res) => {
    const a = myAttempt(req), mock = needMock(a.mock_id, req.user);
    if (a.submitted) return res.json({ closed: true });
    if (Date.now() <= a.ends + SYNC_GRACE) db.run('UPDATE attempts SET state = ? WHERE id = ? AND submitted IS NULL', JSON.stringify(cleanState(mock, req.body)), a.id);
    res.json({ ok: true, now: Date.now() });
  });

  app.post('/api/attempts/:id/submit', (req, res) => {
    const a = myAttempt(req), mock = needMock(a.mock_id, req.user);
    if (!a.submitted) {
      const now = Date.now();
      if (now <= a.ends + SYNC_GRACE && req.body?.answers) a.state = cleanState(mock, req.body);
      finish(a, mock, now);
    }
    res.json({ id: a.id });
  });

  app.get('/api/attempts/:id/result', (req, res) => {
    const a = myAttempt(req), mock = needMock(a.mock_id, req.user);
    if (!a.submitted) throw new Oops(409, 'This paper is not submitted yet.');
    // Nobody sees answers while others may still be writing the 5 AM test.
    const five = dailyTimes(mock.id);
    if (five && Date.now() < five.ranks) return res.json({ waiting: five.ranks, now: Date.now(), exam_id: mock.exam_id, live: !!a.ranked });
    const extra = { past: mock.past || null, standing: five ? null : standing(a), board: five ? daily.boardFor(mock.id, a.user_id) : null }, before = resultsOf(a.user_id).filter((x) => x.exam_id === mock.exam_id && x.submitted < a.submitted && special(x.mock_id)?.kind !== 'drill');
    const marks = mark(mock, a.state.answers, a.state.times);
    // Always there, paid or free: marks, feedback and every worked answer. The deep report is the paid part.
    const exam = content.exam(mock.exam_id), t = daily.targetOf(a.user_id), whole = marks.max === total(exam), paper = !special(mock.id) && !dailyTimes(mock.id);
    const report = paper || special(mock.id)?.kind === 'check' ? deepReport({ mock, exam, marks, state: a.state, aim: whole && t?.exam_id === exam.id ? aimOf(exam, t) : null, before }) : null, full = report && path_.deep(a.user_id, mock, a.submitted);
    extra.deep = full ? report : null;
    // After a free paper, two true numbers from it. The questions behind them come with the full report.
    extra.deepOffer = report && !full && content.mocks().some((m) => m.exam_id === exam.id && !m.free) ? peek(report) : null;
    res.json(buildResult(mock, a, { ...extra, guess: guessReport(mock, marks, a.state.sure), feedback: feedback({ marks, minutes: mock.duration_min, skip: mock.skip_option?.text.en, before }) }));
  });

  /** Questions the student last got wrong, newest first. */
  app.get('/api/mistakes', (req, res) => {
    const u = need(req), seen = new Set(), out = [];
    for (const row of db.all('SELECT * FROM attempts WHERE user_id = ? AND submitted IS NOT NULL ORDER BY submitted DESC LIMIT 100', u.id)) {
      const mock = paperFor(u.id, row.mock_id);
      if (!mock || Date.now() < (dailyTimes(row.mock_id)?.ranks ?? 0)) continue;
      const { answers = {} } = JSON.parse(row.state);
      const status = new Map(mark(mock, answers).questions.map((q) => [q.id, q.status]));
      for (const q of allQuestions(mock)) {
        if (seen.has(q.id) || !['right', 'wrong'].includes(status.get(q.id))) continue;
        seen.add(q.id);
        if (status.get(q.id) !== 'wrong') continue;
        const s = mock.sections[q.sectionIndex];
        const { sectionId, sectionIndex, ...rest } = q;
        out.push({ mock_id: mock.id, exam_id: mock.exam_id, section: s.name, your: answers[q.id], question: rest, group: (s.groups || []).find((g) => g.id === q.group_id) || null });
      }
    }
    res.json({ items: out.slice(0, 300) });
  });

  app.post('/api/reports', (req, res) => {
    const u = need(req), mock = needMock(req.body?.mock, u);
    if (!reportTries(String(u.id))) throw new Oops(429, 'Too many reports. Please try later.');
    if (!db.get('SELECT 1 ok FROM attempts WHERE user_id = ? AND mock_id = ? AND submitted IS NOT NULL', u.id, mock.id)) throw new Oops(403, 'Take this mock first.');
    const q = String(req.body?.question ?? ''), reason = String(req.body?.reason ?? '').trim().slice(0, 500);
    if (!allQuestions(mock).some((x) => x.id === q) || !reason) throw new Oops(400, 'Tell us what looks wrong.');
    db.run('INSERT INTO reports (user_id, mock_id, question_id, reason, created) VALUES (?,?,?,?,?)', u.id, mock.id, q, reason, Date.now());
    res.json({ ok: true });
  });

  adminRoutes(app, { db, content, provider, Oops, needAdmin, isAdmin, settle, paperFor, closeExpired, settings, path: path_ });
  app.post('/api/admin/reset-password', async (req, res) => {
    needAdmin(req);
    const u = db.get('SELECT id FROM users WHERE mobile = ?', cleanMobile(req.body?.mobile) || '');
    if (!u) throw new Oops(404, 'No student has this number.');
    const password = crypto.randomBytes(6).toString('base64url');
    db.run('UPDATE users SET pass = ? WHERE id = ?', await hashPassword(password), u.id);
    auth.endAll(u.id);
    res.json({ password });
  });

  app.use('/api', () => { throw new Oops(404, 'Not found.'); });

  const dist = path.join(config.root, 'web', 'dist'), page = path.join(dist, 'index.html');
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(dist, { index: false }));
  app.use((req, res) => fs.existsSync(page) ? res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: dist }) : res.status(503).send('Run "npm run build" first.'));

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status || 500;
    if (status >= 500 && !(err instanceof Oops)) console.error(err);
    res.status(status).json({ error: err instanceof Oops ? err.message : status < 500 ? 'That request was not valid.' : 'Something went wrong on our side. Please try again.' });
  });
  return app;
}
