import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { tone, useNames } from './context.ts';
import { rank } from './model.ts';

export function Search(props: {
  total: number;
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
    const hits: [course: number, score: number][] = [];
    for (let i = 0; i < props.total; i++) {
      const score = rank(query(), names.code(i), names.title(i));
      if (score && free(i)) hits.push([i, score]);
    }
    return [['', hits.sort((a, b) => b[1] - a[1] || names.code(a[0]).localeCompare(names.code(b[0]))).slice(0, 40).map(([i]) => i)]];
  });
  const found = () => groups().flatMap(([, courses]) => courses);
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
    <div class="search" classList={{ tone: !!props.alternative }} style={tone(props.alternative?.slot ?? 0)}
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
          <Show when={found().length} fallback={<p class="none">{t().none}</p>}>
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
                          <span>{names.title(course)}</span>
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
