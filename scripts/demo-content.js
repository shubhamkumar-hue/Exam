// Adds the content for the public demo. Everything in docs/ can be read by anyone,
// so papers come only from fixtures/ and must be marked free.
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const read = (...p) => JSON.parse(fs.readFileSync(path.resolve(root, ...p), 'utf8'));

const exams = read(process.env.CONTENT_DIR || 'fixtures', 'exams.json').exams.map(({ notes, sources, ...e }) => ({
  ...e, sources: (sources || []).slice(0, 1).map((s) => ({ checked: s.checked })),
}));
const mocks = fs.readdirSync(path.join(root, 'fixtures/mocks')).filter((f) => f.endsWith('.json')).map((f) => read('fixtures/mocks', f));
const paid = mocks.filter((m) => m.free !== true);
if (paid.length) throw new Error(`Not a free paper: ${paid.map((m) => m.id).join(', ')}. The demo is public.`);

fs.writeFileSync(path.join(root, 'docs/content.json'), JSON.stringify({ exams, mocks }));
fs.writeFileSync(path.join(root, 'docs/.nojekyll'), '');
console.log(`Demo ready in docs: ${exams.length} exams, ${mocks.length} free paper`);
