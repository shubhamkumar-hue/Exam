// The daily plan with no server: the 5 AM test, returning mistakes, topic practice and the 30 days, kept in this browser.
// It follows the same rules as server/coach.js. The papers come from docs/plan/<exam>.json, written by scripts/plan-content.js.
import { allQuestions, isCorrect, mark } from '../../../shared/engine.js';
import { dailyId, dailySize, dailyTimes, gapTo, nextReturn, PLAN_DAYS, RETURNS, special } from '../../../shared/coach.js';
import { istDay, streak, summary } from '../../../shared/progress.js';

const PAGE = 10;
export function browserPlan({ mem, keep, exam, find, rows }) {
  mem.reviews ||= null; mem.journeys ||= {}; mem.drills ||= [];
  const packs = {};
  const pack = (id) => (packs[id] ||= fetch(`./plan/${encodeURIComponent(id)}.json`).then((r) => { if (!r.ok) throw new Error('This paper did not load. Please reload.'); return r.json(); }).catch((e) => { delete packs[id]; throw e; }));
  const mornings = (day, list) => list[((day % list.length) + list.length) % list.length];
  const dayOfPlan = (j) => (j?.started ? istDay(Date.now()) - istDay(j.started) + 1 : 0);
  const sat = (id) => mem.attempts.some((a) => a.mock_id === id);

  /** A paper of the plan by id. The 5 AM paper goes by the date, so everyone in an exam gets the same one that morning. */
  async function paper(id) {
    const s = special(id), p = s && await pack(s.exam_id);
    let set = null;
    if (s?.kind === 'daily') set = mornings(dailyTimes(id).day, p.daily);
    if (s?.kind === 'check') set = p.checks[s.no];
    if (s?.kind === 'drill') { const d = mem.drills.find((x) => x.id === id); set = d && p.drills[d.topic]?.[d.set]; }
    if (!set) throw new Error('This paper is not available.');
    return { ...set, id, exam_id: s.exam_id, title: s.kind === 'drill' ? set.title : s.title };
  }
  /** Says no to a paper that is not open yet. */
  function gate(id) {
    const s = special(id), t = dailyTimes(id);
    if (t && Date.now() < t.opens) throw new Error('The 5 AM test opens at 5:00 am, Indian time.');
    if (t && t.day !== istDay(Date.now()) && !sat(id)) throw new Error('That morning\'s paper is closed. Today\'s is on the 5 AM test page.');
    if (s?.kind === 'check' && !mem.journeys[s.exam_id]) throw new Error('Start your 30 days from the Today page.');
    if (s?.kind === 'check' && s.no !== '1' && dayOfPlan(mem.journeys[s.exam_id]) < PLAN_DAYS) throw new Error(`This test opens on day ${PLAN_DAYS} of your plan.`);
  }

  const note = (m, marks, when) => { const by = new Map(allQuestions(m).map((q) => [q.id, q]));
    for (const x of marks.questions) if (x.status === 'wrong' && !mem.reviews.some((r) => r.mock_id === m.id && r.question_id === x.id)) { const q = by.get(x.id); mem.reviews.push({ id: `${m.id}~${x.id}`, exam_id: m.exam_id, mock_id: m.id, question_id: x.id, topic: q.area || q.topic || null, stage: 0, due: nextReturn(0, when), seen: [], won: null, current: null }); } };
  /** Papers handed in before this page had returning mistakes count too. */
  async function ready() {
    if (mem.reviews) return;
    const old = [];
    for (const a of mem.attempts.filter((x) => x.submitted)) { const m = await find(a.mock_id).catch(() => null); if (m) old.push([m, mark(m, a.state.answers, a.state.times), a.submitted]); }
    if (!mem.reviews) { mem.reviews = []; for (const x of old) note(...x); keep(); }
  }
  /** Runs after every marked paper. */
  function after(a, m, marks) {
    if (mem.reviews) note(m, marks, a.submitted);
    const s = special(m.id), j = s?.kind === 'check' && mem.journeys[s.exam_id];
    if (!j || marks.right + marks.wrong < marks.questions.length * 0.4) return;
    const { pct } = summary(m, marks, a);
    if (s.no === '1' && !j.started) Object.assign(j, { started: a.submitted, base: pct });
    else if (s.no !== '1' && a.first && !j.finished) Object.assign(j, { finished: a.submitted, final: pct });
  }

  const counts = () => { const now = Date.now(), left = mem.reviews.filter((r) => !r.won), wait = left.filter((r) => r.due > now); return { due: left.length - wait.length, waiting: wait.length, won: mem.reviews.length - left.length, next: wait.length ? Math.min(...wait.map((r) => r.due)) : null }; };
  /** A new version of the same type where the pack has one, or else the same question with its options moved. */
  async function again(r) {
    const m = await find(r.mock_id).catch(() => null), q = m && allQuestions(m).find((x) => x.id === r.question_id);
    if (!q) return null;
    const p = await pack(r.exam_id), list = p.more[p.kinds[q.id]] || [], at = list.findIndex((_, i) => !r.seen.includes(i));
    if (at >= 0) { r.seen.push(at); return { fresh: true, group: list[at].group, question: { ...list[at].question, topic: list[at].question.topic || q.topic } }; }
    const group = (m.sections[q.sectionIndex].groups || []).find((g) => g.id === q.group_id) || null, order = q.options?.map((_, i) => i);
    if (q.type !== 'mcq' || q.options.some((o) => /\b(above|below)\b/i.test(o.en || ''))) return { fresh: false, group, question: q };
    for (let i = order.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; }
    return { fresh: false, group, question: { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) } };
  }

  const drilled = () => mem.drills.some((d) => istDay(d.created) === istDay(Date.now()));
  /** The next unused practice set of a topic, or -1. */
  const nextSet = (p, examId, topic) => { const used = mem.drills.filter((d) => d.exam_id === examId && d.topic === topic).length; return used < (p.drills[topic]?.length || 0) ? used : -1; };
  const live = () => mem.attempts.filter((a) => a.live);

  return {
    paper, gate, after, ready,
    liveNow: (id, now) => { const t = dailyTimes(id); return !!t && now >= t.opens && now < t.closes; },
    async daily(examId) {
      const now = Date.now(), id = dailyId(istDay(now), examId), t = dailyTimes(id), a = mem.attempts.find((x) => x.mock_id === id);
      return { id, exam_id: examId, questions: dailySize(await exam(examId)), ...t, now, state: now < t.opens ? 'before' : now < t.closes ? 'live' : 'after', open: now >= t.opens, ranked: true, board: null, last: null,
        mine: a ? { id: a.id, submitted: !!a.submitted, live: !!a.live, score: a.score, max: a.max } : null, mornings: streak(live().map((x) => ({ submitted: x.started }))) };
    },
    async journey(examId) { mem.journeys[examId] ||= { created: Date.now() }; keep(); return { mock: `check-1-${examId}` }; },
    async drill(examId, topic) {
      const p = await pack(examId), open = mem.drills.find((d) => d.exam_id === examId && d.topic === topic && !mem.attempts.some((a) => a.mock_id === d.id && a.submitted));
      if (open) return { mock: open.id };
      if (drilled()) throw new Error('You have had today\'s topic practice. The next one opens tomorrow.');
      const set = nextSet(p, examId, topic);
      if (set < 0) throw new Error('You have done all the practice on this topic here.');
      const id = `drill-${mem.drills.length + 1}-${examId}`;
      mem.drills.push({ id, exam_id: examId, topic, set, created: Date.now() }); keep();
      return { mock: id };
    },
    async reviews() {
      await ready();
      const items = [], due = mem.reviews.filter((r) => !r.won && r.due <= Date.now()).sort((a, b) => b.stage - a.stage || a.due - b.due).slice(0, PAGE);
      for (const r of due) {
        r.current ||= await again(r);
        if (!r.current) { mem.reviews.splice(mem.reviews.indexOf(r), 1); continue; }
        const { fresh, group, question: q } = r.current;
        items.push({ id: r.id, exam_id: r.exam_id, topic: r.topic, stage: r.stage, fresh, group, question: { id: `review-${r.id}`, type: q.type, text: q.text, options: q.options || [], svg: q.svg ?? null, topic: q.topic } });
      }
      keep();
      return { items, ...counts() };
    },
    async review(id, given) {
      const r = mem.reviews?.find((x) => x.id === id && !x.won);
      if (!r?.current || r.due > Date.now()) throw new Error('This question is not waiting any more.');
      const q = r.current.question, right = given !== null && given !== undefined && given !== '' && isCorrect(q, given), stage = right ? r.stage + 1 : 0, won = stage >= RETURNS.length;
      Object.assign(r, { stage, due: won ? r.due : nextReturn(stage), won: won ? Date.now() : null, current: null }); keep();
      return { right, closed: won, days: won ? null : RETURNS[stage], solution: { answer: q.answer, explanation: q.explanation, tip: q.tip ?? null, topic: q.topic, past_year: null, reference: q.reference ?? null }, ...counts() };
    },
    async today() {
      await ready();
      const list = await rows(), e = mem.target && await exam(mem.target.exam_id), base = { target: e ? mem.target : null, now: Date.now(), streak: streak(list), reviews: counts() };
      if (!e) return base;
      const j = mem.journeys[e.id], day = dayOfPlan(j), gap = gapTo(e, list, mem.target), p = gap.topics.length ? await pack(e.id).catch(() => null) : null;
      return { ...base, gap, daily: await this.daily(e.id), drilled: drilled(), practice: gap.topics.find((t) => p && nextSet(p, e.id, t.topic) >= 0)?.topic || null,
        journey: j ? { day: Math.min(PLAN_DAYS, day), started: j.started, base: j.base, finished: j.finished, final: j.final, first: `check-1-${e.id}`, last: `check-${PLAN_DAYS}-${e.id}`, open: day >= PLAN_DAYS && !j.finished } : null };
    },
  };
}
