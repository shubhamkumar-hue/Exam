import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { connect } from './turso.js';

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(TABLES);
  return wrap(db);
}
/** The same database on Turso, for hosting where no file can be kept, such as Vercel. */
export function openTurso(url, token) { const db = connect(url, token); db.exec(TABLES); return wrap(db); }

const TABLES = `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, mobile TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), mocks TEXT NOT NULL, amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'created', provider TEXT NOT NULL, provider_order TEXT UNIQUE, payment TEXT,
      created INTEGER NOT NULL, paid INTEGER);
    CREATE TABLE IF NOT EXISTS entitlements (
      user_id INTEGER NOT NULL REFERENCES users(id), mock_id TEXT NOT NULL, order_id TEXT, created INTEGER NOT NULL,
      PRIMARY KEY (user_id, mock_id));
    CREATE TABLE IF NOT EXISTS carts (
      user_id INTEGER NOT NULL REFERENCES users(id), mock_id TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (user_id, mock_id));
    CREATE TABLE IF NOT EXISTS schedules (
      user_id INTEGER NOT NULL REFERENCES users(id), mock_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, mock_id));
    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), mock_id TEXT NOT NULL, started INTEGER NOT NULL,
      ends INTEGER NOT NULL, submitted INTEGER, state TEXT NOT NULL DEFAULT '{}', score REAL, max REAL,
      first INTEGER NOT NULL DEFAULT 0, ranked INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS attempts_user ON attempts(user_id, mock_id);
    CREATE UNIQUE INDEX IF NOT EXISTS attempts_open ON attempts(user_id, mock_id) WHERE submitted IS NULL;
    CREATE INDEX IF NOT EXISTS attempts_rank ON attempts(mock_id, ranked, score);
    -- The free set written for one student, kept so it never changes under them.
    CREATE TABLE IF NOT EXISTS papers (
      user_id INTEGER NOT NULL REFERENCES users(id), mock_id TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (user_id, mock_id));
    -- The Google account behind a student, and whether they want to stay off the leaderboard.
    CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, google TEXT UNIQUE, email TEXT, hide INTEGER NOT NULL DEFAULT 0);
    -- One line for each marked paper, for the leaderboard and for progress over time.
    CREATE TABLE IF NOT EXISTS results (
      attempt_id TEXT PRIMARY KEY REFERENCES attempts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id), exam_id TEXT NOT NULL, submitted INTEGER NOT NULL,
      pct REAL NOT NULL, right INTEGER NOT NULL, wrong INTEGER NOT NULL, total INTEGER NOT NULL, counts INTEGER NOT NULL, topics TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS results_time ON results(submitted);
    CREATE INDEX IF NOT EXISTS results_user ON results(user_id, submitted);
    -- How many students have had each question of the bank. The builder picks the least used first.
    CREATE TABLE IF NOT EXISTS bank_uses (item TEXT PRIMARY KEY, n INTEGER NOT NULL);
    -- What a student is working towards: an exam, a category, and their own cutoff if they know a better one.
    CREATE TABLE IF NOT EXISTS targets (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, exam_id TEXT NOT NULL, category TEXT, marks REAL);
    -- The 5 AM test: one paper for everyone who sits the same exam that day.
    CREATE TABLE IF NOT EXISTS daily (id TEXT PRIMARY KEY, body TEXT NOT NULL, created INTEGER NOT NULL);
    -- A wrong answer comes back after 1, 3 and 7 days. "current" is the question waiting now, "seen" the ones already shown.
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, exam_id TEXT NOT NULL, mock_id TEXT NOT NULL, question_id TEXT NOT NULL, topic TEXT,
      stage INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL, won INTEGER, current TEXT, seen TEXT NOT NULL DEFAULT '[]', UNIQUE (user_id, mock_id, question_id));
    CREATE INDEX IF NOT EXISTS reviews_due ON reviews(user_id, won, due);
    -- The 30-day plan: a test on day 1 and one on day 30.
    CREATE TABLE IF NOT EXISTS journeys (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, exam_id TEXT NOT NULL, created INTEGER NOT NULL, started INTEGER, base_pct REAL, finished INTEGER, final_pct REAL, PRIMARY KEY (user_id, exam_id));
    CREATE UNIQUE INDEX IF NOT EXISTS orders_utr ON orders(payment) WHERE provider = 'upi' AND payment IS NOT NULL AND status <> 'rejected';
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), mock_id TEXT NOT NULL, question_id TEXT NOT NULL,
      reason TEXT NOT NULL, created INTEGER NOT NULL, closed INTEGER);
    -- What the owner changed on the Admin page, and when each student last came.
    CREATE TABLE IF NOT EXISTS site_settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS seen (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, at INTEGER NOT NULL);
    -- A pass opens every full mock of an exam until a date. A credit is one free mock, earned by an invite.
    CREATE TABLE IF NOT EXISTS passes (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), exam_id TEXT NOT NULL, kind TEXT NOT NULL, order_id TEXT, created INTEGER NOT NULL, until INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS passes_user ON passes(user_id, until);
    CREATE TABLE IF NOT EXISTS invites (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS referrals (friend_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created INTEGER NOT NULL, done INTEGER);
    CREATE INDEX IF NOT EXISTS referrals_by ON referrals(by_id);
    CREATE TABLE IF NOT EXISTS credits (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, friend_id INTEGER, created INTEGER NOT NULL, used TEXT);
    -- Where a student is between the first mock and joining, and what they ticked. And why they are doing it, in their own words.
    CREATE TABLE IF NOT EXISTS roads (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, exam_id TEXT NOT NULL, stage TEXT NOT NULL, done TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, exam_id));
    CREATE TABLE IF NOT EXISTS reasons (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL);
    -- On Vercel only: the private exam content and the settings, put there by scripts/publish.js.
    CREATE TABLE IF NOT EXISTS private_files (name TEXT NOT NULL, part INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY (name, part));
`;

function wrap(db) {
  const cache = new Map();
  const q = (sql) => cache.get(sql) || (cache.set(sql, db.prepare(sql)), cache.get(sql));
  return {
    get: (sql, ...a) => q(sql).get(...a),
    all: (sql, ...a) => q(sql).all(...a),
    run: (sql, ...a) => q(sql).run(...a),
    tx(fn) { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
    close: () => db.close(),
  };
}
