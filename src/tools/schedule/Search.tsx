import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { useNames } from './context.ts';

export function Search(props: {
  /** Courses that answer a query, best first. */
  find: (query: string) => number[];
  /** Asks for the Arabic titles, and one of them. Empty until they arrive. */
  onArabic: () => void;
  arabic: (course: number) => string;
  /** What a course counts as, in words. */
  role: (course: number) => string;
  picked: number[];
  /** Shown before anything is typed. */
  suggested: [label: string, courses: number[]][];
  onAdd: (course: number) => void;
  /** Set while the next course will be an alternative to another. */
  alternative?: { slot: number; to: string };
  onCancel: () => void;
  ref: (input: HTMLInputElement) => void;
}) {
  const names = useNames();
  const [query, setQuery] = createSignal('');
  const [open, setOpen] = createSignal(false);
  const [active, setActive] = createSignal(0);
  let input!: HTMLInputElement;
  let list: HTMLDivElement | undefined;

  const groups = createMemo((): [string, number[]][] => {
    const free = (course: number) => !props.picked.includes(course);
    if (!query().trim()) return props.suggested.map(([label, all]) => [label, all.filter(free)]);
    return [['', props.find(query()).filter(free).slice(0, 60)]];
  });
  const found = () => groups().flatMap(([, courses]) => courses);
  // A search in Arabic works from either language and answers in Arabic.
  const inArabic = () => /[\u0600-\u06ff]/.test(query());
  createEffect(() => { if (inArabic()) props.onArabic(); });
  const waiting = () => inArabic() && !props.arabic(0);
  const label = () => (props.alternative ? `${t().alternativeTo} ${props.alternative.to}` : t().add);

  createEffect(() => {
    if (!props.alternative) return;
    input.focus();
    setOpen(true);
  });

  const close = () => { setQuery(''); setOpen(false); setActive(0); };
  const add = (course: number) => {
    close();
    props.onAdd(course);
    input.focus();
  };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      close();
      return props.onCancel();
    }
    const count = found().length;
    if (event.key === 'Enter' && open() && count) return add(found()[active()]);
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open()) return setOpen(true);
    if (!count) return;
    setActive((active() + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
    list?.querySelector(`#hit-${active()}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div class="search" classList={{ cloth: !!props.alternative }} style={names.cloth(props.alternative?.slot ?? 0)}
      onFocusOut={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close(); }}>
      <Icon name={props.alternative ? 'or' : 'find'} />
      <input ref={(el) => { input = el; props.ref(el); }} autocapitalize="off" autocorrect="off" spellcheck={false}
        autocomplete="off" enterkeyhint="done" role="combobox" aria-expanded={open()} aria-controls="hits"
        aria-activedescendant={open() && found().length ? `hit-${active()}` : undefined}
        aria-label={label()} placeholder={label()} value={query()} onPointerDown={() => setOpen(true)} onKeyDown={keys}
        onInput={(e) => { setQuery(e.currentTarget.value); setOpen(true); setActive(0); }} />
      <Show when={query() || props.alternative} fallback={<kbd aria-hidden="true">/</kbd>}>
        <button class="icon" aria-label={query() ? t().clear : t().cancel} onPointerDown={(e) => e.preventDefault()}
          onClick={() => {
            if (query()) setQuery('');
            else { close(); props.onCancel(); }
            input.focus();
          }}>
          <Icon name="x" />
        </button>
      </Show>
      <Show when={open() && (query().trim() || found().length)}>
        {/* preventDefault keeps focus in the input, so Safari does not close the list first. */}
        <div class="pop hits" id="hits" role="listbox" aria-label={t().add} ref={list}
          onMouseDown={(e) => e.preventDefault()}>
          <Show when={found().length} fallback={<p class="none">{waiting() ? t().loading : t().none}</p>}>
            <For each={groups()}>
              {([heading, courses], group) => (
                <Show when={courses.length}>
                  <Show when={heading}><p class="label">{heading}</p></Show>
                  <For each={courses}>
                    {(course, i) => {
                      const at = () => i() + groups().slice(0, group()).reduce((n, [, c]) => n + c.length, 0);
                      return (
                        <button id={`hit-${at()}`} role="option" tabindex="-1" aria-selected={at() === active()}
                          onPointerMove={() => setActive(at())} onClick={() => add(course)}>
                          <b>{names.code(course)}</b>
                          <span>{(inArabic() && props.arabic(course)) || names.title(course)}</span>
                          <Show when={!heading && props.role(course)}><em>{props.role(course)}</em></Show>
                        </button>
                      );
                    }}
                  </For>
                </Show>
              )}
            </For>
          </Show>
        </div>
      </Show>
    </div>
  );
}
