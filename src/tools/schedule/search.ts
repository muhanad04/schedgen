// Course search: no DOM, no Solid.
//
// "engl special topic in" means courses whose subject is ENGL with every other word in the title.
// Words may come in any order and stop short, "II" is "2", and spelling is only forgiven when
// nothing matches as typed.

interface Entry {
  subject: string;
  number: string;
  words: string[];
  title: string;
}

const numerals: Record<string, string> = { i: '1', ii: '2', iii: '3', iv: '4' };
/** Small words that help when they match and do no harm when they do not. */
const optional = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'on', 'the', 'to', 'في', 'من', 'الى', 'و']);

const words = (text: string): string[] =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670]/g, '').normalize('NFC')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((word) => numerals[word] ?? word);

/** Whether `typed` is `word`, or its beginning, give or take a slip or two. */
function close(typed: string, word: string): boolean {
  const slips = typed.length >= 8 ? 2 : typed.length >= 4 ? 1 : 0;
  if (!slips || typed[0] !== word[0]) return false;
  // Edit distance, where neighbours swapped count once, to the nearest beginning of the word.
  let [before, row]: number[][] = [[], Array.from({ length: word.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= typed.length; i++) {
    const next = [i];
    for (let j = 1; j <= word.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + Number(typed[i - 1] !== word[j - 1]));
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    [before, row] = [row, next];
  }
  return Math.min(...row) <= slips;
}

/** How well one typed word fits a course; 0 is not at all. */
function fit(typed: string, entry: Entry, lenient: boolean): number {
  const code = entry.subject + entry.number;
  if (typed === code) return 100;
  if (typed.length > 4 && code.startsWith(typed)) return 60;
  if (/^\d{2,}$/.test(typed) && entry.number.startsWith(typed)) return 30;
  if (entry.words.includes(typed)) return 12;
  if (entry.words.some((word) => word.startsWith(typed))) return 9;
  // "ال" in front of an Arabic word is easily left out.
  if (entry.words.some((word) => word.startsWith(`ال${typed}`))) return 9;
  // "eng" and "english" both reach ENGL.
  if (typed.length >= 2 && entry.subject.startsWith(typed)) return 8;
  if (/^\D+$/.test(typed) && typed.startsWith(entry.subject)) return 6;
  if (typed.length >= 3 && entry.words.some((word) => word.includes(typed))) return 2;
  return lenient && entry.words.some((word) => close(typed, word)) ? 1 : 0;
}

/** Builds a search over courses. `titles` holds one title per language. */
export function searcher(courses: { code: string; titles: string[] }[]) {
  const entries = courses.map(({ code, titles }): Entry => {
    const [, subject, number] = /^(\D*)(.*)$/.exec(code.toLowerCase())!;
    const all = words(titles.join(' '));
    return { subject, number, words: all, title: all.join(' ') };
  });
  const subjects = new Set(entries.map((entry) => entry.subject));

  const run = (typed: string[], subject: string, lenient: boolean): number[] => {
    const phrase = typed.join(' ');
    const hits: [course: number, score: number][] = [];
    entries.forEach((entry, i) => {
      if (subject && entry.subject !== subject) return;
      let score = phrase && ` ${entry.title}`.includes(` ${phrase}`) ? 20 : 1;
      for (const word of typed) {
        const value = fit(word, entry, lenient);
        if (!value && !optional.has(word)) return;
        score += value;
      }
      hits.push([i, score]);
    });
    return hits.sort((a, b) => b[1] - a[1] || courses[a[0]].code.localeCompare(courses[b[0]].code)).map(([i]) => i);
  };

  return (query: string): number[] => {
    const typed = words(query);
    if (!typed.length) return [];
    const [first, ...rest] = typed;
    const attempts: (() => number[])[] = [];
    if (subjects.has(first)) {
      // "engl 4577" is one code, as "engl4577" is.
      if (/^\d+$/.test(rest[0] ?? '')) attempts.push(() => run([first + rest[0], ...rest.slice(1)], first, false));
      attempts.push(() => run(rest, first, false), () => run(rest, first, true));
    }
    attempts.push(() => run(typed, '', false), () => run(typed, '', true));
    for (const attempt of attempts) {
      const found = attempt();
      if (found.length) return found;
    }
    return [];
  };
}
