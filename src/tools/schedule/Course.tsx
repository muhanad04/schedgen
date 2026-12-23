import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import type { Section } from '../../lib/data.ts';
import type { Option } from '../../lib/generate.ts';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { Segments } from '../../ui/Segments.tsx';
import { useNames } from './context.ts';
import type { Standing } from './planner.ts';
import { Times } from './Times.tsx';

/** One course: which section to take here, and which ones to consider at all. */
export function Course(props: {
  code: string;
  title: string;
  /** What the course counts as, in words. */
  about: string;
  slot: number;
  sections: Section[];
  /** The section in the timetable on show, if this course is in it. */
  using?: string;
  /** False while no timetable fits: there is nothing to swap into. */
  placed: boolean;
  standing: (number: string) => Standing;
  /** Section numbers turned off. */
  off: string[];
  locked: boolean;
  /** Shown in a sheet, which goes down rather than back. */
  sheet?: boolean;
  onPreview: (option?: Option) => void;
  onUse: (option: Option) => void;
  onAllow: (off: string[]) => void;
  onKeep: (number: string) => void;
  onAlternative?: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const names = useNames();
  let back!: HTMLButtonElement;
  onMount(() => back.focus({ preventScroll: true }));
  onCleanup(() => props.onPreview());

  const all = () => props.sections.map((s) => s[0]);
  const fitting = () => props.sections.filter((s) => props.standing(s[0]).kind === 'fits');
  const [view, setView] = createSignal<'fits' | 'all'>(props.placed ? 'fits' : 'all');
  const shown = () => (props.placed && view() === 'fits' ? fitting() : props.sections);
  const flip = (number: string) =>
    props.onAllow(props.off.includes(number) ? props.off.filter((n) => n !== number) : [...props.off, number]);

  const reason = (standing: Standing) => {
    if (standing.kind === 'filtered') return t().filteredOut;
    if (standing.kind === 'clash') return <>{t().clashesWith} <bdi dir="ltr">{standing.with.join(', ')}</bdi></>;
    return '';
  };

  const row = (section: Section) => {
    const number = section[0];
    const standing = () => props.standing(number);
    const option = () => { const now = standing(); return props.placed && now.kind === 'fits' ? now.option : undefined; };
    return (
      <li class="section" classList={{ off: standing().kind === 'off', out: props.placed && !option() }}>
        <button class="use" disabled={!option()} aria-pressed={props.using === number}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') props.onPreview(option()); }}
          onPointerLeave={() => props.onPreview()}
          onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) props.onPreview(option()); }}
          onBlur={() => props.onPreview()}
          onClick={() => { const chosen = option(); if (chosen) props.onUse(chosen); }}>
          <span class="swatch"><b class="number">{number}</b></span>
          <span class="lines">
            <Times section={section} />
            <span>{names.teachers(section[1]) || t().noTeacher}</span>
            <Show when={props.placed && reason(standing())}>{(why) => <span class="why">{why()}</span>}</Show>
          </span>
        </button>
        <button class="check" role="checkbox" aria-checked={!props.off.includes(number)} aria-label={`${t().consider} ${number}`}
          title={t().consider} onClick={() => flip(number)}>
          <span class="box"><Icon name="tick" /></span>
        </button>
      </li>
    );
  };

  return (
    <section class="panel cloth" style={names.cloth(props.slot)} aria-label={props.code}>
      <header>
        <button class="icon" ref={back} aria-label={props.sheet ? t().close : t().back} onClick={() => props.onClose()}>
          <Icon name={props.sheet ? 'down' : 'left'} flip={!props.sheet} />
        </button>
        <div>
          <h2 class="select">{props.code}</h2>
          <p>{props.title}</p>
          <p>{props.about}</p>
        </div>
      </header>

      <div class="pick">
        <Show when={props.placed} fallback={<h3>{t().sections}</h3>}>
          <Segments label={t().sections} value={view()} onChange={setView}
            options={[['fits', `${t().fitHere} ${fitting().length}`], ['all', `${t().all} ${all().length}`]]} />
        </Show>
        <p>{props.placed ? t().sectionHint : t().tickHint}</p>
      </div>

      <ul class="sections"><For each={shown()}>{row}</For></ul>

      <footer>
        <Show when={props.using} fallback={
          <button disabled={!props.off.length} onClick={() => props.onAllow([])}><Icon name="tick" />{t().allow}</button>
        }>
          {(number) => (
            <Show when={props.locked} fallback={<button onClick={() => props.onKeep(number())}><Icon name="lock" />{t().keep} {number()}</button>}>
              <button onClick={() => props.onAllow([])}><Icon name="open" />{t().allow}</button>
            </Show>
          )}
        </Show>
        <Show when={view() === 'all' || !props.placed}>
          <button disabled={props.off.length === all().length} onClick={() => props.onAllow(all())}><Icon name="none" />{t().noneOf}</button>
        </Show>
        <Show when={props.onAlternative}>
          <button onClick={() => props.onAlternative!()}><Icon name="or" />{t().alternative}</button>
        </Show>
        <button onClick={() => props.onRemove()}><Icon name="x" />{t().removeCourse}</button>
      </footer>
    </section>
  );
}
