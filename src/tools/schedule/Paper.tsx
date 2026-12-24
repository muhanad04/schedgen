import { For, Show } from 'solid-js';
import { examWarnings, type Option } from '../../lib/generate.ts';
import { formatDate, lang, t } from '../../ui/i18n.ts';
import { type Timetable, useNames } from './context.ts';
import { clock, frame } from './model.ts';

export interface Page {
  chosen: Timetable;
  /** Place in the list, or -1 for a timetable the student put together. */
  index: number;
}

/** The paper has its own typefaces, fetched when a PDF is first wanted. A slow network prints without them. */
export const loadPaperFonts = () => Promise.race([
  Promise.all(['400', '600'].map((weight) => document.fonts.load(`${weight} 10pt Paper`, lang() === 'ar' ? 'a جدول' : 'a'))),
  new Promise((resolve) => setTimeout(resolve, 4000)),
]);

/** 1 January 2023 was a Sunday. */
const dayName = (day: number) => formatDate(20230101 + day, { weekday: 'long' });
/** Marks for exams that share a time or a day, as footnotes. */
const marks = { time: '†', day: '*' };

/** The printed timetables, one to a page: what to register, then when and where to be. Black on white. */
export function Paper(props: {
  pages: Page[];
  term: string;
  date: string;
  credits: (option: Option) => number;
  building: (room: number) => string;
}) {
  const names = useNames();

  /** "A Common Teaching" adds nothing to room A03, and SIS names buildings in English only. */
  const building = (room: number) => (lang() === 'ar' ? '' : props.building(room).replace(/^([A-Z] )?Common Teaching$/, ''));

  const page = ({ chosen, index }: Page) => {
    const { from, hours, days } = frame(chosen);
    const down = (minutes: number) => `${((minutes / 60 - from) / hours) * 100}%`;
    const warnings = examWarnings(chosen.map((o) => o.exams));
    const mark = (slot: number, date: number) => {
      const level = warnings.find((w) => w.date === date && w.at.includes(slot))?.level;
      return level ? marks[level] : '';
    };
    return (
      <article class="page">
        <header>
          <h1>{t().classTimetable}</h1>
          <p>{props.term}</p>
          <Show when={props.pages.length > 1}><p>{t().timetable} {index + 1}</p></Show>
        </header>

        <table>
          <thead>
            <tr>
              <th>{t().code}</th><th>{t().course}</th><th>{t().section}</th><th>{t().creditsHead}</th>
              <th>{t().instructor}</th><th>{t().finalExam}</th>
            </tr>
          </thead>
          <tbody>
            <For each={chosen}>
              {(option, slot) => (
                <tr>
                  <td><bdi>{option.code}</bdi></td>
                  <td>{names.title(option.course)}</td>
                  <td><b>{option.sections[0][0]}</b></td>
                  <td>{props.credits(option)}</td>
                  <td>{names.teachers(option.sections[0][1]) || t().toAnnounce}</td>
                  <td>
                    <For each={option.exams} fallback={t().notListed}>
                      {(exam) => (
                        <span>
                          {formatDate(exam[0], { weekday: 'short', day: 'numeric', month: 'short' })}{lang() === 'ar' ? '، ' : ', '}
                          <bdi dir="ltr">{clock(exam[1])}–{clock(exam[2])}</bdi>{mark(slot(), exam[0])}
                        </span>
                      )}
                    </For>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
          <tfoot>
            <tr><td colspan="3">{t().totalCredits}</td><td>{chosen.reduce((sum, option) => sum + props.credits(option), 0)}</td><td colspan="2" /></tr>
          </tfoot>
        </table>
        <For each={warnings}>
          {(warning) => (
            <p class="footnote">
              {marks[warning.level]} {warning.level === 'time' ? t().examsSameTime : t().examsSameDay}:{' '}
              <bdi dir="ltr">{warning.at.map((i) => chosen[i].code).join(', ')}</bdi> ({formatDate(warning.date, { day: 'numeric', month: 'long' })})
            </p>
          )}
        </For>

        <h2>{t().week}</h2>
        <div class="plot" style={{ '--days': days.length, '--hours': hours }}>
          <div class="heads"><For each={days}>{(d) => <b>{dayName(d)}</b>}</For></div>
          <div class="times">
            <For each={Array.from({ length: hours + 1 }, (_, i) => from + i)}>
              {(hour) => <span style={{ top: down(hour * 60) }}><bdi dir="ltr">{clock(hour * 60)}</bdi></span>}
            </For>
          </div>
          <div class="cells">
            <For each={Array.from({ length: hours - 1 }, (_, i) => i + 1)}>{(i) => <i class="line" style={{ top: `${(i / hours) * 100}%` }} />}</For>
            <For each={days.slice(1)}>{(_, i) => <i class="column" style={{ 'inset-inline-start': `${((i() + 1) / days.length) * 100}%` }} />}</For>
            <For each={chosen.flatMap((option) => option.meetings.map((m) => ({ option, m })))}>
              {({ option, m }) => (
                <div class="cell" style={{
                  top: down(m[1]),
                  height: `${((m[2] - m[1]) / 60 / hours) * 100}%`,
                  'inset-inline-start': `${(days.indexOf(m[0]) / days.length) * 100}%`,
                }}>
                  <b><bdi>{option.code}</bdi></b>
                  <span class="when"><bdi dir="ltr">{clock(m[1])}–{clock(m[2])}</bdi></span>
                  <span>{names.place(m)}<Show when={building(m[3])}>{(name) => <span class="building">, {name()}</span>}</Show></span>
                </div>
              )}
            </For>
          </div>
        </div>

        <footer>{t().madeWith} {props.date}. {t().notOfficial}</footer>
      </article>
    );
  };

  return <div class="paper"><For each={props.pages}>{page}</For></div>;
}
