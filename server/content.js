import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { buildSet, freeId, FREE_SETS, fullId, mixOf } from './questions/index.js';
import { examsOf, fromMocks, isPublic, loadBank } from './questions/bank.js';
import { byAge, kit } from './questions/kit.js';
import { checkMock, withExamRules } from '../shared/engine.js';

const loadModule = createRequire(import.meta.url);
/** The question types seen in an exam's past papers: patterns/<exam id>.mjs. One without a year and a source is refused. New files need a restart. */
export function loadPatterns(dir, exam) {
  const file = path.join(dir, 'patterns', `${exam.id}.mjs`), errors = [], ids = new Set();
  if (!fs.existsSync(file)) return { list: [], errors };
  let all;
  try { all = loadModule(file).default(kit); } catch (e) { return { list: [], errors: [e.message] }; }
  const list = all.filter((p) => {
    const wrong = [], topics = (exam.weightage || []).filter((w) => w.section === p.section).map((w) => w.topic);
    if (!p.id || ids.has(p.id)) wrong.push('needs an id of its own');
    ids.add(p.id);
    if (!exam.sections.some((s) => s.id === p.section)) wrong.push(`unknown section ${p.section}`);
    else if (topics.length && !topics.includes(p.area)) wrong.push(`area "${p.area}" is not in the exam's weightage`);
    if (!Number.isInteger(p.year) || !p.note || !/^https:\/\//.test(p.url || '')) wrong.push('needs the year, a note and a source link');
    if (typeof p.make !== 'function') wrong.push('needs make()');
    if (wrong.length) errors.push(`${p.id}: ${wrong.join(', ')}`);
    return !wrong.length;
  });
  return { list, errors };
}

/** Reads exams and mocks from disk, and again when a file changes. A broken mock is kept off the site. */
export function contentStore(dir) {
  let exams = [], bank = [], patterns = new Map(), mocks = new Map(), problems = [], stamp = '', checkedAt = 0;

  const files = () => {
    const list = [path.join(dir, 'exams.json')];
    const md = path.join(dir, 'mocks');
    if (fs.existsSync(md)) for (const f of fs.readdirSync(md).sort()) if (f.endsWith('.json')) list.push(path.join(md, f));
    const old = path.join(dir, 'past');
    if (fs.existsSync(old)) for (const f of fs.readdirSync(old).sort()) if (f.endsWith('.json')) list.push(path.join(old, f));
    return list.filter((f) => fs.existsSync(f));
  };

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
    patterns = new Map(exams.map((e) => {
      const { list, errors } = loadPatterns(dir, e);
      if (errors.length) problems.push({ file: `patterns/${e.id}.mjs`, errors });
      return [e.id, list];
    }));
    const own = loadBank(dir);
    if (own.errors.length) problems.push({ file: 'own', errors: own.errors });
    bank = [...own.items, ...fromMocks(dir, exams)].filter((b) => !isPublic(b));
    // These mocks have no fixed paper: each student gets one of their own from the bank.
    for (const e of exams) for (let no = 1; no <= (e.full_mocks || 0); no++) next.set(fullId(e.id, no), { id: fullId(e.id, no), exam_id: e.id, title: `${e.name} Full Mock ${no}`, languages: e.languages, duration_min: e.duration_min, section_mode: e.section_mode, personal: true, sections: [] });
    for (const f of list) {
      if (path.basename(f) === 'exams.json') continue;
      const m = read(f);
      if (m && next.get(m.id)?.personal) continue;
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
    patterns: (examId) => (load(), patterns.get(examId) || []),
    bank: (examId) => (load(), bank.filter((b) => examsOf(b).includes(examId))),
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
  if (sizes.stamp !== stamp || sizes.store !== store) sizes = { stamp, store, list: store.exams().flatMap((e) => { const m = buildSet(e, 'size', { patterns: store.patterns(e.id), bank: store.bank(e.id), id: 'x', title: 'x' }); return Array.from({ length: FREE_SETS }, (_, i) => ({ ...m, id: freeId(e.id, i + 1), title: `Free set ${i + 1}` })); }) };
  return sizes.list;
}

/** What the storefront needs, with no question text in it. */
export function catalogue(store) {
  const free = freeSets(store);
  return {
    exams: store.exams().map((e) => { const seen = store.patterns(e.id); return { ...e, patterns: seen.length, pattern_years: [...new Set(seen.map((p) => p.year))].sort((a, b) => b - a) }; }),
    mocks: free.concat(store.mocks()).map((m) => ({
      id: m.id, exam_id: m.exam_id, title: m.title, languages: m.languages, duration_min: m.duration_min,
      free: !!m.free, past: m.past?.year, cutoffs: m.past?.cutoffs, sample: !!m.sample, personal: !!m.personal, leaves_out: m.leaves_out || undefined, mix: m.sections.length ? mixOf(m) : undefined,
      questions: (m.sections.length ? m : store.exam(m.exam_id)).sections.reduce((n, s) => n + (s.questions.length ?? s.questions), 0),
      marks: m.sections.length ? m.sections.reduce((n, s) => n + s.questions.reduce((a, q) => a + q.marks, 0), 0) : store.exam(m.exam_id).total_marks,
      price: m.free ? 0 : store.exam(m.exam_id)?.price_inr ?? null,
    })),
  };
}
