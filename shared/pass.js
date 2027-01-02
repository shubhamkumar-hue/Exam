// One payment for a whole exam. A pass is bought like a mock, under an id of its own.
import { istDay } from './progress.js';
import { midnight } from './coach.js';

export const PASS_MONTHS = 6, PASS_MIN = 5, INVITE_MAX = 5;
/** Topic tests in a day, without and with a pass. */
export const DRILLS = { free: 1, pass: 5 };
export const passOf = (id) => { const [, kind, exam_id] = /^pass-(final|exam)-(.+)$/.exec(id) || []; return kind ? { id, kind, exam_id } : null; };
export const passTitle = (kind) => (kind === 'final' ? 'Final Pass' : 'Exam Pass');
/** The moment the exam's own day is over in India. */
export const endOfDay = (date) => midnight(Date.parse(`${date}T00:00:00Z`) / 86400000 + 1);
export const daysTo = (date, now = Date.now()) => Date.parse(`${date}T00:00:00Z`) / 86400000 - istDay(now);
export const passUntil = (pass, exam, now = Date.now()) => { if (pass.kind === 'final') return endOfDay(exam.exam_on.date); const d = new Date(now); d.setMonth(d.getMonth() + PASS_MONTHS); return d.getTime(); };
/** The passes on sale for an exam today. The final pass ends with the exam, and a pass needs enough mocks to be worth it. */
export function passesFor(exam, mocks, now = Date.now()) {
  if (!exam || mocks < PASS_MIN) return [];
  const out = [];
  if (exam.final_price > 0 && exam.exam_on && daysTo(exam.exam_on.date, now) > 0) out.push({ id: `pass-final-${exam.id}`, kind: 'final', exam_id: exam.id, price: exam.final_price, mocks });
  if (exam.pass_price > 0) out.push({ id: `pass-exam-${exam.id}`, kind: 'exam', exam_id: exam.id, price: exam.pass_price, mocks });
  return out;
}
/** Days for the mocks that are left, spread up to two days before the exam. The last two days are for rest and revision. */
export function finalDays(date, mocks, now = Date.now()) {
  const today = istDay(now), last = Date.parse(`${date}T00:00:00Z`) / 86400000 - 3;
  if (mocks < 1 || last < today) return [];
  const n = Math.min(mocks, last - today + 1);
  return Array.from({ length: n }, (_, i) => midnight(n === 1 ? today : today + Math.round((i * (last - today)) / (n - 1))));
}
/** What a student can practise alone: the exam's topics, or its sections where no weightage is published. */
export const topicsOf = (exam) => (exam.weightage?.length ? exam.weightage.map((w) => ({ topic: w.topic, section: w.section })) : exam.sections.map((s) => ({ topic: s.name, section: s.id })));
