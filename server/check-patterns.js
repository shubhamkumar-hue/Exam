// Checks pattern files: npm run check-patterns [exam-id] [--show]
import { rng } from './questions/util.js';
import { byAge, make } from './questions/kit.js';
import { config } from './config.js';
import { loadPatterns } from './content.js';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), show = args.includes('--show'), only = args.find((a) => !a.startsWith('--'));
const { exams } = JSON.parse(fs.readFileSync(path.join(config.contentDir, 'exams.json'), 'utf8'));
let bad = 0;
for (const e of exams.filter((x) => !only || x.id === only)) {
  const n = e.options_per_question, { list, errors } = loadPatterns(config.contentDir, e), say = (p, m) => errors.push(`${p.id}: ${m}`);
  if (!list.length && !errors.length) { console.log(`${e.id}: no patterns yet`); continue; }
  for (const p of list) {
    const texts = new Set(), english = /english|^lang$|^eng$|^varc$/i.test(`${p.section}`) || p.area === 'English' || p.english_only;
    let empty = 0, sample;
    for (let i = 0; i < 60; i++) {
      let out;
      try { out = make(p, rng(`${p.id}${i}`), n, e.name); } catch (x) { say(p, x.message); break; }
      if (!out) { empty++; continue; }
      sample ??= out;
      texts.add(out.questions.map((q) => q.text.en + q.options.map((o) => o.en).sort()).join() + (out.group?.text?.en || JSON.stringify(out.group?.table || '')));
      for (const q of out.questions) {
        const o = q.options.map((x) => x.en), all = JSON.stringify(q);
        if (q.type === 'mcq' && (o.length !== n || new Set(o).size !== n || !(q.answer >= 0 && q.answer < n))) say(p, 'options are wrong or repeat');
        if (/undefined|NaN|\[object|Infinity|\{\}/.test(all)) say(p, `broken text: ${all.slice(0, 160)}`);
        if (!q.explanation?.en) say(p, 'no explanation');
        if (!q.topic) say(p, 'no topic');
        if (e.languages.includes('hi') && !english && (!q.text.hi || !q.explanation.hi)) say(p, 'no Hindi');
      }
    }
    if (empty > 3) say(p, `gave nothing ${empty} times in 60`);
    if (texts.size < (sample?.group ? 2 : 4)) say(p, `only ${texts.size} different questions`);
    if (show && sample) for (const q of sample.questions) console.log(`\n[${p.id} ${p.year} ${p.area || p.section}] ${sample.group?.text?.en || ''}\n${q.text.en}\n${q.options.map((x, i) => `${i === q.answer ? '*' : ' '}${x.en}`).join(' | ')}\n${q.explanation.en}`);
  }
  const b = byAge(list), errs = [...new Set(errors)];
  bad += errs.length;
  console.log(`${e.id}: ${list.length} patterns; ${Object.entries(b).map(([k, v]) => `${k} ${v.length} (${[...new Set(v.map((p) => p.year))]})`).join(', ')}${errs.length ? `\n  ${errs.join('\n  ')}` : '  ok'}`);
}
process.exit(bad ? 1 : 0);
