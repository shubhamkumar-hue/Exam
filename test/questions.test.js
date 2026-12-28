import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkMock, allQuestions } from '../shared/engine.js';
import { buildSet, FREE_SIZE } from '../server/questions/index.js';

const { exams } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../fixtures/exams.json'), 'utf8'));
const past = (year, n) => Array.from({ length: n }, (_, i) => ({ id: `p${year}-${i}`, area: 'History', topic: 'History', type: 'mcq', text: { en: `${year} question ${i}` }, options: [{ en: 'a' }, { en: 'b' }, { en: 'c' }, { en: 'd' }], answer: 1, explanation: { en: 'x' }, past_year: { exam: 'X', year } }));

test('free sets are complete, valid and different for every exam', () => {
  for (const e of exams) {
    const sets = Array.from({ length: 25 }, (_, i) => buildSet(e, `s${i}`, { id: `free-${e.id}`, title: 'Free' }));
    for (const m of sets) { assert.deepEqual(checkMock(m, exams), [], e.id); assert.equal(allQuestions(m).length, FREE_SIZE, e.id); }
    assert.equal(new Set(sets.map((m) => JSON.stringify(m.sections))).size, sets.length, e.id);
  }
});

test('past questions: last 5 years first, never older than 10', () => {
  const e = { id: 'x', languages: ['en'], options_per_question: 4, duration_min: 60, section_mode: 'free', sections: [{ id: 'gs', name: 'GS', questions: 50, marks_per_q: 1, negative: 0 }], weightage: [{ section: 'gs', topic: 'History', min: 10, max: 10 }] };
  const years = (bank) => allQuestions(buildSet(e, 'a', { bank, id: 'x', title: 'x', year: 2026 })).map((q) => q.past_year?.year).filter(Boolean);
  assert.deepEqual([...new Set(years([...past(2012, 30), ...past(2018, 30), ...past(2024, 30)]))], [2024]);
  assert.deepEqual([...new Set(years([...past(2012, 30), ...past(2018, 30)]))], [2018]);
  assert.deepEqual(years(past(2012, 30)), []);
});
