import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mark } from '../shared/engine.js';
import { feedback, streak, topicTable } from '../shared/progress.js';

const mock = JSON.parse(fs.readFileSync(new URL('../fixtures/mocks/sample-bank-01.json', import.meta.url))), qs = mock.sections.flatMap((s) => s.questions);
const key = Object.fromEntries(qs.map((q) => [q.id, q.answer])), wrong = Object.fromEntries(qs.map((q) => [q.id, q.type === 'numeric' ? -999 : (q.answer + 1) % q.options.length]));
const fb = (answers, times, before) => feedback({ marks: mark(mock, answers, times), minutes: 8, before });

test('feedback fits the paper: empty, perfect, all wrong, and against earlier papers', () => {
  assert.deepEqual(fb({}).plan, []); assert.match(fb({}).head, /did not answer/);
  const best = fb(key, {}, [{ pct: 60, submitted: 1 }]); assert.deepEqual(best.fix, []); assert.match(best.head, /up 40 points on your recent average of 60%/);
  const bad = fb(wrong, Object.fromEntries(qs.map((q) => [q.id, 3])));
  assert.ok(bad.fix.length); assert.ok(bad.habits.some((h) => /guessing/.test(h))); assert.ok(bad.habits.some((h) => /cost you/.test(h))); assert.equal(bad.plan.length, 3);
  for (const x of [best, bad]) assert.ok(!/undefined|NaN|null/.test(JSON.stringify(x)));
});
test('streaks and topic totals', () => {
  const now = Date.UTC(2026, 11, 29, 6), day = 86400000, row = (d, right) => ({ submitted: now - d * day, topics: [{ topic: 'A', total: 4, right, wrong: 4 - right, time: 0 }] });
  assert.equal(streak([row(0, 1), row(1, 1), row(3, 1)], now), 2); assert.equal(streak([row(1, 1)], now), 1); assert.equal(streak([row(2, 1)], now), 0);
  assert.equal(topicTable([row(0, 1), row(1, 3)])[0].pct, 50);
});
