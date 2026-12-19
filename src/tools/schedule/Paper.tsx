import { For, Show } from 'solid-js';
import type { Section } from '../../lib/data.ts';
import { type ExamWarning, examWarnings, type Option } from '../../lib/generate.ts';
import { creditCount, formatDate, lang, t } from '../../ui/i18n.ts';
import { type Timetable, tone, useNames } from './context.ts';
import { clock, frame } from './model.ts';
import { ExamWarnings } from './Register.tsx';

export interface Page {
  chosen: Timetable;
  /** Place in the list, or -1 for a timetable the student put together. */
  index: number;
}

/** 'time', 'day' or nothing: how an exam clashes with the others. */
const examLevel = (warnings: ExamWarning[], slot: number) =>
  warnings.find((w) => w.at.includes(slot))?.level ?? '';

/** The printed timetables, one to a page. Shown only to the printer, which is how the PDF is made. */
export function Paper(props: {
  pages: Page[];
  total: string;
  term: string;
  date: string;
  facts: (chosen: Timetable) => string[];
  credits: (option: Option) => number;
  role: (option: Option) => string;
  building: (room: number) => string;
  /** For each course, the other sections that fit beside the rest. */
  backups: (chosen: Timetable) => string[][];
}) {
  const names = useNames();

  /** Days that share a time and a room are written once. */
  const classes = (section: Section) => {
    const found = new Map<string, { days: number[]; time: string; place: string }>();
    for (const m of section[3]) {
      const time = `${clock(m[1])}–${clock(m[2])}`;
      // "A Common Teaching" adds nothing to room A03, and SIS names buildings in English only.
      const building = lang() === 'ar' ? '' : props.building(m[3]).replace(/^([A-Z] )?Common Teaching$/, '');
      const place = names.place(m) + (building ? `, ${building}` : '');
      const same = found.get(time + place);
      if (same) same.days.push(m[0]);
      else found.set(time + place, { days: [m[0]], time, place });
    }
    return [...found.values()];
  };

  const page = ({ chosen, index }: Page) => {
    const { from, hours, days } = frame(chosen);
    const down = (minutes: number) => `${((minutes / 60 - from) / hours) * 100}%`;
    const warnings = examWarnings(chosen.map((o) => o.exams));
    const backups = props.backups(chosen).map((numbers, slot) => ({ slot, numbers })).filter((b) => b.numbers.length);
    return (
      <article class="page" classList={{ dense: chosen.length > 6 }}>
        <header>
          <h1>{props.term}</h1>
          <p>{index >= 0 ? `${t().timetable} ${index + 1} ${t().of} ${props.total}` : t().yours}</p>
        </header>
        <ul class="facts"><For each={props.facts(chosen)}>{(fact) => <li>{fact}</li>}</For></ul>

        <div class="plot" style={{ '--days': days.length, '--hours': hours }}>
          <div class="heads"><For each={days}>{(d) => <b>{t().day[d]}</b>}</For></div>
          <div class="times">
            <For each={Array.from({ length: hours }, (_, i) => from + i)}>
              {(hour) => <span style={{ top: down(hour * 60) }}>{hour}</span>}
            </For>
          </div>
          <div class="cells">
            <For each={chosen.flatMap((option, slot) => option.meetings.map((m) => ({ option, slot, m })))}>
              {({ option, slot, m }) => (
                <div class="cell tone" style={{
                  ...tone(slot),
                  top: down(m[1]),
                  height: `${((m[2] - m[1]) / 60 / hours) * 100}%`,
                  'inset-inline-start': `${(days.indexOf(m[0]) / days.length) * 100}%`,
                  width: `${100 / days.length}%`,
                }}>
                  <span class="head"><b>{option.code}</b> <span>{names.place(m)}</span></span>
                  <span><bdi dir="ltr">{clock(m[1])}–{clock(m[2])}</bdi></span>
                  <span class="teacher">{names.teacher(option.sections[0][1])}</span>
                </div>
              )}
            </For>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>{t().section}</th><th>{t().course}</th><th>{t().instructor}</th><th>{t().classes}</th><th>{t().finalExam}</th>
            </tr>
          </thead>
          <tbody>
            <For each={chosen}>
              {(option, slot) => (
                <tr class="tone" style={tone(slot())}>
                  <td><b class="number">{option.sections[0][0]}</b></td>
                  <td>
                    <span>
                      <b>{option.code}</b>{' '}
                      <span class="soft">{[creditCount(props.credits(option)), props.role(option)].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span>{names.title(option.course)}</span>
                  </td>
                  <td>{names.teachers(option.sections[0][1]) || <span class="soft">{t().noTeacher}</span>}</td>
                  <td>
                    <For each={classes(option.sections[0])}>
                      {(c) => (
                        <span>
                          {c.days.map((d) => t().day[d]).join(' ')} <bdi dir="ltr">{c.time}</bdi>{' '}
                          <span class="soft">{c.place}</span>
                        </span>
                      )}
                    </For>
                  </td>
                  <td class={examLevel(warnings, slot())}>
                    <For each={option.exams} fallback={<span class="soft">{t().noExam}</span>}>
                      {(exam) => (
                        <span>
                          {formatDate(exam[0], { weekday: 'short', day: 'numeric', month: 'short' })}
                          <span class="soft"><bdi dir="ltr">{clock(exam[1])}–{clock(exam[2])}</bdi></span>
                        </span>
                      )}
                    </For>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>

        <ExamWarnings chosen={chosen} />
        <Show when={backups.length}>
          <p class="backups">
            <b>{t().ifFull}</b>
            <For each={backups}>
              {({ slot, numbers }) => (
                <span class="tone" style={tone(slot)}>
                  <i />{chosen[slot].code} <bdi dir="ltr">{numbers.slice(0, 5).join(', ')}{numbers.length > 5 ? ` +${numbers.length - 5}` : ''}</bdi>
                </span>
              )}
            </For>
          </p>
        </Show>
        <footer>{t().madeWith} <bdi dir="ltr">{props.date}</bdi>. {t().notOfficial}</footer>
      </article>
    );
  };

  return <div class="paper"><For each={props.pages}>{page}</For></div>;
}
