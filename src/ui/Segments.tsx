import { For } from 'solid-js';

/** One choice out of a few, all visible. The marker slides to the chosen one. */
export function Segments<T extends string | number>(props: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  let root!: HTMLDivElement;
  const at = () => Math.max(0, props.options.findIndex(([value]) => value === props.value));
  const keys = (event: KeyboardEvent) => {
    const forward = getComputedStyle(root).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const step = event.key === forward || event.key === 'ArrowDown' ? 1 : -1;
    const next = (at() + step + props.options.length) % props.options.length;
    props.onChange(props.options[next][0]);
    root.querySelectorAll('button')[next].focus();
  };
  return (
    <div class="segments single" role="radiogroup" aria-label={props.label} ref={root} onKeyDown={keys}
      style={{ '--n': props.options.length, '--at': at() }}>
      <For each={props.options}>
        {([value, text], i) => (
          <button role="radio" aria-checked={i() === at()} tabindex={i() === at() ? 0 : -1}
            onClick={() => props.onChange(value)}>
            {text}
          </button>
        )}
      </For>
    </div>
  );
}
