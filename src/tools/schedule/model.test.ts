import assert from 'node:assert/strict';
import test from 'node:test';
import type { Section } from '../../lib/data.ts';
import { pick, rank, times, withSection } from './model.ts';

const section = (number: string, room: number): Section =>
  [number, [], 0, [[0, 600, 680, room, 1], [2, 600, 680, room, 1], [3, 480, 590, room, 1]], 0, 30];

test('search puts codes before titles and whole words before fragments', () => {
  assert.ok(rank('engl', 'ENGL2101', 'Grammar in Context') > rank('engl', 'ARAB6117', 'Arabic Reading in English Texts'));
  assert.ok(rank('cal', 'MATH2107', 'Calculus (1)') > rank('cal', 'PHYS1000', 'Physical World'));
  assert.equal(rank('math 2107', 'MATH2107', 'Calculus (1)'), 4);
  assert.equal(rank('  ', 'MATH2107', 'Calculus (1)'), 0);
  assert.equal(rank('zzz', 'MATH2107', 'Calculus (1)'), 0);
});

test('choosing another section of the same times brings its own rooms', () => {
  const [a, b] = [section('01', 5), section('02', 9)];
  const option = { course: 0, code: 'A', sections: [a, b], meetings: a[3], exam: 0 as const };
  const other = withSection(option, '02');
  assert.equal(pick(other), 'A-02');
  assert.equal(other.meetings[0][3], 9);
  assert.equal(withSection(option, '77'), option);
});

test('days that share a time are written once', () => {
  assert.deepEqual(times(section('01', 1)), [['10:00–11:20', [0, 2]], ['08:00–09:50', [3]]]);
});
