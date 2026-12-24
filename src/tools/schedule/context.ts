import { createContext, useContext } from 'solid-js';
import type { Meeting } from '../../lib/data.ts';
import type { Option } from '../../lib/generate.ts';
import type { cloth } from './cloth.ts';

export interface Names {
  code: (course: number) => string;
  title: (course: number) => string;
  teachers: (ids: number[]) => string;
  /** First and last name of the first instructor, and how many more. Empty if not announced. */
  teacher: (ids: number[]) => string;
  place: (meeting: Meeting) => string;
  /** The cloth of a slot. It stays the same while courses around it come and go. */
  cloth: (slot: number) => ReturnType<typeof cloth>;
}

/** One option per picked course, in the order added; `course` is the index in the dataset. */
export type Timetable = Option[];

export const NamesContext = createContext<Names>();
export const useNames = () => useContext(NamesContext)!;
