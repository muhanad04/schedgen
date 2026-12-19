import assert from 'node:assert/strict';
import test from 'node:test';
import { searcher } from './search.ts';

const courses = [
  ['ARAB2031', 'Arabic Language Skills (1)', 'مهارات اللغة العربية(1)'],
  ['ARAB2032', 'Arabic Language Skills (2)', 'مهارات اللغة العربية(2)'],
  ['ARAB6117', 'Arabic Reading in English Texts'],
  ['ENGL4571', 'Aspects of Psycholinguistics'],
  ['ENGL4573', 'Special Topic in Linguistics'],
  ['ENGL4577', 'Language & Culture'],
  ['ENGL4783', 'Special Topics in Second Language Learning'],
  ['HIST1010', 'Oman and Islamic Civilization', 'عمان والحضارة الإسلامية'],
  ['MATH2107', 'Calculus (1)'],
  ['PHYS2107', 'Physics For Engineering (1)'],
].map(([code, ...titles]) => ({ code, titles }));
const search = searcher(courses);
const find = (query: string) => search(query).map((i) => courses[i].code);

test('a subject on its own lists that subject and nothing else', () => {
  assert.deepEqual(find('engl'), ['ENGL4571', 'ENGL4573', 'ENGL4577', 'ENGL4783']);
});

test('words after a subject narrow it down, in any order and unfinished', () => {
  assert.deepEqual(find('engl special topic in'), ['ENGL4573', 'ENGL4783']);
  assert.deepEqual(find('ENGL topics special'), ['ENGL4783']);
  assert.deepEqual(find('engl lang cul'), ['ENGL4577']);
  assert.deepEqual(find('special topic second'), ['ENGL4783']);
});

test('codes are found however they are written', () => {
  for (const query of ['engl4577', 'ENGL 4577', 'engl-4577', '4577']) assert.deepEqual(find(query), ['ENGL4577'], query);
  assert.deepEqual(find('engl 45'), ['ENGL4571', 'ENGL4573', 'ENGL4577']);
  assert.deepEqual(find('2107'), ['MATH2107', 'PHYS2107']);
  assert.deepEqual(find('engl 4 special'), ['ENGL4573', 'ENGL4783']);
  assert.deepEqual(find('calc 1'), ['MATH2107']);
});

test('a full subject name reaches its courses', () => {
  assert.deepEqual(find('english special topic'), ['ENGL4573', 'ENGL4783']);
  assert.equal(find('english')[0], 'ARAB6117');
  assert.ok(find('english').includes('ENGL4577'));
});

test('roman numerals and numbers are the same', () => {
  assert.deepEqual(find('arabic language skills II'), ['ARAB2032']);
  assert.deepEqual(find('arab skills 2'), ['ARAB2032']);
});

test('spelling is forgiven only when nothing matches', () => {
  assert.deepEqual(find('calclus'), ['MATH2107']);
  assert.deepEqual(find('engl psycholingustics'), ['ENGL4571']);
  assert.deepEqual(find('engl specail topic'), ['ENGL4573', 'ENGL4783']);
  assert.deepEqual(find('zzzz'), []);
  assert.deepEqual(find('   '), []);
});

test('Arabic works without marks, hamzas or the article', () => {
  assert.deepEqual(find('مهارات اللغه 2'), ['ARAB2032']);
  assert.deepEqual(find('حضارة اسلامية'), ['HIST1010']);
  assert.deepEqual(find('الحضارة الاسلاميه'), ['HIST1010']);
  assert.deepEqual(find('عربية 1'), ['ARAB2031']);
});
