import { For, Show } from 'solid-js';
import type { Section } from '../../lib/data.ts';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { tone, useNames } from './context.ts';
import { Times } from './Times.tsx';

/** How many courses one slot may choose between. */
const most = 5;

/** The chosen courses. A card opens to its sections, and can hold alternatives. */
export function Courses(props: {
  slots: string[][];
  find: (code: string) => number;
  sections: (code: string) => Section[];
  /** course code -> section numbers turned off */
  off: Record<string, string[]>;
  /** How many timetables use each course, and how many there are. */
  counts: Record<string, number>;
  total: number;
  onSections: (code: string, off: string[]) => void;
  onRemove: (code: string) => void;
  onAlternative: (slot: number) => void;
  /** The course whose sections are listed, if any. */
  open: string;
  onOpen: (code: string) => void;
  /** The pointer is on a course: its classes stand out in the week. */
  onLit: (slot?: number) => void;
}) {
  const names = useNames();

  const course = (code: string, slot: () => number) => {
    const all = () => props.sections(code).map((s) => s[0]);
    const off = () => props.off[code] ?? [];
    const flip = (number: string) =>
      props.onSections(code, off().includes(number) ? off().filter((n) => n !== number) : [...off(), number]);
    return (
      <div class="course" classList={{ open: props.open === code }}>
        <button class="name" aria-expanded={props.open === code} onClick={() => props.onOpen(props.open === code ? '' : code)}>
          <span class="lines">
            <b>{code}</b>
            <span class="title">{names.title(props.find(code))}</span>
          </span>
          <Show when={off().length}>
            <span class="count" aria-label={`${t().sections} ${all().length - off().length}/${all().length}`}>
              {all().length - off().length}/{all().length}
            </span>
          </Show>
          <Icon name="down" />
        </button>
        <div class="side">
          <Show when={props.slots[slot()]?.at(-1) === code && props.slots[slot()].length < most}>
            <button class="another" title={`${t().alternativeTo} ${props.slots[slot()].join(', ')}`}
              aria-label={`${t().alternativeTo} ${props.slots[slot()].join(', ')}`} onClick={() => props.onAlternative(slot())}>
              {t().orAdd}
            </button>
          </Show>
          <button class="icon" aria-label={`${t().remove} ${code}`} onClick={() => props.onRemove(code)}>
            <Icon name="x" />
          </button>
        </div>
        <Show when={props.open === code}>
          <div class="picker">
            <div class="quick">
              <b>{t().sections}</b>
              <button disabled={!off().length} onClick={() => props.onSections(code, [])}>{t().all}</button>
              <button disabled={off().length === all().length} onClick={() => props.onSections(code, all())}>{t().noneOf}</button>
            </div>
            <For each={props.sections(code)}>
              {(section) => (
                <div class="section">
                  <button role="checkbox" aria-checked={!off().includes(section[0])} onClick={() => flip(section[0])}>
                    <span class="box"><Icon name="tick" /></span>
                    <b>{section[0]}</b>
                    <span class="lines">
                      <Times section={section} />
                      <span>{names.teachers(section[1]) || t().noTeacher}</span>
                    </span>
                  </button>
                  <button class="only" aria-label={`${t().only} ${section[0]}`}
                    onClick={() => props.onSections(code, all().filter((n) => n !== section[0]))}>
                    {t().only}
                  </button>
                </div>
              )}
            </For>
          </div>
        </Show>
      </div>
    );
  };

  return (
    <div class="courses">
      <For each={props.slots}>
        {(codes, slot) => (
          <article class="card tone" style={tone(slot())}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') props.onLit(slot()); }}
            onPointerLeave={() => props.onLit()}>
            <For each={codes}>
              {(code, i) => (
                <>
                  <Show when={i() > 0}><p class="or">{t().or}</p></Show>
                  {course(code, slot)}
                  <Show when={codes.length > 1 && props.total > 0 && !props.counts[code]}>
                    <p class="never">{t().never}</p>
                  </Show>
                </>
              )}
            </For>
          </article>
        )}
      </For>
    </div>
  );
}
