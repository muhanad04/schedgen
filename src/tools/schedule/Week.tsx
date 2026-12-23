import { createMemo, For, Show } from 'solid-js';
import type { Meeting } from '../../lib/data.ts';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { Flow } from '../../ui/motion.tsx';
import { cloth } from './cloth.ts';
import { type Timetable, useNames } from './context.ts';
import { clock, frame } from './model.ts';
import type { FilterState } from './Preferences.tsx';

interface Block {
  slot: number;
  course: number;
  m: Meeting;
  teachers: number[];
}

/** What a week could look like, for someone who has not added a course yet: day, from, until, slot. */
const sample = [[0, 9, 10.5, 0], [2, 9, 10.5, 0], [1, 8, 10, 2], [3, 8, 10, 2], [1, 11, 12.5, 4], [3, 11, 12.5, 4], [0, 12, 14, 1], [2, 13, 14.5, 3], [4, 10, 12, 6], [1, 14, 16, 5], [3, 14, 16, 5]];

/** The week. Classes keep their element between timetables, so they glide to their new time. */
export function Week(props: {
  chosen: Timetable;
  filters: FilterState;
  /** This course is singled out. */
  lit?: number;
  /** Draws an example, without words, in place of classes. */
  sample?: boolean;
  /** And the others step back. */
  alone?: boolean;
  locked?: (code: string) => boolean;
  onPick?: (code: string, trigger: HTMLElement) => void;
}) {
  const names = useNames();
  const shape = createMemo(() => frame(props.chosen));
  const from = () => shape().from;
  const hours = () => shape().hours;
  const days = () => shape().days;
  const down = (minutes: number) => ((minutes / 60 - from()) / hours()) * 100;
  const across = (day: number) => (days().indexOf(day) / days().length) * 100;
  const busy = (day: number) => props.chosen.some((o) => o.meetings.some((m) => m[0] === day));

  // One entry per class, under a key that survives a change of timetable.
  const classes = createMemo(() => {
    const all = new Map<string, Block>();
    props.chosen.forEach((option, slot) =>
      [...option.meetings].sort((a, b) => a[0] - b[0] || a[1] - b[1])
        .forEach((m, i) => all.set(`${option.code} ${i}`, { slot, course: option.course, m, teachers: option.sections[0][1] })));
    return all;
  });

  const block = (key: string) => {
    const code = key.split(' ')[0];
    const [, letters, digits] = /^(\D*)(.*)$/.exec(code)!;
    const it = createMemo<Block>((last) => classes().get(key) ?? last!);
    let element!: HTMLButtonElement;
    return (
      <button class="class cloth" ref={element}
        classList={{ lit: props.lit === it().slot, faded: !!props.alone && props.lit !== it().slot }}
        style={{
          ...names.cloth(it().slot),
          '--left': across(it().m[0]), '--from': down(it().m[1]),
          '--span': ((it().m[2] - it().m[1]) / 60 / hours()) * 100,
          '--slot': it().slot,
        }}
        onClick={() => props.onPick?.(code, element)}>
        {/* The code may break before its number where the column is narrow. */}
        <span class="head"><b>{letters}<wbr />{digits}</b> <span>{names.place(it().m)}</span></span>
        <span class="hour"><bdi dir="ltr">{clock(it().m[1])}<span>–{clock(it().m[2])}</span></bdi></span>
        <span class="teacher">{names.teacher(it().teachers)}</span>
        <span class="title">{names.title(it().course)}</span>
        <Show when={props.locked?.(code)}><Icon name="lock" /></Show>
      </button>
    );
  };

  return (
    <div class="week" style={{ '--days': days().length, '--hours': hours() }}>
      <div class="days">
        <For each={days()}>{(d) => <b classList={{ clear: props.chosen.length > 0 && !busy(d) }}>{t().day[d]}</b>}</For>
      </div>
      <div class="axis" aria-hidden="true">
        <For each={Array.from({ length: hours() }, (_, i) => from() + i)}>
          {(hour) => <span style={{ top: `${down(hour * 60)}%` }}>{hour}</span>}
        </For>
      </div>
      <div class="grid">
        {/* What the preferences rule out is shaded. */}
        <For each={[0, 1, 2, 3, 4]}>
          {(d) => <i class="shade" classList={{ on: props.filters.off.includes(d) }} style={{ 'inset-inline-start': `${across(d)}%`, width: `${100 / days().length}%` }} />}
        </For>
        <i class="shade early on" style={{ scale: `1 ${props.filters.before ? Math.max(0, down(props.filters.before)) / 100 : 0}` }} />
        <Show when={props.sample}>
          <For each={sample}>
            {([day, start, end, slot]) => (
              <i class="class cloth" aria-hidden="true" style={{
                ...cloth(slot), '--left': across(day), '--from': down(start * 60), '--span': ((end - start) / hours()) * 100, '--slot': slot,
              }} />
            )}
          </For>
        </Show>
        <Flow from={{ opacity: 0, scale: 0.9 }} to={{ opacity: 0, scale: 0.94 }}>
          <For each={[...classes().keys()]}>{block}</For>
        </Flow>
      </div>
    </div>
  );
}
