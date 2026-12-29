// Writes docs/plan/<exam>.json: what the daily plan on the GitHub page runs on, with no server.
// Each pack holds 30 mornings of the 5 AM test, the tests of day 1 and day 30, topic practice, and new versions of each question type for mistakes that come back.
// Everything here can be read by anyone. It uses only the public part of the bank, and no question from a paid mock.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../server/config.js';
import { contentStore } from '../server/content.js';
import { examsOf, isPublic, loadBank, makeOwn } from '../server/questions/bank.js';
import { asked, buildSet, keyFor } from '../server/questions/index.js';
import { make as fromPattern } from '../server/questions/kit.js';
import { rng } from '../server/questions/util.js';
import { allQuestions } from '../shared/engine.js';
import { checkSize, dailySize, DRILL_SIZE, FIVE } from '../shared/coach.js';

const MORNINGS = 30, DRILLS = 2, VERSIONS = 3, AT_ONCE = 4;
const out = path.join(config.root, 'docs/plan'), only = process.argv[2];
const tags = JSON.parse(fs.readFileSync(path.join(config.root, 'node_modules/.cache/free-tags.json'), 'utf8'));
const store = contentStore(process.env.CONTENT_DIR ? config.contentDir : path.join(config.root, 'fixtures'));

function pack(exam) {
  const patterns = store.patterns(exam.id), bank = loadBank(config.contentDir).items.filter((b) => isPublic(b) && examsOf(b).includes(exam.id));
  const taken = store.mocks().filter((m) => !m.free).flatMap(asked), free = JSON.parse(fs.readFileSync(path.join(config.root, 'docs/content.json'), 'utf8')).mocks.filter((m) => m.exam_id === exam.id);
  const open = { ...exam, section_mode: 'free' }, had = free.flatMap(asked), n = exam.options_per_question || 4, repeats = { mornings: 0 };
  /** Avoids everything so far. If the public questions run short, it only avoids the latest papers, and always the paid ones. */
  const write = (e, name, opts, recent = []) => {
    for (const avoid of [had, recent, []]) {
      const set = buildSet(e, `plan-${exam.id}-${name}`, { patterns, bank, avoid: [...taken, ...avoid], id: name, title: name, ...opts });
      if (allQuestions(set).length < opts.size) continue;
      if (avoid !== had) repeats[name.split('-')[0]] = (repeats[name.split('-')[0]] || 0) + 1;
      had.push(...asked(set));
      return set;
    }
    return null;
  };
  const all = exam.sections.reduce((a, s) => a + s.questions, 0), size = checkSize(exam), checks = {}, daily = [], drills = {};
  for (const no of [1, 30]) { const set = write(open, `check-${no}`, { size }, checks[1] ? asked(checks[1]) : []); if (!set) throw new Error(`${exam.id}: no test for day ${no}`); checks[no] = { ...set, duration_min: Math.round((exam.duration_min * size) / all) }; }
  for (let i = 0; i < MORNINGS; i++) { const set = write(open, `morning-${i + 1}`, { size: dailySize(exam), cap: 1 }, daily.slice(-5).flatMap(asked)); if (!set) throw new Error(`${exam.id}: no paper for morning ${i + 1}`); daily.push({ ...set, duration_min: FIVE.minutes }); }
  for (const w of exam.weightage || []) {
    const sec = exam.sections.find((s) => s.id === w.section), mine = patterns.filter((p) => p.section === sec.id && p.area === w.topic), sets = [];
    for (let i = 0; i < DRILLS; i++) {
      const set = buildSet({ ...open, sections: [sec], weightage: [w] }, `plan-${exam.id}-${w.topic}-${i}`, { patterns: mine, bank, avoid: [...taken, ...had], size: DRILL_SIZE, id: `drill-${sec.id}-${(exam.weightage || []).indexOf(w)}-${i + 1}`, title: `Practice: ${w.topic}`, home: false });
      if (allQuestions(set).length < 5) break;
      had.push(...asked(set)); sets.push(set);
    }
    if (sets.length) drills[w.topic] = sets;
  }

  // New versions of every type used above. A written fact has none, so the page brings the same fact back with its options moved.
  const types = new Map(), kinds = {}, more = [], r = rng(`more-${exam.id}`);
  const sets = [...Object.values(checks), ...daily, ...Object.values(drills).flat(), ...free];
  const seen = new Set([...taken, ...sets.flatMap(asked)]);
  for (const q of sets.flatMap(allQuestions)) {
    const tag = q.bank || q.pat || tags[q.id];
    if (!tag) continue;
    if (!types.has(tag)) {
      const own = bank.find((b) => b.id === tag), past = !own && patterns.find((p) => p.id === tag), list = [];
      const make = own && !own.once ? () => makeOwn(own, r, n) : past ? () => fromPattern(past, r, n, exam.name) : null;
      for (let t = 0; make && t < 12 && list.length < VERSIONS; t++) {
        const made = make(), one = made && r.pick ? r.pick(made.questions) : made?.questions[0], key = one && keyFor(one, made.group);
        if (!one || seen.has(key) || (one.type === 'mcq' && one.options.length !== n)) continue;
        seen.add(key); list.push({ group: made.group, question: one });
      }
      types.set(tag, list.length ? more.push(list) - 1 : null);
    }
    if (types.get(tag) !== null) kinds[q.id] = types.get(tag);
  }
  const clean = (q) => { delete q.bank; delete q.pat; };
  sets.flatMap((s) => s.sections.flatMap((x) => x.questions)).forEach(clean); more.flat().forEach((x) => clean(x.question));
  const secret = new Set(taken), leaks = [...sets.flatMap(asked), ...more.flat().map((x) => keyFor(x.question, x.group))].filter((k) => secret.has(k)).length;
  if (leaks) throw new Error(`${exam.id}: the page is public, and this pack holds ${leaks} paid questions.`);
  const text = JSON.stringify({ exam_id: exam.id, checks, daily, drills, kinds, more });
  fs.writeFileSync(path.join(out, `${exam.id}.json`), text);
  console.log(`${exam.id}: ${sets.reduce((a, s) => a + allQuestions(s).length, 0)} questions, ${Object.keys(drills).length} topics, ${more.length} types with new versions, ${Math.round(text.length / 1024)} KB, papers with a repeat ${JSON.stringify(repeats)}`);
}

fs.mkdirSync(out, { recursive: true });
if (only) pack(store.exam(only));
else {
  // A few exams at a time, each in its own process.
  const queue = store.exams().map((e) => e.id); let bad = 0;
  const next = () => new Promise((ok) => { const id = queue.shift(); if (!id) return ok(); spawn(process.execPath, ['--disable-warning=ExperimentalWarning', import.meta.filename, id], { stdio: 'inherit' }).on('exit', (c) => { if (c) bad++; next().then(ok); }); });
  await Promise.all(Array.from({ length: AT_ONCE }, next));
  if (bad) { console.error(`${bad} packs were not written.`); process.exit(1); }
}
