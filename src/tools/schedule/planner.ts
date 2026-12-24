import { batch, createEffect, createMemo, createSignal } from 'solid-js';
import type { Meeting, Schedule } from '../../lib/data.ts';
import { type Block, fitsBeside, generate, type Option } from '../../lib/generate.ts';
import { store, stored } from '../../ui/storage.ts';
import type { Timetable } from './context.ts';
import { dress, isOnline, pick, preferences, type Sort, withSection } from './model.ts';
import type { FilterState } from './Preferences.tsx';

/** How many timetables are kept, best first. Enough to browse or print them all in nearly every case. */
const keep = 1000;

/** What a section would mean for the timetable on show. */
export type Standing =
  | { kind: 'fits'; option: Option }
  /** Meets at the same time as these courses. */
  | { kind: 'clash'; with: string[] }
  /** Turned off by the student. */
  | { kind: 'off' }
  /** Ruled out by a day off or the earliest class. */
  | { kind: 'filtered' };

/** The student's choices and the timetables they allow. No markup: `Schedule.tsx` draws it. */
export function createPlanner(data: Schedule) {
  const byCode = new Map(data.courses.map((course, i) => [course[0], i]));
  const online = (m: Meeting) => isOnline(data, m);
  const sectionsOf = (code: string) => data.courses[byCode.get(code)!][6];

  // Each slot is one course, or alternatives. Courses dropped from a newer timetable are forgotten.
  const saved = stored<string[][]>('slots', stored<string[]>('courses', []).map((code) => [code]));
  const [slots, setSlots] = createSignal(
    saved.map((slot) => slot.filter((code) => byCode.has(code))).filter((slot) => slot.length),
  );
  /** course code -> section numbers turned off */
  const [off, setOff] = createSignal(stored<Record<string, string[]>>('off', {}));
  /** course code -> its cloth */
  const [cloths, setCloths] = createSignal(dress(slots(), stored<Record<string, number>>('cloths', {})));
  const [filters, setFilters] = createSignal(stored<FilterState>('filters', { off: [], before: 0 }));
  const [sort, setSort] = createSignal(stored<Sort>('sort', 'best'));

  const result = createMemo(() => {
    const { off: days, before, noExamClash } = filters();
    const blocked: Block[] = days.map((day) => ({ day, start: 0, end: 1440 }));
    if (before) for (let day = 0; day < 7; day++) blocked.push({ day, start: 0, end: before });
    const choices = slots().map((slot) => slot.map((code) => data.courses[byCode.get(code)!]));
    return generate(choices, { blocked, excluded: off(), avoidExamClashes: noExamClash }, preferences[sort()],
      (m) => !online(m), { keep });
  });

  // The engine numbers choices by slot; views need the dataset index.
  const named = (option: Option): Option => ({ ...option, course: byCode.get(option.code)! });
  const list = createMemo<Timetable[]>(() => {
    const { best, options } = result();
    return best.map((picks) => picks.map((i, slot) => named(options[slot][i])));
  });

  // The timetable on show: one of the list, or one the student put together by swapping sections.
  // `at` is -1 when that one is not in the list.
  const [at, setAt] = createSignal(0);
  const [own, setOwn] = createSignal<Timetable>();
  const current = (): Timetable | undefined => own() ?? list()[at()];

  const go = (index: number) => batch(() => { setOwn(); setAt(index); });
  const show = (chosen: Timetable) => batch(() => {
    setOwn(chosen);
    setAt(list().findIndex((entry) => entry.every((option, slot) =>
      option.code === chosen[slot].code && option.sections.some((s) => s[0] === chosen[slot].sections[0][0]))));
  });
  const fits = (option: Option, slot: number, chosen: Timetable) =>
    fitsBeside(option, chosen.filter((_, i) => i !== slot), !!filters().noExamClash);
  const picks = () => current()?.map(pick) ?? [];
  /** Finds a timetable again from its section numbers, if it is still allowed. */
  const restore = (wanted: string[]) => {
    const { options } = result();
    if (!wanted.length || wanted.length !== options.length) return;
    const chosen: Timetable = [];
    for (const [slot, key] of wanted.entries()) {
      const [code, number] = key.split('-');
      const option = options[slot].find((o) => o.code === code && o.sections.some((s) => s[0] === number));
      if (!option) return;
      chosen.push(named(withSection(option, number)));
    }
    if (chosen.every((option, slot) => fits(option, slot, chosen))) show(chosen);
  };
  restore(stored<string[]>('chosen', []));
  createEffect(() => store('chosen', picks()));

  const [removed, setRemoved] = createSignal<{ code: string; undo: () => void }>();
  // Adding, removing and sorting return to the best timetable.
  const changeSlots = (next: string[][]) => batch(() => {
    go(0);
    setRemoved();
    store('cloths', setCloths(dress(next, cloths())));
    store('slots', setSlots(next));
  });
  const changeSort = (next: Sort) => batch(() => { go(0); store('sort', setSort(next)); });
  const changeOff = (code: string, numbers: string[]) => batch(() => { go(0); store('off', setOff({ ...off(), [code]: numbers })); });
  /** A timetable the student put together by hand outlives a change of preferences that allows it. */
  const changeFilters = (next: FilterState) => {
    const mine = own() ? picks() : [];
    batch(() => { go(0); store('filters', setFilters(next)); });
    restore(mine);
  };
  const add = (course: number, slot?: number) => {
    const code = data.courses[course][0];
    changeSlots(slot === undefined ? [...slots(), [code]] : slots().map((s, i) => (i === slot ? [...s, code] : s)));
  };
  const remove = (code: string) => {
    const [before, numbers, mine, worn] = [slots(), off()[code] ?? [], picks(), cloths()];
    batch(() => {
      changeOff(code, []);
      // Untouched slots keep their identity, so only the changed card is redrawn.
      changeSlots(before.map((s) => (s.includes(code) ? s.filter((c) => c !== code) : s)).filter((s) => s.length));
      setRemoved({
        code,
        undo: () => {
          batch(() => { setCloths(worn); changeOff(code, numbers); changeSlots(before); });
          restore(mine);
        },
      });
    });
  };
  /** Turns off every section but one, and stays on the same timetable. */
  const keepOnly = (code: string, number: string) => {
    const mine = picks();
    changeOff(code, sectionsOf(code).map((s) => s[0]).filter((n) => n !== number));
    restore(mine);
  };
  /** Turns sections on or off, and stays on the same timetable while that is allowed. */
  const allow = (code: string, numbers: string[]) => {
    const mine = picks();
    changeOff(code, numbers);
    restore(mine);
  };

  const slotOf = (code: string) => slots().findIndex((slot) => slot.includes(code));
  const standing = (code: string, number: string): Standing => {
    const slot = slotOf(code);
    if (off()[code]?.includes(number)) return { kind: 'off' };
    const option = result().options[slot]?.find((o) => o.code === code && o.sections.some((s) => s[0] === number));
    if (!option) return { kind: 'filtered' };
    const chosen = current() ?? [];
    const clashing = chosen.filter((other, i) => i !== slot && !fitsBeside(option, [other], !!filters().noExamClash));
    return clashing.length ? { kind: 'clash', with: clashing.map((o) => o.code) }
      : { kind: 'fits', option: named(withSection(option, number)) };
  };
  const swapped = (option: Option) => {
    const slot = slotOf(option.code);
    return current()?.map((o, i) => (i === slot ? option : o));
  };
  /** For each course of a timetable, whether only one of its sections is allowed. */
  const locked = (code: string) =>
    sectionsOf(code).length > 1 && sectionsOf(code).length - (off()[code]?.length ?? 0) === 1;

  return {
    index: (code: string) => byCode.get(code)!, has: (code: string) => byCode.has(code), online, sectionsOf, slotOf,
    clothOf: (slot: number) => cloths()[slots()[slot]?.[0]] ?? slot,
    slots, off, filters, sort, result, list, at, current, removed,
    go, show, add, remove, forget: () => setRemoved(), changeSort, changeFilters, allow, keepOnly, standing, swapped, locked,
  };
}
