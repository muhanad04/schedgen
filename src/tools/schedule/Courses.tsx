import { createSignal, For, Show } from 'solid-js';
import type { Section } from '../../lib/data.ts';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { tone, useNames } from './context.ts';
import { Times } from './Times.tsx';

/** The chosen courses. A card opens to its sections, and can hold alternatives. */
export function Courses(props: {
  slots: string[][];
  find: (code: string) => number;
  sections: (code: string) => Section[];
  /** course code -> section numbers turned off */
  off: Record<string, string[]>;
  counts: Record<string, number>;
  onSections: (code: string, off: string[]) => void;
  onRemove: (code: string) => void;
  onAlternative: (slot: number) => void;
  /** The pointer is on a course: its classes stand out in the week. */
  onLit: (slot?: number) => void;
}) {
  const names = useNames();
  const [open, setOpen] = createSignal('');

  const course = (code: string, slot: () => number) => {
    const all = () => props.sections(code).map((s) => s[0]);
    const off = () => props.off[code] ?? [];
    const flip = (number: string) =>
      props.onSections(code, off().includes(number) ? off().filter((n) => n !== number) : [...off(), number]);
    return (
      <div class="course" classList={{ open: open() === code }}>
        <button class="name" aria-expanded={open() === code} onClick={() => setOpen(open() === code ? '' : code)}>
          <b>{code}</b>
          <span class="title">{names.title(props.find(code))}</span>
          <span class="count">
            {t().sections} <span>{all().length - off().length}/{all().length}</span>
            <Icon name="down" />
          </span>
        </button>
        <button class="icon" aria-label={`${t().remove} ${code}`} onClick={() => props.onRemove(code)}>
          <Icon name="x" />
        </button>
        <Show when={props.slots[slot()]?.at(-1) === code}>
          <button class="another" onClick={() => props.onAlternative(slot())}>{t().orAdd}</button>
        </Show>
        <Show when={open() === code}>
          <div class="picker">
            <div class="quick">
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
                      <span>{names.teachers(section[1])}</span>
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
                  <Show when={codes.length > 1}>
                    <p class="uses"><span>{(props.counts[code] ?? 0).toLocaleString('en')}</span> {t().uses}</p>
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
