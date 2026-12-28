// Seeded randomness and helpers for building questions. The same seed always gives the same question.
import crypto from 'node:crypto';

export function rng(seed) {
  let a = crypto.createHash('sha256').update(String(seed)).digest().readUInt32LE(0);
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    shuffle(list) { const x = [...list]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; },
    some: (list, n) => r.shuffle(list).slice(0, n),
  };
  return r;
}

export const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
export const lcm = (a, b) => (a / gcd(a, b)) * b;
export const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const tidy = (n) => Math.round(n * 100) / 100;
export const frac = (a, b) => { const g = gcd(a, b); return b / g === 1 ? `${a / g}` : `${a / g}/${b / g}`; };

const key = (o) => (typeof o === 'string' ? o : o.en);
const label = (o) => (typeof o === 'string' ? { en: o } : o);

/** A multiple-choice question. `wrong` may hold more than needed, repeats included; the first good ones are used. */
export function mcq(r, n, { topic, level = 'medium', en, hi, right, wrong, why, whyHi, tip }) {
  const seen = new Set([key(right)]), others = [];
  for (const w of wrong) { if (others.length === n - 1) break; if (w == null || seen.has(key(w))) continue; seen.add(key(w)); others.push(w); }
  if (others.length < n - 1) return null;
  const options = r.shuffle([right, ...others]);
  return {
    type: 'mcq', topic, difficulty: level, text: hi ? { en, hi } : { en }, options: options.map(label), answer: options.indexOf(right),
    explanation: whyHi ? { en: why, hi: whyHi } : { en: why }, tip: tip ? { en: tip } : null, reference: null, past_year: null, svg: null,
  };
}

/** Wrong numbers: the likely slips first, then values near the answer. */
export function near(r, right, slips = [], { show = String, step, min = 0 } = {}) {
  const s = step ?? Math.max(1, Math.round(Math.abs(right) * 0.08));
  const list = [...r.shuffle(slips), ...r.shuffle([1, -1, 2, -2, 3, -3, 4]).map((k) => right + k * s)];
  return list.filter((x) => Number.isFinite(x) && x > min && Math.abs(x - right) > 1e-9).map((x) => show(tidy(x)));
}
