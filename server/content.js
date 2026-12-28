import fs from 'node:fs';
import path from 'node:path';
import { buildSet, freeId, FREE_SETS } from './questions/index.js';
import { checkMock, withExamRules } from '../shared/engine.js';

/** Reads exams and mocks from disk, and again when a file changes. A broken mock is kept off the site. */
export function contentStore(dir) {
  let exams = [], bank = [], mocks = new Map(), problems = [], stamp = '', checkedAt = 0;

  const files = () => {
    const list = [path.join(dir, 'exams.json')];
    for (const md of [path.join(dir, 'mocks'), path.join(dir, 'bank')])
      if (fs.existsSync(md)) for (const f of fs.readdirSync(md).sort()) if (f.endsWith('.json')) list.push(path.join(md, f));
    return list.filter((f) => fs.existsSync(f));
  };

  /** Real past-year questions. One without a year and a source link is refused. */
  function addPastQuestions(f, file) {
    const errors = [], good = [];
    for (const q of file.questions || []) {
      if (!(q.past_year?.exam && Number.isInteger(q.past_year.year) && /^https:\/\//.test(q.past_year.url || ''))) errors.push(`${q.id}: needs the exam, the year and a source link`);
      else if (!q.text?.en || !q.explanation?.en || !(q.options?.length >= 2) || !q.options[q.answer]) errors.push(`${q.id}: text, options, answer or explanation is missing`);
      else good.push({ ...q, exam_id: file.exam_id });
    }
    if (errors.length) problems.push({ file: `bank/${path.basename(f)}`, errors });
    bank.push(...good);
  }

  function load() {
    if (Date.now() - checkedAt < 5000) return;
    checkedAt = Date.now();
    const list = files();
    const now = list.map((f) => { const s = fs.statSync(f); return `${f}:${s.mtimeMs}:${s.size}`; }).join('|');
    if (now === stamp) return;
    stamp = now;
    const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { problems.push({ file: path.basename(f), errors: [e.message] }); return null; } };
    problems = [];
    const ex = list.find((f) => path.basename(f) === 'exams.json');
    const parsed = ex && read(ex);
    if (parsed?.exams) exams = parsed.exams;
    const next = new Map();
    bank = [];
    for (const f of list) {
      if (path.basename(f) === 'exams.json') continue;
      const m = read(f);
      if (path.basename(path.dirname(f)) === 'bank') { if (m) addPastQuestions(f, m); continue; }
      if (!m) { for (const old of mocks.values()) if (old.__file === f) next.set(old.id, old); continue; }
      const errors = checkMock(m, exams);
      if (next.has(m.id)) errors.push('mock id used twice');
      if (errors.length) problems.push({ file: path.basename(f), errors });
      else { Object.defineProperty(m, '__file', { value: f }); next.set(m.id, m); }
    }
    mocks = next;
    for (const p of problems) console.warn(`content: ${p.file} is not live:`, p.errors.slice(0, 5).join('; '));
  }

  return {
    exams: () => (load(), exams),
    bank: (examId) => (load(), bank.filter((q) => q.exam_id === examId)),
    version: () => (load(), stamp),
    exam: (id) => (load(), exams.find((e) => e.id === id)),
    mock: (id) => { load(); const m = mocks.get(id); return m && withExamRules(m, exams.find((e) => e.id === m.exam_id)); },
    mocks: () => (load(), [...mocks.values()]),
    problems: () => (load(), problems),
  };
}

/** The size and length of each exam's free set. The questions differ for every student. */
let sizes = { stamp: null };
function freeSets(store) {
  const stamp = store.version();
  if (sizes.stamp !== stamp || sizes.store !== store) sizes = { stamp, store, list: store.exams().flatMap((e) => { const m = buildSet(e, 'size', { bank: store.bank(e.id), id: 'x', title: 'x' }); return Array.from({ length: FREE_SETS }, (_, i) => ({ ...m, id: freeId(e.id, i + 1), title: `Free set ${i + 1}` })); }) };
  return sizes.list;
}

/** What the storefront needs, with no question text in it. */
export function catalogue(store) {
  const free = freeSets(store);
  return {
    exams: store.exams().map((e) => { const past = store.bank(e.id); return { ...e, past_questions: past.length, past_years: [...new Set(past.map((q) => `${q.past_year.exam} ${q.past_year.year}`))] }; }),
    mocks: free.concat(store.mocks()).map((m) => ({
      id: m.id, exam_id: m.exam_id, title: m.title, languages: m.languages, duration_min: m.duration_min,
      free: !!m.free, sample: !!m.sample, personal: !!m.personal, leaves_out: m.leaves_out || undefined,
      questions: m.sections.reduce((n, s) => n + s.questions.length, 0),
      marks: m.sections.reduce((n, s) => n + s.questions.reduce((a, q) => a + q.marks, 0), 0),
      price: m.free ? 0 : store.exam(m.exam_id)?.price_inr ?? null,
    })),
  };
}
