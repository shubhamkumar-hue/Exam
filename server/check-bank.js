// Checks the question bank: npm run check-bank -- [file name] [--show]
import { BANDS, ENGLISH, examsOf, loadBank, makeOwn } from './questions/bank.js';
import { rng } from './questions/util.js';
import { config } from './config.js';

const args = process.argv.slice(2), show = args.includes('--show'), only = args.find((a) => !a.startsWith('--'))?.replace(/\.mjs$/, '');
const { items, errors } = loadBank(config.contentDir), bad = errors.filter((e) => !only || e.startsWith(only)), texts = new Map(), tally = {};
const five = new Set(BANDS.bank);
for (const it of items) {
  const mine = !only || it.file === `${only}.mjs`, say = (m) => mine && bad.push(`${it.file} ${it.id}: ${m}`), n = examsOf(it).some((e) => five.has(e)) ? 5 : 4, seen = new Set();
  let sample = null, empty = 0;
  for (let i = 0; i < (mine ? 40 : 1); i++) {
    let out;
    try { out = makeOwn(it, rng(`${it.id}${i}`), i % 2 || n === 4 ? 4 : 5); } catch (e) { say(e.message); break; }
    if (!out) { empty++; continue; }
    sample ??= out;
    seen.add((out.group?.text?.en || '') + JSON.stringify(out.group?.table || '') + out.questions.map((q) => q.text.en + (q.options || []).map((o) => o.en).sort()).join());
    for (const q of out.questions) {
      const o = (q.options || []).map((x) => x.en), all = JSON.stringify([q, out.group]), want = i % 2 || n === 4 ? 4 : 5;
      if (q.type === 'mcq' && (o.length !== want || new Set(o).size !== o.length || !(q.answer >= 0 && q.answer < o.length))) say('options are wrong or repeat');
      if (/undefined|NaN|\[object|Infinity|\{\}/.test(all)) say(`broken text: ${all.slice(0, 140)}`);
      if (!q.explanation?.en || !q.topic) say('needs a topic and an explanation');
      if (!ENGLISH.has(it.kind) && !examsOf(it).every((e) => ['cat', 'clat-ug', 'wbcs-pre'].includes(e)) && (!q.text.hi || !q.explanation.hi)) say('no Hindi');
    }
  }
  if (empty > 2) say(`gave nothing ${empty} times`);
  if (sample) {
    const key = (sample.group?.text?.en || '') + sample.questions[0].text.en + (sample.questions[0].options?.[sample.questions[0].answer]?.en || '');
    if (texts.has(key)) say(`same as ${texts.get(key)}`); else texts.set(key, it.id);
  }
  if (!mine) continue;
  const t = (tally[it.kind] ??= { fixed: 0, rules: 0, easy: 0, medium: 0, hard: 0 }); t[seen.size > 2 ? 'rules' : 'fixed']++; t[it.level]++;
  if (show && sample) for (const q of sample.questions) console.log(`\n[${it.id} ${it.kind} ${it.level}] ${sample.group?.text?.en || ''}\n${q.text.en}\n${(q.options || [{ en: q.answer }]).map((x, i) => `${i === q.answer ? '*' : ' '}${x.en}`).join(' | ')}\n${q.explanation.en}`);
}
const errs = [...new Set(bad)];
for (const [k, t] of Object.entries(tally)) console.log(`${k}: ${t.fixed} written, ${t.rules} rules; easy ${t.easy}, medium ${t.medium}, hard ${t.hard}`);
console.log(errs.length ? errs.slice(0, 60).join('\n') : 'ok');
process.exit(errs.length ? 1 : 0);
