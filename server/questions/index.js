// Puts a question set together for one student, in the proportions the exam uses.
// The mix: 20% of the question types from the latest paper, 10% from the one before, 10% from older ones, the rest our own.
// Past types come from pattern files and always carry new numbers or facts. No past question is copied.
import crypto from 'node:crypto';
import { rng } from './util.js';
import { maths, dataSet } from './maths.js';
import { reasoning, seating } from './reasoning.js';
import { facts } from './facts.js';
import { byAge, make as fromPattern, RECIPE } from './kit.js';
import { kindsFor, makeOwn } from './bank.js';

export const FREE_SIZE = 25, FREE_SETS = 3;
export const freeId = (examId, no) => `free-${no}-${examId}`;
/** The words, numbers and signs of a text in a fixed order, so the same question with its lines or list shuffled still counts as the same. */
const same = (text) => (String(text).toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?|[^\sa-z\d.,;:'"?!()|-]/g) || []).sort().join(' ');
const keyOf = (q, group = '') => group + same(`${q.text.en} ${q.options?.[q.answer]?.en ?? q.answer}`) + (q.svg || '');
const groupKey = (g) => `set:${same(`${g.text?.en || ''} ${JSON.stringify(g.table || '')}`)}${g.svg || ''}`;
/** What a set already asked, so the student's next set can avoid it. */
export const asked = (set) => set.sections.flatMap((s) => [...s.questions.filter((q) => !q.group_id).map((q) => keyOf(q)), ...s.groups.map(groupKey)]);
/** The same, for one question or the passage it hangs on. */
export const keyFor = (q, group) => (group ? groupKey(group) : keyOf(q));
/** One question goes to this many students before any other choice is used up. */
export const SHARED_BY = 10;
const mark = (key) => `q:${crypto.createHash('sha1').update(key).digest('base64url').slice(0, 14)}`;
/** What to count when a set is given out: each question or passage in it, and the bank items they came from. */
export const tally = (set) => [...new Set([...asked(set).map(mark), ...set.sections.flatMap((s) => s.questions.map((q) => q.bank)).filter(Boolean)])];
/** How many questions follow the types of each past year, newest first, and how many are our own. */
export function mixOf(mock) {
  const n = {}, all = mock.sections.flatMap((s) => s.questions);
  for (const q of all) if (q.past_year) n[q.past_year.year] = (n[q.past_year.year] || 0) + 1;
  const years = Object.entries(n).map(([year, count]) => ({ year: Number(year), count })).sort((a, b) => b.year - a.year);
  return { years, own: all.length - years.reduce((a, y) => a + y.count, 0) };
}
const M = (...k) => k.map((x) => maths[x]), R = (...k) => k.map((x) => reasoning[x]), F = (...k) => k.map((x) => facts[x]);

const arithmetic = M('percentage', 'profit', 'interest', 'ratio', 'average', 'ages', 'work', 'pipes', 'speed', 'trains', 'boats', 'mixture', 'partnership');
const school = [...arithmetic, ...M('number', 'hcf', 'simplify', 'mensuration', 'geometry', 'trigonometry', 'algebra')];
const reason = R('coding', 'letters', 'analogy', 'oddOne', 'direction', 'ranking', 'operations', 'syllogism', 'blood', 'calendar', 'clock');
const science = F('units', 'formulas', 'symbols', 'vitamins', 'body', 'instruments', 'discoveries');
const english = F('synonyms', 'antonyms', 'idioms', 'oneWord', 'prepositions', 'spelling', 'errors', 'voice');
const history = F('founders', 'years', 'books'), geography = F('capitals', 'dams', 'parks');
const general = [...history, ...geography, ...F('articles', 'headquarters', 'dances', 'economy')];
const home = { 'bpsc-pre': F('bihar'), 'jpsc-pre-gs1': F('jharkhand'), 'uppsc-pre-gs1': F('up') };

/** Weightage topic, as named in exams.json, to the questions we can write for it. First match wins. */
const topics = [
  [/^data interpretation|^data sets/i, 'data'], [/puzzles? and seating|^seating|sets of 4/i, 'seating'],
  [/simplification|approximation/i, M('simplify')], [/number series$/i, M('series')], [/^quadratic/i, M('quadratic')],
  [/number \/ letter series|alphabet|^series/i, [...M('series'), ...R('letters')]],
  [/percentage, ratio/i, M('percentage', 'ratio', 'average', 'interest')], [/^percentage/i, M('percentage')], [/^ratio/i, M('ratio')], [/^profit/i, M('profit')],
  [/interest/i, M('interest')], [/time and work/i, M('work', 'pipes')], [/speed/i, M('speed', 'trains', 'boats')], [/^mixture/i, M('mixture')],
  [/arithmetic/i, arithmetic], [/geometry and mensuration|mensuration and geometry/i, M('geometry', 'mensuration')], [/^geometry/i, M('geometry')], [/^mensuration/i, M('mensuration')],
  [/^trigonometry/i, M('trigonometry')], [/^algebra/i, M('algebra')], [/modern maths/i, M('counting', 'probability', 'number')], [/number system/i, M('number', 'hcf')],
  [/coding/i, R('coding')], [/analogy \/ classification/i, R('analogy', 'oddOne')], [/^analogy/i, R('analogy')], [/^classification/i, R('oddOne')], [/syllogism/i, R('syllogism')],
  [/inequality/i, R('inequality')], [/direction/i, R('direction')], [/blood/i, R('blood')], [/mathematical operations/i, R('operations')], [/seating, ranking/i, R('ranking', 'direction')], [/^miscellaneous$/i, R('ranking', 'clock', 'calendar')], [/mental ability/i, [...reason, ...arithmetic]],
  [/cloze test|phrase|swap|usage/i, F('prepositions', 'synonyms', 'oneWord', 'antonyms')], [/sentence improvement/i, F('voice', 'errors')], [/error/i, F('errors', 'errors', 'voice', 'spelling')], [/fill/i, F('prepositions')], [/synonyms/i, F('synonyms', 'antonyms')], [/voice/i, F('voice')], [/^spelling/i, F('spelling')], [/^idioms/i, F('idioms')], [/one word/i, F('oneWord')], [/^english/i, english],
  [/jharkhand/i, F('jharkhand')], [/national movement|^history/i, history], [/^geography/i, geography], [/polity and economy/i, F('articles', 'economy')], [/^polity/i, F('articles')], [/^economy/i, F('economy')], [/environment/i, F('parks')], [/science/i, science], [/static gk/i, F('headquarters', 'dances', 'books')],
];
/** For exams with no published weightage: what each section covers. */
const sections = { math: school, qa: school, num: school, quant: 'data', rea: reason, logic: R('syllogism'), sci: science, eng: english, lang: english, ga: general, gk: [...general, ...F('ranks')], gs: [...general, ...science], legal: F('articles') };
/** Passage sections. We do not write passages by rule, so a free set leaves them out and says so. */
const passages = { cat: ['varc'], 'clat-ug': ['eng'] };

const makersFor = (label) => topics.find(([re]) => re.test(label))?.[1];

/** Splits `total` in proportion to the weights, in whole numbers. */
function split(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1, raw = weights.map((w) => (w / sum) * total), out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  for (const i of raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0]).map((x) => x[1])) if (left-- > 0) out[i]++;
  return out;
}

/** Sections a set can hold: passage sections only where we have written passages. */
export const covered = (exam, patterns = [], bank = []) => exam.sections.filter((s) => !passages[exam.id]?.includes(s.id) || patterns.some((p) => p.section === s.id) || bank.some((b) => kindsFor(exam, s, 'Reading').includes(b.kind)));
/** How hard our own questions are, over a whole paper. */
const LEVELS = { easy: 0.25, medium: 0.5, hard: 0.25 };

export function buildSet(exam, seed, { patterns = [], bank = [], uses = new Map(), size = FREE_SIZE, id, title, avoid = [], free = true, cap = SHARED_BY, home: state = true }) {
  const r = rng(seed), n = exam.options_per_question || 4, secs = covered(exam, patterns, bank), used = new Set(avoid);
  const perQuestion = exam.duration_min / exam.sections.reduce((a, s) => a + s.questions, 0);
  const counts = split(size, secs.map((s) => s.questions));
  // The exam's own balance of easy, medium and hard, as its past types show it.
  const hard = (level) => patterns.length && patterns.filter((p) => (p.level || 'medium') === level).length / patterns.length;

  const plan = secs.map((s, si) => {
    const mine = patterns.filter((p) => p.section === s.id), writes = !passages[exam.id]?.includes(s.id);
    const parts = (exam.weightage || []).filter((w) => w.section === s.id).map((w) => ({ label: w.topic, weight: (w.min + w.max) / 2, make: writes ? makersFor(w.topic) : null }))
      .filter((p) => p.make || mine.some((x) => x.area === p.label) || bank.some((b) => kindsFor(exam, s, p.label).includes(b.kind)));
    if (!parts.length) parts.push({ label: null, weight: 1, make: writes ? sections[s.id] || general : null });
    // A weightage that only says "passages" still leaves us our own kinds of question for the section.
    if (writes && sections[s.id] && !parts.some((p) => p.make)) for (const p of parts) p.make = sections[s.id];
    // A full mock takes a smaller share, so that the home state lasts through every mock of the exam.
    if (state && (home[exam.id] || (exam.id === 'wbcs-pre' && bank.length))) parts.push({ label: 'Home state', weight: parts.reduce((a, p) => a + p.weight, 0) * (free ? 0.12 : 0.08), make: home[exam.id] });
    split(counts[si], parts.map((p) => p.weight)).forEach((left, i) => { parts[i].left = left; });
    return { s, mine, parts, groups: [], got: [], left: () => parts.reduce((a, p) => a + p.left, 0) };
  });

  /** Runs a rule a few times and keeps the version fewest students have had. */
  const count = (made) => (made.group ? uses.get(mark(groupKey(made.group))) : Math.max(0, ...made.questions.map((q) => uses.get(mark(keyOf(q))) || 0))) || 0;
  const seen = (made) => (made.group ? used.has(groupKey(made.group)) : made.questions.every((q) => used.has(keyOf(q))));
  const freshest = (make) => {
    let best = null, low = Infinity;
    for (let t = 0; t < 8 && low > 0; t++) { const made = make(); if (!made || seen(made)) continue; const x = count(made); if (x < low) { low = x; best = made; } }
    return best && { ...best, had: low };
  };
  /** Adds one question, or a group of them, to a part of a section. */
  const add = (sec, part, list, group) => {
    let gid = null;
    if (group) { if (used.has(groupKey(group))) return 0; used.add(groupKey(group)); gid = `g${sec.groups.length + 1}-${sec.s.id}`; sec.groups.push({ ...group, id: gid }); }
    let added = 0;
    for (const q of list) {
      const key = keyOf(q, gid || '');
      if (used.has(key)) continue;
      used.add(key); sec.got.push({ part: sec.parts.indexOf(part), q: { ...q, area: q.area ?? part.label, group_id: gid, marks: sec.s.marks_per_q, negative: q.type === 'numeric' ? 0 : sec.s.negative } }); added++;
    }
    part.left -= added;
    return added;
  };
  /** Uses one pattern if its section has room, first in its own topic, then (loose) in the topic with most room. */
  const usePattern = (p, most, loose, open = true) => {
    const sec = plan.find((x) => x.s.id === p.section);
    if (!sec) return 0;
    const part = sec.parts.find((x) => (x.label === null || x.label === p.area) && x.left > 0) || (loose && [...sec.parts].sort((a, b) => b.left - a.left).find((x) => x.left > 0));
    if (!part) return 0;
    const made = freshest(() => fromPattern(p, r, n, exam.name));
    if (made && !open && made.had >= cap) return 0;
    const room = Math.min(most, loose || made?.group ? sec.left() : part.left);
    if (!made || (made.group && room < Math.min(2, made.questions.length))) return 0;
    const got = add(sec, part, made.questions.slice(0, room), made.group);
    // A passage can be longer than its topic's share. Take the rest from the topics with most room.
    while (part.left < 0) { part.left++; [...sec.parts].sort((a, b) => b.left - a.left)[0].left--; }
    return got;
  };

  const ages = byAge(patterns);
  // Topics we cannot write ourselves, such as current affairs, get their past types first.
  const needy = (p) => plan.some((x) => x.s.id === p.section && x.parts.some((y) => y.label === p.area && !y.make));
  const share40 = Math.round(size * Object.values(RECIPE).reduce((a, b) => a + b, 0));
  let spent = 0;
  for (const [age, share] of Object.entries(RECIPE)) {
    let left = Math.min(Math.round(size * share), share40 - spent);
    spent += left;
    for (const [loose, open] of [[false], [false], [true], [true], [false, true], [true, true]]) for (const p of r.shuffle(ages[age]).sort((a, b) => needy(b) - needy(a))) { if (left < 1) break; left -= usePattern(p, left, loose, !!open); }
  }

  // Our own bank next: the kind this topic has least of, at the level the paper still needs, and the written question fewest students have had.
  const did = new Set(), have = { easy: 0, medium: 0, hard: 0 };
  const draw = (sec, part, kinds) => {
    const n4 = {}, items = r.shuffle(bank.filter((b) => kinds.includes(b.kind)));
    for (let t = 0; part.left > 0 && t < 400; t++) {
      const total = have.easy + have.medium + have.hard + 1, score = (b) => (n4[b.kind] || 0) * 10 + Math.max(0, have[b.level] / total - LEVELS[b.level]) * 40 + (b.once ? (uses.get(b.id) || 0) * 3 + ((uses.get(b.id) || 0) >= cap ? 300 : 0) : (uses.get(b.id) || 0) * 0.2);
      let best = null, low = Infinity;
      for (const b of items) if (!did.has(b.id)) { const x = score(b); if (x < low) { low = x; best = b; } }
      if (!best) break;
      did.add(best.id);
      const made = best.once ? makeOwn(best, r, n) : freshest(() => makeOwn(best, r, n));
      if (!made || (made.group && part.left < Math.min(3, made.questions.length)) || made.questions.some((q) => q.type === 'mcq' && q.options.length !== n)) continue;
      const got = add(sec, part, made.questions.slice(0, part.left), made.group);
      if (got) { n4[best.kind] = (n4[best.kind] || 0) + got; have[best.level] += got; }
    }
  };
  if (bank.length) for (const sec of plan) for (const part of sec.parts) draw(sec, part, kindsFor(exam, sec.s, part.label));

  for (const sec of plan) {
    const levels = { easy: 0, medium: 0, hard: 0 };
    const write = (part, make, tries) => {
      // Each kind of question once before any kind repeats.
      let order = [];
      for (let t = 0; part.left > 0 && make?.length && t < tries; t++) {
        if (!order.length) order = r.shuffle(make);
        const q = order.pop()(r, n);
        if (!q || (t % 4 !== 3 && patterns.length && levels[q.difficulty] > hard(q.difficulty) * sec.s.questions * (size / 100))) continue;
        if (add(sec, part, [q])) levels[q.difficulty]++;
      }
    };
    for (const part of sec.parts) {
      let make = part.make;
      if (typeof make === 'string') {
        for (let t = 0; t < 60 && part.left >= 2; t++) {
          const set = (make === 'data' ? dataSet : seating)(r, n, Math.min(4, part.left));
          if (set?.questions.length >= 2) add(sec, part, set.questions, set.group);
        }
        make = make === 'data' ? arithmetic : R('ranking', 'direction');
      }
      write(part, make, 400);
    }
    // Topics we have no rule for: more past types from this section, then the section's other topics.
    for (const area of [true, false]) for (let t = 0; t < 3; t++) for (const p of r.shuffle(sec.mine)) { const part = sec.parts.find((x) => x.left > 0 && (!area || x.label === p.area)); if (part) usePattern(p, part.left, !area); }
    const rest = sec.parts.map((p) => p.make).filter(Array.isArray).flat();
    for (const part of sec.parts) write(part, rest, 400);
    sec.write = write; sec.rest = rest;
  }
  // A section that ran out of unseen passages hands its places to a section we can write for.
  let owed = plan.reduce((a, x) => a + x.left(), 0);
  for (const sec of r.shuffle(plan.filter((x) => x.rest.length))) { if (owed < 1) break; const part = sec.parts[0], had = part.left; part.left = owed; sec.write(part, sec.rest, 400); owed = part.left; part.left = had; }

  const built = plan.filter((x) => x.got.length).map(({ s, groups, got }) => {
    const questions = got.sort((a, b) => a.part - b.part).map((x) => x.q);
    return { id: s.id, name: s.name, duration_min: !free ? (exam.section_mode === 'locked' ? s.duration_min ?? null : null) : exam.section_mode === 'locked' ? Math.max(2, Math.round(questions.length * (s.duration_min ? s.duration_min / s.questions : perQuestion))) : null, groups: groups.filter((g) => questions.some((q) => q.group_id === g.id)), questions: questions.map((q, i) => ({ ...q, id: `${id}-${s.id}-${i + 1}`, reference: q.reference ?? null, svg: q.svg ?? null, tip: q.tip ?? null })) };
  });
  const total = built.reduce((a, s) => a + s.questions.length, 0);
  return { schema_version: 1, id, exam_id: exam.id, title, languages: exam.languages, free, personal: true, leaves_out: exam.sections.filter((s) => !secs.includes(s)).map((s) => s.name).join(', ') || null, section_mode: exam.section_mode,
    duration_min: !free ? exam.duration_min : exam.section_mode === 'locked' ? built.reduce((a, s) => a + s.duration_min, 0) : Math.max(5, Math.round(total * perQuestion)), sections: built };
}

/** A full mock: as many questions as the exam, with the exam's clock. Written for one student. */
export const fullId = (examId, no) => `${examId}-${String(no).padStart(2, '0')}`;
export function buildFull(exam, seed, opts) {
  const size = exam.sections.reduce((a, s) => a + s.questions, 0), m = buildSet(exam, seed, { ...opts, size, free: false });
  const short = exam.sections.filter((s) => m.sections.find((x) => x.id === s.id)?.questions.length !== s.questions);
  if (short.length) throw new Error(`${exam.id}: not enough new questions for ${short.map((s) => s.id)}`);
  return m;
}
