import { createEffect, createResource, createSignal, Match, Show, Switch } from 'solid-js';
import type { Schedule, Translation } from './lib/data.ts';
import { ScheduleTool } from './tools/schedule/Schedule.tsx';
import { Icon } from './ui/Icon.tsx';
import { lang, switchLang, t, termName } from './ui/i18n.ts';
import { store, stored } from './ui/storage.ts';

async function load<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json() as Promise<T>;
}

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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme() === 'dark' ? '#101114' : '#f2f3f5');
  });
  // Where the browser can, the two themes cross-fade.
  const switchTheme = () => {
    const change = () => store('theme', setTheme(theme() === 'dark' ? 'light' : 'dark'));
    if (document.startViewTransition) document.startViewTransition(change);
    else change();
  };
  const date = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

  return (
    <>
      <header class="top">
        <h1>schedgen <small>{t().forSqu}</small></h1>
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
          <i /><i /><i />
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
