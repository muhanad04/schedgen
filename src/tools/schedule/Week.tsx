import { createEffect, createMemo, For, on, Show } from 'solid-js';
import type { Meeting } from '../../lib/data.ts';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { type Timetable, tone, useNames } from './context.ts';
import { clock, inHours } from './model.ts';
import type { FilterState } from './Preferences.tsx';

const still = matchMedia('(prefers-reduced-motion: reduce)');

/** The week. Classes keep their element between timetables, so they glide to their new time. */
export function Week(props: {
  chosen: Timetable;
  filters: FilterState;
  /** Only this course stays at full strength. */
  lit?: number;
  locked?: (slot: number) => boolean;
  onPick?: (slot: number, trigger: HTMLElement) => void;
}) {
  const names = useNames();
  const meetings = () => props.chosen.flatMap((o) => o.meetings);
  const from = () => Math.min(8, ...meetings().map((m) => Math.floor(m[1] / 60)));
  const hours = () => Math.max(17, ...meetings().map((m) => Math.ceil(m[2] / 60))) - from();
  const days = () => [0, 1, 2, 3, 4, ...[5, 6].filter((d) => meetings().some((m) => m[0] === d))];
  const down = (minutes: number) => ((minutes / 60 - from()) / hours()) * 100;
  const across = (day: number) => (days().indexOf(day) / days().length) * 100;
  const busy = (day: number) => meetings().reduce((sum, m) => sum + (m[0] === day ? m[2] - m[1] : 0), 0);

  // One entry per class, under a key that survives a change of timetable.
  const classes = createMemo(() => {
    const all = new Map<string, { slot: number; course: number; m: Meeting }>();
    props.chosen.forEach((option, slot) =>
      [...option.meetings].sort((a, b) => a[0] - b[0] || a[1] - b[1])
        .forEach((m, i) => all.set(`${option.code} ${i}`, { slot, course: option.course, m })));
    return all;
  });

  const block = (key: string) => {
    const it = createMemo<{ slot: number; course: number; m: Meeting }>((last) => classes().get(key) ?? last!);
    let element!: HTMLButtonElement;
    createEffect(on(() => `${it().m[0]} ${it().m[1]}`, () => {
      if (!still.matches) element.animate([{ filter: 'blur(0)' }, { filter: 'blur(5px)', offset: 0.35 }, { filter: 'blur(0)' }], 420);
    }, { defer: true }));
    return (
      <button class="class tone" ref={element} classList={{ faded: props.lit !== undefined && props.lit !== it().slot }}
        style={{
          ...tone(it().slot),
          top: `${down(it().m[1])}%`,
          height: `calc(${((it().m[2] - it().m[1]) / 60 / hours()) * 100}% - 1px)`,
          'inset-inline-start': `calc(${across(it().m[0])}% + 1px)`,
          width: `calc(${100 / days().length}% - 1px)`,
        }}
        onClick={() => props.onPick?.(it().slot, element)}>
        <b>{key.split(' ')[0]}</b>
        <span><bdi dir="ltr">{clock(it().m[1])}–{clock(it().m[2])}</bdi></span>
        <span>{names.place(it().m)}</span>
        <span class="title">{names.title(it().course)}</span>
        <Show when={props.locked?.(it().slot)}><Icon name="lock" /></Show>
      </button>
    );
  };

  return (
    <div class="week" style={{ '--days': days().length, '--hours': hours() }}>
      <div class="days">
        <For each={days()}>
          {(d) => (
            <div classList={{ clear: !busy(d) }}>
              <b>{t().day[d]}</b>
              <Show when={props.chosen.length}>
                <span>{busy(d) ? `${inHours(busy(d))} ${t().hours}` : t().free}</span>
              </Show>
            </div>
          )}
        </For>
      </div>
      <div class="axis">
        <For each={Array.from({ length: hours() }, (_, i) => from() + i)}>
          {(hour) => <span style={{ top: `${down(hour * 60)}%` }}>{hour}</span>}
        </For>
      </div>
      <div class="grid">
        {/* What the preferences rule out is shaded. */}
        <For each={props.filters.off}>
          {(d) => <i class="shade" style={{ 'inset-inline-start': `${across(d)}%`, width: `${100 / days().length}%`, height: '100%' }} />}
        </For>
        <i class="shade" style={{ width: '100%', height: `${props.filters.before ? Math.max(0, down(props.filters.before)) : 0}%` }} />
        <For each={[...classes().keys()]}>{block}</For>
      </div>
    </div>
  );
}
