import { createContext, useContext } from 'solid-js';
import type { Meeting } from '../../lib/data.ts';
import type { Option } from '../../lib/generate.ts';

export interface Names {
  code: (course: number) => string;
  title: (course: number) => string;
  teachers: (ids: number[]) => string;
  /** First and last name of the first instructor, and how many more. Empty if not announced. */
  teacher: (ids: number[]) => string;
  place: (meeting: Meeting) => string;
}

/** One option per picked course, in the order added; `course` is the index in the dataset. */
export type Timetable = Option[];

export const NamesContext = createContext<Names>();
export const useNames = () => useContext(NamesContext)!;

// Neighbours in this list stay far apart on the colour wheel.
const hues = [258, 152, 88, 358, 305, 205, 42, 122, 332, 180];

/** The colour of the nth picked course. Use with the `tone` class. */
export const tone = (index: number) => ({ '--h': hues[index % hues.length] });
