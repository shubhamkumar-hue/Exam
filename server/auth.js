import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const DAY = 86400000;
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');

export async function hashPassword(p) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(p, salt, 64)).toString('hex')}`;
}
export async function checkPassword(p, stored) {
  const [salt, key] = (stored || `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
  return crypto.timingSafeEqual(await scrypt(p, Buffer.from(salt, 'hex'), 64), Buffer.from(key, 'hex')) && !!stored;
}

/** Makes the account for each admin number that has none, and returns the first passwords. */
export async function makeAdmins(db, mobiles) {
  const made = [];
  for (const mobile of mobiles) {
    if (db.get('SELECT 1 ok FROM users WHERE mobile = ?', mobile)) continue;
    const password = crypto.randomBytes(9).toString('base64url');
    db.run('INSERT INTO users (name, mobile, pass, created) VALUES (?,?,?,?)', 'Admin', mobile, await hashPassword(password), Date.now());
    made.push({ mobile, password });
  }
  return made;
}

export const cleanMobile = (m) => {
  const d = String(m ?? '').replace(/[^\d]/g, '').replace(/^(?:0|91)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};

export function sessions(db, { secure }) {
  const cookie = 'sid';
  return {
    start(res, userId) {
      const token = crypto.randomBytes(32).toString('base64url');
      db.run('DELETE FROM sessions WHERE expires < ?', Date.now());
      db.run('INSERT INTO sessions VALUES (?,?,?)', hash(token), userId, Date.now() + 90 * DAY);
      res.cookie(cookie, token, { httpOnly: true, sameSite: 'lax', secure, maxAge: 90 * DAY, path: '/' });
    },
    user(req) {
      const token = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '')?.[1];
      if (!token) return null;
      return db.get('SELECT u.id, u.name, u.mobile, p.email, p.google FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN profiles p ON p.user_id = u.id WHERE s.token = ? AND s.expires > ?', hash(token), Date.now()) || null;
    },
    end(req, res) {
      const token = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '')?.[1];
      if (token) db.run('DELETE FROM sessions WHERE token = ?', hash(token));
      res.clearCookie(cookie, { path: '/' });
    },
    endAll: (userId) => db.run('DELETE FROM sessions WHERE user_id = ?', userId),
  };
}

/** A small in-memory limiter: `max` tries per key in `ms`. */
export function limiter(max, ms) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.until < now) hits.delete(k); }, ms).unref();
  return (key) => {
    const now = Date.now();
    const h = hits.get(key);
    if (!h || h.until < now) { hits.set(key, { n: 1, until: now + ms }); return true; }
    return ++h.n <= max;
  };
}
