import { batch, createMemo, createSignal, getOwner, onCleanup, onMount, runWithOwner, Show } from 'solid-js';
import type { Schedule, Translation } from '../../lib/data.ts';
import type { Option } from '../../lib/generate.ts';
import { Count } from '../../ui/Count.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { creditCount, dayCount, formatDate, lang, t, termName } from '../../ui/i18n.ts';
import { Menu } from '../../ui/Menu.tsx';
import { Flow } from '../../ui/motion.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { store, stored } from '../../ui/storage.ts';
import { Toast } from '../../ui/Toast.tsx';
import { Actions } from './Actions.tsx';
import { Agenda } from './Agenda.tsx';
import { cloth } from './cloth.ts';
import { type Names, NamesContext, type Timetable } from './context.ts';
import { Course } from './Course.tsx';
import { Courses } from './Courses.tsx';
import { Exams } from './Exams.tsx';
import { calm, clock, credits, inHours, isOnline, shortName, stats } from './model.ts';
import { loadPaperFonts, type Page, Paper } from './Paper.tsx';
import { createPlanner } from './planner.ts';
import { listed, plans, roleOf } from './plans.ts';
import { active, noFilters, Preferences } from './Preferences.tsx';
import { Search } from './Search.tsx';
import { searcher } from './search.ts';
import { Strip } from './Strip.tsx';
import { Week } from './Week.tsx';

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
  const planner = createPlanner(props.data);
  const { slots, filters, result, list, at, current, go } = planner;
  const translated = () => (lang() === 'ar' ? props.arabic : undefined);
  const phone = matches('(max-width: 760px)');
  /** On a phone, one of the two halves of the page is in sight. */
  const [tab, setTab] = createSignal<'courses' | 'week'>(slots().length ? 'week' : 'courses');

  const names: Names = {
    code: (i) => props.data.courses[i][0],
    title: (i) => translated()?.courses[i] || props.data.courses[i][1],
    teachers: (ids) =>
      ids.map((id) => translated()?.instructors[id] || calm(props.data.instructors[id])).join(lang() === 'ar' ? '، ' : ', '),
    teacher: ([first, ...more]) => (first === undefined ? ''
      : shortName(translated()?.instructors[first] || props.data.instructors[first]) + (more.length ? ` +${more.length}` : '')),
    cloth: (slot) => cloth(planner.clothOf(slot)),
    place: (m) => (planner.online(m) ? t().online : props.data.rooms[m[3]][1]),
  };

  const [planId, setPlanId] = createSignal(stored('plan', ''));
  const plan = () => plans.find((p) => p.id === planId());
  const roleName = (course: number) => {
    const role = roleOf(names.code(course), props.data.courses[course][5], plan());
    return role ? t().role[role] : '';
  };

  const facts = (chosen: Timetable) => {
    const { days, gap, start } = stats(chosen, planner.online);
    const total = credits(chosen, props.data.courses);
    return [dayCount(days), `${inHours(gap)} ${t().hours} ${t().gap}`,
      start === null ? t().online : `${t().from} ${clock(start)}`, ...(total ? [creditCount(total)] : [])];
  };
  const found = () => `${result().total.toLocaleString('en')}${result().truncated ? '+' : ''}`;

  // The course being looked at, and what had focus before it.
  const [open, setOpen] = createSignal('');
  const [preview, setPreview] = createSignal<Timetable>();
  const [lit, setLit] = createSignal<number>();
  const [alternativeFor, setAlternativeFor] = createSignal<number>();
  let trigger: HTMLElement | undefined;
  const look = (code: string, from: HTMLElement) => {
    if (open() === code) return leave();
    trigger = from;
    batch(() => { setLit(); setPreview(); setOpen(code); });
  };
  const leave = () => {
    batch(() => { setOpen(''); setPreview(); });
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  };
  const using = (code: string) => {
    const option = current()?.[planner.slotOf(code)];
    return option?.code === code ? option.sections[0][0] : undefined;
  };
  const remove = (code: string) => batch(() => { leave(); setLit(); setAlternativeFor(); planner.remove(code); });
  const alternative = (slot: number) => batch(() => { leave(); setTab('courses'); setAlternativeFor(slot); });

  const panel = (close: () => void) => (
    <Show when={planner.slotOf(open()) >= 0 && open()} keyed>
      {(code) => {
        const slot = () => planner.slotOf(code);
        const course = planner.index(code);
        return (
          <Course code={code} title={names.title(course)} slot={slot()} sections={planner.sectionsOf(code)} using={using(code)}
            about={[creditCount(props.data.courses[course][2]), roleName(course)].filter(Boolean).join(' · ')}
            placed={!!current()} standing={(number) => planner.standing(code, number)} off={planner.off()[code] ?? []}
            locked={planner.locked(code)} sheet={phone()} onClose={close}
            onPreview={(option?: Option) => setPreview(option && planner.swapped(option))}
            onUse={(option) => {
              const next = planner.swapped(option);
              batch(() => { setPreview(); if (next) planner.show(next); });
              if (phone()) close();
            }}
            onAllow={(numbers) => planner.allow(code, numbers)} onKeep={(number) => planner.keepOnly(code, number)}
            onAlternative={slots()[slot()]?.length < 5 ? () => alternative(slot()) : undefined}
            onRemove={() => remove(code)} />
        );
      }}
    </Show>
  );

  let input: HTMLInputElement | undefined;
  const tagged = (flag: number) => props.data.courses.flatMap((course, i) => (course[5] & flag ? [i] : []));
  const university = { requirements: tagged(4), electives: tagged(2) };
  const offered = (wanted: string[]) => wanted.filter(planner.has).map(planner.index).sort((a, b) => a - b);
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

  // Back to the plain timetable: no course singled out, no alternative being chosen.
  const settle = () => {
    if (open()) leave();
    setAlternativeFor();
  };
  // A press on nothing in particular, anywhere on the page, does that.
  const away = (event: MouseEvent) => {
    const target = event.target as Element;
    if (!target.isConnected || target.closest('button, a, input, .slot, .pop, .drawer, .panel, .toast, dialog')) return;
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
      setTab('courses');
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

  const [tuning, setTuning] = createSignal(stored('tuning', false));
  const tune = () => store('tuning', setTuning(!tuning()));
  const wishes = () => active(filters());

  const bar = () => (
    <div class="bar">
      <Show when={current()}>
        {(chosen) => (
          <>
            <div class="pager">
              <button class="icon" aria-label={t().prev} disabled={at() <= 0} onClick={() => go(at() - 1)}>
                <Icon name="left" flip />
              </button>
              <p>
                <Show when={at() >= 0} fallback={<b class="own" aria-hidden="true">{t().yours}</b>}><b><Count value={at() + 1} /></b></Show>
                <span aria-hidden="true">{t().of} <Count value={result().total} suffix={result().truncated ? '+' : ''} /></span>
                <span class="sr" aria-live="polite">{at() >= 0 ? `${t().timetable} ${at() + 1}` : t().yours} {t().of} {found()}</span>
              </p>
              <button class="icon" aria-label={t().next} disabled={at() >= list().length - 1} onClick={() => go(at() + 1)}>
                <Icon name="right" flip />
              </button>
            </div>
            <ul class="facts">{facts(preview() ?? chosen()).map((fact) => <li>{fact}</li>)}</ul>
            <Menu end label={t().sort} value={planner.sort()} onChange={planner.changeSort}
              options={[['best', t().best], ['fewest', t().fewest], ['late', t().late], ['gaps', t().gaps]]} />
          </>
        )}
      </Show>
      <button class="soft tune" aria-label={t().preferences} aria-expanded={tuning()} aria-controls="preferences" onClick={tune}>
        <Icon name="tune" /><span>{t().preferences}</span>
        <Show when={wishes()}>{(count) => <b class="badge">{count()}</b>}</Show>
      </button>
    </div>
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
      <Show when={slots().length && wishes()}>
        <button class="primary" onClick={() => planner.changeFilters(noFilters)}>{t().reset}</button>
      </Show>
    </div>
  );

  // The PDF comes from the browser's own print dialog: real text, Arabic included, and nothing to download.
  const [pages, setPages] = createSignal<Page[]>([]);
  let exporting = false;
  const screenTitle = document.title;
  const onPage = () => [{ chosen: current()!, index: at() }];
  const exportPdf = async (count: number) => {
    exporting = true;
    setPages(count === 1 ? onPage() : list().slice(0, count).map((chosen, index) => ({ chosen, index })));
    await loadPaperFonts();
    // Browsers name the file after the page.
    document.title = `${t().classTimetable} ${props.data.term.replace('/', '-')}${count === 1 ? '' : `, ${count}`}`;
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
  const actions = (chosen: Timetable) => (
    <Actions chosen={chosen} count={list().length} complete={list().length === result().total}
      onExport={exportPdf} onReady={loadPaperFonts} />
  );

  return (
    <NamesContext.Provider value={names}>
      <main class="desk" data-tab={tab()}>
        <aside class="rail" aria-label={t().courses}>
          <div class="plan-side" classList={{ behind: !phone() && !!open() }} inert={!phone() && !!open()}>
            <Search find={(query) => finder()(query)} onArabic={props.onArabic}
              arabic={(i) => props.arabic?.courses[i] ?? ''} role={roleName} picked={slots().flat().map(planner.index)}
              onAdd={(course) => { const slot = alternativeFor(); setAlternativeFor(); planner.add(course, slot); }}
              ref={(el) => (input = el)} suggested={suggested()}
              alternative={alternativeFor() === undefined ? undefined
                : { slot: alternativeFor()!, to: slots()[alternativeFor()!]?.join(' / ') ?? '' }}
              onCancel={() => setAlternativeFor()} />
            <div class="scroll">
              <Courses slots={slots()} keys={slots().map((_, slot) => planner.clothOf(slot))} chosen={current()} find={planner.index} counts={result().counts} onOpen={look}
                onRemove={remove} onAlternative={alternative} onLit={setLit}>
                <Show when={current()}>{(chosen) => <Exams chosen={chosen()} />}</Show>
              </Courses>
              <Show when={phone() && !current()}>{message()}</Show>
            </div>
            <Show when={current()}>{(chosen) => actions(chosen())}</Show>
          </div>
          <Flow from={{ opacity: 0, translate: lang() === 'ar' ? '-32px 0' : '32px 0' }}>
            <Show when={!phone() && open()}>{panel(leave)}</Show>
          </Flow>
        </aside>

        <section class="stage" classList={{ empty: !current() }} aria-label={t().timetable}>
          <Show when={slots().length}>{bar()}</Show>
          <Preferences id="preferences" open={tuning() && !!slots().length} value={filters()} onChange={planner.changeFilters} plan={plan()}
            onPlan={(id) => store('plan', setPlanId(id))} />
          <Show when={result().truncated && current()}><p class="notice"><Icon name="alert" />{t().truncated}</p></Show>
          <Week chosen={preview() ?? current() ?? []} filters={filters()} sample={!slots().length} locked={planner.locked}
            lit={open() ? planner.slotOf(open()) : lit()} alone={!!open()} onPick={look} />
          <Show when={current()} fallback={message()}>
            <Strip list={list()} at={at()} summary={(chosen) => facts(chosen).join(', ')}
              mixed={(slot) => slots()[slot]?.length > 1} onPick={go} />
            <Show when={phone()}>
              {actions(current()!)}
              <Agenda chosen={current()!} onPick={look} />
            </Show>
          </Show>
        </section>
      </main>

      <nav class="tabs" aria-label="schedgen">
        <button aria-current={tab() === 'courses' ? 'page' : undefined} onClick={() => { settle(); setTab('courses'); scrollTo(0, 0); }}>
          <Icon name="list" />{t().courses}
        </button>
        <button aria-current={tab() === 'week' ? 'page' : undefined} onClick={() => { settle(); setTab('week'); scrollTo(0, 0); }}>
          <Icon name="week" />{t().timetable}
          <Show when={slots().length}><span class="badge"><Count value={result().total} suffix={result().truncated ? '+' : ''} /></span></Show>
        </button>
      </nav>

      <Show when={phone() && open()}>
        <Sheet label={open()} onClose={leave}>{(shut) => panel(shut)}</Sheet>
      </Show>
      <Flow from={{ opacity: 0, translate: '0 16px' }}>
        <Show when={planner.removed()} keyed>
          {(last) => <Toast text={t().removed(last.code)} action={t().undo} onAction={last.undo} onDone={planner.forget} />}
        </Show>
      </Flow>
      <Paper pages={pages()} term={termName(props.data.term)}
        date={formatDate(Number(props.data.fetched.slice(0, 10).replaceAll('-', '')), { day: 'numeric', month: 'long', year: 'numeric' })}
        credits={(option) => props.data.courses[option.course][2]}
        building={(room) => (isOnline(props.data, [0, 0, 0, room, 0]) ? '' : props.data.rooms[room][0])} />
    </NamesContext.Provider>
  );
}
