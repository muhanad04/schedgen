import { For, type JSX, Show } from 'solid-js';
import { type ExamWarning, examWarnings } from '../../lib/generate.ts';
import { Icon } from '../../ui/Icon.tsx';
import { formatDate, t } from '../../ui/i18n.ts';
import { Flow } from '../../ui/motion.tsx';
import { type Timetable, useNames } from './context.ts';
import { clock } from './model.ts';

/** How many courses one slot may choose between. */
const most = 5;

/** The chosen courses and, once there is a timetable, the section of each to register. */
export function Courses(props: {
  slots: string[][];
  /** Something of each slot that stays the same while its courses change. */
  keys: number[];
  chosen?: Timetable;
  find: (code: string) => number;
  /** How many timetables use each course. */
  counts: Record<string, number>;
  onOpen: (code: string, trigger: HTMLElement) => void;
  onRemove: (code: string) => void;
  onAlternative: (slot: number) => void;
  /** The pointer is on a course: its classes stand out in the week. */
  onLit: (slot?: number) => void;
  /** What stands under the list and moves up and down with its length. */
  children: JSX.Element;
}) {
  const names = useNames();
  const warnings = () => examWarnings(props.chosen?.map((option) => option.exams) ?? []);
  const level = (all: ExamWarning[], slot: number, date: number) =>
    all.find((w) => w.date === date && w.at.includes(slot))?.level;

  const row = (code: string, slot: () => number) => {
    const option = () => (props.chosen?.[slot()]?.code === code ? props.chosen[slot()] : undefined);
    const state = () => {
      if (!props.chosen || option()) return '';
      return props.counts[code] ? t().notUsed : t().never;
    };
    return (
      <div class="course" classList={{ idle: !!props.chosen && !option() }}>
        <button class="name" onClick={(e) => props.onOpen(code, e.currentTarget)}>
          <span class="swatch"><Show when={option()?.sections[0][0]} keyed>{(number) => <b class="number">{number}</b>}</Show></span>
          <span class="lines">
            <b>{code}</b>
            <span class="title">{names.title(props.find(code))}</span>
            <Show when={option()} fallback={<Show when={state()}><span>{state()}</span></Show>}>
              {(used) => (
                <For each={used().exams} fallback={<span>{t().noExam}</span>}>
                  {(exam) => {
                    const clash = () => level(warnings(), slot(), exam[0]);
                    return (
                      <span class={`exam ${clash() ?? ''}`}>
                        <Show when={clash()}><Icon name="alert" /></Show>
                        <span>{t().exam} {formatDate(exam[0], { day: 'numeric', month: 'short' })} <bdi dir="ltr">{clock(exam[1])}</bdi></span>
                      </span>
                    );
                  }}
                </For>
              )}
            </Show>
          </span>
        </button>
        <div class="tools">
          <button class="icon" aria-label={`${t().remove} ${code}`} title={t().remove} onClick={() => props.onRemove(code)}>
            <Icon name="x" />
          </button>
          <Show when={props.slots[slot()]?.at(-1) === code && props.slots[slot()].length < most}>
            <button class="another" title={t().alternative} aria-label={`${t().alternativeTo} ${props.slots[slot()].join(', ')}`}
              onClick={() => props.onAlternative(slot())}>
              {t().orAdd}
            </button>
          </Show>
        </div>
      </div>
    );
  };

  return (
    <div class="courses">
      <Flow move from={{ opacity: 0, translate: '0 -10px' }} to={{ opacity: 0, scale: 0.96 }}>
        <For each={props.keys}>
          {(_, slot) => (
            <div class="slot cloth" role="group" aria-label={props.slots[slot()]?.join(' / ')} style={names.cloth(slot())}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') props.onLit(slot()); }}
              onPointerLeave={() => props.onLit()}>
              <For each={props.slots[slot()]}>
                {(code, i) => (
                  <>
                    <Show when={i() > 0}><p class="or">{t().or}</p></Show>
                    {row(code, slot)}
                  </>
                )}
              </For>
            </div>
          )}
        </For>
        {props.children}
      </Flow>
    </div>
  );
}
