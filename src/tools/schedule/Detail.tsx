import { For, onCleanup, onMount, Show } from 'solid-js';
import type { Option } from '../../lib/generate.ts';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { tone, useNames } from './context.ts';
import { pick } from './model.ts';
import { Times } from './Times.tsx';

/** One class: swap it for another section that fits, or settle on this one. */
export function Detail(props: {
  option: Option;
  slot: number;
  /** Every section that fits beside the rest of this timetable, this one included. */
  fits: Option[];
  /** What the course counts as, in words. */
  role: string;
  /** Some sections of this course are turned off. */
  narrowed: boolean;
  onPreview: (option?: Option) => void;
  onSwap: (option: Option) => void;
  onKeep: () => void;
  onHide: () => void;
  onAllow: () => void;
  onClose: () => void;
}) {
  const names = useNames();
  let back!: HTMLButtonElement;
  onMount(() => back.focus({ preventScroll: true }));
  onCleanup(() => props.onPreview());
  const find = (key: string) => props.fits.find((option) => pick(option) === key);

  return (
    <section class="detail tone" style={tone(props.slot)}>
      <header>
        <button class="icon" ref={back} aria-label={t().back} onClick={props.onClose}><Icon name="left" flip /></button>
        <div>
          <h2 class="select">{props.option.code}</h2>
          <p>{names.title(props.option.course)}</p>
          <Show when={props.role}><p class="role">{props.role}</p></Show>
        </div>
      </header>
      <h3>{t().others}</h3>
      <div class="fits" role="group" aria-label={t().others} onPointerLeave={() => props.onPreview()}>
        <For each={props.fits.map(pick)}>
          {(key) => (
            <Show when={find(key)}>
              {(option) => (
                <button aria-pressed={key === pick(props.option)}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') props.onPreview(option()); }}
                  onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) props.onPreview(option()); }}
                  onBlur={() => props.onPreview()}
                  onClick={() => props.onSwap(option())}>
                  <span class="tile">{option().sections[0][0]}</span>
                  <span class="lines">
                    <Show when={option().code !== props.option.code}><b>{option().code}</b></Show>
                    <Times section={option().sections[0]} />
                    <span>{names.teachers(option().sections[0][1]) || t().noTeacher}</span>
                  </span>
                  <Icon name="tick" />
                </button>
              )}
            </Show>
          )}
        </For>
      </div>
      <footer>
        <button onClick={props.onKeep}><Icon name="lock" />{t().keep}</button>
        <button onClick={props.onHide}><Icon name="x" />{t().hide}</button>
        <Show when={props.narrowed}><button onClick={props.onAllow}><Icon name="tick" />{t().allow}</button></Show>
      </footer>
    </section>
  );
}
