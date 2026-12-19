// Serves the built site, drives it in headless Chrome or Edge and saves screenshots to .screens/.
// Exits with an error on a page exception, sideways scrolling or a broken flow. Run: npm run screens
// Set CHROME to the browser's path if it is not found.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';

const exe = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path));
if (!exe) throw new Error('No Chrome or Edge found. Set the CHROME environment variable.');

const server = await preview({ preview: { port: 4317 }, logLevel: 'silent' });
const url = server.resolvedUrls.local[0];
const profile = mkdtempSync(join(tmpdir(), 'schedgen-'));
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', 'about:blank']);
const endpoint = await new Promise((resolve, reject) => {
  setTimeout(() => reject(new Error('Browser did not start')), 20_000).unref();
  browser.stderr.on('data', (chunk) => {
    const match = /DevTools listening on (ws:\/\/[^/]+)/.exec(chunk);
    if (match) resolve(match[1]);
  });
});
const targets = await fetch(`${endpoint.replace('ws:', 'http:')}/json`).then((r) => r.json());
const socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (socket.onopen = r));

let id = 0;
const waiting = new Map();
const listeners = new Map();
const once = (method) => new Promise((resolve) => listeners.set(method, resolve));
const problems = [];
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === 'Runtime.exceptionThrown') problems.push(message.params.exceptionDetails.exception?.description);
  listeners.get(message.method)?.();
  waiting.get(message.id)?.(message.result);
};
const send = (method, params = {}) => new Promise((resolve) => {
  waiting.set(++id, resolve);
  socket.send(JSON.stringify({ id, method, params }));
});
const run = (expression) =>
  send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true })
    .then((r) => r.result.value);

await send('Runtime.enable');
await send('Page.enable');
await send('Network.enable');
mkdirSync('.screens', { recursive: true });

const courses = ['MATH2107', 'PHYS2107', 'COMP2002', 'ENGL2101', 'ARAB1021'];

// Runs in the page: resolves once fonts are in and every animation that ends has ended.
const settled = `(async () => {
  for (let i = 0; i < 100 && !document.querySelector('.pager, .message, .skeleton'); i++) await new Promise((r) => setTimeout(r, 30));
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const ending = document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime !== Infinity);
  await Promise.race([Promise.allSettled(ending.map((a) => a.finished)), new Promise((r) => setTimeout(r, 2000))]);
})()`;
const helpers = `
  const wait = () => new Promise((r) => setTimeout(r, 60));
  const all = (s) => [...document.querySelectorAll(s)];
  const one = (s) => document.querySelector(s);
  const key = (k, on = document.activeElement) => on.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const press = async (s) => { const it = typeof s === 'string' ? one(s) : s; if (!it) throw new Error('missing ' + s); it.click(); await wait(); };
  const type = async (text) => {
    const input = one('input');
    input.focus();
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await wait();
  };
  const total = () => one('.pager span').textContent;
  const numbers = () => all('.register .tile').map((n) => n.textContent).join(' ');`;

async function shot(name, { width, height, lang = 'en', theme = 'light', saved = courses, act, data, input, plan = '', pdf }) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 760 });
  const values = { courses: saved, plan, lang, theme, filters: { off: [], before: 0 }, sort: 'best' };
  await run('localStorage.clear()');
  await run(`Object.entries(${JSON.stringify(values)}).forEach(([k, v]) => localStorage.setItem('schedgen.' + k, JSON.stringify(v)))`);
  // 'failed' blocks the timetable request; 'slow' holds it open.
  if (data === 'failed') await send('Network.setBlockedURLs', { urls: ['*schedule*.json'] });
  if (data === 'slow') await send('Fetch.enable', { patterns: [{ urlPattern: '*schedule*.json' }] });
  const loaded = once('Page.loadEventFired');
  await send('Page.reload');
  await loaded;
  if (data === 'failed') await run(`(async () => { for (let i = 0; i < 100 && !document.querySelector('.message'); i++) await new Promise((r) => setTimeout(r, 30)); })()`);
  await run(settled);
  if (act) {
    const failure = await run(`(async () => { ${helpers} try { ${act} } catch (e) { return e.message; } })()`);
    if (failure) problems.push(`${name}: ${failure}`);
  }
  if (input) await input();
  if (pdf) {
    const { data: file } = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: false });
    const bytes = Buffer.from(file, 'base64');
    writeFileSync(`.screens/${name}.pdf`, bytes);
    // Nothing may be cut off inside a class.
    await send('Emulation.setDeviceMetricsOverride', { width: 703, height: 1000, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setEmulatedMedia', { media: 'print' });
    const cut = await run(`[...document.querySelectorAll('.cell')].filter((c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent).join(' | ')`);
    await send('Emulation.setEmulatedMedia', { media: '' });
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 760 });
    if (cut) problems.push(`${name}: cut off in the PDF: ${cut}`);
    const count = bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
    if (count !== pdf) problems.push(`${name}: the PDF has ${count} pages, not ${pdf}`);
  }
  await run(settled);
  const overflow = await run('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  if (overflow > 0) problems.push(`${name}: scrolls sideways by ${overflow}px`);
  const covered = await run(`(() => {
    const [week, strip, main] = ['.week', '.desk .strip', '.desk > main'].map((s) => document.querySelector(s)?.getBoundingClientRect());
    if (!week || !strip) return '';
    if (week.bottom > strip.top + 1) return 'the week runs under the strip';
    return innerWidth < 1120 && strip.bottom > main.bottom ? 'the strip is cut off' : '';
  })()`);
  if (covered) problems.push(`${name}: ${covered}`);
  const { data: png } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`.screens/${name}.png`, Buffer.from(png, 'base64'));
  if (data) {
    await send('Network.setBlockedURLs', { urls: [] });
    await send('Fetch.disable');
  }
}

const opened = once('Page.loadEventFired');
await send('Page.navigate', { url });
await opened;

const desktop = { width: 1366, height: 768 };
const phone = { width: 390, height: 844 };
const arabicDark = { lang: 'ar', theme: 'dark' };
// COMP2002 and ARAB1018 sit their finals together in Spring.
const clashing = ['COMP2002', 'ARAB1018', 'MATH2107', 'PHYS2107'];
const blockWeek = `for (const day of all('.segments [aria-pressed]')) await press(day);`;

await shot('desktop', desktop);
await shot('desktop-dark', { ...desktop, theme: 'dark' });
await shot('desktop-ar', { ...desktop, lang: 'ar' });
await shot('desktop-ar-dark', { ...desktop, ...arabicDark });
await shot('desktop-large', { width: 1920, height: 1080 });
await shot('desktop-empty', { ...desktop, saved: [] });
await shot('narrow-desktop', { width: 1024, height: 768 });
await shot('short-desktop', { width: 1280, height: 620 });
await shot('small-desktop-ar', { width: 1200, height: 768, lang: 'ar' });
await shot('tablet', { width: 820, height: 1100 });
await shot('phone', phone);
await shot('phone-full', { ...phone, height: 2300 });
await shot('phone-full-ar-dark', { ...phone, height: 2300, ...arabicDark });
await shot('phone-empty', { ...phone, saved: [] });
await shot('phone-long-names', { width: 360, height: 1500, saved: ['CUTM6165', 'CAMS2004'] });
await shot('desktop-long-names', { ...desktop, saved: ['CUTM6165', 'CHEM1300', 'CAMS2004'] });
await shot('loading', { ...desktop, data: 'slow' });
await shot('failed', { ...phone, data: 'failed' });
await shot('failed-ar-dark', { ...desktop, data: 'failed', ...arabicDark });

// Add with the keyboard, remove, add with the pointer, block a day.
await shot('flow', {
  ...desktop,
  saved: [],
  act: `
    await type('math2107');
    key('Enter');
    await wait();
    if (!one('.thumb')) return 'adding a course gave no timetables';
    if (one('.pop')) return 'the results stayed open';
    await press('.course .icon');
    if (one('.thumb')) return 'removing the course left timetables';
    await type('math2107');
    await press('.hits [role=option]');
    const before = total();
    await press('.segments [aria-pressed]');
    if (total() === before) return 'blocking Sunday changed nothing';
    if (!one('.shade[style*="100%"]')) return 'Sunday is not shaded';`,
});
// Smart search: a subject, then words from the title.
await shot('search-words', {
  ...desktop,
  plan: 'english-2018',
  act: `
    await type('engl');
    if (all('.hits b').some((b) => !b.textContent.startsWith('ENGL'))) return 'engl found other subjects';
    await type('engl special topic in');
    if (all('.hits b').map((b) => b.textContent).join() !== 'ENGL4580') return 'words after the subject do not narrow it down';
    await type('engl lang');
    if (!all('.hits em').some((e) => e.textContent === 'Department elective')) return 'electives are not named';`,
});
// A degree plan: choose it, see its electives first, and keep it after a reload.
await shot('plan', {
  ...desktop,
  saved: ['ENGL4222', 'ENGL4230'],
  act: `
    await press('.plan .menu > button');
    const box = one('.plan .pop').getBoundingClientRect();
    if (box.top < 0 || box.right > innerWidth) return 'the plan list is cut off';
    await press(all('.plan .pop button').find((b) => b.textContent.startsWith('English 2018')));
    if (JSON.parse(localStorage.getItem('schedgen.plan')) !== 'english-2018') return 'the plan was not kept';
    if (!one('.plan a[href$=".pdf"]')) return 'no link to the official plan';
    const name = one('.plan .menu > button span');
    if (name.scrollWidth > name.clientWidth) return 'the plan name is cut off';
    one('input').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    one('input').focus();
    await wait();
    if (one('.hits .label').textContent !== 'Department electives') return 'electives do not come first';`,
});
await shot('plan-menu', { ...desktop, act: `await press('.plan .menu > button');` });
await shot('plan-phone-ar', { ...phone, lang: 'ar', plan: 'literature-2024', act: `await press('.tune'); await press('.plan .menu > button'); one('.preferences').scrollIntoView({ block: 'center' });` });
// The PDF: one page each, in both languages, on a phone and from the dark theme.
const printing = `window.print = () => {}; await press('.register .menu > button');`;
await shot('pdf', { ...desktop, plan: 'english-2018', pdf: 1, act: `${printing} await press('.register .pop button');` });
await shot('pdf-many', { ...desktop, pdf: 10, act: `${printing} await press(all('.register .pop button')[1]);` });
await shot('pdf-all', { ...desktop, saved: ['ENGL4222', 'ENGL4230'], pdf: 14, act: `${printing} const last = all('.register .pop button').at(-1); if (last.textContent !== 'All 14 timetables') return 'cannot export them all'; await press(last);` });
await shot('pdf-ar', { ...phone, ...arabicDark, pdf: 1, act: `${printing} await press('.register .pop button');` });
await shot('pdf-long', {
  ...desktop, pdf: 1,
  saved: ['MATH2107', 'PHYS2107', 'COMP2002', 'ENGL2101', 'ARAB2032', 'THAR2012', 'HIST1010', 'SOCY1005', 'ENGL4577'],
  act: `${printing} await press('.register .pop button');`,
});
await shot('two-exams', { ...desktop, saved: ['FPCS0101'], act: `if (all('.register .exam').length !== 2 || all('.month .has').length !== 2) return 'a second exam date is missing';` });
await shot('export-menu', { ...desktop, act: `await press('.register .menu > button');` });
await shot('search', { ...desktop, act: `await type('engl'); if (!one('.hits b').textContent.startsWith('ENGL')) return 'codes do not come first';` });
await shot('search-suggestions', { ...desktop, saved: [], act: `await press('.message .primary'); if (!one('.hits .label')) return 'no suggestions';` });
await shot('search-arabic-in-english', {
  ...desktop,
  act: `
    await type('مهارات اللغة العربية 2');
    for (let i = 0; i < 50 && !one('.hits b'); i++) await wait();
    if (one('.hits b')?.textContent !== 'ARAB2032') return 'Arabic finds nothing while the page is in English';
    if (document.documentElement.lang !== 'en') return 'searching changed the language';`,
});
await shot('search-no-match', { ...desktop, act: `await type('zzzz');` });
await shot('menu', {
  ...desktop,
  act: `
    const trigger = one('.bar .menu > button');
    trigger.focus();
    key('ArrowDown');
    await wait();
    key('ArrowDown');
    document.activeElement.click();
    await wait();
    if (!trigger.textContent.includes('Fewest')) return 'keyboard did not change the sort';
    await press(trigger);`,
});
await shot('desktop-no-fit', { ...desktop, act: blockWeek });
await shot('phone-preferences', { ...phone, act: `await press('.tune'); await press('.segments [aria-pressed]'); one('.preferences').scrollIntoView({ block: 'center' });` });
await shot('phone-no-fit-ar', { ...phone, lang: 'ar', act: `await press('.tune'); ${blockWeek}; one('.message').scrollIntoView({ block: 'end' });` });

// Either/or, then a section turned off.
await shot('either-or', {
  ...desktop,
  saved: ['MATH2107', 'COMP2002'],
  act: `
    await press(all('.another')[1]);
    if (!one('.search.tone')) return 'the search does not show the course it is for';
    await type('engl2101');
    key('Enter');
    await wait();
    if (!one('.or')) return 'the alternative was not grouped';
    const listed = all('.register .exam').map((e) => e.textContent.match(/\\d+/)[0]).sort().join();
    if (listed !== all('.month .has b').map((b) => b.textContent).sort().join()) return 'the calendar and the list disagree';
    const sum = (await (await fetch('data/schedule.json')).json()).courses
      .filter((c) => all('.register .lines b').some((b) => b.textContent === c[0])).reduce((n, c) => n + c[2], 0);
    if (one('.facts li:last-child').textContent !== sum + ' credits') return 'credits do not match the courses to register';
    if (!one('.thumb em')) return 'thumbnails do not name the alternative';
    await press(all('.course .name')[0]);
    const before = total();
    await press('.section [role=checkbox]');
    if (total() === before) return 'turning a section off changed nothing';`,
});
// Up to five courses in one slot.
await shot('or-five', {
  ...desktop,
  saved: ['ENGL4560'],
  act: `
    for (const code of ['engl4569', 'engl4571', 'engl4577', 'engl4580']) {
      await press('.another');
      await type(code);
      key('Enter');
      await wait();
    }
    if (all('.card').length !== 1 || all('.course').length !== 5) return 'five alternatives do not share a slot';
    if (one('.another')) return 'a sixth is offered';
    if (one('.facts li:last-child').textContent !== '2 credits') return 'alternatives are counted together';`,
});
await shot('either-or-search', { ...desktop, act: `await press(all('.another')[3]);` });
await shot('phone-sections', { ...phone, saved: ['MATH2107'], act: `await press('.course .name');` });

await shot('exam-warning', { ...desktop, saved: clashing });
await shot('exam-warning-phone-ar-dark', { ...phone, height: 1300, saved: clashing, ...arabicDark });

// One class: preview another section, swap to it, reload and find it again, then lock it.
await shot('class', { ...desktop, act: `await press('.class'); if (!one('.desk .detail')) return 'pressing a class opened nothing';` });
await shot('class-preview', {
  ...desktop,
  act: `await press('.class');`,
  input: () => hover('.fits button[aria-pressed=false]'),
});
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
await shot('class-swap', {
  ...desktop,
  act: `
    const before = numbers();
    await press('.class');
    await press('.fits button[aria-pressed=false]');
    await press('.detail header .icon');
    if (numbers() === before) return 'swapping a section changed nothing';
    if (document.activeElement !== one('.class')) return 'focus did not return to the class';
    sessionStorage.setItem('swapped', numbers());`,
});
const again = once('Page.loadEventFired');
await send('Page.reload');
await again;
await run(settled);
const kept = await run(`(() => { ${helpers} return numbers() === sessionStorage.getItem('swapped'); })()`);
if (!kept) problems.push('class-swap: the timetable was not there after a reload');
// A press on nothing closes whatever course is open, on either side.
await shot('leave', {
  ...desktop,
  saved: ['MATH2107', 'COMP2002'],
  act: `
    for (const where of ['.grid', '.days', '.rail .scroll', '.answer .fits', '.detail', '.top', '.class', 'Escape']) {
      await press('.class');
      if (!one('.detail') || !one('.class.faded')) return 'pressing a class did not single it out';
      if (where === 'Escape') { key('Escape'); await wait(); } else await press(where);
      if (one('.detail') || one('.class.faded')) return 'pressing ' + where + ' did not go back';
    }
    for (const where of ['.grid', '.rail .scroll', '.answer', '.top', 'Escape']) {
      await press('.course .name');
      if (!one('.picker')) return 'the card did not open';
      if (where === 'Escape') { key('Escape'); await wait(); } else await press(where);
      if (one('.picker')) return 'pressing ' + where + ' left the card open';
    }
    await press('.another');
    await press('.grid');
    if (one('.search.tone')) return 'the search still waits for an alternative';
    await press('.class');
    await press('.course .name');
    if (one('.detail') || !one('.picker')) return 'two courses are open at once';`,
});
await shot('class-locked', {
  ...desktop,
  act: `
    await press('.class');
    await press('.fits button[aria-pressed=false]');
    await press('.detail footer button');
    if (one('.detail')) return 'the panel stayed open';
    if (!one('.class svg')) return 'the kept section is not marked';
    if (!/^1\\//.test(one('.count').textContent)) return 'other sections are still on';`,
});
await shot('class-phone', { ...phone, act: `await press('.lesson'); if (!one('dialog[open] .detail')) return 'pressing a class opened nothing';` });
await shot('class-tablet-ar', { width: 1024, height: 768, lang: 'ar', act: `await press('.class');` });
await shot('teachers', {
  ...desktop,
  act: `
    const shown = all('.class .teacher').map((t) => t.textContent);
    if (!shown.includes('Sara Al Sheyadi') || !shown.includes('Wanjala Gerald')) return 'names are not shortened: ' + shown.join();
    if (all('.class .teacher').some((t) => t.offsetHeight === 0 || t.getBoundingClientRect().bottom > t.closest('.class').getBoundingClientRect().bottom)) return 'a name is cut off';`,
});
await shot('keys', {
  ...desktop,
  act: `
    key('ArrowRight', document.body);
    key('ArrowRight', document.body);
    await wait();
    if (one('.pager b').textContent !== '3') return 'arrows do not step through timetables';
    key('/', document.body);
    if (document.activeElement !== one('input')) return 'slash does not reach the search';`,
});

// Scrolling the strip draws more thumbnails and must not pull it back to the current one.
for (const lang of ['en', 'ar']) {
  await shot(`strip-scroll-${lang}`, {
    ...desktop,
    lang,
    act: `
      const strip = one('.strip');
      const pause = () => new Promise((r) => setTimeout(r, 500));
      await pause();
      for (let i = 0; i < 3; i++) {
        const drawn = all('.thumb').length;
        strip.scrollLeft = (document.documentElement.dir === 'rtl' ? -1 : 1) * (strip.scrollWidth - strip.clientWidth);
        const left = strip.scrollLeft;
        await pause();
        if (all('.thumb').length <= drawn) return 'scrolling drew no more thumbnails';
        if (Math.abs(strip.scrollLeft - left) > 1) return 'the strip jumped from ' + left + ' to ' + strip.scrollLeft;
      }
      await press(all('.thumb')[90]);
      await pause();
      const [box, item] = [strip, one('.thumb[aria-current=true]')].map((e) => e.getBoundingClientRect());
      if (item.left < box.left || item.right > box.right) return 'the pressed thumbnail is out of sight';
      if (one('.pager b').textContent !== '91') return 'the wrong timetable opened';`,
  });
}

// Real Tab presses and a real pointer, so the focus ring and hover styles show.
const tab = async (times) => {
  for (let i = 0; i < times; i++) {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  }
};
async function hover(selector) {
  const at = await run(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
}
await shot('focus-and-hover', { ...desktop, input: async () => { await tab(5); await hover('.card:nth-child(3)'); } });

// Speed: changing a choice, stepping through timetables, and laying out every page of a big export.
const timing = await (async () => {
  await shot('speed', { ...desktop });
  return run(`(async () => { ${helpers}
    window.print = () => {};
    const time = async (work) => { const from = performance.now(); work(); document.body.offsetHeight; return Math.round(performance.now() - from); };
    const day = await time(() => one('.segments [aria-pressed]').click());
    one('.segments [aria-pressed]').click();
    const step = await time(() => key('ArrowRight', document.body));
    const menu = one('.register .menu > button'); menu.click();
    const last = all('.register .pop button').at(-1); const label = last.textContent;
    const pages = await time(() => last.click());
    return { day, step, pages, label, nodes: document.querySelectorAll('*').length };
  })()`);
})();
console.log('speed in ms', JSON.stringify(timing));
if (timing.day > 200 || timing.step > 60) problems.push('slow: ' + JSON.stringify(timing));

// Text contrast, measured in both themes for every course colour.
for (const theme of ['light', 'dark']) {
  await run(`document.documentElement.dataset.theme = '${theme}'`);
  const low = await run(`(() => {
    const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const light = (colour) => {
      ink.clearRect(0, 0, 1, 1); ink.fillStyle = colour; ink.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...ink.getImageData(0, 0, 1, 1).data].map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
    const probe = document.body.appendChild(document.createElement('i'));
    const read = (name) => { probe.style.color = 'var(' + name + ')'; return getComputedStyle(probe).color; };
    const pairs = [['--ink', '--paper'], ['--dim', '--paper'], ['--dim', '--desk'], ['--dim', '--well'], ['--warn', '--warn-bg'], ['--danger', '--danger-bg'], ['--warn', '--paper'], ['--danger', '--paper']]
      .map(([a, b]) => [a + ' on ' + b, ratio(read(a), read(b))]);
    probe.className = 'tone';
    for (const h of [258, 152, 88, 358, 305, 205, 42, 122, 332, 180]) { probe.style.setProperty('--h', h); pairs.push(['course ' + h, ratio(read('--k'), read('--c'))]); }
    probe.remove();
    return pairs.filter(([, r]) => r < 4.5).map(([name, r]) => name + ' ' + r.toFixed(2)).join(', ');
  })()`);
  if (low) problems.push(`contrast, ${theme}: ${low}`);
}

socket.close();
browser.kill();
await new Promise((r) => browser.once('exit', r));
rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
await server.close();
console.log(problems.length ? problems.join('\n') : 'Screenshots in .screens/, no problems found.');
process.exit(problems.length ? 1 : 0);
