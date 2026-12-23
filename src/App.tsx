import { createEffect, createResource, createSignal, Match, Show, Switch } from 'solid-js';
import type { Schedule, Translation } from './lib/data.ts';
import { ScheduleTool } from './tools/schedule/Schedule.tsx';
import { Icon } from './ui/Icon.tsx';
import { lang, switchLang, t, termName } from './ui/i18n.ts';
import { reduced } from './ui/motion.tsx';
import { store, stored } from './ui/storage.ts';

async function load<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json() as Promise<T>;
}

/** The favicon's four classes, in ink. */
const Mark = () => (
  <svg class="mark" viewBox="6 6 20 20" aria-hidden="true">
    <rect x="7" y="7" width="8" height="11" rx="2" /><rect x="17" y="7" width="8" height="6" rx="2" />
    <rect x="7" y="20" width="8" height="5" rx="2" /><rect x="17" y="15" width="8" height="10" rx="2" />
  </svg>
);

export function App() {
  const [data] = createResource(() => load<Schedule>('schedule.json'));
  // Arabic names are fetched only when someone reads Arabic or searches in it.
  const [arabicSearch, setArabicSearch] = createSignal(false);
  const [arabic] = createResource(() => lang() === 'ar' || arabicSearch() || undefined, () => load<Translation>('schedule.ar.json'));
  const [theme, setTheme] = createSignal(
    stored('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );
  createEffect(() => {
    const root = document.documentElement;
    root.lang = lang();
    root.dir = lang() === 'ar' ? 'rtl' : 'ltr';
    root.dataset.theme = theme();
    // Safari colours its bars from this.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme() === 'dark' ? '#14161f' : '#f1f3f9');
  });
  // Where the browser can, the new theme spreads from the button, as dye does through cloth.
  const switchTheme = async (event: MouseEvent) => {
    const change = () => { store('theme', setTheme(theme() === 'dark' ? 'light' : 'dark')); };
    if (!document.startViewTransition || reduced()) return change();
    const { x, y, width, height } = (event.currentTarget as Element).getBoundingClientRect();
    const at = `${x + width / 2}px ${y + height / 2}px`;
    await document.startViewTransition(change).ready;
    document.documentElement.animate({ clipPath: [`circle(0 at ${at})`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${at})`] },
      { duration: 520, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' });
  };
  const date = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

  return (
    <>
      <header class="top">
        <h1><Mark />schedgen <small>{t().forSqu}</small></h1>
        <Show when={!data.error && data()}>
          {(schedule) => (
            <p>
              <b>{termName(schedule().term)}</b>
              <span>{t().asOf} <bdi dir="ltr">{date(schedule().fetched)}</bdi></span>
            </p>
          )}
        </Show>
        <button class="lang" onClick={switchLang} lang={lang() === 'ar' ? 'en' : 'ar'}>
          {lang() === 'ar' ? 'English' : 'العربية'}
        </button>
        <button class="icon" aria-label={theme() === 'dark' ? t().light : t().dark} onClick={switchTheme}>
          <Icon name={theme() === 'dark' ? 'sun' : 'moon'} />
        </button>
      </header>
      <Switch fallback={
        <div class="skeleton" role="status">
          <span class="sr">{t().loading}</span>
          <i /><i />
        </div>
      }>
        <Match when={data.error}>
          <div class="message" role="alert">
            <h2>{t().failed}</h2>
            <button class="primary" onClick={() => location.reload()}>{t().retry}</button>
          </div>
        </Match>
        <Match when={data()}>
          {(schedule) => <ScheduleTool data={schedule()} arabic={arabic.error ? undefined : arabic()} onArabic={() => setArabicSearch(true)} />}
        </Match>
      </Switch>
    </>
  );
}
