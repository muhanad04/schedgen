// Plain helpers for the schedule generator: no DOM, no Solid.
import type { Course, Meeting, Schedule, Section } from '../../lib/data.ts';
import type { Option, Preferences } from '../../lib/generate.ts';

export type Sort = 'best' | 'fewest' | 'late' | 'gaps';

/** Each sort is a scoring rule, so it ranks every combination and not only a shortlist. */
export const preferences: Record<Sort, Preferences> = {
  best: { freeDays: 1, shortGaps: 1 },
  fewest: { freeDays: 20, shortGaps: 1 },
  late: { notBefore: 720, freeDays: 0, shortGaps: 0.25 },
  gaps: { freeDays: 0, shortGaps: 1 },
};

export const isOnline = (data: Schedule, meeting: Meeting) => data.rooms[meeting[3]][1] === 'DLR';

export const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** SIS shouts some names: "SARA AL-SHEYADI" reads better as "Sara Al-Sheyadi". Mixed case is kept. */
export const calm = (name: string) =>
  name.replace(/(\p{L}-)\s+(?=\p{L})/gu, '$1').replace(/[\p{L}'’-]+/gu, (word) => (word.length > 1 && word === word.toUpperCase()
    ? word.toLowerCase().replace(/(^|[-'’])\p{L}/gu, (start) => start.toUpperCase()) : word));

const titles = /^(dr|prof|professor|mr|mrs|ms|miss|eng|د|أ|ا|م|أد|دكتور|دكتوره|دكتورة|الدكتور|الدكتورة|أستاذ|الأستاذ|الأستاذة|المهندس|المهندسة)$/i;
/** Words that belong to the one after them: "Al Kindi", "Abdul Aziz", "آل سعيد". */
const joins = /^(al|el|abd|abdul|abdel|abu|abo|bu|bin|ben|bint|ibn|mc|mac|van|von|der|de|la|di|ال|آل|عبد|أبو|ابو|بو|أم|بن|ابن|بنت|بيت)-?$/i;
/** And to the one before: "نور الدين". */
const follows = /^(الدين|العابدين|الله|eddin|eddine|uddin)$/i;

/** First and last name, without titles and initials: "Dr. OMAR ABDUL AZIZ AL KINDI" is "Omar Al Kindi". */
export function shortName(name: string): string {
  const words = calm(name).replace(/\([^)]*\)/g, ' ').split(/\s+/).filter((word) => /\p{L}/u.test(word));
  while (words.length > 1 && titles.test(words[0].replace(/\./g, ''))) words.shift();
  const full = words.filter((word) => word.replace(/\./g, '').length > 1);
  if (full.length < 2) return words.join(' ');
  let first = 1;
  while (first < full.length && (joins.test(full[first - 1]) || follows.test(full[first]))) first++;
  let last = full.length - 1;
  if (follows.test(full[last])) last--;
  while (last > first && joins.test(full[last - 1])) last--;
  return [...full.slice(0, first), ...full.slice(Math.max(first, last))].join(' ');
}

/** Minutes as hours with one decimal at most: 80 is 1.3. */
export const inHours = (minutes: number) => Math.round(minutes / 6) / 10;

/** On-campus days, idle minutes between classes and earliest start. */
export function stats(chosen: Option[], online: (meeting: Meeting) => boolean) {
  const week: Meeting[][] = [[], [], [], [], [], [], []];
  for (const option of chosen) for (const m of option.meetings) if (!online(m)) week[m[0]].push(m);
  let days = 0;
  let gap = 0;
  let start: number | null = null;
  for (const day of week) {
    if (!day.length) continue;
    day.sort((a, b) => a[1] - b[1]);
    days++;
    start = Math.min(start ?? day[0][1], day[0][1]);
    for (let i = 1; i < day.length; i++) gap += Math.max(0, day[i][1] - day[i - 1][2]);
  }
  return { days, gap, start };
}

/** Credits of a timetable. It holds one option per slot, so unused alternatives never count. */
export const credits = (chosen: Option[], courses: Course[]) =>
  chosen.reduce((sum, option) => sum + courses[option.course][2], 0);

/** The part of the week to draw: first hour, how many, and which days. Weekends only when used. */
export function frame(chosen: Option[]) {
  const meetings = chosen.flatMap((option) => option.meetings);
  const from = Math.min(8, ...meetings.map((m) => Math.floor(m[1] / 60)));
  return {
    from,
    hours: Math.max(17, ...meetings.map((m) => Math.ceil(m[2] / 60))) - from,
    days: [0, 1, 2, 3, 4, ...[5, 6].filter((day) => meetings.some((m) => m[0] === day))],
  };
}

/** The same choice with another of its sections named first, and that section's rooms. */
export function withSection(option: Option, number: string): Option {
  const section = option.sections.find((s) => s[0] === number);
  if (!section) return option;
  return { ...option, sections: [section, ...option.sections.filter((s) => s !== section)], meetings: section[3] };
}

/** "MATH2107-09": the course and section a student would register. */
export const pick = (option: Option) => `${option.code}-${option.sections[0][0]}`;

/** Meeting times with the days that share them: [["10:00–11:20", [0, 2]]]. */
export function times(section: Section): [time: string, days: number[]][] {
  const found = new Map<string, number[]>();
  for (const m of section[3]) {
    const time = `${clock(m[1])}–${clock(m[2])}`;
    found.set(time, [...(found.get(time) ?? []), m[0]]);
  }
  return [...found];
}

/**
 * Which cloth each course wears: course code -> place in the list of cloths. A course keeps its own
 * while others come and go, alternatives share one, and a new course takes the first that is free.
 */
export function dress(slots: string[][], before: Record<string, number>): Record<string, number> {
  const taken = new Set(slots.flat().map((code) => before[code]));
  const worn: Record<string, number> = {};
  for (const slot of slots) {
    let cloth = slot.map((code) => before[code]).find((n) => n !== undefined);
    for (let free = 0; cloth === undefined; free++) if (!taken.has(free)) cloth = free;
    taken.add(cloth);
    for (const code of slot) worn[code] = cloth;
  }
  return worn;
}
