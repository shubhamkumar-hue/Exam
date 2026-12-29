// How far the bank goes: npm run check-capacity -- [exam id] [students] [mocks each]
// Plays a class of students through every free set and full mock of an exam. Nobody may see a question twice, and it reports how many share one.
import { config } from '../server/config.js';
import { contentStore } from '../server/content.js';
import { asked, buildFull, buildSet, FREE_SETS, mixOf, SHARED_BY, tally } from '../server/questions/index.js';

const [only, students = 40, each = 3] = process.argv.slice(2), store = contentStore(config.contentDir);
for (const e of store.exams().filter((x) => !only || only === 'all' || x.id === only)) {
  const opts = { patterns: store.patterns(e.id), bank: store.bank(e.id) }, uses = new Map(), written = new Map(), papers = new Set(), from = new Map(), t0 = Date.now();
  let made = 0, repeats = 0, plain = 0, own = 0, past = 0, failed = null, slow = 0;
  for (let s = 0; s < students && !failed; s++) {
    const avoid = [];
    for (let no = 1; no <= FREE_SETS + Number(each); no++) {
      const t = Date.now();
      let m;
      try { m = no <= FREE_SETS ? buildSet(e, `${s}-${no}`, { ...opts, uses, avoid, id: 'x', title: 'x' }) : buildFull(e, `${s}-${no}`, { ...opts, uses, avoid, id: 'x', title: 'x' }); } catch (x) { failed = `student ${s + 1}, mock ${no - FREE_SETS}: ${x.message}`; break; }
      slow = Math.max(slow, Date.now() - t); made++;
      const keys = asked(m), had = new Set(avoid); repeats += keys.filter((k) => had.has(k)).length; avoid.push(...keys);
      const qs = m.sections.flatMap((x) => x.questions); papers.add(JSON.stringify(qs.map((q) => q.text.en)));
      for (const b of tally(m)) uses.set(b, (uses.get(b) || 0) + 1);
      for (const q of qs) { const g = q.group_id && m.sections.flatMap((x) => x.groups).find((x) => x.id === q.group_id), k = asked({ sections: [{ questions: [{ ...q, group_id: null }], groups: g ? [g] : [] }] }).join(' '); if (!written.has(k)) { written.set(k, new Set()); from.set(k, `${q.bank ? 'bank' : q.past_year ? 'past' : 'plain'}|${q.topic}`); } written.get(k).add(s); }
      if (no > FREE_SETS) { own += qs.filter((q) => q.bank).length; past += mixOf(m).years.reduce((a, y) => a + y.count, 0); plain += qs.filter((q) => !q.bank && !q.past_year).length; }
    }
  }
  const share = [...written.values()].map((x) => x.size).sort((a, b) => b - a), all = own + past + plain || 1, pc = (x) => `${Math.round((x / all) * 100)}%`;
  // How many of the questions a student meets are ones that more than SHARED_BY students have had.
  const over = {}, met = {};
  for (const [k, who] of written) { const f = from.get(k).split('|')[0]; met[f] = (met[f] || 0) + who.size; if (who.size > SHARED_BY) over[f] = (over[f] || 0) + who.size; }
  const crowd = Object.keys(met).map((f) => `${f} ${Math.round(((over[f] || 0) / met[f]) * 100)}%`).join(', ');
  if (process.argv[5]) console.log([...written].sort((a, b) => b[1].size - a[1].size).slice(0, 12).map(([k, who]) => `  ${who.size} ${from.get(k)}: ${k.replace(/\n/g, ' ').slice(0, 110)}`).join('\n'));
  console.log(`${e.id}: ${opts.bank.length} items; ${made} papers, ${papers.size} different, repeats for one student ${repeats}; full mocks: past types ${pc(past)}, bank ${pc(own)}, plain ${pc(plain)}; one question shared by at most ${share[0]} of ${students} (typical ${share[Math.floor(share.length / 2)]}); met by more than ${SHARED_BY}: ${crowd}; slowest ${slow} ms, ${Math.round((Date.now() - t0) / 1000)} s${failed ? `\n  STOPPED ${failed}` : ''}`);
}
