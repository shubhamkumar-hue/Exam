// Applies the 20/10/10/60 mix to the full mocks: npm run mix-mocks
// Reads CONTENT_DIR/mocks-original, swaps some of our own questions for new ones of types asked in past papers, and writes CONTENT_DIR/mocks.
// The same originals and patterns always give the same mocks. Passages and data sets are swapped whole, for one of the same length.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../server/config.js';
import { loadPatterns } from '../server/content.js';
import { byAge, make, RECIPE } from '../server/questions/kit.js';
import { mixOf } from '../server/questions/index.js';
import { rng } from '../server/questions/util.js';

const from = path.join(config.contentDir, 'mocks-original'), to = path.join(config.contentDir, 'mocks');
const { exams } = JSON.parse(fs.readFileSync(path.join(config.contentDir, 'exams.json'), 'utf8'));
/** Which broad topic a question's own, finer topic falls under. */
const FAMILY = [
  [/physics|chemistry|biology|science|technology|space|computer|health/i, 'science'], [/environment|agriculture/i, 'environment'], [/current|sports|award/i, 'current'],
  [/history|movement|culture|dynast|monument/i, 'history'], [/geograph|river/i, 'geography'], [/polity|constitution|governance/i, 'polity'], [/econom|bank|budget/i, 'economy'], [/defence|static|books|organisation|railways|general knowledge/i, 'static'],
  [/percent/i, 'percent'], [/profit|discount/i, 'profit'], [/interest/i, 'interest'], [/ratio|partnership|mixture|ages/i, 'ratio'], [/average/i, 'average'], [/work|pipes/i, 'work'], [/speed|train|boat|distance/i, 'speed'], [/mensuration|geometry/i, 'shapes'], [/trigonometry/i, 'trig'], [/algebra|quadratic/i, 'algebra'], [/simplif|approxim/i, 'simplify'], [/number system|hcf|lcm/i, 'number'],
  [/coding/i, 'coding'], [/blood/i, 'blood'], [/direction/i, 'direction'], [/syllog/i, 'syllogism'], [/series/i, 'series'], [/analog|classif|odd/i, 'analogy'], [/rank|seating|order/i, 'ranking'], [/operation/i, 'operations'], [/calendar|clock/i, 'calendar'], [/mental ability|reasoning|logical/i, 'mental'],
  [/reading|comprehension|passage/i, 'reading'], [/data|table|chart/i, 'data'], [/puzzle|arrangement|schedul|games|routes/i, 'puzzle'],
  [/synonym|antonym|vocab/i, 'words'], [/idiom|one word|phrase/i, 'idioms'], [/spell/i, 'spelling'], [/error|improve|grammar/i, 'errors'], [/voice|narration|speech/i, 'voice'], [/fill|cloze|preposition/i, 'fill'],
];
const family = (t) => FAMILY.find(([re]) => re.test(t || ''))?.[1] || t;

for (const f of fs.readdirSync(from).filter((x) => x.endsWith('.json'))) {
  const mock = JSON.parse(fs.readFileSync(path.join(from, f), 'utf8')), exam = exams.find((e) => e.id === mock.exam_id), { list } = loadPatterns(config.contentDir, exam);
  const all = mock.sections.flatMap((s) => s.questions), ages = byAge(list), r = rng(mock.id), used = new Set(all.map((q) => q.text.en)), done = new Set(), n = exam.options_per_question || 4;
  const latest = Math.max(...list.map((p) => p.year)), full = () => all.filter((q) => q.past_year?.year === latest && !done.has(q.id)).length > all.length * RECIPE.last;
  const has = (ps) => all.filter((q) => q.past_year && ps.some((p) => p.year === q.past_year.year)).length;
  for (const [age, share] of Object.entries(RECIPE)) {
    let left = Math.round(all.length * share) - has(ages[age]);
    // Same topic first. Only then anywhere in the same section.
    for (const loose of [false, false, false, true, true]) for (const p of r.shuffle(ages[age])) {
      if (left < 1) break;
      const sec = mock.sections.find((s) => s.id === p.section), made = make(p, r, n, exam.name);
      if (!sec || !made) continue;
      if (made.group) {
        // A whole passage for a whole passage: same section, and no more than a third of the quota over.
        const key = made.group.text?.en || JSON.stringify(made.group.table), fits = sec.groups.filter((g) => {
          const qs = sec.questions.filter((q) => q.group_id === g.id);
          return qs.length <= made.questions.length && qs.length <= left + 1 && !qs.some((q) => done.has(q.id) || q.svg || q.type !== 'mcq') && (qs.every((q) => !q.past_year) || (full() && qs.every((q) => !q.past_year || q.past_year.year === latest)));
        });
        if (used.has(key) || !fits.length) continue;
        const same = fits.filter((g) => family(sec.questions.find((q) => q.group_id === g.id).topic) === family(made.questions[0].topic));
        if (!same.length && !loose) continue;
        const g = r.pick(same.length ? same : fits); let i = 0;
        used.add(key);
        sec.questions = sec.questions.map((q) => { if (q.group_id !== g.id) return q; done.add(q.id); left--; return { ...made.questions[i++], id: q.id, group_id: g.id, marks: q.marks, negative: q.negative }; });
        Object.assign(g, { title: null, text: null, table: null, svg: null }, made.group, { id: g.id });
        continue;
      }
      if (used.has(made.questions[0].text.en)) continue;
      const q = made.questions[0], free = sec.questions.map((x, i) => [x, i]).filter(([x]) => !x.group_id && (!x.past_year || (x.past_year.year === latest && full())) && !x.svg && !done.has(x.id) && x.type === 'mcq');
      const near = free.filter(([x]) => [family(q.topic), family(p.area)].includes(family(x.topic))), slot = r.pick(near.length ? near : loose ? free : []);
      if (!slot) continue;
      const old = slot[0]; used.add(q.text.en); done.add(old.id); left--;
      sec.questions[slot[1]] = { ...q, id: old.id, group_id: null, marks: old.marks, negative: old.negative };
    }
  }
  fs.writeFileSync(path.join(to, f), JSON.stringify(mock, null, 1));
  const m = mixOf(mock);
  console.log(`${f}: ${all.length} questions; ${m.years.map((y) => `${y.year}: ${y.count}`).join(', ') || 'no patterns yet'}; our own: ${m.own}`);
}
