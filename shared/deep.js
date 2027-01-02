// The deep report on a paid mock. Every line is worked out from the student's own answers, times and order of work.
import { daysTo, topicsOf } from './pass.js';

const r1 = (n) => Math.round(n * 10) / 10, n2 = (n) => Math.round(n * 100) / 100;
export const CAUSES = {
  sure: ['Sure, but wrong', 'You have learnt something wrongly here. Correct these before anything else.'],
  hurry: ['Answered in a hurry', 'Wrong within seconds. Read the question again before you mark it.'],
  slip: ['Easy one missed', 'This was one of the easier questions. One more look could have saved it.'],
  stuck: ['Much time, still wrong', 'Leave such a question at the first block and come back at the end.'],
  learn: ['Not learnt yet', 'Read the worked answer, then take a topic test.'],
  easyleft: ['Easy, but left', 'Marks you could have picked up. Go through the whole paper once for these first.'],
  unseen: ['Never opened', 'You did not reach these. Plan your time so that you see every question.'],
  left: ['Seen and left', 'Leaving is fine when you do not know. Learn the topic, and next time these are yours.'],
};
const QUICK = ['hurry', 'slip', 'easyleft'];

/** Why each mark was lost. One cause for each question, so the marks add up. */
function causes(mock, marks, state, fair) {
  const opened = new Set(state.visited || []), by = new Map();
  const limited = new Set(mock.sections.filter((s) => s.max_attempts && s.max_attempts < s.questions.length).map((s) => s.id));
  const full = new Map(mock.sections.flatMap((s) => s.questions).map((q) => [q.id, q]));
  for (const r of marks.questions) {
    const q = full.get(r.id);
    if (r.status === 'right' || r.status === 'notCounted' || (limited.has(r.section) && r.status !== 'wrong')) continue;
    const k = r.status === 'wrong' ? (state.sure?.[q.id] === true ? 'sure' : r.time > 0 && r.time < Math.min(15, fair * 0.35) ? 'hurry' : q.difficulty === 'easy' ? 'slip' : r.time >= Math.max(90, fair * 2) ? 'stuck' : 'learn')
      : opened.size && !opened.has(q.id) && !r.time ? 'unseen' : q.difficulty === 'easy' ? 'easyleft' : 'left';
    const o = by.get(k) || { key: k, marks: 0, ids: [] };
    o.marks += q.marks - r.got; o.ids.push(q.id); by.set(k, o);
  }
  return Object.keys(CAUSES).filter((k) => by.has(k)).map((k) => ({ ...by.get(k), marks: n2(by.get(k).marks) }));
}

/** Right answers and speed through the paper, in the order the student opened the questions. */
function stamina(marks, state) {
  const r = new Map(marks.questions.map((q) => [q.id, q])), order = [...new Set(state.visited || [])].map((id) => r.get(id)).filter((q) => q && q.status !== 'notCounted');
  if (order.length < 20) return null;
  const size = order.length / 4, parts = [0, 1, 2, 3].map((i) => {
    const x = order.slice(Math.round(i * size), Math.round((i + 1) * size)), done = x.filter((q) => ['right', 'wrong'].includes(q.status)), right = done.filter((q) => q.status === 'right').length;
    return { asked: x.length, done: done.length, right, pct: done.length ? Math.round((right / done.length) * 100) : null, each: Math.round(x.reduce((a, q) => a + q.time, 0) / x.length) };
  });
  const [a, , , d] = parts, drop = a.pct !== null && d.pct !== null && a.done >= 5 && d.done >= 5 ? a.pct - d.pct : null;
  return { parts, text: drop === null ? 'You answered too few questions at the start or the end to compare them.' : drop >= 20 ? `Your accuracy fell from ${a.pct}% in the first part to ${d.pct}% in the last. Take a ten-second pause at the half-way mark, and sit full papers at the exam's own hour.` : drop <= -20 ? `You warmed up slowly: ${a.pct}% right at the start, ${d.pct}% at the end. Begin with your strongest subject.` : `You held steady: ${a.pct}% right at the start, ${d.pct}% at the end.` };
}

/** What a student sees of the report after a free paper. */
export const peek = (d) => ({ quick: d.quick, could: d.could, aim: d.aim, questions: d.causes.filter((c) => QUICK.includes(c.key)).reduce((a, c) => a + c.ids.length, 0) });

/** One week of work on this paper, shorter when the exam is near. */
export function repairPlan({ exam, marks, causes: list, now = Date.now() }) {
  const known = new Map(topicsOf(exam).map((t) => [t.topic, t])), sum = new Map();
  for (const t of marks.topics) { const k = known.has(t.area) ? t.area : t.topic, o = sum.get(k) || { topic: k, gain: 0, drill: known.has(k) }; o.gain += t.max - t.score; sum.set(k, o); }
  const weak = [...sum.values()].filter((t) => t.gain > 0.001).sort((a, b) => b.gain - a.gain).slice(0, 4), ids = (...k) => list.filter((c) => k.includes(c.key)).flatMap((c) => c.ids);
  const first = ids('sure', ...QUICK), hard = ids('stuck', 'learn'), steps = [];
  if (first.length) steps.push({ text: 'Solve again the questions you should have had. Cover the answer first.', ids: first });
  for (const t of weak) steps.push({ text: `${t.topic}: read the worked answers of this paper, write one short note, then take a topic test. ${n2(t.gain)} marks were lost here.`, topic: t.drill ? t.topic : null });
  if (hard.length) steps.push({ text: 'Solve again the ones that were hard for you, with a clock running.', ids: hard });
  steps.push({ text: 'Sit your next full mock at the hour of the real exam.', mock: true });
  const left = exam.exam_on ? daysTo(exam.exam_on.date, now) : -1;
  // No new full paper in the last two days before the exam.
  if (left >= 0 && left <= 2) return steps.filter((s) => s.ids).slice(0, Math.max(1, left)).map((s, i) => ({ ...s, day: i + 1 }));
  const days = left > 0 ? Math.min(7, left - 1) : 7, keep = steps.length > days ? [...steps.slice(0, days - 1), steps.at(-1)] : steps;
  return keep.map((s, i) => ({ ...s, day: i + 1 }));
}

export function deepReport({ mock, exam, marks, state, aim = null, before = [], now = Date.now() }) {
  if (!(marks.right + marks.wrong)) return null;
  const fair = (mock.duration_min * 60) / marks.questions.length, list = causes(mock, marks, state, fair), get = (k) => list.find((c) => c.key === k);
  const quick = n2(list.filter((c) => QUICK.includes(c.key)).reduce((a, c) => a + c.marks, 0)), time = (f) => marks.questions.filter(f).reduce((a, q) => a + q.time, 0);
  const used = { right: time((q) => q.status === 'right'), wrong: time((q) => q.status === 'wrong'), left: time((q) => !['right', 'wrong'].includes(q.status)) };
  const diff = new Map(mock.sections.flatMap((s) => s.questions).map((q) => [q.id, q.difficulty])), levels = ['easy', 'medium', 'hard'].map((k) => { const x = marks.questions.filter((q) => diff.get(q.id) === k), n = (s) => x.filter((q) => q.status === s).length; return { level: k, total: x.length, right: n('right'), wrong: n('wrong') }; }).filter((x) => x.total);
  const stuck = get('stuck'), open = [...(get('easyleft')?.ids || []), ...(get('unseen')?.ids || [])].length, spent = stuck ? time((q) => stuck.ids.includes(q.id)) : 0;
  // The same topic in the earlier papers of this exam, only where there is enough to compare.
  const old = new Map();
  for (const x of before.slice(0, 10)) for (const t of x.topics) { const o = old.get(t.topic) || { total: 0, right: 0 }; o.total += t.total; o.right += t.right; old.set(t.topic, o); }
  const moved = marks.topics.filter((t) => t.total >= 3 && old.get(t.topic)?.total >= 3).map((t) => { const o = old.get(t.topic); return { topic: t.topic, was: Math.round((o.right / o.total) * 100), now: Math.round((t.right / t.total) * 100) }; }).filter((t) => Math.abs(t.now - t.was) >= 10).sort((a, b) => Math.abs(b.now - b.was) - Math.abs(a.now - a.was)).slice(0, 6);
  return { causes: list, quick, could: n2(Math.min(marks.max, marks.score + quick)), aim, used, levels,
    swap: stuck && open && spent >= fair ? { minutes: r1(spent / 60), on: stuck.ids.length, open, fits: Math.min(open, Math.floor(spent / fair)) } : null,
    stamina: stamina(marks, state), moved, plan: repairPlan({ exam, marks, causes: list, now }) };
}
