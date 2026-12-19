import { batch, createEffect, createMemo, createSignal, getOwner, onCleanup, onMount, runWithOwner, Show } from 'solid-js';
import type { Meeting, Schedule, Translation } from '../../lib/data.ts';
import { type Block, fitsBeside, generate, type Option } from '../../lib/generate.ts';
import { Icon } from '../../ui/Icon.tsx';
import { creditCount, dayCount, lang, t, termName } from '../../ui/i18n.ts';
import { Menu } from '../../ui/Menu.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { store, stored } from '../../ui/storage.ts';
import { Agenda } from './Agenda.tsx';
import { type Names, NamesContext, type Timetable } from './context.ts';
import { Courses } from './Courses.tsx';
import { Detail } from './Detail.tsx';
import { calm, clock, credits, inHours, isOnline, pick, preferences, shortName, type Sort, stats, withSection } from './model.ts';
import { type Page, Paper } from './Paper.tsx';
import { listed, plans, roleOf } from './plans.ts';
import { type FilterState, Preferences } from './Preferences.tsx';
import { ExamCalendar, ExamWarnings, Register } from './Register.tsx';
import { Search } from './Search.tsx';
import { searcher } from './search.ts';
import { Strip } from './Strip.tsx';
import { Week } from './Week.tsx';

/** How many timetables are kept, best first. Enough to browse or print them all in nearly every case. */
const keep = 1000;

/** A memo that waits until it is first read. */
function lazy<T>(make: () => T) {
  const owner = getOwner();
  let memo: (() => T) | undefined;
  return () => (memo ??= runWithOwner(owner, () => createMemo(make))!)();
}

/** Whether a media query matches, kept up to date. */
function matches(query: string) {
  const media = matchMedia(query);
  const [value, setValue] = createSignal(media.matches);
  const update = () => setValue(media.matches);
  media.addEventListener('change', update);
  onCleanup(() => media.removeEventListener('change', update));
  return value;
}

export function ScheduleTool(props: { data: Schedule; arabic?: Translation; onArabic: () => void }) {
  const byCode = new Map(props.data.courses.map((course, i) => [course[0], i]));
  const online = (m: Meeting) => isOnline(props.data, m);
  const translated = () => (lang() === 'ar' ? props.arabic : undefined);
  const phone = matches('(max-width: 760px)');
  const roomy = matches('(min-width: 1120px)');

  // Each slot is one course, or alternatives. Courses dropped from a newer timetable are forgotten.
  const saved = stored<string[][]>('slots', stored<string[]>('courses', []).map((code) => [code]));
  const [slots, setSlots] = createSignal(
    saved.map((slot) => slot.filter((code) => byCode.has(code))).filter((slot) => slot.length),
  );
  const [off, setOff] = createSignal(stored<Record<string, string[]>>('off', {}));
  const [filters, setFilters] = createSignal(stored<FilterState>('filters', { off: [], before: 0 }));
  const [sort, setSort] = createSignal(stored<Sort>('sort', 'best'));
  const [open, setOpen] = createSignal('');
  const [alternativeFor, setAlternativeFor] = createSignal<number>();
  const picked = () => slots().flat().map((code) => byCode.get(code)!);
  const sectionsOf = (code: string) => props.data.courses[byCode.get(code)!][6];

  const result = createMemo(() => {
    const { off: days, before, noExamClash } = filters();
    const blocked: Block[] = days.map((day) => ({ day, start: 0, end: 1440 }));
    if (before) for (let day = 0; day < 7; day++) blocked.push({ day, start: 0, end: before });
    const choices = slots().map((slot) => slot.map((code) => props.data.courses[byCode.get(code)!]));
    return generate(choices, { blocked, excluded: off(), avoidExamClashes: noExamClash }, preferences[sort()],
      (m) => !online(m), { keep });
  });

  // The engine numbers choices by slot; views need the dataset index.
  const named = (option: Option): Option => ({ ...option, course: byCode.get(option.code)! });
  const list = createMemo<Timetable[]>(() => {
    const { best, options } = result();
    return best.map((picks) => picks.map((i, slot) => named(options[slot][i])));
  });

  // The timetable on show: one of the list, or one the student put together by swapping sections.
  // `at` is -1 when that one is not in the list.
  const [at, setAt] = createSignal(0);
  const [own, setOwn] = createSignal<Timetable>();
  const current = () => own() ?? list()[at()];
  const [preview, setPreview] = createSignal<Timetable>();
  const [lit, setLit] = createSignal<number>();

  const go = (index: number) => batch(() => { setOwn(); setPreview(); setAt(index); });
  const show = (chosen: Timetable) => batch(() => {
    setPreview();
    setOwn(chosen);
    setAt(list().findIndex((entry) => entry.every((option, slot) =>
      option.code === chosen[slot].code && option.sections.some((s) => s[0] === chosen[slot].sections[0][0]))));
  });
  const fits = (option: Option, slot: number, chosen: Timetable) =>
    fitsBeside(option, chosen.filter((_, i) => i !== slot), !!filters().noExamClash);
  /** Finds a timetable again from its section numbers, if it is still allowed. */
  const restore = (picks: string[]) => {
    const { options } = result();
    if (!picks.length || picks.length !== options.length) return;
    const chosen: Timetable = [];
    for (const [slot, key] of picks.entries()) {
      const [code, number] = key.split('-');
      const option = options[slot].find((o) => o.code === code && o.sections.some((s) => s[0] === number));
      if (!option) return;
      chosen.push(named(withSection(option, number)));
    }
    if (chosen.every((option, slot) => fits(option, slot, chosen))) show(chosen);
  };
  restore(stored<string[]>('chosen', []));
  createEffect(() => store('chosen', current()?.map(pick) ?? []));

  // Any change to the inputs returns to the best timetable.
  const changeSlots = (next: string[][]) =>
    batch(() => { go(0); setDetail(); setLit(); setAlternativeFor(); store('slots', setSlots(next)); });
  const changeOff = (code: string, numbers: string[]) =>
    batch(() => { go(0); store('off', setOff({ ...off(), [code]: numbers })); });
  const changeFilters = (next: FilterState) => batch(() => { go(0); store('filters', setFilters(next)); });
  const changeSort = (next: Sort) => batch(() => { go(0); store('sort', setSort(next)); });
  const add = (course: number) => {
    const code = props.data.courses[course][0];
    const slot = alternativeFor();
    changeSlots(slot === undefined ? [...slots(), [code]] : slots().map((s, i) => (i === slot ? [...s, code] : s)));
  };
  const remove = (code: string) => batch(() => {
    changeOff(code, []);
    // Untouched slots keep their identity, so only the changed card is redrawn.
    changeSlots(slots().map((s) => (s.includes(code) ? s.filter((c) => c !== code) : s)).filter((s) => s.length));
  });

  const names: Names = {
    code: (i) => props.data.courses[i][0],
    title: (i) => translated()?.courses[i] || props.data.courses[i][1],
    teachers: (ids) =>
      ids.map((id) => translated()?.instructors[id] || calm(props.data.instructors[id])).join(lang() === 'ar' ? '، ' : ', '),
    teacher: ([first, ...more]) => (first === undefined ? ''
      : shortName(translated()?.instructors[first] || props.data.instructors[first]) + (more.length ? ` +${more.length}` : '')),
    place: (m) => (online(m) ? t().online : props.data.rooms[m[3]][1]),
  };

  const [planId, setPlanId] = createSignal(stored('plan', ''));
  const plan = () => plans.find((p) => p.id === planId());
  const roleName = (course: number) => {
    const role = roleOf(names.code(course), props.data.courses[course][5], plan());
    return role ? t().role[role] : '';
  };

  const facts = (chosen: Timetable) => {
    const { days, gap, start } = stats(chosen, online);
    const total = credits(chosen, props.data.courses);
    return [dayCount(days), `${inHours(gap)} ${t().hours} ${t().gap}`,
      start === null ? t().online : `${t().from} ${clock(start)}`, ...(total ? [creditCount(total)] : [])];
  };

  // The class being looked at, and what had focus before it.
  const [detail, setDetail] = createSignal<number>();
  let trigger: HTMLElement | undefined;
  const look = (slot: number, from: HTMLElement) => {
    if (detail() === slot) return leave();
    trigger = from;
    setLit();
    setDetail(slot);
  };
  const leave = () => {
    batch(() => { setDetail(); setPreview(); });
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  };
  const beside = createMemo(() => {
    const slot = detail();
    const chosen = current();
    if (slot === undefined || !chosen?.[slot]) return [];
    return result().options[slot]
      .filter((option) => fits(option, slot, chosen))
      .flatMap((option) => option.sections.map((s) => named(withSection(option, s[0]))))
      .sort((a, b) => pick(a).localeCompare(pick(b)));
  });
  const swapped = (slot: number, option: Option) => current()!.map((o, i) => (i === slot ? option : o));
  const detailView = (slot: number, close: () => void) => (
    <Show when={current()?.[slot]}>
      {(option) => {
        const code = () => option().code;
        const number = () => option().sections[0][0];
        return (
          <Detail option={option()} slot={slot} role={roleName(option().course)} fits={beside()} narrowed={!!off()[code()]?.length} onClose={close}
            onPreview={(other) => setPreview(other && swapped(slot, other))}
            onSwap={(other) => { show(swapped(slot, other)); if (!roomy()) close(); }}
            onKeep={() => {
              const picks = current()!.map(pick);
              changeOff(code(), sectionsOf(code()).map((s) => s[0]).filter((n) => n !== number()));
              restore(picks);
              close();
            }}
            onHide={() => changeOff(code(), [...(off()[code()] ?? []), number()])}
            onAllow={() => {
              const picks = current()!.map(pick);
              changeOff(code(), []);
              restore(picks);
            }} />
        );
      }}
    </Show>
  );
  const locked = (slot: number) => {
    const code = current()?.[slot]?.code;
    return !!code && sectionsOf(code).length > 1 && sectionsOf(code).length - (off()[code]?.length ?? 0) === 1;
  };

  let input: HTMLInputElement | undefined;
  const tagged = (flag: number) => props.data.courses.flatMap((course, i) => (course[5] & flag ? [i] : []));
  const university = { requirements: tagged(4), electives: tagged(2) };
  const offered = (wanted: string[]) => wanted.flatMap((code) => byCode.get(code) ?? []).sort((a, b) => a - b);
  const suggested = createMemo((): [string, number[]][] => {
    const own = plan();
    return [
      ...(own ? [
        [t().departmentElectives, offered(own.departmentElective)],
        [t().collegeElectives, offered(own.collegeElective)],
        [t().maybeElectives, offered(own.maybe)],
        [t().yourRequirements, offered(listed.slice(3).flatMap((role) => own[role]))],
      ] as [string, number[]][] : []),
      [t().requirements, university.requirements],
      [t().electives, university.electives],
    ];
  });
  const finder = lazy(() => searcher(props.data.courses.map((course, i) =>
    ({ code: course[0], titles: [course[1], props.arabic?.courses[i] ?? ''] }))));
  const search = () => (
    <Search find={(query) => finder()(query)} onArabic={props.onArabic}
      arabic={(i) => props.arabic?.courses[i] ?? ''} role={roleName} picked={picked()} onAdd={add} ref={(el) => (input = el)}
      suggested={suggested()}
      alternative={alternativeFor() === undefined ? undefined
        : { slot: alternativeFor()!, to: slots()[alternativeFor()!]?.join(' / ') ?? '' }}
      onCancel={() => setAlternativeFor()} />
  );
  const courses = () => (
    <Courses slots={slots()} find={(code) => byCode.get(code)!} sections={sectionsOf} off={off()}
      counts={result().counts} total={result().total} onSections={changeOff} onRemove={remove} onAlternative={setAlternativeFor} onLit={setLit}
      open={open()} onOpen={(code) => batch(() => { setOpen(code); setDetail(); setPreview(); })} />
  );

  // Back to the plain timetable: no class singled out, no card open, no alternative being chosen.
  const settle = () => {
    if (detail() !== undefined) leave();
    batch(() => { setOpen(''); setAlternativeFor(); });
  };
  // A press on nothing in particular, anywhere on the page, does that.
  const away = (event: MouseEvent) => {
    const target = event.target as Element;
    if (!target.isConnected || target.closest('button, a, input, .card, .pop, .detail header, dialog')) return;
    if (!getSelection()?.toString()) settle();
  };
  onMount(() => document.addEventListener('click', away));
  onCleanup(() => document.removeEventListener('click', away));

  // "/" searches; arrows step through timetables when nothing else wants them.
  const shortcuts = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (event.ctrlKey || event.metaKey || event.altKey || target.closest('input, .menu, dialog, [role=radiogroup]')) return;
    if (event.key === '/') {
      event.preventDefault();
      return input?.focus();
    }
    if (event.key === 'Escape') return settle();
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const next = at() + (lang() === 'ar' ? -step : step);
    if (!step || next < 0 || next >= list().length) return;
    event.preventDefault();
    go(next);
  };
  onMount(() => document.addEventListener('keydown', shortcuts));
  onCleanup(() => document.removeEventListener('keydown', shortcuts));

  const bar = (chosen: () => Timetable) => (
    <div class="bar">
      <div class="pager">
        <button class="icon" aria-label={t().prev} disabled={at() <= 0} onClick={() => go(at() - 1)}>
          <Icon name="left" flip />
        </button>
        <p aria-live="polite">
          <Show when={at() >= 0} fallback={<b class="own">{t().yours}</b>}>
            <Show when={at() + 1} keyed>{(n) => <b>{n}</b>}</Show>
          </Show>
          <span>{t().of} {result().total.toLocaleString('en')}{result().truncated ? '+' : ''}</span>
        </p>
        <button class="icon" aria-label={t().next} disabled={at() >= list().length - 1} onClick={() => go(at() + 1)}>
          <Icon name="right" flip />
        </button>
      </div>
      <ul class="facts">{facts(preview() ?? chosen()).map((fact) => <li>{fact}</li>)}</ul>
      <Menu end label={t().sort} value={sort()} onChange={changeSort}
        options={[['best', t().best], ['fewest', t().fewest], ['late', t().late], ['gaps', t().gaps]]} />
    </div>
  );
  const strip = () => (
    <Strip list={list()} at={at()} summary={(chosen) => facts(chosen).join(', ')}
      mixed={(slot) => slots()[slot]?.length > 1} onPick={go} />
  );
  const notice = () => (
    <Show when={result().truncated}><p class="notice"><Icon name="alert" />{t().truncated}</p></Show>
  );

  const why = () => {
    if (!slots().length) return t().startSub;
    const problem = result().problem;
    if (!problem) return t().truncated;
    if (problem.kind === 'combination') return t().combination;
    return <>{t()[problem.kind]}<bdi dir="ltr">{problem.courses.join(', ')}</bdi></>;
  };
  const message = () => (
    <div class="message" role="status">
      <h2>{slots().length ? t().noFit : t().start}</h2>
      <p>{why()}</p>
      <Show when={!slots().length}>
        <button class="primary" onClick={() => {
          input?.focus();
          input?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        }}>
          <Icon name="plus" />{t().add}
        </button>
      </Show>
    </div>
  );

  // The PDF comes from the browser's own print dialog: real text, Arabic included, and nothing to download.
  const [pages, setPages] = createSignal<Page[]>([]);
  let exporting = false;
  const screenTitle = document.title;
  const onPage = () => [{ chosen: current()!, index: at() }];
  const exportPdf = (count: number) => {
    exporting = true;
    setPages(count === 1 ? onPage() : list().slice(0, count).map((chosen, index) => ({ chosen, index })));
    // Browsers name the file after the page.
    document.title = `schedgen ${props.data.term.replace('/', '-')}${count === 1 ? '' : `, ${count}`}`;
    print();
  };
  // Ctrl+P prints the timetable on show.
  const beforePrint = () => { if (!exporting) setPages(current() ? onPage() : []); };
  const afterPrint = () => {
    exporting = false;
    document.title = screenTitle;
    // Hundreds of pages are worth letting go, but not while a phone may still be drawing its preview.
    const printed = pages();
    if (printed.length > 20) setTimeout(() => { if (pages() === printed) setPages([]); }, 60_000);
  };
  onMount(() => { addEventListener('beforeprint', beforePrint); addEventListener('afterprint', afterPrint); });
  onCleanup(() => { removeEventListener('beforeprint', beforePrint); removeEventListener('afterprint', afterPrint); });
  const backups = (chosen: Timetable) => chosen.map((mine, slot) =>
    result().options[slot].filter((o) => o.code === mine.code && fits(o, slot, chosen))
      .flatMap((o) => o.sections.map((s) => s[0])).filter((number) => number !== mine.sections[0][0]).sort());

  const answer = (chosen: () => Timetable) => (
    <>
      <ExamWarnings chosen={chosen()} />
      <Register chosen={chosen()} onPick={look} onLit={setLit} count={list().length} complete={list().length === result().total}
        onExport={exportPdf} />
      <ExamCalendar chosen={chosen()} />
    </>
  );

  const tuner = () => (
    <Preferences value={filters()} onChange={changeFilters} plan={plan()}
      onPlan={(id) => store('plan', setPlanId(id))} />
  );
  const [tuning, setTuning] = createSignal(false);
  const tuned = () => filters().off.length || filters().before || filters().noExamClash;

  return (
    <NamesContext.Provider value={names}>
      <Show when={phone()} fallback={
        <div class="desk">
          <aside class="rail">
            {search()}
            <div class="scroll">{courses()}</div>
            {tuner()}
          </aside>
          <main classList={{ empty: !current() }}>
            <Show when={current()} fallback={
              <>
                <Week chosen={[]} filters={filters()} />
                {message()}
              </>
            }>
              {(chosen) => (
                <>
                  {bar(chosen)}
                  {notice()}
                  <Week chosen={preview() ?? chosen()} filters={filters()} lit={detail() ?? lit()} locked={locked} onPick={look} />
                  {strip()}
                </>
              )}
            </Show>
          </main>
          <Show when={current()}>
            {(chosen) => (
              <aside class="answer">
                <Show when={roomy() && detail() !== undefined} fallback={answer(chosen)}>
                  {detailView(detail()!, leave)}
                </Show>
              </aside>
            )}
          </Show>
        </div>
      }>
        <main class="pocket">
          {search()}
          {courses()}
          <Show when={tuning()}>{tuner()}</Show>
          <button class="tune" aria-expanded={tuning()} onClick={() => setTuning(!tuning())}>
            {t().preferences}
            <Show when={tuned()}><i /></Show>
            <Icon name="down" />
          </button>
          <Show when={current()} fallback={message()}>
            {(chosen) => (
              <>
                {bar(chosen)}
                {strip()}
                {notice()}
                {answer(chosen)}
                <Agenda chosen={chosen()} onPick={look} />
              </>
            )}
          </Show>
        </main>
      </Show>
      <Show when={!roomy() && current() && detail() !== undefined}>
        <Sheet label={current()![detail()!]?.code ?? ''} onClose={leave}>
          {detailView(detail()!, leave)}
        </Sheet>
      </Show>
      <Paper pages={pages()} total={`${result().total.toLocaleString('en')}${result().truncated ? '+' : ''}`}
        term={termName(props.data.term)} date={props.data.fetched.slice(0, 10).split('-').reverse().join('/')}
        facts={facts} credits={(option) => props.data.courses[option.course][2]} role={(option) => roleName(option.course)}
        building={(room) => (isOnline(props.data, [0, 0, 0, room, 0]) ? '' : props.data.rooms[room][0])} backups={backups} />
    </NamesContext.Provider>
  );
}
