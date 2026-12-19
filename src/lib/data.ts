// Shape of public/data/schedule.json. See docs/data.md.
export type Meeting = [day: number, start: number, end: number, room: number, type: number];
export type Exam = [date: number, start: number, end: number];
export type Section = [
  number: string,
  instructors: number[],
  /** In date order. A few courses sit two. */
  exams: Exam[],
  meetings: Meeting[],
  enrolled: number,
  capacity: number,
];
export type Course = [
  code: string,
  title: string,
  credits: number,
  college: number,
  department: number,
  flags: number,
  sections: Section[],
];
export interface Schedule {
  v: 2;
  term: string;
  fetched: string;
  colleges: string[];
  departments: string[];
  instructors: string[];
  rooms: [building: string, room: string][];
  types: string[];
  courses: Course[];
}

/** public/data/schedule.ar.json: Arabic names in the same order as the English tables. */
export interface Translation {
  colleges: string[];
  departments: string[];
  instructors: string[];
  courses: string[];
}
