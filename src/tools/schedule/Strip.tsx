import { createEffect, createMemo, createSignal, For, on, Show } from 'solid-js';
import { examWarnings } from '../../lib/generate.ts';
import { Icon } from '../../ui/Icon.tsx';
import { lang, t } from '../../ui/i18n.ts';
import { reduced } from '../../ui/motion.tsx';
import { type Timetable, useNames } from './context.ts';

const page = 40;

/** Every timetable as a thumbnail, best first. Drawn a page at a time as it scrolls. */
export function Strip(props: {
  list: Timetable[];
  at: number;
  summary: (chosen: Timetable) => string;
  /** Slots with alternatives: their thumbnails name the course used. */
  mixed: (slot: number) => boolean;
  onPick: (index: number) => void;
}) {
  const names = useNames();
  let root!: HTMLDivElement;
  const [shown, setShown] = createSignal(page);
  const thumbs = () => root.querySelectorAll<HTMLElement>('.thumb');
  // Centres the current one when it, the list or the reading direction changes, and never when more are drawn:
  // that would pull the strip back from where the reader scrolled.
  createEffect(on([() => props.at, () => props.list, lang], ([index, list], before) => {
    if (list !== before?.[1]) setShown(page);
    if (index < 0) return;
    setShown((count) => Math.max(count, index + 1));
    queueMicrotask(() => {
      const item = thumbs()[index];
      if (!item) return;
      if (root.contains(document.activeElement)) item.focus({ preventScroll: true });
      root.scrollTo({ left: item.offsetLeft - (root.clientWidth - item.offsetWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' });
    });
  }));

  // All thumbnails share one scale, so they can be compared at a glance.
  const span = createMemo(() => {
    let [from, until] = [480, 1020];
    for (const chosen of props.list) for (const option of chosen) for (const m of option.meetings) {
      from = Math.min(from, m[1]);
      until = Math.max(until, m[2]);
    }
    return { from, height: until - from };
  });

  // A mouse wheel moves the strip sideways, and the page only once the strip has ended.
  const wheel = (event: WheelEvent) => {
    if (event.deltaX || event.ctrlKey) return;
    const before = root.scrollLeft;
    root.scrollLeft += event.deltaY * (document.documentElement.dir === 'rtl' ? -1 : 1);
    if (root.scrollLeft !== before) event.preventDefault();
  };

  return (
    <div class="strip" role="group" aria-label={t().timetables} ref={root} on:wheel={{ handleEvent: wheel, passive: false }}
      onScroll={() => {
        const near = Math.abs(root.scrollLeft) + root.clientWidth * 2 > root.scrollWidth;
        if (near && shown() < props.list.length) setShown(shown() + page);
      }}>
      <i class="marker" classList={{ none: props.at < 0 }} style={{ '--at': Math.max(0, props.at) }} />
      <For each={props.list.slice(0, shown())}>
        {(chosen, i) => {
          const warning = examWarnings(chosen.map((o) => o.exams))[0];
          return (
            <button class="thumb" aria-current={i() === props.at} tabindex={i() === Math.max(0, props.at) ? 0 : -1}
              aria-label={`${i() + 1}: ${props.summary(chosen)}`} title={props.summary(chosen)} onClick={() => props.onPick(i())}>
              <svg class="flip" viewBox={`0 0 500 ${span().height}`} preserveAspectRatio="none">
                <For each={chosen}>
                  {(option, slot) => (
                    <For each={option.meetings.filter((m) => m[0] < 5)}>
                      {(m) => <rect class="cloth" style={{ '--dye': names.cloth(slot())['--dye'] }} x={m[0] * 100 + 4} y={m[1] - span().from} width="92" height={m[2] - m[1] - 6} />}
                    </For>
                  )}
                </For>
              </svg>
              <span>
                {i() + 1}
                <For each={chosen.filter((_, slot) => props.mixed(slot))}>{(option) => <em>{option.code}</em>}</For>
                <Show when={warning}>
                  <i class={`flag ${warning.level}`} role="img"
                    aria-label={warning.level === 'time' ? t().examsSameTime : t().examsSameDay}><Icon name="alert" /></i>
                </Show>
              </span>
            </button>
          );
        }}
      </For>
    </div>
  );
}
