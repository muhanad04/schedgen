import { For, Show } from 'solid-js';
import { t } from '../../ui/i18n.ts';
import { type Timetable, useNames } from './context.ts';
import { clock, inHours } from './model.ts';

/** The week as a day-by-day list, for phones. */
export function Agenda(props: { chosen: Timetable; onPick: (code: string, trigger: HTMLElement) => void }) {
  const names = useNames();
  const day = (d: number) =>
    props.chosen
      .flatMap((option, slot) => option.meetings.filter((m) => m[0] === d).map((m) => ({ m, option, slot })))
      .sort((a, b) => a.m[1] - b.m[1]);

  return (
    <div class="agenda">
      <h2>{t().byDay}</h2>
      <For each={[0, 1, 2, 3, 4, 5, 6]}>
        {(d) => (
          <Show when={day(d).length}>
            <section>
              <h3>{t().day[d]}</h3>
              <div class="lessons">
                <For each={day(d)}>
                  {(item, i) => {
                    const gap = () => (i() ? item.m[1] - day(d)[i() - 1].m[2] : 0);
                    return (
                      <>
                        <Show when={gap() >= 60}>
                          <p class="gap">{inHours(gap())} {t().hours} {t().break}</p>
                        </Show>
                        <button class="lesson cloth" style={names.cloth(item.slot)} onClick={(e) => props.onPick(item.option.code, e.currentTarget)}>
                          <span>
                            <time>{clock(item.m[1])}</time>
                            <time>{clock(item.m[2])}</time>
                          </span>
                          <span class="lines">
                            <b>{item.option.code}</b>
                            <span>{names.title(item.option.course)}</span>
                            <Show when={names.teacher(item.option.sections[0][1])}>
                              {(teacher) => <span>{teacher()}</span>}
                            </Show>
                          </span>
                          <span>{names.place(item.m)}</span>
                        </button>
                      </>
                    );
                  }}
                </For>
              </div>
            </section>
          </Show>
        )}
      </For>
    </div>
  );
}
