// What a pattern file gets to work with. A pattern is one type of question seen in a past paper, written as a rule:
// every call gives a new question of that type with other numbers or facts. The past question itself is never copied.
import { frac, gcd, inr, lcm, mcq, near, tidy } from './util.js';

export const kit = {
  mcq, near, gcd, lcm, inr, tidy, frac,
  /** Picks one complete variant: { en, hi, right, wrong: [..], why, whyHi, tip }. */
  choose: (r, n, base, list) => { const v = r.pick(list); return mcq(r, n, { ...base, ...v, wrong: r.shuffle(v.wrong) }); },
  /** One question from a table of facts. Rows are [asked, answer, why?]; wrong options are the other rows' answers. */
  table(r, n, base, ask, rows) {
    const t = (x, l) => (typeof x === 'string' ? x : x[l] || x.en), row = r.pick(rows), en = ask[0].replace('{}', t(row[0], 'en'));
    const why = row[2] || { en: `${t(row[0], 'en')}: ${t(row[1], 'en')}.`, hi: `${t(row[0], 'hi')}: ${t(row[1], 'hi')}।` };
    const wrong = r.shuffle(rows.filter((x) => t(x[1], 'en') !== t(row[1], 'en') && t(x[0], 'en') !== t(row[0], 'en'))).map((x) => x[1]);
    return mcq(r, n, { ...base, en, hi: ask[1]?.replace('{}', t(row[0], 'hi')), right: row[1], wrong, why: t(why, 'en'), whyHi: ask[1] ? t(why, 'hi') : undefined });
  },
};

/** The mix in every paper: share of questions by the year their type was asked. The rest are our own. */
export const RECIPE = { last: 0.2, before: 0.1, older: 0.1 };

/** Sorts an exam's patterns into last year's paper, the year before it, and older ones (up to 10 years). */
export function byAge(patterns) {
  const years = [...new Set(patterns.map((p) => p.year))].sort((a, b) => b - a), last = years[0];
  return { last: patterns.filter((p) => p.year === last), before: patterns.filter((p) => p.year === years[1]), older: patterns.filter((p) => p.year < years[1] && p.year >= last - 10) };
}

const NOTE = 'Same type of question, with new numbers or facts.';
/** Runs a pattern. The source link stays in the private pattern file; students see the exam, the year and the type. Gives { group, questions } whether it is one question or a passage with several. */
export function make(p, r, n, examName) {
  let out = null;
  for (let t = 0; !out && t < 25; t++) out = p.make(r, n);
  if (!out) return null;
  const tag = (q) => ({ ...q, difficulty: q.difficulty || p.level || 'medium', pat: p.id, area: p.area, past_year: { exam: examName, year: p.year, note: `${NOTE} ${p.note}` } });
  return out.questions ? { group: out.group, questions: out.questions.map(tag) } : { group: null, questions: [tag(out)] };
}
