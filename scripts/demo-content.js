// Adds the content for the public demo. Everything in docs/ can be read by anyone, so it holds free sets only.
// Three free sets for every exam, built like a student's own. No question from a paid mock is allowed in.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../server/config.js';
import { contentStore } from '../server/content.js';
import { examsOf, isPublic, loadBank } from '../server/questions/bank.js';
import { asked, buildSet, freeId, FREE_SETS, mixOf } from '../server/questions/index.js';

const store = contentStore(process.env.CONTENT_DIR ? config.contentDir : path.join(config.root, 'fixtures'));
// One bank question in twelve is set aside for this page. The server never puts those in a student's paper.
const bank = loadBank(config.contentDir).items.filter(isPublic);
const paid = store.mocks().filter((m) => !m.free), taken = paid.flatMap(asked);
const tags = {};
const mocks = store.exams().flatMap((e) => {
  const patterns = store.patterns(e.id), sets = [];
  for (let no = 1; no <= FREE_SETS; no++) {
    const m = buildSet(e, `demo-${e.id}-${no}`, { patterns, bank: bank.filter((b) => examsOf(b).includes(e.id)), id: freeId(e.id, no), title: `Free set ${no}`, avoid: [...taken, ...sets.flatMap(asked)] });
    for (const s of m.sections) for (const q of s.questions) { tags[q.id] = q.bank || q.pat; delete q.bank; delete q.pat; }
    sets.push({ ...m, personal: false, mix: mixOf(m) });
  }
  return sets;
});

const secret = new Set(taken), leaks = mocks.flatMap(asked).filter((k) => secret.has(k));
if (leaks.length || mocks.some((m) => m.free !== true)) throw new Error(`The demo is public, and it holds ${leaks.length} paid questions.`);

const exams = store.exams().map(({ notes, sources, ...e }) => {
  const seen = store.patterns(e.id);
  return { ...e, sources: (sources || []).slice(0, 1).map((s) => ({ checked: s.checked })), patterns: seen.length, pattern_years: [...new Set(seen.map((p) => p.year))].sort((a, b) => b - a) };
});
// The shop window: names and sizes of the paid mocks, never a question.
const count = (m, f) => m.sections.reduce((n, s) => n + s.questions.reduce((a, q) => a + f(q), 0), 0);
const listed = paid.map((m) => ({ id: m.id, exam_id: m.exam_id, title: m.title, languages: m.languages, duration_min: m.duration_min, free: false, questions: count(m, () => 1) || store.exam(m.exam_id).sections.reduce((n, s) => n + s.questions, 0), marks: count(m, (q) => q.marks) || store.exam(m.exam_id).total_marks }));
fs.writeFileSync(path.join(config.root, 'docs/content.json'), JSON.stringify({ exams, mocks, listed }));
fs.writeFileSync(path.join(config.root, 'docs/.nojekyll'), '');
// Only for scripts/plan-content.js, which runs next. It stays on this computer.
fs.mkdirSync(path.join(config.root, 'node_modules/.cache'), { recursive: true });
fs.writeFileSync(path.join(config.root, 'node_modules/.cache/free-tags.json'), JSON.stringify(tags));
console.log(`Demo ready in docs: ${exams.length} exams, ${mocks.length} free sets, ${mocks.reduce((n, m) => n + m.sections.reduce((a, s) => a + s.questions.length, 0), 0)} questions, none from paid mocks`);
