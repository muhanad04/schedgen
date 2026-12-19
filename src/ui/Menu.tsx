import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from './Icon.tsx';

/** A select with our own styling: Escape and outside clicks close it, arrows move. */
export function Menu<T extends string | number>(props: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
  /** Open towards the start, for a trigger at the end of its row. */
  end?: boolean;
}) {
  const [open, setOpen] = createSignal(false);
  let root!: HTMLDivElement;
  let trigger!: HTMLButtonElement;
  const current = () => props.options.find(([value]) => value === props.value)?.[1] ?? '';
  const outside = (event: Event) => {
    if (!root.contains(event.target as Node)) setOpen(false);
  };
  onMount(() => document.addEventListener('pointerdown', outside));
  onCleanup(() => document.removeEventListener('pointerdown', outside));

  // Opening moves focus to the current choice, so arrows and Enter work at once.
  const show = () => {
    setOpen(true);
    root.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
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
    const items = [...root.querySelectorAll<HTMLElement>('[role="option"]')];
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const from = items.indexOf(document.activeElement as HTMLElement);
    items[from < 0 ? 0 : (from + step + items.length) % items.length].focus();
  };

  return (
    <div class="menu" ref={root} onKeyDown={keys}
      onFocusOut={(e) => { if (e.relatedTarget && !root.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={trigger} aria-haspopup="listbox" aria-expanded={open()}
        aria-label={`${props.label}: ${current()}`} onClick={() => (open() ? setOpen(false) : show())}>
        {current()}
        <Icon name="down" />
      </button>
      <Show when={open()}>
        <div class="pop" classList={{ end: props.end }} role="listbox" aria-label={props.label}>
          <For each={props.options}>
            {([value, text]) => (
              // preventDefault keeps focus in place, so Safari does not close the list first.
              <button role="option" tabindex="-1" aria-selected={value === props.value}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => { setOpen(false); trigger.focus(); props.onChange(value); }}>
                {text}
                <Icon name="tick" />
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
