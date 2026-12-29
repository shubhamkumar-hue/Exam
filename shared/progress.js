// The leaderboard's points and each student's private feedback. Everything here comes from the student's own answers and times.
const DAY = 86400000;
export const BOARD = { days: 30, latest: 10, fullPractice: 20, minPapers: 3, marksShare: 70 };
export const istDay = (t) => Math.floor((t + 5.5 * 3600000) / DAY);
const r1 = (n) => Math.round(n * 10) / 10;

/** One line about a marked paper, kept for the board and for progress over time. */
export function summary(mock, marks, attempt) {
  const total = marks.questions.length, done = marks.right + marks.wrong;
  // Only a real first sitting counts: at least 40% answered, and not faster than anyone could read.
  const counts = !!attempt.first && !/^drill-/.test(mock.id) && done >= total * 0.4 && attempt.submitted - attempt.started >= done * 4000;
  return { exam_id: mock.exam_id, submitted: attempt.submitted, pct: marks.max ? r1(Math.max(0, marks.score / marks.max) * 100) : 0, right: marks.right, wrong: marks.wrong, total, counts,
    topics: marks.topics.map((t) => ({ topic: t.topic, section: t.section, area: t.area, total: t.total, right: t.right, wrong: t.wrong, time: t.time })) };
}

/** Points out of 100: 70 for marks in the latest papers, 30 for the number of days practised. Null until there are enough papers. */
export function points(rows, now = Date.now()) {
  const mine = rows.filter((x) => x.counts && x.submitted > now - BOARD.days * DAY).sort((a, b) => b.submitted - a.submitted);
  const latest = mine.slice(0, BOARD.latest), size = latest.reduce((a, x) => a + x.total, 0), days = new Set(mine.map((x) => istDay(x.submitted))).size;
  const marks = size ? latest.reduce((a, x) => a + x.pct * x.total, 0) / size : 0;
  return { papers: mine.length, days, marks: r1(marks), points: mine.length < BOARD.minPapers ? null : r1((marks * BOARD.marksShare) / 100 + (Math.min(days, BOARD.fullPractice) / BOARD.fullPractice) * (100 - BOARD.marksShare)) };
}
/** Days in a row with a paper, up to today or yesterday. */
export function streak(rows, now = Date.now()) {
  const days = new Set(rows.map((x) => istDay(x.submitted))); let d = istDay(now), n = 0;
  if (!days.has(d)) d--;
  while (days.has(d)) { n++; d--; }
  return n;
}
/** Topics over the last papers, weakest first. */
export function topicTable(rows) {
  const m = new Map();
  for (const x of [...rows].sort((a, b) => b.submitted - a.submitted).slice(0, 20)) for (const t of x.topics) { const o = m.get(t.topic) || { topic: t.topic, total: 0, right: 0, wrong: 0, time: 0 }; for (const k of ['total', 'right', 'wrong', 'time']) o[k] += t[k]; m.set(t.topic, o); }
  return [...m.values()].map((t) => ({ ...t, pct: Math.round((t.right / t.total) * 100) })).sort((a, b) => a.pct - b.pct || b.total - a.total);
}

const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const n2 = (n) => Math.round(n * 100) / 100;
const span = (sec) => (sec < 60 ? `${Math.round(sec)} seconds` : `${Math.floor(sec / 60)} min${Math.round(sec % 60) ? ` ${Math.round(sec % 60)} sec` : ''}`);

/** Feedback on one paper: how it went, what is strong, what to fix and why, exam habits, and three next steps. `before` holds this student's earlier papers in the same exam. */
export function feedback({ marks, minutes, skip = null, before = [] }) {
  const total = marks.questions.length, done = marks.right + marks.wrong, pct = marks.max ? Math.max(0, (marks.score / marks.max) * 100) : 0;
  if (!done) return { head: 'You did not answer any question this time. Sit the paper again when you have the full time free.', strong: [], fix: [], habits: [], plan: [] };
  const fair = (minutes * 60) / total, of = (st) => marks.questions.filter((q) => q.status === st), left = total - done;
  let head;
  const past = [...before].sort((a, b) => b.submitted - a.submitted).slice(0, 5);
  if (past.length) {
    const avg = past.reduce((a, x) => a + x.pct, 0) / past.length, d = Math.round(pct - avg);
    head = d >= 3 ? `You scored ${Math.round(pct)}%, up ${s(d, 'point')} on your recent average of ${Math.round(avg)}%.` : d <= -3 ? `You scored ${Math.round(pct)}%, ${s(-d, 'point')} below your recent average of ${Math.round(avg)}%. One paper is not a trend. Look at the causes below.` : `You scored ${Math.round(pct)}%, close to your recent average of ${Math.round(avg)}%.`;
  } else head = `You scored ${Math.round(pct)}%. This is your starting point for this exam, and your next papers will be compared with it.`;

  const strong = marks.topics.filter((t) => t.right >= 2 && t.right / t.total >= 0.7).sort((a, b) => b.right - a.right).slice(0, 3).map((t) => ({ topic: t.topic, text: `${t.right} of ${t.total} right` }));
  const fix = marks.topics.map((t) => ({ ...t, gain: t.max - t.score })).filter((t) => t.gain > 0.001 && t.right / t.total < 0.7).sort((a, b) => b.gain - a.gain || b.wrong - a.wrong).slice(0, 4).map((t) => {
    const missed = t.total - t.right - t.wrong, each = t.time / t.total;
    const why = t.wrong > missed ? (each > fair * 1.3 ? 'You gave these time and still got them wrong, so go back to the basic method before more practice.' : each < fair * 0.5 ? 'You answered these fast and got them wrong. Read the question twice and check the last step.' : 'The method slipped. Read the worked answers, then solve five of the same type.')
      : each > fair * 1.3 ? 'You know some of this but it takes too long. Practise with a clock.' : 'You mostly left these. Learn the basics of this topic, since even easy ones bring marks.';
    return { topic: t.topic, text: `${t.right} of ${t.total} right, ${n2(t.gain)} marks to gain. ${why}` };
  });

  const habits = [], wrong = of('wrong'), rushed = wrong.filter((q) => q.time > 0 && q.time < Math.min(15, fair * 0.35)), stuck = wrong.filter((q) => q.time >= Math.max(90, fair * 2));
  if (marks.lost > 0) habits.push(skip ? `Wrong and unmarked answers cost you ${n2(marks.lost)} marks. Choosing "${skip}" when unsure would have given you ${n2(marks.score + marks.lost)}.` : `Wrong answers cost you ${n2(marks.lost)} marks. With those left blank, you would have ${n2(marks.score + marks.lost)}.`);
  if (rushed.length >= 2) habits.push(`${s(rushed.length, 'wrong answer')} took you only a few seconds. That looks like guessing. Guess only after ruling out two options.`);
  if (stuck.length) habits.push(`You spent ${span(stuck.reduce((a, q) => a + q.time, 0))} on ${s(stuck.length, 'question')} that went wrong. In the exam, mark such questions and return later.`);
  if (marks.accuracy >= 80 && left > total * 0.25) habits.push(`Your accuracy is ${marks.accuracy}%, but you left ${s(left, 'question')}. You can afford to try more.`);
  else if (marks.accuracy < 50 && done > total * 0.7) habits.push(`You tried ${done} questions and got ${marks.accuracy}% of them right. Fewer, surer answers would score more.`);
  if (marks.sections.length > 1) {
    const by = marks.sections.map((x) => ({ name: x.name, p: x.max ? (x.score / x.max) * 100 : 0 })).sort((a, b) => a.p - b.p), low = by[0], high = by.at(-1);
    if (high.p - low.p >= 25) habits.push(`${low.name} is pulling you down: ${Math.max(0, Math.round(low.p))}% there, against ${Math.round(high.p)}% in ${high.name}.`);
  }
  if (!habits.length) habits.push('Your timing and accuracy were steady, with nothing to correct.');

  const plan = [];
  if (fix.length) plan.push(`Study ${list(fix.slice(0, 2).map((t) => t.topic))} first. ${fix.length > 1 ? 'These two bring' : 'This brings'} the most marks.`);
  if (marks.wrong) plan.push(`Redo your ${s(marks.wrong, 'wrong answer')} in Mistakes tomorrow, without looking at the solutions.`);
  plan.push(pct >= 75 ? 'Take the next paper within three days to hold this level.' : `Take your next paper in two or three days and aim for ${Math.min(100, Math.round(pct / 5) * 5 + 5)}%.`);
  return { head, strong, fix, habits, plan };
}
