// Everything behind the owner's Admin page. Each route checks that the person asking is the owner.
import { allQuestions } from '../shared/engine.js';
import { passOf } from '../shared/pass.js';
import { cleanMobile } from './auth.js';

const DAY = 86400000, PAGE = 50, ALL = 5000;
/** Midnight in India. */
const today = () => Math.floor((Date.now() + 19800000) / DAY) * DAY - 19800000;

/** What the owner can change while the site is running. It lives in the database, so every copy of the server sees it at once. */
export function siteSettings(db, content) {
  const all = () => Object.fromEntries(db.all('SELECT name, value FROM site_settings').map((x) => [x.name, x.value]));
  return {
    all,
    set: (name, value) => (value === null ? db.run('DELETE FROM site_settings WHERE name = ?', name) : db.run('INSERT INTO site_settings VALUES (?,?) ON CONFLICT (name) DO UPDATE SET value = excluded.value', name, String(value))),
    /** A pass keeps its usual price from exams.json unless the owner set another. */
    passPrice: (id, set = all()) => { const p = passOf(id), own = content.exam(p.exam_id)?.[p.kind === 'final' ? 'final_price' : 'pass_price'] ?? null; return own > 0 && set[`price:${id}`] ? Number(set[`price:${id}`]) : own; },
    price: (examId, set = all()) => { const own = content.exam(examId)?.price_inr ?? null; return own > 0 && set[`price:${examId}`] ? Number(set[`price:${examId}`]) : own; },
  };
}

export function adminRoutes(app, { db, content, provider, Oops, needAdmin, isAdmin, settle, paperFor, closeExpired, settings, path }) {
  const own = (path) => `/api/admin${path}`;
  const student = (id) => { const u = db.get('SELECT u.id, u.name, u.mobile, u.created, p.email, p.google, s.at seen FROM users u LEFT JOIN profiles p ON p.user_id = u.id LEFT JOIN seen s ON s.user_id = u.id WHERE u.id = ?', Number(id) || 0); if (!u) throw new Oops(404, 'This student was not found.'); return u; };
  const contact = (x) => x.email || cleanMobile(x.mobile) || '';
  const orders = (list) => list.map((o) => ({ id: o.id, user_id: o.user_id, name: o.name, contact: contact(o), mocks: JSON.parse(o.mocks), amount: o.amount / 100, status: o.status, utr: o.payment, created: o.created, paid: o.paid }));
  const like = (q) => `%${String(q || '').trim().slice(0, 80).replace(/[\\%_]/g, '\\$&')}%`;
  const paging = (req) => { const all = req.query.all === '1', page = Math.max(0, Math.floor(Number(req.query.page)) || 0); return all ? [ALL, 0] : [PAGE, page * PAGE]; };
  const ORDER = 'SELECT o.*, u.name, u.mobile, p.email FROM orders o JOIN users u ON u.id = o.user_id LEFT JOIN profiles p ON p.user_id = u.id';

  app.get(own(''), (req, res) => {
    needAdmin(req);
    const paid = db.all("SELECT mocks, amount, paid FROM orders WHERE status = 'paid' AND provider = ?", provider ?? 'razorpay'), byExam = {}, set = settings.all(), day0 = today();
    for (const o of paid) {
      const list = JSON.parse(o.mocks), examOf = (m) => passOf(m)?.exam_id || content.mock(m)?.exam_id, full = list.map((m) => settings.price(examOf(m), set) || 1), sum = full.reduce((a, b) => a + b, 0);
      list.forEach((m, i) => { const e = examOf(m) || 'removed'; byExam[e] ??= { sold: 0, amount: 0 }; byExam[e].sold++; byExam[e].amount += (o.amount * full[i]) / sum; });
    }
    const since = (t) => paid.filter((o) => o.paid >= t).reduce((n, o) => n + o.amount, 0) / 100, n = (sql, ...a) => db.get(sql, ...a).n;
    res.json({
      provider, orders: paid.length, students: n('SELECT COUNT(*) n FROM users'), joined: n('SELECT COUNT(*) n FROM users WHERE created >= ?', day0), active: n('SELECT COUNT(*) n FROM seen WHERE at > ?', Date.now() - 7 * DAY),
      attempts: n('SELECT COUNT(*) n FROM attempts WHERE submitted IS NOT NULL'), attemptsToday: n('SELECT COUNT(*) n FROM attempts WHERE submitted >= ?', day0), running: n('SELECT COUNT(*) n FROM attempts WHERE submitted IS NULL AND ends > ?', Date.now()),
      revenue: { all: since(0), week: since(Date.now() - 7 * DAY), day: since(day0) },
      exams: Object.entries(byExam).map(([exam, v]) => ({ exam, sold: v.sold, amount: Math.round(v.amount) / 100 })).sort((a, b) => b.amount - a.amount),
      checking: orders(db.all(`${ORDER} WHERE o.provider = 'upi' AND o.status = 'review' ORDER BY o.created LIMIT 200`)),
      recent: db.all(`SELECT * FROM (
          SELECT 'joined' what, id user_id, name, NULL mock_id, NULL score, NULL max, created at FROM users
          UNION ALL SELECT 'started', a.user_id, u.name, a.mock_id, NULL, NULL, a.started FROM attempts a JOIN users u ON u.id = a.user_id WHERE a.submitted IS NULL
          UNION ALL SELECT 'finished', a.user_id, u.name, a.mock_id, a.score, a.max, a.submitted FROM attempts a JOIN users u ON u.id = a.user_id WHERE a.submitted IS NOT NULL
          UNION ALL SELECT 'bought', o.user_id, u.name, o.mocks, o.amount / 100.0, NULL, o.paid FROM orders o JOIN users u ON u.id = o.user_id WHERE o.status = 'paid'
        ) ORDER BY at DESC LIMIT 30`),
      reports: db.all('SELECT r.id, r.user_id, r.mock_id, r.question_id, r.reason, r.created, u.name FROM reports r JOIN users u ON u.id = r.user_id WHERE r.closed IS NULL ORDER BY r.created DESC LIMIT 100').map((x) => {
        const m = paperFor(x.user_id, x.mock_id), q = m && allQuestions(m).find((y) => y.id === x.question_id);
        return { ...x, text: q?.text.en || q?.text.hi || null, answer: q ? q.options?.[q.answer]?.en ?? q.answer : null };
      }),
      problems: content.problems(),
    });
  });

  app.get(own('/students'), (req, res) => {
    needAdmin(req);
    const show = { paid: "AND EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.status = 'paid')", untested: 'AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.user_id = u.id AND a.submitted IS NOT NULL)', away: 'AND COALESCE(s.at, u.created) < ?' }[req.query.show] || '', q = like(req.query.q), exam = String(req.query.exam || '');
    const from = `FROM users u LEFT JOIN profiles p ON p.user_id = u.id LEFT JOIN seen s ON s.user_id = u.id LEFT JOIN targets t ON t.user_id = u.id
      WHERE (u.name LIKE ? ESCAPE '\\' OR p.email LIKE ? ESCAPE '\\' OR (u.mobile NOT LIKE 'google:%' AND u.mobile LIKE ? ESCAPE '\\')) AND (? = '' OR t.exam_id = ?) ${show}`;
    const args = [q, q, q, exam, exam, ...(req.query.show === 'away' ? [Date.now() - 7 * DAY] : [])];
    res.json({ size: PAGE, total: db.get(`SELECT COUNT(*) n ${from}`, ...args).n, rows: db.all(`SELECT u.id, u.name, u.mobile, p.email, p.google, u.created, s.at seen, t.exam_id,
        (SELECT COUNT(*) FROM attempts a WHERE a.user_id = u.id AND a.submitted IS NOT NULL) tests, (SELECT MAX(a.submitted) FROM attempts a WHERE a.user_id = u.id) last_test,
        (SELECT COUNT(*) FROM entitlements e WHERE e.user_id = u.id) mocks, (SELECT COALESCE(SUM(o.amount), 0) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') paid
      ${from} ORDER BY u.created DESC, u.id DESC LIMIT ? OFFSET ?`, ...args, ...paging(req)).map(({ mobile, google, email, ...x }) => ({ ...x, contact: contact({ mobile, email }), paid: x.paid / 100, admin: isAdmin({ mobile, google, email }) })) });
  });

  app.get(own('/students/:id'), (req, res) => {
    needAdmin(req);
    const u = student(req.params.id);
    closeExpired(u.id);
    const attempts = db.all('SELECT a.id, a.mock_id, a.started, a.ends, a.submitted, a.score, a.max, a.first, r.right, r.wrong, r.total FROM attempts a LEFT JOIN results r ON r.attempt_id = a.id WHERE a.user_id = ? ORDER BY a.started DESC LIMIT 300', u.id);
    res.json({
      id: u.id, name: u.name, contact: contact(u), created: u.created, seen: u.seen, admin: isAdmin(u), now: Date.now(),
      target: db.get('SELECT exam_id, category, marks FROM targets WHERE user_id = ?', u.id) || null, attempts,
      owned: db.all('SELECT mock_id, order_id, created FROM entitlements WHERE user_id = ? ORDER BY created DESC', u.id).map((x) => { const a = attempts.find((y) => y.mock_id === x.mock_id); return { ...x, state: !a ? 'new' : a.submitted ? 'done' : 'running' }; }),
      passes: db.all('SELECT exam_id, kind, order_id, created, until FROM passes WHERE user_id = ? ORDER BY until DESC', u.id), invited: path.invite(u.id).finished, road: db.all('SELECT exam_id, stage FROM roads WHERE user_id = ?', u.id),
      cart: db.all('SELECT mock_id FROM carts WHERE user_id = ?', u.id).map((x) => x.mock_id),
      orders: orders(db.all(`${ORDER} WHERE o.user_id = ? ORDER BY o.created DESC LIMIT 200`, u.id)),
    });
  });
  app.post(own('/students/:id/mocks'), (req, res) => {
    needAdmin(req);
    const u = student(req.params.id), pass = passOf(String(req.body?.mock ?? ''));
    if (pass) { if (!path.onSale(pass.exam_id).some((p) => p.id === pass.id)) throw new Oops(400, 'This pass is not on sale.'); path.open(u.id, pass.id, null); return res.json({ ok: true }); }
    const m = content.mock(String(req.body?.mock ?? ''));
    if (!m || m.free) throw new Oops(400, 'Choose a full mock.');
    if (!db.run('INSERT OR IGNORE INTO entitlements VALUES (?,?,NULL,?)', u.id, m.id, Date.now()).changes) throw new Oops(409, 'This student already has this mock.');
    db.run('DELETE FROM carts WHERE user_id = ? AND mock_id = ?', u.id, m.id);
    res.json({ ok: true });
  });
  /** Only a mock the owner gave, and only before it is opened. A bought one goes back through a refund. */
  app.delete(own('/students/:id/mocks/:mock'), (req, res) => {
    needAdmin(req);
    const u = student(req.params.id);
    if (!db.run('DELETE FROM entitlements WHERE user_id = ? AND mock_id = ? AND order_id IS NULL AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.user_id = entitlements.user_id AND a.mock_id = entitlements.mock_id)', u.id, req.params.mock).changes) throw new Oops(409, 'Only a mock you gave, and that the student has not started, can be taken back.');
    res.json({ ok: true });
  });

  app.get(own('/payments'), (req, res) => {
    needAdmin(req);
    const q = like(req.query.q), status = ['review', 'paid', 'rejected', 'refunded', 'created'].includes(req.query.status) ? req.query.status : '';
    const where = "WHERE (u.name LIKE ? ESCAPE '\\' OR p.email LIKE ? ESCAPE '\\' OR o.payment LIKE ? ESCAPE '\\') AND (CASE WHEN ? = '' THEN o.status <> 'created' ELSE o.status = ? END)", args = [q, q, q, status, status];
    const sum = db.get(`SELECT COUNT(*) n, COALESCE(SUM(o.amount), 0) amount FROM orders o JOIN users u ON u.id = o.user_id LEFT JOIN profiles p ON p.user_id = u.id ${where}`, ...args);
    res.json({ size: PAGE, total: sum.n, amount: sum.amount / 100, rows: orders(db.all(`${ORDER} ${where} ORDER BY COALESCE(o.paid, o.created) DESC LIMIT ? OFFSET ?`, ...args, ...paging(req))) });
  });
  app.post(own('/orders/:id/:what'), (req, res) => {
    needAdmin(req);
    const o = db.get('SELECT * FROM orders WHERE id = ?', req.params.id), what = req.params.what;
    if (!o) throw new Oops(404, 'This payment was not found.');
    if (what === 'approve') {
      // A payment rejected by mistake can still be approved.
      if (o.provider !== 'upi' || !['review', 'rejected'].includes(o.status)) throw new Oops(409, 'This payment is not waiting any more.');
      if (db.get("SELECT 1 ok FROM orders WHERE payment = ? AND id <> ? AND provider = 'upi' AND status <> 'rejected'", o.payment, o.id)) throw new Oops(409, 'Another payment already uses this UPI reference.');
      settle(o, o.payment);
    } else if (what === 'reject') {
      if (!db.run("UPDATE orders SET status = 'rejected' WHERE id = ? AND provider = 'upi' AND status = 'review'", o.id).changes) throw new Oops(409, 'This payment is not waiting any more.');
    } else if (what === 'refund') {
      // The money itself is sent back by the owner. This closes the papers of that order and takes the amount out of the sales.
      db.tx(() => {
        if (!db.run("UPDATE orders SET status = 'refunded' WHERE id = ? AND status = 'paid'", o.id).changes) throw new Oops(409, 'Only an approved payment can be marked as refunded.');
        db.run('DELETE FROM entitlements WHERE user_id = ? AND order_id = ?', o.user_id, o.id);
        db.run('DELETE FROM passes WHERE user_id = ? AND order_id = ?', o.user_id, o.id);
      });
    } else throw new Oops(404, 'Not found.');
    res.json({ ok: true });
  });
  app.post(own('/reports/:id/close'), (req, res) => { needAdmin(req); db.run('UPDATE reports SET closed = ? WHERE id = ?', Date.now(), Number(req.params.id)); res.json({ ok: true }); });

  app.get(own('/settings'), (req, res) => {
    needAdmin(req);
    const set = settings.all();
    res.json({ support: set.support || '', notice: set.notice || '', paused: set.paused === '1', provider, passes: path.sale(set).map((p) => ({ id: p.id, exam: p.exam_id, kind: p.kind, price: p.price, mocks: p.mocks })), prices: content.exams().filter((e) => e.price_inr > 0).map((e) => ({ exam: e.id, price: settings.price(e.id, set), usual: e.price_inr, mocks: content.mocks().filter((m) => m.exam_id === e.id && !m.free).length })) });
  });
  app.put(own('/settings'), (req, res) => {
    needAdmin(req);
    const b = req.body || {}, todo = [];
    if (b.support !== undefined) { const v = String(b.support).trim(); if (v && !/^[^\s@<>"']{1,64}@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(v)) throw new Oops(400, 'Please enter a full email address.'); todo.push(['support', v || null]); }
    if (b.notice !== undefined) todo.push(['notice', String(b.notice).replace(/\s+/g, ' ').trim().slice(0, 200) || null]);
    if (b.paused !== undefined) todo.push(['paused', b.paused === true ? '1' : null]);
    for (const [exam, price] of Object.entries(b.prices || {})) {
      const e = content.exam(exam);
      if (!(e?.price_inr > 0) || !Number.isInteger(price) || price < 1 || price > 9999) throw new Oops(400, 'A price is a whole number of rupees from 1 to 9999.');
      todo.push([`price:${exam}`, price === e.price_inr ? null : price]);
    }
    for (const [id, price] of Object.entries(b.passes || {})) {
      const p = passOf(id), e = p && content.exam(p.exam_id), usual = e?.[p?.kind === 'final' ? 'final_price' : 'pass_price'];
      if (!(usual > 0) || !Number.isInteger(price) || price < 1 || price > 9999) throw new Oops(400, 'A price is a whole number of rupees from 1 to 9999.');
      todo.push([`price:${id}`, price === usual ? null : price]);
    }
    db.tx(() => todo.forEach(([k, v]) => settings.set(k, v)));
    res.json({ ok: true });
  });
}
