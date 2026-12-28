import fs from 'node:fs';
import path from 'node:path';
import { checkMock, withExamRules } from '../shared/engine.js';

/** Reads exams and mocks from disk, and again when a file changes. A broken mock is kept off the site. */
export function contentStore(dir) {
  let exams = [], mocks = new Map(), problems = [], stamp = '', checkedAt = 0;

  const files = () => {
    const list = [path.join(dir, 'exams.json')];
    const md = path.join(dir, 'mocks');
    if (fs.existsSync(md)) for (const f of fs.readdirSync(md).sort()) if (f.endsWith('.json')) list.push(path.join(md, f));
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
    for (const f of list) {
      if (path.basename(f) === 'exams.json') continue;
      const m = read(f);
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
    exam: (id) => (load(), exams.find((e) => e.id === id)),
    mock: (id) => { load(); const m = mocks.get(id); return m && withExamRules(m, exams.find((e) => e.id === m.exam_id)); },
    mocks: () => (load(), [...mocks.values()]),
    problems: () => (load(), problems),
  };
}

/** What the storefront needs, with no question text in it. */
export function catalogue(store) {
  return {
    exams: store.exams().map((e) => ({ ...e })),
    mocks: store.mocks().map((m) => ({
      id: m.id, exam_id: m.exam_id, title: m.title, languages: m.languages, duration_min: m.duration_min,
      free: !!m.free, sample: !!m.sample,
      questions: m.sections.reduce((n, s) => n + s.questions.length, 0),
      marks: m.sections.reduce((n, s) => n + s.questions.reduce((a, q) => a + q.marks, 0), 0),
      price: m.free ? 0 : store.exam(m.exam_id)?.price_inr ?? null,
    })),
  };
}
