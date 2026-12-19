// Finds every clash-free combination of one section per course.
// Clashes are precomputed once per pair of options, so the search itself is only bit tests.
import type { Course, Exam, Meeting, Section } from './data.ts';

export interface Block {
  day: number;
  start: number;
  end: number;
}

/** A course, or several of which exactly one is wanted. */
export type Choice = Course | Course[];

/** Sections of one course that meet at exactly the same times are one choice. */
export interface Option {
  /** position of the choice in the input */
  course: number;
  code: string;
  sections: Section[];
  meetings: Meeting[];
  exams: Exam[];
}

export interface Filters {
  blocked?: Block[];
  /** course code -> the only section numbers allowed */
  pinned?: Record<string, string[]>;
  excluded?: Record<string, string[]>;
  avoidExamClashes?: boolean;
}

export interface Preferences {
  /** minute of day before which classes are unwelcome, 0 to ignore */
  notBefore?: number;
  /** relative importance, 0 to ignore */
  freeDays?: number;
  shortGaps?: number;
}

export interface Problem {
  /** 'filtered': the filters removed every section; 'clash': two courses never fit together. */
  kind: 'filtered' | 'clash' | 'combination';
  courses: string[];
}

export interface Result {
  options: Option[][];
  /** Best first. Each entry holds one option index per course, in input order. */
  best: number[][];
  total: number;
  /** True when the search stopped early, so `total` is a lower bound. */
  truncated: boolean;
  /** course code -> how many schedules use it */
  counts: Record<string, number>;
  problem?: Problem;
}

export const overlaps = (a: Block, b: Block) => a.day === b.day && a.start < b.end && b.start < a.end;

const block = ([day, start, end]: Meeting): Block => ({ day, start, end });

const examsClash = (a: Exam[], b: Exam[]) =>
  a.some((x) => b.some((y) => x[0] === y[0] && x[1] < y[2] && y[1] < x[2]));

export function optionsFor(course: Course, index: number, filters: Filters = {}): Option[] {
  const [code, , , , , , sections] = course;
  const pinned = filters.pinned?.[code];
  const excluded = filters.excluded?.[code];
  const groups = new Map<string, Option>();
  for (const section of sections) {
    const [number, , exams, meetings] = section;
    if (pinned?.length && !pinned.includes(number)) continue;
    if (excluded?.includes(number)) continue;
    if (meetings.some((m) => filters.blocked?.some((b) => overlaps(block(m), b)))) continue;
    const key = JSON.stringify([meetings.map(([d, s, e]) => [d, s, e]), exams]);
    const group = groups.get(key);
    if (group) group.sections.push(section);
    else groups.set(key, { course: index, code, sections: [section], meetings, exams });
  }
  return [...groups.values()];
}

export interface ExamWarning {
  /** 'time': exams overlap; 'day': they only share a date. */
  level: 'time' | 'day';
  date: number;
  /** positions in the input */
  at: number[];
}

/** What a student should know about a set of exams, worst first. */
export function examWarnings(exams: Exam[][]): ExamWarning[] {
  const dates = new Map<number, number[]>();
  exams.forEach((own, i) => {
    for (const date of new Set(own.map((exam) => exam[0]))) dates.set(date, [...(dates.get(date) ?? []), i]);
  });
  const warnings: ExamWarning[] = [];
  for (const [date, at] of dates) {
    if (at.length < 2) continue;
    const on = (i: number) => exams[i].filter((exam) => exam[0] === date);
    const overlapping = at.filter((i) => at.some((j) => i !== j && examsClash(on(i), on(j))));
    if (overlapping.length) warnings.push({ level: 'time', date, at: overlapping });
    if (at.length > overlapping.length) warnings.push({ level: 'day', date, at });
  }
  return warnings.sort((a, b) => Number(a.level === 'day') - Number(b.level === 'day') || a.date - b.date);
}

export const alternativesOf = (choice: Choice): Course[] =>
  typeof choice[0] === 'string' ? [choice as Course] : (choice as Course[]);

/** Whether a section time could replace another without touching the rest of a schedule. */
export const fitsBeside = (option: Option, others: Option[], exams: boolean) =>
  others.every((other) => !clash(option, other, exams));

function clash(a: Option, b: Option, exams: boolean): boolean {
  if (exams && examsClash(a.exams, b.exams)) return true;
  return a.meetings.some((m) => b.meetings.some((n) => overlaps(block(m), block(n))));
}

/** Higher is better. Online rooms still occupy time but do not count as a day on campus. */
export function score(chosen: Option[], prefs: Preferences, onCampus: (m: Meeting) => boolean): number {
  const days: Meeting[][] = [[], [], [], [], [], [], []];
  for (const option of chosen) for (const m of option.meetings) days[m[0]].push(m);
  const { notBefore = 0, freeDays = 1, shortGaps = 1 } = prefs;
  let total = 0;
  for (const day of days) {
    if (!day.length) continue;
    day.sort((a, b) => a[1] - b[1]);
    if (notBefore) total -= Math.max(0, notBefore - day[0][1]) * 3;
    const campus = day.filter(onCampus);
    if (!campus.length) continue;
    total -= freeDays * 240;
    for (let i = 1; i < campus.length; i++) total -= shortGaps * Math.max(0, campus[i][1] - campus[i - 1][2]);
  }
  return total;
}

export function generate(
  courses: Choice[],
  filters: Filters = {},
  prefs: Preferences = {},
  onCampus: (m: Meeting) => boolean = () => true,
  { keep = 200, maxSteps = 3_000_000 } = {},
): Result {
  const label = (i: number) => alternativesOf(courses[i]).map((c) => c[0]).join(' / ');
  const options = courses.map((choice, i) => alternativesOf(choice).flatMap((c) => optionsFor(c, i, filters)));
  const result: Result = { options, best: [], total: 0, truncated: false, counts: {} };
  if (!courses.length) return result;

  const emptied = courses.map((_, i) => i).filter((i) => !options[i].length).map(label);
  if (emptied.length) return { ...result, problem: { kind: 'filtered', courses: emptied } };

  const flat = options.flat();
  const offsets = options.map((_, i) => options.slice(0, i).reduce((n, o) => n + o.length, 0));
  const exams = filters.avoidExamClashes ?? false;
  const fits = new Uint8Array(flat.length * flat.length);
  for (let a = 0; a < flat.length; a++)
    for (let b = a + 1; b < flat.length; b++)
      if (flat[a].course !== flat[b].course && !clash(flat[a], flat[b], exams))
        fits[a * flat.length + b] = fits[b * flat.length + a] = 1;

  // Choosing the most constrained course first prunes the search soonest.
  const order = options.map((_, i) => i).sort((a, b) => options[a].length - options[b].length);
  const chosen: number[] = [];
  const top: { score: number; picks: number[] }[] = [];
  let steps = 0;

  const record = () => {
    result.total++;
    for (const id of chosen) result.counts[flat[id].code] = (result.counts[flat[id].code] ?? 0) + 1;
    const value = score(chosen.map((id) => flat[id]), prefs, onCampus);
    if (top.length === keep && value <= top[keep - 1].score) return;
    const picks = new Array<number>(courses.length);
    for (const id of chosen) picks[flat[id].course] = id - offsets[flat[id].course];
    let low = 0;
    let high = top.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (top[mid].score >= value) low = mid + 1;
      else high = mid;
    }
    top.splice(low, 0, { score: value, picks });
    if (top.length > keep) top.pop();
  };

  const search = (depth: number) => {
    if (depth === order.length) return record();
    const course = order[depth];
    for (let i = 0; i < options[course].length; i++) {
      if (++steps > maxSteps) {
        result.truncated = true;
        return;
      }
      const id = offsets[course] + i;
      if (chosen.some((other) => !fits[id * flat.length + other])) continue;
      chosen.push(id);
      search(depth + 1);
      chosen.pop();
    }
  };
  search(0);
  result.best = top.map((entry) => entry.picks);

  if (!result.total && !result.truncated) {
    for (let a = 0; a < courses.length; a++)
      for (let b = a + 1; b < courses.length; b++)
        if (!options[a].some((_, i) => options[b].some((_, j) => fits[(offsets[a] + i) * flat.length + offsets[b] + j])))
          return { ...result, problem: { kind: 'clash', courses: [label(a), label(b)] } };
    result.problem = { kind: 'combination', courses: courses.map((_, i) => label(i)) };
  }
  return result;
}
