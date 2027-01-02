// Passes, free mocks for inviting a friend, the road to joining, and the student's own reason.
import crypto from 'node:crypto';
import { special } from '../shared/coach.js';
import { INVITE_MAX, passesFor, passOf, passUntil } from '../shared/pass.js';
import { roadOf } from '../shared/path.js';

export function road({ db, content, settings, Oops }) {
  const mocksOf = (examId) => content.mocks().filter((m) => m.exam_id === examId && !m.free);
  const onSale = (examId, set = settings.all()) => { const e = content.exam(examId); return passesFor(e && { ...e, pass_price: settings.passPrice(`pass-exam-${examId}`, set), final_price: settings.passPrice(`pass-final-${examId}`, set) }, mocksOf(examId).length); };
  const sale = (set) => content.exams().flatMap((e) => onSale(e.id, set));
  const mine = (userId) => db.all('SELECT exam_id, kind, created, until FROM passes WHERE user_id = ? AND until > ? ORDER BY until DESC', userId, Date.now());
  const has = (userId, examId) => !!db.get('SELECT 1 ok FROM passes WHERE user_id = ? AND exam_id = ? AND until > ? LIMIT 1', userId, examId, Date.now());
  /** The deep report comes with every full mock. A pass adds it to the other papers of its exam, also those taken before, and it stays. */
  const deep = (userId, mock, submitted) => !/^(daily|drill)-/.test(mock.id) && (!mock.free || !!db.get('SELECT 1 ok FROM passes WHERE user_id = ? AND exam_id = ? AND until > ? LIMIT 1', userId, mock.exam_id, submitted));
  /** Opens a pass. Buying the same pass again adds its time after the old one. */
  function open(userId, id, orderId, now = Date.now()) {
    const p = passOf(id), exam = p && content.exam(p.exam_id);
    if (!exam || (p.kind === 'final' && !exam.exam_on)) return;
    const from = p.kind === 'exam' ? Math.max(now, db.get("SELECT MAX(until) t FROM passes WHERE user_id = ? AND exam_id = ? AND kind = 'exam'", userId, p.exam_id)?.t || 0) : now;
    db.run('INSERT INTO passes (user_id, exam_id, kind, order_id, created, until) VALUES (?,?,?,?,?,?)', userId, p.exam_id, p.kind, orderId, now, passUntil(p, exam, from));
  }

  const code = (userId) => {
    const old = db.get('SELECT code FROM invites WHERE user_id = ?', userId);
    if (old) return old.code;
    db.run('INSERT OR IGNORE INTO invites VALUES (?,?)', userId, crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x'));
    return db.get('SELECT code FROM invites WHERE user_id = ?', userId).code;
  };
  const credits = (userId) => db.get('SELECT COUNT(*) n FROM credits WHERE user_id = ? AND used IS NULL', userId).n;
  const invite = (userId) => ({ code: code(userId), max: INVITE_MAX, credits: credits(userId), ...db.get('SELECT COUNT(*) joined, COUNT(done) finished FROM referrals WHERE by_id = ?', userId) });
  /** Only a new student counts as invited, and only once. */
  function claim(user, text) {
    const by = db.get('SELECT user_id FROM invites WHERE code = ?', String(text || '').slice(0, 20))?.user_id, made = db.get('SELECT created FROM users WHERE id = ?', user.id)?.created;
    if (!by || by === user.id || made < Date.now() - 86400000 || db.get('SELECT 1 ok FROM attempts WHERE user_id = ? LIMIT 1', user.id)) return false;
    return !!db.run('INSERT OR IGNORE INTO referrals (friend_id, by_id, created) VALUES (?,?,?)', user.id, by, Date.now()).changes;
  }
  /** Both get a mock when the friend has honestly sat the Day 1 test. */
  function after(userId, mock, marks) {
    const s = special(mock.id);
    if (s?.kind !== 'check' || s.no !== '1' || marks.right + marks.wrong < marks.questions.length * 0.4) return;
    db.tx(() => {
      const r = db.get('SELECT by_id FROM referrals WHERE friend_id = ? AND done IS NULL', userId), now = Date.now();
      if (!r) return;
      db.run('UPDATE referrals SET done = ? WHERE friend_id = ?', now, userId);
      db.run('INSERT INTO credits (user_id, friend_id, created) VALUES (?,?,?)', userId, r.by_id, now);
      if (db.get('SELECT COUNT(*) n FROM referrals WHERE by_id = ? AND done IS NOT NULL', r.by_id).n <= INVITE_MAX) db.run('INSERT INTO credits (user_id, friend_id, created) VALUES (?,?,?)', r.by_id, userId, now);
    });
  }
  function useCredit(userId, mockId) {
    const m = content.mock(String(mockId));
    if (!m || m.free) throw new Oops(400, 'Choose a full mock.');
    db.tx(() => {
      if (!db.run('UPDATE credits SET used = ? WHERE id = (SELECT id FROM credits WHERE user_id = ? AND used IS NULL ORDER BY id LIMIT 1) AND used IS NULL', m.id, userId).changes) throw new Oops(409, 'You have no free mock waiting.');
      if (!db.run("INSERT OR IGNORE INTO entitlements VALUES (?,?,'invite',?)", userId, m.id, Date.now()).changes) throw new Oops(409, 'You already have this mock.');
      db.run('DELETE FROM carts WHERE user_id = ? AND mock_id = ?', userId, m.id);
    });
  }

  const place = (userId, examId) => { const x = db.get('SELECT stage, done FROM roads WHERE user_id = ? AND exam_id = ?', userId, examId); return { exam_id: examId, stage: x?.stage || 'prepare', done: x ? JSON.parse(x.done) : [] }; };
  function move(userId, examId, body) {
    if (!content.exam(examId)) throw new Oops(404, 'Exam not found.');
    const list = roadOf(examId), now = place(userId, examId), stage = body?.stage ?? now.stage, known = new Set(list.flatMap((s) => s.keep.map((_, i) => `${s.id}-${i}`)));
    if (!list.some((s) => s.id === stage)) throw new Oops(400, 'This stage is not part of this exam.');
    const done = Array.isArray(body?.done) ? [...new Set(body.done.map(String))].filter((x) => known.has(x)) : now.done;
    db.run('INSERT INTO roads VALUES (?,?,?,?,?) ON CONFLICT (user_id, exam_id) DO UPDATE SET stage = excluded.stage, done = excluded.done, at = excluded.at', userId, examId, stage, JSON.stringify(done), Date.now());
    return place(userId, examId);
  }
  const reason = (userId) => db.get('SELECT text FROM reasons WHERE user_id = ?', userId)?.text || null;
  const setReason = (userId, text) => { const t = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 140); if (t) db.run('INSERT INTO reasons VALUES (?,?) ON CONFLICT (user_id) DO UPDATE SET text = excluded.text', userId, t); else db.run('DELETE FROM reasons WHERE user_id = ?', userId); return t || null; };
  return { sale, onSale, mine, has, open, mocksOf, invite, credits, claim, after, deep, useCredit, place, move, reason, setReason };
}
