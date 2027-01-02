// The daily side of the site: the 5 AM test, mistakes that come back, topic practice, the 30-day plan and its proof.
import crypto from 'node:crypto';
import { allQuestions, isCorrect, withExamRules } from '../shared/engine.js';
import { checkSize, dailyId, dailySize, dailyTimes, DRILL_SIZE, FIVE, gapTo, nextReturn, PLAN_DAYS, proofOf, RETURNS, special } from '../shared/coach.js';
import { DRILLS, topicsOf } from '../shared/pass.js';
import { istDay, streak } from '../shared/progress.js';
import { makeOwn } from './questions/bank.js';
import { asked, buildSet, keyFor, SHARED_BY, tally } from './questions/index.js';
import { make as fromPattern } from './questions/kit.js';
import { rng } from './questions/util.js';

const DAY = 86400000, REVIEW_PAGE = 10;

export function coach({ db, content, Oops, resultsOf, hasPass = () => false }) {
  const uses = () => new Map(db.all("SELECT item, n FROM bank_uses WHERE n > 1 OR item NOT LIKE 'q:%'").map((x) => [x.item, x.n]));
  const count = (set, n) => { for (const item of tally(set)) db.run('INSERT INTO bank_uses VALUES (?,?) ON CONFLICT (item) DO UPDATE SET n = n + excluded.n', item, n); };
  const source = (examId) => ({ patterns: content.patterns(examId), bank: content.bank(examId) });
  /** Everything one student has had: their own papers, 5 AM tests they sat, and mistakes that came back. */
  const hadBy = (userId, only = '%') => [
    ...db.all('SELECT body FROM papers WHERE user_id = ? AND mock_id LIKE ?', userId, only).flatMap((p) => asked(JSON.parse(p.body))),
    ...(only !== '%' ? [] : [
    ...db.all("SELECT d.body FROM daily d WHERE d.id IN (SELECT mock_id FROM attempts WHERE user_id = ? AND mock_id LIKE 'daily-%')", userId).flatMap((p) => asked(JSON.parse(p.body))),
    ...db.all('SELECT seen FROM reviews WHERE user_id = ?', userId).flatMap((x) => JSON.parse(x.seen))]),
  ];

  /** The 5 AM paper of one exam. It is written once, from questions nobody has had where the bank still has such, and then stays out of other papers. */
  function daily(id, create) {
    const { exam_id, kind } = special(id) || {}, exam = kind === 'daily' && content.exam(exam_id);
    if (!exam) return null;
    const saved = db.get('SELECT body FROM daily WHERE id = ?', id);
    if (saved) return withExamRules(JSON.parse(saved.body), exam);
    if (!create || dailyTimes(id).day !== istDay(Date.now())) return null;
    const size = dailySize(exam), before = db.all('SELECT body FROM daily WHERE id LIKE ? ORDER BY created DESC LIMIT 60', `daily-________-${exam_id}`).flatMap((x) => asked(JSON.parse(x.body)));
    const write = (avoid, cap) => buildSet({ ...exam, section_mode: 'free' }, crypto.randomUUID(), { ...source(exam_id), uses: uses(), avoid, cap, size, id, title: special(id).title });
    let set = write(before, 1);
    if (allQuestions(set).length < size) set = write([], SHARED_BY);
    set.duration_min = FIVE.minutes;
    db.tx(() => { if (db.run('INSERT OR IGNORE INTO daily VALUES (?,?,?)', id, JSON.stringify(set), Date.now()).changes) count(set, SHARED_BY); });
    return daily(id);
  }

  /** The tests of day 1 and day 30, and topic practice. Each is written for one student and kept with their papers. */
  function personal(userId, id) {
    const s = special(id), exam = s && content.exam(s.exam_id);
    if (!exam) return null;
    if (s.kind === 'check') {
      const j = db.get('SELECT * FROM journeys WHERE user_id = ? AND exam_id = ?', userId, exam.id);
      if (!j || !['1', String(PLAN_DAYS)].includes(s.no)) return null;
      if (s.no !== '1' && dayOfPlan(j) < PLAN_DAYS) throw new Oops(403, `This test opens on day ${PLAN_DAYS} of your plan.`);
      const size = checkSize(exam), all = exam.sections.reduce((a, x) => a + x.questions, 0);
      const set = buildSet({ ...exam, section_mode: 'free' }, crypto.randomUUID(), { ...source(exam.id), uses: uses(), avoid: hadBy(userId), size, id, title: s.title });
      return { ...set, duration_min: Math.round((exam.duration_min * size) / all) };
    }
    return null; // Topic practice is only made by drill().
  }

  /** Ten questions on one topic of the student's exam. */
  function drill(userId, exam, topic) {
    const on = topicsOf(exam).find((x) => x.topic === topic), w = (exam.weightage || []).find((x) => x.topic === topic), sec = on && exam.sections.find((s) => s.id === on.section), limit = DRILLS[hasPass(userId, exam.id) ? 'pass' : 'free'];
    if (!sec) throw new Oops(404, 'This topic is not in the exam.');
    const like = `drill-%-${exam.id}`, open = db.get('SELECT p.mock_id FROM papers p LEFT JOIN attempts a ON a.user_id = p.user_id AND a.mock_id = p.mock_id AND a.submitted IS NOT NULL WHERE p.user_id = ? AND p.mock_id LIKE ? AND a.id IS NULL AND p.body LIKE ?', userId, like, `%"title":${JSON.stringify(`Practice: ${topic}`)}%`);
    if (open) return open.mock_id;
    const today = db.get("SELECT COUNT(*) n FROM papers WHERE user_id = ? AND mock_id LIKE 'drill-%' AND created >= ?", userId, dailyTimes(dailyId(istDay(Date.now()), 'x')).opens - 5 * 3600000).n;
    if (today >= limit) throw new Oops(429, limit > 1 ? `You have had today's ${limit} topic tests. New ones open tomorrow.` : 'You have had today\'s free topic test. The next one opens tomorrow. With a pass you get 5 a day.');
    const id = `drill-${db.get("SELECT COUNT(*) n FROM papers WHERE user_id = ? AND mock_id LIKE 'drill-%'", userId).n + 1}-${exam.id}`, src = source(exam.id);
    const set = buildSet({ ...exam, section_mode: 'free', sections: [sec], weightage: w ? [w] : [] }, crypto.randomUUID(), { bank: src.bank, patterns: src.patterns.filter((p) => p.section === sec.id && (!w || p.area === topic)), uses: uses(), avoid: hadBy(userId), size: DRILL_SIZE, id, title: `Practice: ${topic}`, home: false });
    if (allQuestions(set).length < 5) throw new Oops(409, 'We have no more new questions on this topic for you yet.');
    keep(userId, set);
    return id;
  }
  const keep = (userId, set) => db.tx(() => { if (db.run('INSERT OR IGNORE INTO papers VALUES (?,?,?,?)', userId, set.id, JSON.stringify(set), Date.now()).changes) count(set, 1); });

  const dayOfPlan = (j) => (j.started ? istDay(Date.now()) - istDay(j.started) + 1 : 0);
  /** Runs after every marked paper: notes the mistakes, and the results of day 1 and day 30. */
  function after(userId, mock, marks, line) {
    const s = special(mock.id), now = Date.now(), by = new Map(allQuestions(mock).map((q) => [q.id, q]));
    for (const x of marks.questions) if (x.status === 'wrong') { const q = by.get(x.id); db.run('INSERT OR IGNORE INTO reviews (user_id, exam_id, mock_id, question_id, topic, due) VALUES (?,?,?,?,?,?)', userId, mock.exam_id, mock.id, x.id, q.area || q.topic || null, nextReturn(0, now)); }
    if (s?.kind !== 'check' || marks.right + marks.wrong < marks.questions.length * 0.4) return;
    if (s.no === '1') db.run('UPDATE journeys SET started = ?, base_pct = ? WHERE user_id = ? AND exam_id = ? AND started IS NULL', now, line.pct, userId, s.exam_id);
    else if (line.counts) db.run('UPDATE journeys SET finished = ?, final_pct = ? WHERE user_id = ? AND exam_id = ? AND finished IS NULL', now, line.pct, userId, s.exam_id);
  }

  /** A question of the same type with new numbers. A written fact has no new version, so the same fact comes back with its options moved. */
  function again(row, paperOf) {
    const mock = paperOf(row.mock_id), q = mock && allQuestions(mock).find((x) => x.id === row.question_id);
    if (!q) return null;
    const sec = mock.sections[q.sectionIndex], group = (sec.groups || []).find((g) => g.id === q.group_id) || null, n = q.options?.length || 4, exam = content.exam(row.exam_id);
    const seen = new Set([keyFor(q, group), ...JSON.parse(row.seen)]), place = group ? sec.questions.filter((x) => x.group_id === group.id).findIndex((x) => x.id === q.id) : 0, r = rng(crypto.randomUUID());
    const own = q.bank && content.bank(row.exam_id).find((b) => b.id === q.bank), past = q.pat && content.patterns(row.exam_id).find((p) => p.id === q.pat);
    const fresh = own && !own.once ? () => makeOwn(own, r, n) : past ? () => fromPattern(past, r, n, exam?.name) : null;
    for (let t = 0; fresh && t < 12; t++) {
      const made = fresh(), one = made?.questions[place];
      if (one && !seen.has(keyFor(one, made.group)) && (one.type !== 'mcq' || one.options.length === n)) return { fresh: true, group: made.group, question: { ...one, topic: one.topic || q.topic } };
    }
    const order = q.type === 'mcq' && !q.options.some((o) => /\b(above|below)\b/i.test(o.en || '')) ? r.shuffle(q.options.map((_, i) => i)) : null;
    const { sectionId, sectionIndex, ...rest } = q;
    return { fresh: false, group, question: order ? { ...rest, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) } : rest };
  }

  const face = (row, c) => ({ id: row.id, exam_id: row.exam_id, topic: row.topic, stage: row.stage, fresh: c.fresh, group: c.group && { title: c.group.title, text: c.group.text, table: c.group.table, svg: c.group.svg },
    question: { id: `review-${row.id}`, type: c.question.type, text: c.question.text, options: c.question.options || [], svg: c.question.svg ?? null, topic: c.question.topic } });
  const reviewCount = (userId) => ({ due: db.get('SELECT COUNT(*) n FROM reviews WHERE user_id = ? AND won IS NULL AND due <= ?', userId, Date.now()).n, waiting: db.get('SELECT COUNT(*) n FROM reviews WHERE user_id = ? AND won IS NULL AND due > ?', userId, Date.now()).n,
    won: db.get('SELECT COUNT(*) n FROM reviews WHERE user_id = ? AND won IS NOT NULL', userId).n, next: db.get('SELECT MIN(due) t FROM reviews WHERE user_id = ? AND won IS NULL AND due > ?', userId, Date.now()).t });
  function reviews(userId, paperOf) {
    const items = [];
    for (const row of db.all('SELECT * FROM reviews WHERE user_id = ? AND won IS NULL AND due <= ? ORDER BY stage DESC, due, id LIMIT ?', userId, Date.now(), REVIEW_PAGE)) {
      let c = row.current && JSON.parse(row.current);
      if (!c) {
        c = again(row, paperOf);
        if (!c) { db.run('DELETE FROM reviews WHERE id = ?', row.id); continue; }
        db.run('UPDATE reviews SET current = ?, seen = ? WHERE id = ?', JSON.stringify(c), JSON.stringify([...JSON.parse(row.seen), keyFor(c.question, c.group)]), row.id);
      }
      items.push(face(row, c));
    }
    return { items, ...reviewCount(userId) };
  }
  function answerReview(userId, id, given) {
    const row = db.get('SELECT * FROM reviews WHERE id = ? AND user_id = ? AND won IS NULL', id, userId);
    if (!row?.current || row.due > Date.now()) throw new Oops(409, 'This question is not waiting any more.');
    const q = JSON.parse(row.current).question, right = given !== null && given !== undefined && given !== '' && isCorrect(q, given), stage = right ? row.stage + 1 : 0, won = stage >= RETURNS.length;
    const due = won ? row.due : nextReturn(stage);
    db.run('UPDATE reviews SET stage = ?, due = ?, won = ?, current = NULL WHERE id = ?', stage, due, won ? Date.now() : null, row.id);
    return { right, closed: won, days: won ? null : RETURNS[stage], solution: { answer: q.answer, explanation: q.explanation, tip: q.tip ?? null, topic: q.topic, past_year: null, reference: q.reference ?? null }, ...reviewCount(userId) };
  }

  const boards = new Map();
  /** Marks first, then the shorter time. Equal on both share a rank. */
  function board(id) {
    const old = boards.get(id);
    if (old && old.until > Date.now()) return old.list;
    let rank = 0;
    const list = db.all('SELECT a.user_id, a.score, a.max, a.submitted - a.started took, u.name, p.hide FROM attempts a JOIN users u ON u.id = a.user_id LEFT JOIN profiles p ON p.user_id = u.id WHERE a.mock_id = ? AND a.ranked = 1 ORDER BY a.score DESC, took', id)
      .map((x, i, all) => { rank = i && all[i - 1].score === x.score && all[i - 1].took === x.took ? rank : i + 1; const [first, ...rest] = x.name.split(/\s+/); return { user: x.user_id, score: x.score, max: x.max, took: Math.round(x.took / 1000), rank, name: x.hide ? 'Hidden' : rest.length ? `${first} ${rest.at(-1)[0].toUpperCase()}.` : first }; });
    if (boards.size > 200) boards.clear();
    boards.set(id, { list, until: Date.now() + 30000 });
    return list;
  }
  const boardFor = (id, userId) => { const list = board(id), mine = list.find((x) => x.user === userId); return { count: list.length, top: list.slice(0, 10).map(({ user, ...x }) => ({ ...x, me: user === userId })), mine: mine ? { rank: mine.rank, score: mine.score, max: mine.max, took: mine.took } : null }; };
  /** Mornings in a row with a live 5 AM test. */
  const mornings = (userId) => streak(db.all("SELECT started submitted FROM attempts WHERE user_id = ? AND mock_id LIKE 'daily-%' AND ranked = 1", userId));

  function dailyState(userId, exam) {
    const now = Date.now(), day = istDay(now), id = dailyId(day, exam.id), t = dailyTimes(id), mine = db.get('SELECT id, submitted, ranked, score, max FROM attempts WHERE user_id = ? AND mock_id = ? ORDER BY first DESC, started LIMIT 1', userId, id);
    // Written a little early, so that nobody waits at five.
    if (now > t.opens - 3600000) daily(id, true);
    const last = db.get('SELECT mock_id FROM attempts WHERE ranked = 1 AND mock_id LIKE ? AND mock_id < ? ORDER BY mock_id DESC LIMIT 1', `daily-________-${exam.id}`, id)?.mock_id;
    return { id, exam_id: exam.id, questions: dailySize(exam), ...t, now, state: now < t.opens ? 'before' : now < t.closes ? 'live' : 'after', open: now >= t.opens, ranked: now >= t.ranks, mine: mine && { id: mine.id, submitted: !!mine.submitted, live: !!mine.ranked, ...(now >= t.ranks && { score: mine.score, max: mine.max }) },
      board: now >= t.ranks ? boardFor(id, userId) : null, last: last ? { title: special(last).title, ...boardFor(last, userId) } : null, mornings: mornings(userId) };
  }

  const targetOf = (userId) => { const t = db.get('SELECT exam_id, category, marks FROM targets WHERE user_id = ?', userId); return t && content.exam(t.exam_id) ? { ...t } : null; };
  function setTarget(userId, body) {
    const exam = content.exam(String(body?.exam ?? '')), max = exam && exam.sections.reduce((a, s) => a + s.questions * s.marks_per_q, 0);
    if (!exam) throw new Oops(400, 'Choose your exam.');
    const own = body.marks === null || body.marks === undefined || body.marks === '' ? null : Number(body.marks);
    if (own !== null && !(own > 0 && own <= max)) throw new Oops(400, `The cutoff must be between 1 and ${Math.round(max)} marks.`);
    const category = Object.keys(exam.cutoff?.cutoffs || {}).includes(body.category) ? body.category : null;
    db.run('INSERT INTO targets VALUES (?,?,?,?) ON CONFLICT (user_id) DO UPDATE SET exam_id = excluded.exam_id, category = excluded.category, marks = excluded.marks', userId, exam.id, category, own);
  }

  function journey(userId, examId) {
    const j = db.get('SELECT * FROM journeys WHERE user_id = ? AND exam_id = ?', userId, examId);
    if (!j) return null;
    return { day: Math.min(PLAN_DAYS, dayOfPlan(j)), started: j.started, base: j.base_pct, finished: j.finished, final: j.final_pct, first: `check-1-${examId}`, last: `check-${PLAN_DAYS}-${examId}`, open: dayOfPlan(j) >= PLAN_DAYS && !j.finished };
  }
  const startJourney = (userId, examId) => { if (!content.exam(examId)) throw new Oops(404, 'Exam not found.'); db.run('INSERT OR IGNORE INTO journeys (user_id, exam_id, created) VALUES (?,?,?)', userId, examId, Date.now()); return `check-1-${examId}`; };

  function today(userId) {
    const target = targetOf(userId), exam = target && content.exam(target.exam_id), rows = resultsOf(userId);
    return { target, now: Date.now(), streak: streak(rows), reviews: reviewCount(userId), ...(exam && { gap: gapTo(exam, rows, target), daily: dailyState(userId, exam), journey: journey(userId, exam.id),
      drilled: !!db.get("SELECT 1 ok FROM papers WHERE user_id = ? AND mock_id LIKE 'drill-%' AND created >= ?", userId, dailyTimes(dailyId(istDay(Date.now()), 'x')).opens - 5 * 3600000) }) };
  }

  let proof = { until: 0 };
  function proofPage() {
    if (proof.until < Date.now()) proof = { until: Date.now() + 600000, data: proofOf(db.all('SELECT base_pct, final_pct FROM journeys WHERE finished IS NOT NULL AND base_pct IS NOT NULL'), db.get('SELECT COUNT(*) n FROM journeys WHERE started < ?', Date.now() - PLAN_DAYS * DAY).n) };
    return proof.data;
  }

  return { daily, personal, drill, after, reviews, answerReview, dailyState, targetOf, setTarget, startJourney, today, proofPage, hadBy, uses, keep, boardFor };
}
