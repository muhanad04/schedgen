import assert from 'node:assert/strict';
import test from 'node:test';
import type { Course, Section } from '../../lib/data.ts';
import { generate } from '../../lib/generate.ts';
import { calm, credits, dress, pick, shortName, times, withSection } from './model.ts';

const section = (number: string, room: number): Section =>
  [number, [], [], [[0, 600, 680, room, 1], [2, 600, 680, room, 1], [3, 480, 590, room, 1]], 0, 30];

test('choosing another section of the same times brings its own rooms', () => {
  const [a, b] = [section('01', 5), section('02', 9)];
  const option = { course: 0, code: 'A', sections: [a, b], meetings: a[3], exams: [] };
  const other = withSection(option, '02');
  assert.equal(pick(other), 'A-02');
  assert.equal(other.meetings[0][3], 9);
  assert.equal(withSection(option, '77'), option);
});

test('credits count only the alternative a timetable uses', () => {
  const course = (code: string, value: number, day: number): Course =>
    [code, code, value, 0, 0, 0, [['01', [], [], [[day, 600, 680, 0, 1]], 0, 30]]];
  const courses = [course('A', 3, 0), course('B', 4, 1), course('C', 2, 2)];
  const { best, options } = generate([courses[0], [courses[1], courses[2]]]);
  const totals = best.map((picks) => credits(picks.map((i, slot) => {
    const option = options[slot][i];
    return { ...option, course: courses.findIndex((c) => c[0] === option.code) };
  }), courses));
  assert.deepEqual(totals.sort(), [5, 7]);
});

test('names in capitals are set in normal case, others are left alone', () => {
  assert.equal(calm('SARA BAKHIT OBAID AL-SHEYADI'), 'Sara Bakhit Obaid Al-Sheyadi');
  assert.equal(calm('ISSA MOHAMMED MUSLEM Al Rawahi'), 'Issa Mohammed Muslem Al Rawahi');
  assert.equal(calm("Patricia Geraldine Mc Manus, J. O'BRIEN"), "Patricia Geraldine Mc Manus, J. O'Brien");
  assert.equal(calm('سناء طاهر الجمالية'), 'سناء طاهر الجمالية');
});

test('a short name is the first and the last, with the words that belong to them', () => {
  const short: Record<string, string> = {
    'SARA BAKHIT OBAID AL SHEYADI': 'Sara Al Sheyadi', 'SANA TAHER ALI AL-JAMALI': 'Sana Al-Jamali',
    'Dr. OMAR ABDUL AZIZ YAHYA AL KINDI': 'Omar Al Kindi', 'Prof. Abdul Rahman Said Nasser': 'Abdul Rahman Nasser',
    'Patricia Geraldine Mc Manus': 'Patricia Mc Manus', 'MOUNIR BEN JILANI ZID': 'Mounir Zid',
    'AL Hanoof Saif Sulaiman Al Farsi': 'Al Hanoof Al Farsi', 'MOHAMED A. HAMAD HESEIN': 'Mohamed Hesein',
    'ZIAD AWWAD A. ABU HAMMAD': 'Ziad Abu Hammad', 'MOHAMMED SAJEED': 'Mohammed Sajeed', 'Abdul Wahab': 'Abdul Wahab',
    'MAEN (MOHAMMAD ALI) S': 'Maen S', 'ALYA ABDUL SATTAR YAQOOB AL- HASHIM': 'Alya Al-Hashim',
    'سناء طاهر علي الجمالية': 'سناء الجمالية', 'الدكتور مون فاي تشان': 'مون تشان', 'أ.د. شريفه سالم علي آل سعيد': 'شريفه آل سعيد',
    'محمد نور الدين محمد عيد المنجد': 'محمد المنجد', 'نور الدين محمد الشيخ عثمان': 'نور الدين عثمان',
    'محمد كمال سالم عبدالحميد ابو زيد': 'محمد ابو زيد', 'عبد الله سالم الحارثي': 'عبد الله الحارثي',
    'وفاء محمد معوض عبد العال': 'وفاء عبد العال', 'خوار محمود . .': 'خوار محمود', 'ميان محمد وسيم - - إقبال': 'ميان إقبال',
  };
  for (const [full, expected] of Object.entries(short)) assert.equal(shortName(full), expected);
});

test('days that share a time are written once', () => {
  assert.deepEqual(times(section('01', 1)), [['10:00–11:20', [0, 2]], ['08:00–09:50', [3]]]);
});

test('a course keeps its cloth while others come and go', () => {
  const first = dress([['A'], ['B'], ['C']], {});
  assert.deepEqual(first, { A: 0, B: 1, C: 2 });
  assert.deepEqual(dress([['A'], ['C']], first), { A: 0, C: 2 });
  assert.deepEqual(dress([['A'], ['C'], ['D']], { A: 0, C: 2 }), { A: 0, C: 2, D: 1 });
});

test('alternatives share a cloth, and no two slots do', () => {
  assert.deepEqual(dress([['A', 'B'], ['C']], { A: 1 }), { A: 1, B: 1, C: 0 });
  assert.deepEqual(dress([['B'], ['C']], { A: 1, B: 1, C: 0 }), { B: 1, C: 0 });
});
