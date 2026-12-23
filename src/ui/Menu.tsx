import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from './Icon.tsx';
import { Flow } from './motion.tsx';

/** A select with our own styling, or a list of actions. Escape and outside clicks close it, arrows move. */
export function Menu<T extends string | number>(props: {
  label: string;
  value?: T;
  options: [T, string][];
  onChange: (value: T) => void;
  /** Open towards the start, for a trigger at the end of its row. */
  end?: boolean;
  /** Open upwards, for a trigger at the bottom of the page. */
  up?: boolean;
  /** Makes it a button with this text that offers actions, with nothing selected. */
  action?: string;
}) {
  const [open, setOpen] = createSignal(false);
  let root!: HTMLDivElement;
  let trigger!: HTMLButtonElement;
  const current = () => props.action ?? (props.options.find(([value]) => value === props.value)?.[1] ?? '');
  const outside = (event: Event) => {
    if (!root.contains(event.target as Node)) setOpen(false);
  };
  onMount(() => document.addEventListener('pointerdown', outside));
  onCleanup(() => document.removeEventListener('pointerdown', outside));

  const items = () => [...root.querySelectorAll<HTMLElement>('.pop:not([inert]) > button')];
  // Opening moves focus to the current choice, so arrows and Enter work at once.
  const show = () => {
    setOpen(true);
    (items().find((item) => item.ariaSelected === 'true') ?? items()[0])?.focus();
  };
  const keys = (event: KeyboardEvent) => {
    if (!open()) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      return show();
    }
    if (event.key === 'Escape') {
      setOpen(false);
      return trigger.focus();
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const all = items();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const from = all.indexOf(document.activeElement as HTMLElement);
    all[from < 0 ? 0 : (from + step + all.length) % all.length].focus();
  };

  return (
    <div class="menu" ref={root} onKeyDown={keys}
      onFocusOut={(e) => { if (e.relatedTarget && !root.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={trigger} aria-haspopup={props.action ? 'menu' : 'listbox'} aria-expanded={open()}
        aria-label={props.action ? undefined : `${props.label}: ${current()}`} onClick={() => (open() ? setOpen(false) : show())}>
        <span>{current()}</span>
        <Icon name="down" />
      </button>
      <Flow from={{ opacity: 0, scale: 0.96 }} to={{ opacity: 0 }} ms={160}>
        <Show when={open()}>
          <div class="pop" classList={{ end: props.end, up: props.up }} role={props.action ? 'menu' : 'listbox'} aria-label={props.label}>
            <For each={props.options}>
              {([value, text]) => (
                // preventDefault keeps focus in place, so Safari does not close the list first.
                <button role={props.action ? 'menuitem' : 'option'} tabindex="-1"
                  aria-selected={props.action ? undefined : value === props.value}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => { setOpen(false); trigger.focus(); props.onChange(value); }}>
                  {text}
                  <Show when={!props.action}><Icon name="tick" /></Show>
                </button>
              )}
            </For>
          </div>
        </Show>
      </Flow>
    </div>
  );
}
