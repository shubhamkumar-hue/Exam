// Checks a "Sign in with Google" token: signed by Google, meant for this site, and still fresh.
import crypto from 'node:crypto';

const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
let cached = { keys: [], until: 0 };
async function googleKeys(fresh) {
  if (fresh || Date.now() > cached.until) {
    const r = await fetch(CERTS, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`Google keys: ${r.status}`);
    cached = { keys: (await r.json()).keys, until: Date.now() + 3600000 };
  }
  return cached.keys;
}
const part = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

/** The person behind a token: { sub, email, name }. Null if anything about it is wrong. */
export async function googleUser(token, clientId, getKeys = googleKeys) {
  const bits = String(token || '').split('.');
  if (bits.length !== 3 || !clientId) return null;
  let head, body;
  try { head = part(bits[0]); body = part(bits[1]); } catch { return null; }
  if (head.alg !== 'RS256') return null;
  const find = (keys) => keys.find((k) => k.kid === head.kid), jwk = find(await getKeys(false)) || find(await getKeys(true));
  if (!jwk) return null;
  const good = crypto.verify('RSA-SHA256', Buffer.from(`${bits[0]}.${bits[1]}`), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(bits[2], 'base64url'));
  const now = Date.now() / 1000;
  if (!good || body.aud !== clientId || !['accounts.google.com', 'https://accounts.google.com'].includes(body.iss)) return null;
  if (!(body.exp > now - 60) || body.iat > now + 300 || !body.sub || body.email_verified !== true) return null;
  return { sub: String(body.sub), email: String(body.email || ''), name: String(body.name || 'Student').trim().slice(0, 60) || 'Student' };
}
