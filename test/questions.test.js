import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkMock, allQuestions } from '../shared/engine.js';
import { asked, buildSet, FREE_SIZE, mixOf } from '../server/questions/index.js';
import { kit } from '../server/questions/kit.js';

const { exams } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../fixtures/exams.json'), 'utf8'));
/** Three types for each year, for every section and topic of an exam. */
const patternsFor = (e) => [2026, 2025, 2022].flatMap((year) => e.sections.flatMap((s) => { const areas = (e.weightage || []).filter((w) => w.section === s.id).map((w) => w.topic); return (areas.length ? areas : [undefined]).flatMap((area) => [1, 2, 3].map((k) => ({
  id: `${year}${s.id}${area}${k}`, section: s.id, area, year, level: 'medium', note: 'seen', url: 'https://example.com', make: (r, n) => kit.mcq(r, n, { topic: area || s.name, en: `${s.id} ${area} type ${k} of ${year}: ${r.int(1, 9999)}?`, hi: 'x', right: 'a', wrong: ['b', 'c', 'd', 'e'], why: 'x', whyHi: 'x' }) }))); }));

test('free sets are complete, valid and different for every exam, with or without past types', () => {
  for (const e of exams) for (const patterns of [[], patternsFor(e)]) {
    const sets = Array.from({ length: 25 }, (_, i) => buildSet(e, `s${i}`, { patterns, id: `free-${e.id}`, title: 'Free' }));
    for (const m of sets) { assert.deepEqual(checkMock(m, exams), [], e.id); assert.equal(allQuestions(m).length, FREE_SIZE, e.id); }
    assert.equal(new Set(sets.map((m) => JSON.stringify(m.sections))).size, sets.length, e.id);
  }
});

test('the mix: 20% of the types from the latest paper, 10% the one before, 10% older, the rest our own', () => {
  const e = { id: 'x', name: 'X', languages: ['en'], options_per_question: 4, duration_min: 60, section_mode: 'free', sections: [{ id: 'gs', name: 'GS', questions: 50, marks_per_q: 1, negative: 0 }], weightage: [{ section: 'gs', topic: 'History', min: 10, max: 10 }, { section: 'gs', topic: 'Geography', min: 10, max: 10 }] };
  const old = patternsFor(e).filter((p) => p.year === 2022).map((p) => ({ ...p, id: `o${p.id}`, year: 2012 }));
  const m = buildSet(e, 'a', { patterns: [...patternsFor(e), ...old], size: 50, id: 'x', title: 'x' });
  assert.deepEqual(mixOf(m), { years: [{ year: 2026, count: 10 }, { year: 2025, count: 5 }, { year: 2022, count: 5 }], own: 30 });
  assert.equal(allQuestions(m).filter((q) => q.past_year).every((q) => /new numbers/.test(q.past_year.note)), true);
});

test("a student's next set repeats nothing, passages included", () => {
  const e = exams.find((x) => x.id === 'cat') || exams[0], s = e.sections[0];
  const passage = (k) => ({ id: `p${k}`, section: s.id, area: (e.weightage || []).find((w) => w.section === s.id)?.topic, year: 2026, note: 'x', url: 'https://example.com', make: (r, n) => ({ group: { title: 'Read', text: { en: `Passage ${k}` }, table: null, svg: null }, questions: [1, 2, 3, 4].map((i) => kit.mcq(r, n, { topic: 'RC', en: `Q${i} of ${k}`, right: 'a', wrong: ['b', 'c', 'd', 'e'], why: 'x' })) }) });
  const patterns = [1, 2, 3].map(passage), one = buildSet(e, 'a', { patterns, id: 'a', title: 'a' }), two = buildSet(e, 'b', { patterns, id: 'b', title: 'b', avoid: asked(one) });
  assert.deepEqual(checkMock(one, exams), []);
  const texts = (m) => m.sections.flatMap((x) => x.groups.map((g) => g.text?.en)).filter((t) => /^Passage/.test(t || ''));
  assert.ok(texts(one).length > 0);
  assert.deepEqual(texts(one).filter((t) => texts(two).includes(t)), []);
});
