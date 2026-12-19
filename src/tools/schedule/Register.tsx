import { createSignal, For, Show } from 'solid-js';
import { examWarnings } from '../../lib/generate.ts';
import { Icon } from '../../ui/Icon.tsx';
import { formatDate, t } from '../../ui/i18n.ts';
import { Menu } from '../../ui/Menu.tsx';
import { type Timetable, tone, useNames } from './context.ts';
import { clock } from './model.ts';

/** Exam days that need attention: orange for one day, red for the same time. */
export function ExamWarnings(props: { chosen: Timetable }) {
  return (
    <For each={examWarnings(props.chosen.map((option) => option.exams))}>
      {(warning) => (
        <p class={`warning ${warning.level}`}>
          <Icon name="alert" />
          <span>
            <b>{warning.level === 'time' ? t().examsSameTime : t().examsSameDay}</b>
            <bdi>{formatDate(warning.date, { weekday: 'short', day: 'numeric', month: 'short' })}</bdi>
            {' · '}
            <bdi dir="ltr">{warning.at.map((i) => props.chosen[i].code).join(', ')}</bdi>
          </span>
        </p>
      )}
    </For>
  );
}

/** What to type into registration: the answer the page exists for. */
export function Register(props: {
  chosen: Timetable;
  onPick: (slot: number, trigger: HTMLElement) => void;
  onLit: (slot?: number) => void;
  /** How many timetables can be exported, and whether that is all there are. */
  count: number;
  complete: boolean;
  onExport: (count: number) => void;
}) {
  const names = useNames();
  const level = (slot: number, date: number) =>
    examWarnings(props.chosen.map((option) => option.exams)).find((w) => w.date === date && w.at.includes(slot))?.level ?? '';
  const [copied, setCopied] = createSignal(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.chosen.map((o) => `${o.code} ${o.sections[0][0]}`).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // The numbers stay selectable when the clipboard is unavailable.
    }
  };

  return (
    <section class="register">
      <h2>{t().register}</h2>
      <ul>
        <For each={props.chosen.map((_, slot) => slot)}>
          {(slot) => (
            <Show when={props.chosen[slot]}>
              {(option) => (
                <li class="tone" style={tone(slot)}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') props.onLit(slot); }}
                  onPointerLeave={() => props.onLit()}>
                  <Show when={option().sections[0][0]} keyed>
                    {(number) => <span class="tile select">{number}</span>}
                  </Show>
                  <button onClick={(e) => props.onPick(slot, e.currentTarget)}>
                    <span class="lines">
                      <b>{option().code}</b>
                      <span>{names.teachers(option().sections[0][1]) || t().noTeacher}</span>
                      <For each={option().exams} fallback={<span>{t().noExam}</span>}>
                        {(exam) => (
                          <span class={`exam ${level(slot, exam[0])}`}>
                            {t().exam} {formatDate(exam[0], { day: 'numeric', month: 'short' })} <bdi dir="ltr">{clock(exam[1])}</bdi>
                          </span>
                        )}
                      </For>
                    </span>
                    <Icon name="right" flip />
                  </button>
                </li>
              )}
            </Show>
          )}
        </For>
      </ul>
      <div class="actions">
        <button class="primary" onClick={copy}>
          <Icon name={copied() ? 'tick' : 'copy'} />
          <span aria-live="polite">{copied() ? t().copied : t().copy}</span>
        </button>
        <Menu label={t().exportPdf} action={t().exportPdf} onChange={props.onExport}
          options={[[1, t().thisOne],
            ...(props.count > 10 ? [[10, t().first('10')] as [number, string]] : []),
            ...(props.count > 1 ? [[props.count, (props.complete ? t().every : t().first)(props.count.toLocaleString('en'))] as [number, string]] : [])]} />
      </div>
    </section>
  );
}

const oneDay = 86_400_000;
const asTime = (date: number) => Date.UTC(Math.floor(date / 10000), (Math.floor(date / 100) % 100) - 1, date % 100);
const asDate = (time: number) => Number(new Date(time).toISOString().slice(0, 10).replaceAll('-', ''));

/** The weeks that hold the exams, as a small calendar. The list above says the same in words. */
export function ExamCalendar(props: { chosen: Timetable }) {
  const exams = () => props.chosen.flatMap((o, slot) => o.exams.map((exam) => ({ slot, date: exam[0] })));
  const cells = () => {
    const all = exams().map((e) => asTime(e.date));
    const [first, last] = [Math.min(...all), Math.max(...all)];
    const start = first - new Date(first).getUTCDay() * oneDay;
    const weeks = Math.floor((last - start) / (7 * oneDay)) + 1;
    return Array.from({ length: weeks * 7 }, (_, i) => asDate(start + i * oneDay));
  };
  const title = () => {
    const months = cells().map((date) => formatDate(date, { month: 'long' }));
    return [...new Set([months[0], months.at(-1)])].join(' – ');
  };
  const level = (date: number) =>
    examWarnings(props.chosen.map((o) => o.exams)).find((w) => w.date === date)?.level ?? '';

  return (
    <Show when={exams().length}>
      <section class="calendar" aria-hidden="true">
        <h2>{title()}</h2>
        <div class="month">
          <For each={t().day}>{(d) => <span>{d}</span>}</For>
          <For each={cells()}>
            {(date) => {
              const here = () => exams().filter((e) => e.date === date);
              return (
                <div class={level(date)} classList={{ has: here().length > 0 }}>
                  <For each={here()}>{(e) => <i class="tone" style={tone(e.slot)} />}</For>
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
