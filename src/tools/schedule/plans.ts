// Degree plans of the Department of English and Translation, copied by hand from the signed PDFs at
// https://www.squ.edu.om/art/Departments/English-Language-and-Literature-Department/Academic-Program
// (read 2026-12-20). The PDFs are scans, so a new plan has to be read and typed in, then checked
// against its printed credit totals in plans.test.ts.

/** The categories the plans themselves use. `maybe` is our own: see `Plan.maybe`. */
export type Role =
  | 'universityRequirement' | 'universityElective' | 'collegeRequirement' | 'collegeElective' | 'maybe'
  | 'departmentRequirement' | 'departmentElective' | 'majorRequirement' | 'specializationRequirement';

export interface Plan {
  id: string;
  name: { en: string; ar: string };
  /** First year of study the plan applies to. */
  from: number;
  pdf: string;
  collegeRequirement: string[];
  collegeElective: string[];
  /** Likely college electives: the 2024 plans ask for one but do not say which courses count. */
  maybe: string[];
  departmentRequirement: string[];
  departmentElective: string[];
  majorRequirement: string[];
  specializationRequirement: string[];
}

/** codes('ENGL', '4560-4562 4590') is ENGL4560, ENGL4561, ENGL4562 and ENGL4590. */
export const codes = (subject: string, numbers: string): string[] =>
  numbers.split(' ').flatMap((part) => {
    const [first, last = first] = part.split('-').map(Number);
    return Array.from({ length: last - first + 1 }, (_, i) => `${subject}${first + i}`);
  });

const language = codes('LANC', '1102-1104 1118-1120');
const collegeRequirement = ['PHIL1100', 'COMP2010', 'ARAB2031', 'ARAB2032'];
const collegeElective = [
  'ARAB1363', 'ARAB1791', 'HIST2020', 'HIST4420', 'GEOG1100', 'GEOG1200', 'SOCY3001', 'SOCY3002',
  'INFO3710', 'MASS1114', 'TOUR1053', 'TOUR1054', 'THAR2012', 'THAR2022', 'ARCH1140', 'ENGL1530',
];

const department2023 = [...language, ...codes('ENGL', '2108 3127 3128 3329 4329'), ...codes('TRAN', '2321 2322')];
const department2018 = [...department2023, 'ENGL4420'];
const electives2018 = codes('ENGL', '4560-4582 4590-4593 4595');
const electives2023 = [...electives2018, ...codes('ENGL', '4596-4599')];

const department2024 = [...language, ...codes('ENGL', '2101 2203 3105'), 'TRAN2110'];
const electives2024 = [...codes('ENGL', '4760-4784'), ...codes('TRAN', '4790-4795')];
const english2024 = codes('ENGL', '2102 2110 2141 2210 2242 2243 3104 3113 3114 3144 3206 3207 3210 3245');

const folder = 'https://www.squ.edu.om/Portals/12/departments/english/studyPlan/';
const older = { collegeRequirement, collegeElective, maybe: [], specializationRequirement: [] };
const newer = {
  from: 2024, collegeRequirement, collegeElective: [], maybe: collegeElective,
  departmentRequirement: department2024, departmentElective: electives2024,
};

export const plans: Plan[] = [
  {
    ...older, id: 'english-2018', from: 2018, pdf: `${folder}DegreePlanBAEnglisLanguageandLiterature2018.pdf`,
    name: { en: 'English', ar: 'الإنجليزية' },
    departmentRequirement: department2018, departmentElective: electives2018,
    majorRequirement: codes('ENGL',
      '2211 2217 2320 2327 3129 3214 3215 3218 3219 3220 3328 3419 4219-4222 4230 4235'),
  },
  {
    ...older, id: 'english-2023', from: 2023, pdf: `${folder}DegreePlanBAEnglishLanguageandLiterature2023After.pdf`,
    name: { en: 'English', ar: 'الإنجليزية' },
    departmentRequirement: department2023, departmentElective: electives2023,
    majorRequirement: codes('ENGL',
      '2211 2217 2320 2327 3214 3215 3218 3219 3220 3328 3419 4219-4222 4230 4235 4480 4490'),
  },
  {
    ...newer, id: 'literature-2024', pdf: `${folder}DegreePlanLiterature2024.pdf`,
    name: { en: 'Literature', ar: 'الأدب' },
    majorRequirement: english2024,
    specializationRequirement: codes('ENGL', '4141-4144 4147 4245-4247 4300'),
  },
  {
    ...newer, id: 'linguistics-2024', pdf: `${folder}DegreePlanLinguistics2024.pdf`,
    name: { en: 'Linguistics', ar: 'اللغويات' },
    majorRequirement: english2024,
    specializationRequirement: codes('ENGL', '4110 4112-4114 4117 4228 4229 4300 4317'),
  },
  {
    ...newer, id: 'intercultural-2024', pdf: `${folder}DegreePlanInterculturalCommunication2024.pdf`,
    name: { en: 'Intercultural Communication', ar: 'التواصل بين الثقافات' },
    majorRequirement: english2024,
    specializationRequirement: codes('ENGL', '4121-4124 4127 4225-4227 4300'),
  },
  {
    ...newer, id: 'writing-2024', pdf: `${folder}DegreePlanCreativeWriting2024.pdf`,
    name: { en: 'Creative Writing', ar: 'الكتابة الإبداعية' },
    majorRequirement: english2024,
    specializationRequirement: codes('ENGL', '4131-4134 4137 4234 4236 4237 4300'),
  },
  {
    ...older, id: 'translation-2018', from: 2018, pdf: `${folder}DegreePlanTranslation2018.pdf`,
    name: { en: 'Translation', ar: 'الترجمة' },
    departmentRequirement: department2018, departmentElective: electives2018,
    majorRequirement: ['ENGL2134', ...codes('TRAN',
      '2031 2032 2121 2220 2222 3031 3032 3123 3223 3421 3422 4421 4422 4424 4621 4622 4821 4823')],
  },
  {
    ...older, id: 'translation-2023', from: 2023, pdf: `${folder}DegreePlanBATranslation2023.pdf`,
    name: { en: 'Translation', ar: 'الترجمة' },
    departmentRequirement: department2023, departmentElective: electives2023,
    majorRequirement: ['ENGL2134', 'ENGL4420', ...codes('TRAN',
      '2031 2032 2121 2220 2222 3031 3032 3123 3223 3421 3422 4421 4422 4424 4428 4621 4622 4823')],
  },
  {
    ...newer, id: 'translation-2024', pdf: `${folder}DegreePlanBATranslation2024.pdf`,
    name: { en: 'Translation', ar: 'الترجمة' },
    majorRequirement: ['ENGL3206', ...codes('TRAN',
      '2120 2130 2210 2230 2240 3120 3130 3140 3150 3210 3220 3230 3240 4110 4120 4130 4140 4210 4220 4230 4240')],
    specializationRequirement: [],
  },
];

/** The roles a plan lists, electives first: that is what students come looking for. */
export const listed = [
  'departmentElective', 'collegeElective', 'maybe',
  'specializationRequirement', 'majorRequirement', 'departmentRequirement', 'collegeRequirement',
] as const;

/** What a course counts as. University-wide roles come from SIS and hold without a plan. */
export function roleOf(code: string, flags: number, plan?: Plan): Role | undefined {
  const own = plan && listed.find((role) => plan[role].includes(code));
  if (own) return own;
  return flags & 4 ? 'universityRequirement' : flags & 2 ? 'universityElective' : undefined;
}
