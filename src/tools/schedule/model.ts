// Plain helpers for the schedule generator: no DOM, no Solid.
import type { Meeting, Schedule, Section } from '../../lib/data.ts';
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

/** How well a course answers a search: 0 is no match, higher is better. Codes come before titles. */
export function rank(query: string, code: string, title: string): number {
  const text = query.trim().toLowerCase();
  const joined = text.replace(/\s/g, '');
  if (!joined) return 0;
  const at = code.toLowerCase().indexOf(joined);
  if (at === 0) return 4;
  if (at > 0) return 3;
  const name = title.toLowerCase();
  if (name.startsWith(text) || name.includes(` ${text}`)) return 2;
  return name.includes(text) ? 1 : 0;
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
