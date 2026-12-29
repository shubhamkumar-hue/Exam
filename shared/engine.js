// Exam rules shared by the server and the browser preview: timing, what a student may see, marking.

export const allQuestions = (mock) =>
  mock.sections.flatMap((s, si) => s.questions.map((q) => ({ ...q, sectionId: s.id, sectionIndex: si })));

const isLocked = (mock, s) => mock.section_mode === 'locked' ? s.duration_min != null : false;

/**
 * Start and end of every section, in ms after the start of the attempt.
 * Locked sections run one after another. Neighbouring sections with no time of
 * their own share one window, made of whatever the locked sections leave.
 */
export function sectionWindows(mock) {
  const total = mock.duration_min * 60000;
  const lockedSum = mock.sections.reduce((n, s) => n + (isLocked(mock, s) ? s.duration_min * 60000 : 0), 0);
  const shared = Math.max(0, total - lockedSum);
  const out = [];
  let t = 0, group = 0, sharedUsed = false;
  mock.sections.forEach((s, i) => {
    if (isLocked(mock, s)) {
      const end = t + s.duration_min * 60000;
      out.push({ start: t, end, group: ++group, locked: true });
      t = end;
    } else if (i > 0 && !out[i - 1].locked) {
      out.push({ ...out[i - 1] });
    } else {
      const end = sharedUsed ? t : t + shared;
      sharedUsed = true;
      out.push({ start: t, end, group: ++group, locked: false });
      t = end;
    }
  });
  return out;
}

export const attemptLength = (mock) => Math.max(...sectionWindows(mock).map((w) => w.end));

/** The answer stored when a student picks "Question not attempted", in papers that have that choice. */
export const SKIP = 'skip';

/** Adds the exam's rule for unmarked questions, which lives in exams.json, to a mock. */
export const withExamRules = (mock, exam) => (exam?.skip_option ? { ...mock, skip_option: exam.skip_option } : mock);

/** The paper as a student may see it before submitting: no answers, no explanations. */
export function publicPaper(mock) {
  return {
    id: mock.id, exam_id: mock.exam_id, title: mock.title, languages: mock.languages,
    duration_min: mock.duration_min, section_mode: mock.section_mode, sample: !!mock.sample, skip_option: mock.skip_option ?? null,
    sections: mock.sections.map((s) => ({
      id: s.id, name: s.name, duration_min: s.duration_min ?? null, max_attempts: s.max_attempts ?? null,
      groups: (s.groups || []).map(({ id, title, text, table, svg }) => ({ id, title, text, table, svg })),
      questions: s.questions.map(({ id, group_id, type, text, options, marks, negative, svg }) =>
        ({ id, group_id: group_id ?? null, type, text, options: options || [], marks, negative, svg: svg ?? null })),
    })),
  };
}

const answered = (a) => a !== undefined && a !== null && a !== '';

export function isCorrect(q, a) {
  if (q.type === 'numeric') {
    const n = Number(a), t = Number(q.answer);
    return Number.isFinite(n) && Math.abs(n - t) <= 1e-6 * Math.max(1, Math.abs(t));
  }
  return a === q.answer;
}

const round = (n) => Math.round(n * 100) / 100;

/** Marks an attempt. `answers` and `times` (seconds) are keyed by question id. */
export function mark(mock, answers = {}, times = {}) {
  const questions = [], topics = new Map();
  const sections = mock.sections.map((s) => {
    const r = { id: s.id, name: s.name, total: s.questions.length, right: 0, wrong: 0, skipped: 0, blank: 0, notCounted: 0, score: 0, max: 0, lost: 0, time: 0 };
    const limit = s.max_attempts ?? Infinity;
    let counted = 0;
    const marks = s.questions.map((q) => q.marks);
    r.max = (limit === Infinity ? marks : [...marks].sort((a, b) => b - a).slice(0, limit)).reduce((a, b) => a + b, 0);
    for (const q of s.questions) {
      const a = answers[q.id];
      const time = Math.round(times[q.id] || 0);
      let status = 'skipped', got = 0;
      if (mock.skip_option && !answered(a)) {
        status = 'blank'; got = -(mock.skip_option.blank_negative || 0); r.lost -= got;
      } else if (answered(a) && a !== SKIP) {
        if (counted >= limit) status = 'notCounted';
        else {
          counted++;
          if (isCorrect(q, a)) { status = 'right'; got = q.marks; }
          else { status = 'wrong'; got = -(q.negative || 0); r.lost += q.negative || 0; }
        }
      }
      r[status]++; r.score += got; r.time += time;
      questions.push({ id: q.id, section: s.id, status, got, time, answer: answered(a) ? a : null });
      const key = `${s.id}|${q.topic || 'Other'}`;
      const t = topics.get(key) || { section: s.id, topic: q.topic || 'Other', area: q.area ?? null, total: 0, right: 0, wrong: 0, skipped: 0, blank: 0, notCounted: 0, score: 0, max: 0, time: 0 };
      t.total++; t[status]++; t.score += got; t.max += q.marks; t.time += time;
      topics.set(key, t);
    }
    return r;
  });
  const sum = (k) => round(sections.reduce((n, s) => n + s[k], 0));
  const right = sum('right'), wrong = sum('wrong');
  return {
    score: sum('score'), max: sum('max'), right, wrong, skipped: sum('skipped'), blank: sum('blank'), notCounted: sum('notCounted'),
    lost: sum('lost'), time: sum('time'), accuracy: right + wrong ? Math.round((right / (right + wrong)) * 100) : null,
    sections: sections.map((s) => ({ ...s, score: round(s.score), max: round(s.max), lost: round(s.lost) })), questions,
    topics: [...topics.values()].map((t) => ({ ...t, score: round(t.score), max: round(t.max) })),
  };
}

/** Keeps only well-formed answers and times for questions that exist in this mock. */
export function cleanState(mock, state = {}) {
  const answers = {}, times = {};
  for (const q of allQuestions(mock)) {
    const a = state.answers?.[q.id];
    if (a === SKIP && mock.skip_option) answers[q.id] = SKIP;
    else if (q.type === 'numeric') {
      if (answered(a) && String(a).length <= 20 && Number.isFinite(Number(a))) answers[q.id] = String(a);
    } else if (Number.isInteger(a) && a >= 0 && a < q.options.length) answers[q.id] = a;
    const t = Number(state.times?.[q.id]);
    if (t > 0 && t < 86400) times[q.id] = Math.round(t);
  }
  const ids = new Set(allQuestions(mock).map((q) => q.id));
  const list = (v) => (Array.isArray(v) ? [...new Set(v)].filter((id) => ids.has(id)) : []);
  const exits = (Array.isArray(state.exits) ? state.exits : []).slice(0, 200)
    .map((e) => ({ kind: e?.kind === 'tab' ? 'tab' : 'fullscreen', at: Number(e?.at) || 0, away: Math.max(0, Math.round(Number(e?.away) || 0)) }));
  // What the student said about an answer: true for sure, false for a guess. Kept only while the answer stands.
  const sure = Object.fromEntries(Object.entries(state.sure || {}).filter(([k, v]) => k in answers && answers[k] !== SKIP && typeof v === 'boolean'));
  return { answers, times, sure, marked: list(state.marked), visited: list(state.visited), exits };
}

/** Everything shown on the result page, solutions included. */
export function buildResult(mock, attempt, extra = {}) {
  return {
    attempt: { id: attempt.id, started: attempt.started, submitted: attempt.submitted, exits: attempt.state.exits || [], first: !!attempt.first },
    mock: { ...publicPaper(mock), exam_id: mock.exam_id },
    marks: mark(mock, attempt.state.answers, attempt.state.times),
    solutions: Object.fromEntries(allQuestions(mock).map((q) => [q.id, {
      answer: q.answer, topic: q.topic, difficulty: q.difficulty, explanation: q.explanation, tip: q.tip ?? null,
      reference: q.reference ?? null, past_year: q.past_year ?? null,
    }])),
    ...extra,
  };
}

/** Problems that would break a mock or mark students wrongly. Empty means it can go live. */
export function checkMock(mock, exams) {
  const bad = [];
  const say = (m) => bad.push(m);
  if (!mock?.id || !mock.exam_id || !Array.isArray(mock.sections) || !mock.sections.length) return ['missing id, exam_id or sections'];
  if (exams && !exams.some((e) => e.id === mock.exam_id)) say(`exam_id ${mock.exam_id} is not in exams.json`);
  if (!(mock.duration_min > 0)) say('duration_min must be above 0');
  if (!mock.languages?.length) say('languages is empty');
  const seen = new Set();
  for (const s of mock.sections) {
    if (!s.questions?.length) { say(`${s.id}: no questions`); continue; }
    const groups = new Set((s.groups || []).map((g) => g.id));
    for (const q of s.questions) {
      const at = q.id || `${s.id} question without id`;
      if (seen.has(q.id)) say(`${at}: id used twice`);
      seen.add(q.id);
      if (!q.text?.en && !q.text?.hi) say(`${at}: no text`);
      if (!(q.marks > 0)) say(`${at}: marks must be above 0`);
      if (!(q.negative >= 0)) say(`${at}: negative must be 0 or more`);
      if (q.group_id && !groups.has(q.group_id)) say(`${at}: group ${q.group_id} not found`);
      if (!q.explanation?.en && !q.explanation?.hi) say(`${at}: no explanation`);
      if (q.type === 'mcq') {
        if (!(q.options?.length >= 2)) say(`${at}: needs options`);
        else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) say(`${at}: answer is not one of the options`);
        const labels = (q.options || []).map((o) => JSON.stringify(o));
        if (new Set(labels).size !== labels.length) say(`${at}: two options are the same`);
      } else if (q.type === 'numeric') {
        if (!Number.isFinite(Number(q.answer))) say(`${at}: numeric answer is not a number`);
      } else say(`${at}: unknown type ${q.type}`);
    }
  }
  if (mock.section_mode === 'locked') {
    const n = mock.sections.reduce((t, s) => t + (s.duration_min || 0), 0);
    const all = mock.sections.every((s) => s.duration_min != null);
    if (n > mock.duration_min || (all && n !== mock.duration_min)) say(`section times add up to ${n}, paper is ${mock.duration_min}`);
  }
  return bad;
}

/** Price of a set of mocks in rupees. Three or more bought together cost 20% less. */
export const BUNDLE_MIN = 3, BUNDLE_OFF = 0.2;
export function priceFor(prices) {
  const full = prices.reduce((a, b) => a + b, 0);
  const amount = prices.length >= BUNDLE_MIN ? Math.round(full * (1 - BUNDLE_OFF)) : full;
  return { full, amount };
}
