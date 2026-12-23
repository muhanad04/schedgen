import { For, Show } from 'solid-js';
import { examWarnings } from '../../lib/generate.ts';
import { Icon } from '../../ui/Icon.tsx';
import { formatDate, t } from '../../ui/i18n.ts';
import { type Timetable, useNames } from './context.ts';

const oneDay = 86_400_000;
const asTime = (date: number) => Date.UTC(Math.floor(date / 10000), (Math.floor(date / 100) % 100) - 1, date % 100);
const asDate = (time: number) => Number(new Date(time).toISOString().slice(0, 10).replaceAll('-', ''));

/** The weeks that hold the exams, and the days that need attention: orange for one day, red for the same time. */
export function Exams(props: { chosen: Timetable }) {
  const names = useNames();
  const exams = () => props.chosen.flatMap((o, slot) => o.exams.map((exam) => ({ slot, date: exam[0] })));
  const warnings = () => examWarnings(props.chosen.map((o) => o.exams));
  const cells = () => {
    const all = exams().map((e) => asTime(e.date));
    const [first, last] = [Math.min(...all), Math.max(...all)];
    const start = first - new Date(first).getUTCDay() * oneDay;
    const weeks = Math.floor((last - start) / (7 * oneDay)) + 1;
    return Array.from({ length: weeks * 7 }, (_, i) => asDate(start + i * oneDay));
  };
  const months = () => {
    const all = cells().map((date) => formatDate(date, { month: 'long' }));
    return [...new Set([all[0], all.at(-1)])].join(' – ');
  };

  return (
    <Show when={exams().length}>
      <section class="exams">
        <h2>{t().finalExams} <small>{months()}</small></h2>
        <For each={warnings()}>
          {(warning) => (
            <p class={`warning ${warning.level}`}>
              <Icon name="alert" />
              <span>
                <b>{warning.level === 'time' ? t().examsSameTime : t().examsSameDay}</b>{' '}
                <bdi>{formatDate(warning.date, { weekday: 'short', day: 'numeric', month: 'short' })}</bdi>{' '}
                <bdi dir="ltr">{warning.at.map((i) => props.chosen[i].code).join(', ')}</bdi>
              </span>
            </p>
          )}
        </For>
        {/* The list of courses says the same in words. */}
        <div class="month" aria-hidden="true">
          <For each={t().day}>{(d) => <span>{d}</span>}</For>
          <For each={cells()}>
            {(date) => {
              const here = () => exams().filter((e) => e.date === date);
              return (
                <div class={warnings().find((w) => w.date === date)?.level ?? ''} classList={{ has: here().length > 0 }}>
                  <For each={here()}>{(e) => <i class="cloth" style={names.cloth(e.slot)} />}</For>
                  <b>{date % 100}</b>
                </div>
              );
            }}
          </For>
        </div>
      </section>
    </Show>
  );
}
