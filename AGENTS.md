# Working in schedgen

A static site of student tools for Sultan Qaboos University, hosted on GitHub Pages.
Solid 1.9, TypeScript, Vite, plain CSS. No backend, accounts, analytics or student data.

## Map

| Path | Holds |
| --- | --- |
| `src/App.tsx` | Page header, data loading, theme and language |
| `src/tools/schedule/` | The schedule generator: `planner.ts` holds the student's choices, `Schedule.tsx` puts the views together. `model.ts`, `search.ts` and `plans.ts` (degree plans, typed in from scans) are plain logic |
| `src/ui/` | Pieces any tool can use: icons, menu, segments, sheet, toast, motion, translations, storage |
| `src/fonts/` | Onest and Readex Pro for the screen, STIX Two Text and Amiri for the PDF, with their licences |
| `src/lib/` | Pure TypeScript: data types and the schedule engine, with tests. No DOM |
| `src/app.css` | Tokens, type and shared controls. A tool's own styles sit beside it (`schedule.css`, `paper.css`) |
| `pipeline/` | Python: download from SIS, clean, validate |
| `public/data/` | Generated timetable files. Never edit by hand |
| `scripts/screens.mjs` | Browser run and screenshots |
| `docs/data.md` | Data format and SIS behaviour. Read before touching `pipeline/` or `src/lib/data.ts` |
| `docs/design.md` | Interface rules and layout decisions. Read before any UI work |
| `PRODUCT.md` | Who it is for and what it must not pretend to be |

## Verify

`npm run check` for any change. For anything visible also run `npm run screens`, then look at
the images in `.screens/`. `node scripts/screens.mjs phone pdf` runs only the shots with those names. Add a flow to `scripts/screens.mjs` when you add an interaction.

## Rules

- Keep it light: the site ships about 46 KB of code, gzipped, and a 34 KB font. Justify every dependency:
  `number-flow` rolls the digits, `@solid-primitives/transition-group` keeps elements while they leave.
- Each tool lives in `src/tools/<name>/`. Tools may import `src/lib/` and `src/ui/`, never each other.
- Every visible string goes in both languages in `src/ui/i18n.ts`.
- A change to the data format updates `pipeline/build.py`, `src/lib/data.ts`, `docs/data.md`
  and the format version together.
- Show the data as a snapshot with its date, never as live availability.
- Missing values stay missing. Do not guess rooms, times or instructors.
- Data is refreshed by hand (`npm run refresh -- <year> <semester>`), not on a schedule.
- Be polite to SIS: one request at a time, no parallel downloads.
- Delete what is unused. Do not add documents that repeat the code.

## Adding a tool

1. Put shared logic and its tests in `src/lib/`.
2. Put the interface in `src/tools/<name>/`, following `docs/design.md`.
3. There is one tool today, so `App.tsx` renders it directly. Add navigation with the second.
4. Add it to the table in `README.md`.
