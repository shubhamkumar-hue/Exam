import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildResult, checkMock, cleanState, mark, priceFor, publicPaper, sectionWindows, withExamRules } from '../shared/engine.js';

const mock = JSON.parse(fs.readFileSync(new URL('../fixtures/mocks/sample-bank-01.json', import.meta.url)));
const { exams } = JSON.parse(fs.readFileSync(new URL('../fixtures/exams.json', import.meta.url)));
const sec = (id, duration_min) => ({ id, name: id, duration_min, questions: [] });

test('locked sections run back to back', () => {
  assert.deepEqual(sectionWindows(mock).map((w) => [w.start, w.end]), [[0, 300000], [300000, 480000]]);
});
test('free papers share one window', () => {
  const w = sectionWindows({ duration_min: 60, section_mode: 'free', sections: [sec('a', 20), sec('b', null)] });
  assert.deepEqual(w.map((x) => [x.start, x.end, x.group]), [[0, 3600000, 1], [0, 3600000, 1]]);
});
test('a locked section after shared ones takes only its own time', () => {
  const w = sectionWindows({ duration_min: 210, section_mode: 'locked', sections: [sec('a', null), sec('b', null), sec('c', 35)] });
  assert.deepEqual(w.map((x) => [x.start / 60000, x.end / 60000]), [[0, 175], [0, 175], [175, 210]]);
});
test('the paper sent to students has no answers', () => {
  const text = JSON.stringify(publicPaper(mock));
  for (const k of ['"answer"', 'explanation', '"tip"', 'reference', 'past_year', '"topic"']) assert.ok(!text.includes(k), k);
});
test('marking: right, wrong, skipped and typed answers', () => {
  const r = mark(mock, { 'sb1-1': 1, 'sb1-2': 0, 'sb1-8': '25.0', 'sb1-6': 2 });
  assert.equal(r.score, 2.75); assert.equal(r.right, 3); assert.equal(r.wrong, 1); assert.equal(r.skipped, 4); assert.equal(r.max, 8); assert.equal(r.lost, 0.25);
});
test('option 0 counts as an answer', () => assert.equal(mark(mock, { 'sb1-3': 0 }).right, 1));
test('only max_attempts answers count, and the maximum follows', () => {
  const m = structuredClone(mock); m.sections[0].max_attempts = 2;
  const r = mark(m, { 'sb1-1': 1, 'sb1-2': 2, 'sb1-3': 0 });
  assert.equal(r.score, 2); assert.equal(r.notCounted, 1); assert.equal(r.max, 5);
});
test('BPSC rule: choosing "not attempted" is free, an unmarked question is not', () => {
  const m = withExamRules(mock, { skip_option: { text: { en: 'Question not attempted' }, blank_negative: 0.3333 } });
  const answers = cleanState(m, { answers: { 'sb1-1': 1, 'sb1-2': 'skip', 'sb1-3': 'skip', 'sb1-4': 'skip', 'sb1-5': 'skip', 'sb1-6': 'skip' } }).answers;
  const r = mark(m, answers);
  assert.equal(r.right, 1); assert.equal(r.skipped, 5); assert.equal(r.blank, 2); assert.equal(r.score, 0.33); assert.equal(r.accuracy, 100);
  assert.deepEqual(cleanState(mock, { answers: { 'sb1-2': 'skip' } }).answers, {});
  assert.equal(mark(mock, {}).score, 0);
});
test('bad answers from the browser are dropped', () => {
  const s = cleanState(mock, { answers: { 'sb1-1': 9, 'sb1-2': '2', x: 1, 'sb1-8': 'abc', 'sb1-3': 0 }, marked: ['sb1-1', 'x'] });
  assert.deepEqual(s.answers, { 'sb1-3': 0 }); assert.deepEqual(s.marked, ['sb1-1']);
});
test('results carry solutions for every question', () => {
  const r = buildResult(mock, { id: 'a', started: 0, submitted: 1, state: { answers: {} } });
  assert.equal(Object.keys(r.solutions).length, 8);
});
test('content check passes the sample and catches a wrong answer index', () => {
  assert.deepEqual(checkMock(mock, exams), []);
  const m = structuredClone(mock); m.sections[0].questions[0].answer = 5;
  assert.equal(checkMock(m, exams).length, 1);
});
test('three or more mocks cost 20% less', () => {
  assert.deepEqual(priceFor([20, 20]), { full: 40, amount: 40 });
  assert.deepEqual(priceFor([30, 30, 30]), { full: 90, amount: 72 });
});
