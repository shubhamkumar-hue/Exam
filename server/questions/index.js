// Puts a question set together for one student, in the proportions the exam uses.
// Real past-year questions come first (last 5 years, then last 10). Fresh questions fill the rest.
import { rng } from './util.js';
import { maths, dataSet } from './maths.js';
import { reasoning, seating } from './reasoning.js';
import { facts } from './facts.js';

export const FREE_SIZE = 25, FREE_SETS = 3;
export const freeId = (examId, no) => `free-${no}-${examId}`;
const keyOf = (q, group) => q.text.en + (group || q.options[q.answer].en);
/** What a set already asked, so the student's next set can avoid it. */
export const asked = (set) => set.sections.flatMap((s) => s.questions.filter((q) => !q.group_id).map((q) => keyOf(q)));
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

export const covered = (exam) => exam.sections.filter((s) => !passages[exam.id]?.includes(s.id));

export function buildSet(exam, seed, { bank = [], size = FREE_SIZE, id, title, avoid = [], year = new Date().getFullYear() }) {
  const r = rng(seed), n = exam.options_per_question || 4, secs = covered(exam);
  const perQuestion = exam.duration_min / exam.sections.reduce((a, s) => a + s.questions, 0);
  const counts = split(size, secs.map((s) => s.questions)), used = new Set(avoid);
  const age = (q) => year - q.past_year.year, real = r.shuffle(bank.filter((q) => age(q) <= 10 && q.options.length === n)).sort((a, b) => (age(a) > 5) - (age(b) > 5));

  const built = secs.map((s, si) => {
    const parts = (exam.weightage || []).filter((w) => w.section === s.id).map((w) => ({ label: w.topic, weight: (w.min + w.max) / 2, make: makersFor(w.topic) }))
      .filter((p) => p.make || real.some((q) => q.area === p.label));
    if (!parts.length) parts.push({ label: s.name, weight: 1, make: sections[s.id] || general });
    if (home[exam.id]) parts.push({ label: 'Home state', weight: parts.reduce((a, p) => a + p.weight, 0) * 0.12, make: home[exam.id] });
    const want = split(counts[si], parts.map((p) => p.weight)), groups = [], questions = [];
    const add = (q, group) => {
      const key = keyOf(q, group);
      if (used.has(key)) return false;
      used.add(key); questions.push({ ...q, group_id: group || null, marks: s.marks_per_q, negative: s.negative }); return true;
    };
    parts.forEach((p, pi) => {
      let left = want[pi];
      for (const q of real) { if (left <= Math.floor(want[pi] / 3) && p.make) break; if (left < 1) break; if (q.area === p.label && add(q)) left--; }
      let make = p.make;
      if (typeof make === 'string') {
        if (left >= 2) for (let t = 0; t < 60 && left >= 2; t++) {
          const set = (make === 'data' ? dataSet : seating)(r, n, Math.min(4, left));
          if (!set || set.questions.length < 2) continue;
          const gid = `g${groups.length + 1}-${s.id}`; groups.push({ id: gid, ...set.group });
          for (const q of set.questions) if (add(q, gid)) left--;
        }
        make = make === 'data' ? arithmetic : R('ranking', 'direction');
      }
      // Each kind of question once before any kind repeats.
      let order = [];
      for (let t = 0; left > 0 && make && t < 400; t++) { if (!order.length) order = r.shuffle(make); const q = order.pop()(r, n); if (q && add(q)) left--; }
    });
    return { id: s.id, name: s.name, duration_min: exam.section_mode === 'locked' ? Math.max(2, Math.round(questions.length * (s.duration_min ? s.duration_min / s.questions : perQuestion))) : null, groups, questions: questions.map(({ area, ...q }, i) => ({ ...q, id: `${id}-${s.id}-${i + 1}`, reference: q.reference ?? null, svg: q.svg ?? null, tip: q.tip ?? null })) };
  }).filter((s) => s.questions.length);

  const total = built.reduce((a, s) => a + s.questions.length, 0);
  return { schema_version: 1, id, exam_id: exam.id, title, languages: exam.languages, free: true, personal: true, leaves_out: exam.sections.filter((s) => !secs.includes(s)).map((s) => s.name).join(', ') || null, section_mode: exam.section_mode,
    duration_min: exam.section_mode === 'locked' ? built.reduce((a, s) => a + s.duration_min, 0) : Math.max(5, Math.round(total * perQuestion)), sections: built };
}
