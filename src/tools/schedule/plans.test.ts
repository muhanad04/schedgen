import assert from 'node:assert/strict';
import test from 'node:test';
import { codes, listed, plans, roleOf } from './plans.ts';

// Printed on each plan: credits of department, major and specialization requirements, and how many
// electives its lists offer. Courses are worth 3 credits unless named here.
const other: Record<string, number> = {
  COMP2010: 2, TRAN4821: 2, ENGL4300: 2,
  ENGL4147: 2, ENGL4247: 2, ENGL4117: 2, ENGL4317: 2, ENGL4127: 2, ENGL4227: 2, ENGL4137: 2, ENGL4237: 2,
};
const printed: Record<string, [department: number, major: number, specialization: number, electives: number]> = {
  'english-2018': [42, 54, 0, 28], 'english-2023': [39, 57, 0, 32],
  'literature-2024': [30, 42, 24, 31], 'linguistics-2024': [30, 42, 24, 31],
  'intercultural-2024': [30, 42, 24, 31], 'writing-2024': [30, 42, 24, 31],
  'translation-2018': [42, 56, 0, 28], 'translation-2023': [39, 59, 0, 32], 'translation-2024': [30, 66, 0, 31],
};
// TRAN2121 went from 3 credits to 2 in the 2023 plan.
const credits = (list: string[], from = 0) =>
  list.reduce((sum, code) => sum + (code === 'TRAN2121' && from === 2023 ? 2 : other[code] ?? 3), 0);

test('every plan adds up to the credits printed on it', () => {
  assert.deepEqual(plans.map((p) => p.id).sort(), Object.keys(printed).sort());
  for (const plan of plans) {
    assert.deepEqual([credits(plan.departmentRequirement), credits(plan.majorRequirement, plan.from),
      credits(plan.specializationRequirement), plan.departmentElective.length], printed[plan.id], plan.id);
    assert.equal(credits(plan.collegeRequirement), 11, plan.id);
    assert.equal(plan.collegeElective.length + plan.maybe.length, 16, plan.id);
  }
});

test('no course is in two lists of one plan, and every code is well formed', () => {
  for (const plan of plans) {
    const all = listed.flatMap((role) => plan[role]);
    assert.equal(new Set(all).size, all.length, plan.id);
    for (const code of all) assert.match(code, /^[A-Z]{4}\d{4}$/);
  }
});

test('the same course counts differently between plans', () => {
  const [plan2018] = plans;
  const plan2024 = plans.find((p) => p.id === 'literature-2024');
  assert.equal(roleOf('THAR2012', 0, plan2018), 'collegeElective');
  assert.equal(roleOf('THAR2012', 0, plan2024), 'maybe');
  assert.equal(roleOf('ENGL4577', 0, plan2018), 'departmentElective');
  assert.equal(roleOf('ENGL4577', 0, plan2024), undefined);
  assert.equal(roleOf('CHEM1200', 2), 'universityElective');
  assert.deepEqual(codes('ENGL', '4560-4562 4590'), ['ENGL4560', 'ENGL4561', 'ENGL4562', 'ENGL4590']);
});
