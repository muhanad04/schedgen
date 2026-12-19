import assert from 'node:assert/strict';
import test from 'node:test';
import type { Course, Exam, Meeting, Section } from './data.ts';
import { examWarnings, generate } from './generate.ts';

const at = (day: number, start: number, end: number): Meeting => [day, start * 60, end * 60, 0, 0];
const section = (number: string, meetings: Meeting[], ...exams: Exam[]): Section =>
  [number, [], exams, meetings, 0, 30];
const course = (code: string, ...sections: Section[]): Course => [code, code, 3, 0, 0, 0, sections];

test('returns only clash-free combinations; touching times are fine', () => {
  const result = generate([
    course('A', section('1', [at(0, 8, 10)]), section('2', [at(0, 10, 12)])),
    course('B', section('1', [at(0, 9, 10)]), section('2', [at(0, 12, 13)])),
  ]);
  assert.equal(result.total, 3);
  assert.equal(result.best.length, 3);
});

test('sections with identical times count once', () => {
  const result = generate([course('A', section('1', [at(0, 8, 10)]), section('2', [at(0, 8, 10)]))]);
  assert.equal(result.total, 1);
  assert.deepEqual(result.options[0][0].sections.map((s) => s[0]), ['1', '2']);
});

test('blocked, pinned and excluded sections are removed, and an emptied course is named', () => {
  const a = course('A', section('1', [at(0, 8, 10)]), section('2', [at(1, 8, 10)]));
  assert.equal(generate([a], { blocked: [{ day: 0, start: 540, end: 600 }] }).total, 1);
  assert.equal(generate([a], { pinned: { A: ['2'] } }).options[0][0].sections[0][0], '2');
  assert.deepEqual(generate([a], { excluded: { A: ['1', '2'] } }).problem, { kind: 'filtered', courses: ['A'] });
});

test('names the two courses that can never fit, including by exam time', () => {
  const exam: Exam = [20270101, 480, 600];
  const a = course('A', section('1', [at(0, 8, 9)], exam));
  const b = course('B', section('1', [at(1, 8, 9)], exam));
  assert.deepEqual(generate([a, b], { avoidExamClashes: true }).problem, { kind: 'clash', courses: ['A', 'B'] });
  assert.equal(generate([a, b]).total, 1);
});

test('ranks fewer campus days and shorter gaps first', () => {
  const a = course('A', section('1', [at(0, 8, 10)]));
  const b = course('B', section('far', [at(0, 16, 18)]), section('next', [at(0, 10, 12)]),
    section('otherDay', [at(1, 8, 10)]));
  const result = generate([a, b]);
  const ranked = result.best.map((picks) => result.options[1][picks[1]].sections[0][0]);
  assert.deepEqual(ranked, ['next', 'otherDay', 'far']);
});

test('reports truncation instead of running forever', () => {
  const many = (code: string, day: number) =>
    course(code, ...Array.from({ length: 30 }, (_, i) => section(String(i), [at(day, i % 12, (i % 12) + 1)],
      [20270000 + i, day * 100, day * 100 + 1])));
  const result = generate([many('A', 0), many('B', 1), many('C', 2)], {}, {}, undefined,
    { keep: 5, maxSteps: 100 });
  assert.equal(result.truncated, true);
  assert.ok(result.best.length <= 5);
});

test('takes exactly one of several alternative courses, and counts each', () => {
  const a = course('A', section('1', [at(0, 8, 10)]));
  const b = course('B', section('1', [at(0, 9, 11)]));
  const c = course('C', section('1', [at(1, 8, 10)]), section('2', [at(0, 9, 10)]));
  const result = generate([a, [b, c]]);
  assert.equal(result.total, 1);
  assert.deepEqual(result.counts, { A: 1, C: 1 });
  assert.equal(result.options[1][result.best[0][1]].code, 'C');
  assert.deepEqual(generate([a, [b, c]], { excluded: { B: ['1'], C: ['1', '2'] } }).problem,
    { kind: 'filtered', courses: ['B / C'] });
});

test('warns about exams at the same time, and separately about the same day', () => {
  const day = 20270525;
  assert.deepEqual(examWarnings([[[day, 480, 660]], [], [[day, 600, 720]], [[day, 840, 960]], [[day + 1, 480, 660]]]), [
    { level: 'time', date: day, at: [0, 2] },
    { level: 'day', date: day, at: [0, 2, 3] },
  ]);
  assert.deepEqual(examWarnings([[[day, 480, 660]], [[day, 660, 780]]]), [{ level: 'day', date: day, at: [0, 1] }]);
  // Two sittings of one course are not a clash, and a second sitting is checked like the first.
  assert.deepEqual(examWarnings([[[day, 480, 660], [day, 690, 870]]]), []);
  assert.deepEqual(examWarnings([[[day, 480, 660], [day + 1, 480, 660]], [[day + 1, 600, 720]]]),
    [{ level: 'time', date: day + 1, at: [0, 1] }]);
});
