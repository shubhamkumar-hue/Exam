// Finds questions in the bank that ask the same thing in different words. `npm run find-repeats`
import path from 'node:path';
import { config } from '../server/config.js';
import { KINDS, loadBank } from '../server/questions/bank.js';
import { rng } from '../server/questions/util.js';

const { items, errors } = loadBank(process.env.CONTENT_DIR ? path.resolve(process.env.CONTENT_DIR) : config.contentDir);
if (errors.length) console.log(errors.join('\n'));
const en = (v) => (v && typeof v === 'object' ? v.en : v) || '';
const stop = new Set('the a an of in on at to is are was were which what who whom whose and or for by with from as it its that this these those be not one following consider statements correct match list code choose given above order starting first pair'.split(' '));
const words = (s) => new Set(String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((w) => w.length > 2 && !stop.has(w)).map((w) => w.replace(/(ed|ing|es|s)$/, '')));
const facts = new Set(`${KINDS.general} physics chemistry biology synonyms antonyms idioms oneWord spelling clat-gk`.split(' '));
const rows = [];
for (const it of items) {
  const q = it.make(rng('same' + it.id), 4);
  if (!q || q.questions) continue;
  const text = en(q.text), right = en(q.options?.[q.answer]);
  // Sums, codes such as A-2, B-3 and grammar parts share answers by chance.
  const sum = !facts.has(it.kind) || /^[\d\s.,₹%:/-]*$|^(only|both|neither|[A-D]-|\d( and|,)|\(A\)|\d-\d)/i.test(right);
  rows.push({ sum, id: it.id, kind: it.kind, text, right, w: words(text), a: words(right) });
}
const share = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (Math.min(a.size, b.size) || 1); };
let n = 0;
for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
  const x = rows[i], y = rows[j];
  if (x.sum || y.sum || !x.a.size || !y.a.size || share(x.a, y.a) < 0.99) continue;
  if (share(x.w, y.w) >= 0.25) { n++; console.log(`${x.id} / ${y.id}: ${x.right}\n  ${x.text.replace(/\n/g, ' ').slice(0, 170)}\n  ${y.text.replace(/\n/g, ' ').slice(0, 170)}`); }
}
console.log(`${rows.length} single questions, ${n} pairs to look at`);
