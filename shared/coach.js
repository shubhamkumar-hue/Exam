// The coaching side of the site: the 5 AM clock, the gap to the cutoff, what guessing cost, and the days a mistake comes back.
// Every number comes from the student's own answers. Nothing here promises a result.
import { istDay } from './progress.js';

const DAY = 86400000, IST = 5.5 * 3600000, MIN = 60000;
export const FIVE = { minutes: 15, join: 15, ranks: 35 };
/** The moment 5:00 am comes in India on a day number. */
export const fiveAm = (day) => day * DAY - IST + 5 * 60 * MIN;
export const midnight = (day) => day * DAY - IST;
export const dayKey = (day) => new Date(day * DAY).toISOString().slice(0, 10).replace(/-/g, '');
export const dayOf = (key) => Date.parse(`${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6)}T00:00:00Z`) / DAY;
export const dailyId = (day, examId) => `daily-${dayKey(day)}-${examId}`;
/** Students may start for 15 minutes from 5:00. Ranks and answers open at 5:35, when nobody can still be writing. */
export function dailyTimes(id) {
  const [, key] = /^daily-(\d{8})-/.exec(id) || [];
  if (!key) return null;
  const opens = fiveAm(dayOf(key));
  return { day: dayOf(key), opens, closes: opens + FIVE.join * MIN, ranks: opens + FIVE.ranks * MIN };
}
export const PLAN_DAYS = 30, DRILL_SIZE = 10;
/** Papers that are not in the shop: the 5 AM test, topic practice, and the tests of day 1 and day 30. */
export function special(id) {
  const [, kind, no, exam_id] = /^(daily|drill|check)-(\d+)-(.+)$/.exec(id) || [];
  if (!kind) return null;
  const date = kind === 'daily' && new Date(dayOf(no) * DAY).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return { id, kind, no, exam_id, free: true, title: kind === 'daily' ? `5 AM test, ${date}` : kind === 'drill' ? 'Topic practice' : `Day ${no} test` };
}
/** How many questions fit in the 5 AM test at the speed of the real exam. */
export const dailySize = (exam) => Math.min(25, Math.max(6, Math.round(FIVE.minutes / (exam.duration_min / exam.sections.reduce((a, s) => a + s.questions, 0)))));
export const checkSize = (exam) => Math.min(50, Math.round(exam.sections.reduce((a, s) => a + s.questions, 0) / 2));

/** Days until a mistake comes back: the first time, after one right answer, and after two. */
export const RETURNS = [1, 3, 7];
export const nextReturn = (stage, now = Date.now()) => midnight(istDay(now) + RETURNS[stage]);

const r1 = (n) => Math.round(n * 10) / 10;
export const total = (exam) => exam.sections.reduce((a, s) => a + s.questions * s.marks_per_q, 0);
/** The marks this student is aiming at: their own figure, or the published cutoff of their category. */
export const aimOf = (exam, target) => target?.marks ?? exam?.cutoff?.cutoffs?.[target?.category] ?? null;

const MIN_SEEN = 20;
/** Marks to expect in the full paper today, from the latest papers, with the range the number of questions allows. */
export function estimate(exam, rows) {
  const mine = rows.filter((x) => x.exam_id === exam.id && !/^drill-/.test(x.mock_id || '') && (x.right + x.wrong) >= x.total * 0.4).sort((a, b) => b.submitted - a.submitted), used = [];
  let n = 0;
  for (const x of mine) { if (n >= 150 || used.length >= 10) break; used.push(x); n += x.total; }
  if (n < MIN_SEEN) return { questions: n, needed: MIN_SEEN - n };
  const p = used.reduce((a, x) => a + (x.pct / 100) * x.total, 0) / n, all = total(exam), off = 1.3 * Math.sqrt(Math.max(p * (1 - p), 0.05) / n) * all;
  return { questions: n, papers: used.length, marks: Math.round(p * all), low: Math.max(0, Math.round(p * all - off)), high: Math.min(all, Math.round(p * all + off)), total: all };
}

const GOOD = 0.75, SLIP = 0.1;
/** What each topic could still add to a full paper if the student got 3 in 4 of it right. Most marks first. */
export function topicGains(exam, rows) {
  const seen = new Map();
  for (const x of rows.filter((y) => y.exam_id === exam.id).sort((a, b) => b.submitted - a.submitted).slice(0, 20)) for (const t of x.topics) {
    const w = (exam.weightage || []).find((y) => y.topic === (t.area || t.topic) && (!t.section || y.section === t.section));
    if (!w) continue;
    const key = `${w.section}|${w.topic}`, o = seen.get(key) || { w, total: 0, right: 0, wrong: 0 };
    o.total += t.total; o.right += t.right; o.wrong += t.wrong; seen.set(key, o);
  }
  const sum = (k) => [...seen.values()].reduce((a, o) => a + o[k], 0), all = sum('total') || 1;
  // With one or two answers in a topic, lean on the student's overall rate instead of calling the topic hopeless.
  const rate = (o, k) => (o[k] + 2 * (sum(k) / all)) / (o.total + 2);
  return [...seen.values()].filter((o) => o.total >= 2).map((o) => {
    const s = exam.sections.find((x) => x.id === o.w.section), mid = (x) => (x.min + x.max) / 2;
    const weight = exam.weightage.filter((x) => x.section === s.id).reduce((a, x) => a + mid(x), 0), asked = (mid(o.w) / weight) * s.questions;
    const gain = asked * (s.marks_per_q * Math.max(0, GOOD - rate(o, 'right')) + s.negative * Math.max(0, rate(o, 'wrong') - SLIP));
    return { topic: o.w.topic, section: s.id, asked: Math.round(asked), right: o.right, seen: o.total, gain: r1(gain) };
  }).filter((x) => x.gain >= 0.5).sort((a, b) => b.gain - a.gain);
}

/** "You are 12 marks short. These 3 topics can give you 14." */
export function gapTo(exam, rows, target) {
  const now = estimate(exam, rows), aim = aimOf(exam, target), topics = topicGains(exam, rows).slice(0, 3);
  const short = aim === null || now.marks === undefined ? null : Math.max(0, Math.ceil(aim - now.marks));
  let pick = topics;
  if (short) { let sum = 0; pick = []; for (const t of topics) { if (sum >= short) break; pick.push(t); sum += t.gain; } }
  return { aim, now, short, over: aim !== null && now.marks !== undefined ? Math.max(0, Math.floor(now.marks - aim)) : null, topics: pick, gain: Math.floor(pick.reduce((a, t) => a + t.gain, 0)) };
}

/** What the answers marked "guessing" brought, next to leaving them blank, and which "sure" answers were wrong. */
export function guessReport(mock, marks, sure = {}) {
  const by = new Map(mock.sections.flatMap((s) => s.questions).map((q) => [q.id, q])), done = marks.questions.filter((q) => ['right', 'wrong'].includes(q.status));
  const set = (v) => done.filter((q) => sure[q.id] === v), num = (list, st) => list.filter((q) => q.status === st).length;
  const guessed = set(false), firm = set(true), even = guessed.map((q) => by.get(q.id)).reduce((a, q) => a + (q.negative || 0) / (q.marks + (q.negative || 0)), 0) / (guessed.length || 1);
  return { guessed: guessed.length, right: num(guessed, 'right'), wrong: num(guessed, 'wrong'), net: Math.round(guessed.reduce((a, q) => a + q.got, 0) * 100) / 100, breakEven: Math.round(even * 100),
    sure: firm.length, sureWrong: num(firm, 'wrong'), wrongIds: firm.filter((q) => q.status === 'wrong').map((q) => q.id) };
}

/** Average change between day 1 and day 30, over everyone who finished. Shown only when enough students have. */
export const PROOF_MIN = 30;
export function proofOf(list, startedLongAgo) {
  const change = list.map((x) => x.final_pct - x.base_pct).sort((a, b) => a - b), n = change.length;
  if (n < PROOF_MIN) return { finished: n, started: startedLongAgo, needed: PROOF_MIN };
  return { finished: n, started: startedLongAgo, needed: PROOF_MIN, average: r1(change.reduce((a, b) => a + b, 0) / n), middle: r1(n % 2 ? change[(n - 1) / 2] : (change[n / 2 - 1] + change[n / 2]) / 2), better: Math.round((change.filter((x) => x > 0).length / n) * 100) };
}
