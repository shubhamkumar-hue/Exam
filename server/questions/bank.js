// Our own question bank: CONTENT_DIR/own/*.mjs. Each file gives a list of items; an item makes one question, or one set on a passage or table.
// A fixed item (`k.fixed`) is one written question. Any other item is a rule that gives new numbers each time.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { kit } from './kit.js';
import { mcq, rng } from './util.js';

const loadModule = createRequire(import.meta.url);
/** Exams that share a level and style of question. */
export const BANDS = {
  bank: ['sbi-clerk-pre', 'ibps-clerk-pre', 'ibps-po-pre', 'sbi-po-pre'], clerk: ['sbi-clerk-pre', 'ibps-clerk-pre'], po: ['ibps-po-pre', 'sbi-po-pre'],
  ssc: ['ssc-cgl-t1', 'ssc-chsl-t1'], gd: ['ssc-gd'], rail: ['rrb-ntpc-cbt1', 'rrb-group-d'], defence: ['army-agniveer-gd', 'navy-agniveer-ssr'],
  psc: ['bpsc-pre', 'uppsc-pre-gs1', 'jpsc-pre-gs1', 'wbcs-pre'], cat: ['cat'], clat: ['clat-ug'],
};
export const KINDS = {
  maths: 'percentage profit interest ratio average ages work pipes speed trains boats mixture partnership number hcf simplify mensuration geometry trigonometry algebra quadratic series probability counting data',
  reasoning: 'coding letters analogy oddOne direction ranking operations syllogism inequality blood clock calendar seating nonverbal venn wordorder statement',
  english: 'synonyms antonyms idioms oneWord prepositions spelling errors improve voice narration reading cloze jumble swap phrase',
  general: 'history movement geography polity economy environment culture static current physics chemistry biology computers bihar jharkhand up bengal ranks',
  passages: 'cat-rc cat-summary cat-complete cat-jumble cat-dilr clat-eng clat-gk clat-legal clat-logic clat-quant',
};
export const ENGLISH = new Set([...KINDS.english.split(' '), ...KINDS.passages.split(' ')]);
const kinds = new Set(Object.values(KINDS).join(' ').split(' '));

/** One written question. The options are shuffled; for 4-option exams the last wrong option is left out. */
const fixed = (v) => (r, n) => mcq(r, n, { ...v, wrong: v.wrong.slice(0, Math.max(n - 1, 0)) });
export const bankKit = { ...kit, fixed };
export const examsOf = (item) => [...new Set(item.for.flatMap((b) => BANDS[b] || [b]))];

/** A written question says the same thing every time, though its lines may be shuffled. A rule gives new numbers. */
function isWritten(item) {
  const says = (seed) => { const m = makeOwn(item, rng(seed), 4) || { questions: [] }; return JSON.stringify([m.group?.text?.en, m.group?.table, m.group?.svg, ...m.questions.flatMap((q) => [q.text.en, q.svg, q.options?.[q.answer]?.en ?? q.answer])]).toLowerCase().match(/[a-z]+|\d/g)?.sort().join(' '); };
  const first = says('a');
  return first === says('b') && first === says('c');
}

/** Reads the bank. Files whose name starts with "lib-" only hold shared helpers. */
export function loadBank(dir) {
  const own = path.join(dir, 'own'), items = [], errors = [], ids = new Set();
  if (!fs.existsSync(own)) return { items, errors };
  for (const f of fs.readdirSync(own).filter((x) => x.endsWith('.mjs') && !x.startsWith('lib-')).sort()) {
    let list;
    try { list = loadModule(path.join(own, f)).default(bankKit); } catch (e) { errors.push(`${f}: ${e.message}`); continue; }
    for (const it of list) {
      const wrong = [];
      if (!it.id || ids.has(it.id)) wrong.push('needs an id of its own');
      if (!kinds.has(it.kind)) wrong.push(`unknown kind ${it.kind}`);
      if (!['easy', 'medium', 'hard'].includes(it.level)) wrong.push('level must be easy, medium or hard');
      if (!Array.isArray(it.for) || !it.for.length) wrong.push('needs "for"');
      if (typeof it.make !== 'function') wrong.push('needs make()');
      ids.add(it.id);
      if (wrong.length) errors.push(`${f} ${it.id}: ${wrong.join(', ')}`); else { let once; items.push({ ...it, file: f, get once() { return (once ??= isWritten(it)); } }); }
    }
  }
  return { items, errors };
}

/** Runs an item: { group, questions }, tagged with the item's id so its use can be counted. */
export function makeOwn(item, r, n) {
  let out = null;
  for (let t = 0; !out && t < 25; t++) out = item.make(r, n);
  if (!out) return null;
  const tag = (q) => ({ ...q, difficulty: item.level, past_year: null, bank: item.id });
  return out.questions ? { group: out.group, questions: out.questions.map(tag) } : { group: null, questions: [tag(out)] };
}

const w = (s) => s.split(' ');
const ALL = { maths: w(KINDS.maths).filter((k) => !['quadratic', 'counting', 'probability', 'data'].includes(k)), reasoning: w('coding letters analogy oddOne direction ranking operations syllogism blood clock calendar nonverbal venn wordorder statement series'), english: w('synonyms antonyms idioms oneWord prepositions spelling errors improve voice narration cloze'), science: w('physics chemistry biology'), general: w('history movement geography polity economy environment culture static current') };
/** What the bank calls each topic of a weightage. First match wins. */
const LABELS = [
  [/^sets of 4/i, w('cat-dilr')], [/para summary/i, w('cat-summary')], [/sentence completion/i, w('cat-complete')], [/sentence arrangement/i, w('cat-jumble')],
  [/cloze \/ reading/i, w('cloze reading')], [/reading/i, w('reading')], [/fillers \/ cloze/i, w('prepositions cloze')], [/cloze/i, w('cloze')], [/fill/i, w('prepositions')], [/error spotting/i, w('errors improve')], [/error/i, w('errors')], [/sentence improvement/i, w('improve')], [/phrase/i, w('phrase')], [/swap/i, w('swap')], [/jumble/i, w('jumble')], [/synonym/i, w('synonyms antonyms')], [/voice/i, w('voice narration')], [/^spelling/i, w('spelling')], [/^idiom/i, w('idioms')], [/one word/i, w('oneWord')], [/^english/i, ALL.english],
  [/data interpretation/i, w('data')], [/puzzles? and seating|^seating$/i, w('seating')], [/simplification|approximation/i, w('simplify')], [/number \/ letter series|alphabet/i, w('series letters wordorder')], [/^number series/i, w('series')], [/^series/i, w('series letters')], [/quadratic/i, w('quadratic')],
  [/percentage, ratio/i, w('percentage ratio average interest ages partnership')], [/^percentage/i, w('percentage')], [/^ratio/i, w('ratio ages partnership')], [/^profit/i, w('profit')], [/interest/i, w('interest')], [/time and work/i, w('work pipes')], [/speed/i, w('speed trains boats')], [/^mixture/i, w('mixture')],
  [/arithmetic/i, w('percentage profit interest ratio average ages work pipes speed trains boats mixture partnership probability mensuration')], [/geometry and mens|mensuration and geo/i, w('geometry mensuration')], [/^geometry/i, w('geometry')], [/^mensuration/i, w('mensuration')], [/^trigonometry/i, w('trigonometry')], [/^algebra/i, w('algebra quadratic')], [/modern maths/i, w('counting probability number')], [/number system/i, w('number hcf')],
  [/coding/i, w('coding')], [/analogy \/ class/i, w('analogy oddOne')], [/^analogy/i, w('analogy')], [/^classification/i, w('oddOne wordorder')], [/syllogism \/ venn/i, w('syllogism venn')], [/syllogism/i, w('syllogism')], [/inequality/i, w('inequality')], [/direction and|direction sense/i, w('direction')], [/blood/i, w('blood')], [/mathematical op/i, w('operations')], [/non-verbal/i, w('nonverbal')], [/seating, ranking/i, w('ranking direction venn seating calendar clock')], [/mental ability/i, [...ALL.reasoning, ...w('percentage ratio average profit work speed number data')]],
  [/jharkhand/i, w('jharkhand')], [/national movement/i, w('movement')], [/^history/i, w('history movement culture')], [/^geography/i, w('geography')], [/polity and economy/i, w('polity economy')], [/^polity/i, w('polity')], [/^economy/i, w('economy')], [/environment/i, w('environment')], [/science/i, w('physics chemistry biology computers')], [/current/i, w('current')], [/static/i, w('static culture computers')],
];
const SECTIONS = { math: ALL.maths, qa: ALL.maths, num: ALL.maths, rea: ALL.reasoning, sci: ALL.science, eng: ALL.english, lang: ALL.english, ga: [...ALL.general, 'physics', 'chemistry', 'biology'], gk: ALL.general, gs: [...ALL.general, ...ALL.science] };
const HOME = { 'bpsc-pre': 'bihar', 'jpsc-pre-gs1': 'jharkhand', 'uppsc-pre-gs1': 'up', 'wbcs-pre': 'bengal' };
export function kindsFor(exam, section, label) {
  if (exam.id === 'clat-ug') return [`clat-${section.id}`];
  if (exam.id === 'cat' && /reading/i.test(label || '')) return ['cat-rc'];
  if (label === 'Home state') return [HOME[exam.id]];
  if (label === 'Miscellaneous') return section.id === 'rea' ? w('coding letters ranking calendar clock wordorder statement') : w('static culture environment');
  // Where the national movement has its own share, history does not take from it.
  if (/^history/i.test(label || '') && exam.weightage.some((x) => /national movement/i.test(x.topic))) return w('history culture');
  return (label ? LABELS.find(([re]) => re.test(label))?.[1] : SECTIONS[section.id]) || [];
}
/** One question in twelve is kept for the public page on GitHub, and never goes into a paid paper. */
export const isPublic = (item) => crypto.createHash('sha256').update(item.id).digest()[0] % 12 === 0;

/** The written questions of the first mocks, taken into the bank so that they too go to different students. */
export function fromMocks(dir, exams) {
  const from = path.join(dir, 'mocks-original'), out = [];
  if (!fs.existsSync(from)) return out;
  for (const f of fs.readdirSync(from).filter((x) => x.endsWith('.json')).sort()) {
    const m = JSON.parse(fs.readFileSync(path.join(from, f), 'utf8')), exam = exams.find((e) => e.id === m.exam_id);
    if (!exam) continue;
    for (const s of m.sections) {
      const section = exam.sections.find((x) => x.id === s.id), add = (id, qs, group) => {
        if (!section || qs.some((q) => q.past_year)) return;
        const kind = m.exam_id === 'clat-ug' ? `clat-${s.id}` : kindOfTopic(qs[0].topic, s.id, exam);
        if (kind) out.push({ id: id, kind, level: qs[0].difficulty || 'medium', for: [m.exam_id], file: f, once: true, make: () => (group ? { group, questions: qs } : qs[0]) });
      };
      for (const q of s.questions) if (!q.group_id) add(q.id, [q]);
      for (const g of s.groups || []) add(`${m.id}-${g.id}`, s.questions.filter((q) => q.group_id === g.id), { title: g.title, text: g.text, table: g.table, svg: g.svg });
    }
  }
  return out;
}
const TOPIC = [[/percent/i, 'percentage'], [/profit|discount/i, 'profit'], [/interest/i, 'interest'], [/ages?\b/i, 'ages'], [/ratio|partner/i, 'ratio'], [/average/i, 'average'], [/pipe/i, 'pipes'], [/time and work|^work/i, 'work'], [/train/i, 'trains'], [/boat/i, 'boats'], [/speed|distance/i, 'speed'], [/mixture/i, 'mixture'], [/hcf|lcm/i, 'hcf'], [/number system|divisib/i, 'number'], [/simplif/i, 'simplify'], [/mensur/i, 'mensuration'], [/geometry/i, 'geometry'], [/trigono/i, 'trigonometry'], [/algebra/i, 'algebra'],
  [/coding/i, 'coding'], [/blood/i, 'blood'], [/direction/i, 'direction'], [/syllog/i, 'syllogism'], [/venn/i, 'venn'], [/series/i, 'series'], [/analog/i, 'analogy'], [/classif|odd/i, 'oddOne'], [/rank/i, 'ranking'], [/operation/i, 'operations'], [/calendar/i, 'calendar'], [/clock/i, 'clock'], [/synonym/i, 'synonyms'], [/antonym/i, 'antonyms'], [/idiom/i, 'idioms'], [/one word/i, 'oneWord'], [/spell/i, 'spelling'], [/improve/i, 'improve'], [/error/i, 'errors'], [/narration/i, 'narration'], [/voice/i, 'voice'], [/fill|preposition/i, 'prepositions'],
  [/national movement/i, 'movement'], [/bihar/i, 'bihar'], [/history/i, 'history'], [/culture/i, 'culture'], [/geograph/i, 'geography'], [/polity|constitution/i, 'polity'], [/econom/i, 'economy'], [/environment|agricult/i, 'environment'], [/current|sports|award/i, 'current'], [/physics/i, 'physics'], [/chemis/i, 'chemistry'], [/biolog|health/i, 'biology'], [/computer/i, 'computers'], [/static|books|organisation|defence/i, 'static']];
function kindOfTopic(topic, section, exam) {
  if (exam.id === 'cat') return section === 'dilr' ? 'cat-dilr' : section === 'qa' ? TOPIC.find(([re]) => re.test(topic))?.[1] : null;
  return TOPIC.find(([re]) => re.test(topic || ''))?.[1];
}
