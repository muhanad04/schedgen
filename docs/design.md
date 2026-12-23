# Interface rules

Beautiful, but easy on the eyes: this page is open for an hour during registration.

UI, motion and code conventions: <https://github.com/muhanad04/hashiya>. Where it and this file
disagree, this file wins.

## Direction

The look comes from Omani cloth. Every course is a cloth: a dye and a stitch, the stitch drawn after
the embroidery of the kumma, the Omani cap. Indigo, the old local dye, is the one accent and tints
the neutrals. What we do not do: gradients as decoration, glows, SQU's crest or colours.

## Layout

- **The week is the page.** Beside it stands one rail that both asks and answers: search, the chosen
  courses, their exams, and the way out (copy, PDF). A course is listed once, and its row carries the
  section number to register.
- Desktop is one screen: the page does not scroll, panes do. Preferences open as a drawer over the
  week, so their effect is in sight.
- Pressing a course or a class opens it in place of the list, in the rail. That one panel does both
  jobs: use another section here, and untick sections that should not be considered. Pointing at a
  section previews it in the week.
- Below 761 px the rail and the week take turns, with a bar at the bottom to switch. A course opens as
  a sheet. The week is drawn as a grid, and written out day by day under it.

## Look

- Colour belongs to courses, and a course keeps its own while others come and go (`dress` in
  `model.ts`). Everything else is neutral; indigo marks what is chosen or pressed.
- `cloth.ts` holds the dyes and stitches, the `cloth` class turns a dye into a ground, words, stitches
  and a full dye. Stitches sit in the hem and rise only into the empty part of a tall block: never
  behind words. A course that is singled out takes the full dye.
- `npm run screens` fails if any pair of text and ground drops below 4.5:1.
- Surfaces differ by tone. A hairline separates groups; only floating things have a shadow.
- Type has six sizes, named in `app.css`. Make room by tightening boxes, never by shrinking text.
- Names SIS writes in capitals are shown in normal case. Classes carry first and last name only
  (`shortName` in `model.ts`); lists and the PDF carry the full name.
- Onest, with Readex Pro for Arabic, both served from `src/fonts/` (SIL Open Font License).

## Motion

Movement says what changed. If it cannot, it goes.

- Classes keep their element between timetables and glide to the new time (`Week.tsx`). Digits roll,
  the marker slides along the strip, the rail closes up when a course leaves, the new theme spreads
  from its button.
- Two curves in `app.css`: `--arrive` for things that enter, `--glide` for things that stay and move.
  120 ms for a press, about 300 ms for a panel, 500 ms for the week, and leaving is faster than arriving.
- Use CSS transitions, which continue from where they are when interrupted. `ui/motion.tsx` covers what
  CSS cannot: elements leaving, and lists closing up.
- Nothing loops but the loading screen, and that stops after a few breaths. Reduced motion turns
  everything off.
- Custom properties registered with `@property` are global, also inside web components. Give them
  names no library would use.

## Behaviour

- Controls are real controls with our own styling. Icons are inline SVG; an icon alone has a name.
- Interface chrome is not text-selectable. Section numbers and other things people copy are.
- A slot may hold up to five alternatives ("or"); they share one cloth.
- Removing a course can be undone. A timetable put together by hand outlives a change of preferences
  that still allows it.
- A press on nothing, or Escape, closes whatever is open. Focus returns to where it came from.
- A dead end offers the way out: "No timetable fits" says why and can clear the preferences.
- Search takes a subject and then words from the title, in either language whichever one is on
  (`search.ts`).
- College and department electives depend on the degree plan. They come from the plans copied into
  `plans.ts`; where a plan does not name them, say "possibly". Never guess for other majors.
- Exam clashes are allowed and marked: orange for the same day, red for overlapping times, always with
  an icon and words.
- Seats and enrolment are not shown.
- A plain website, not an installable or offline app.

## The PDF

The browser's print of `Paper.tsx`: one A4 page for each timetable, set like a page of a thesis so it
can be handed to an adviser.

- Two things only: the table of sections to register, then the week. Exam clashes are footnotes.
- Black on white, no fills, three rules around the table. It must read the same from a cheap printer.
- STIX Two Text and Amiri, fetched when the export button is first touched. They are static fonts, so
  the PDF holds real, searchable text and stays small.
- It says that it is not an SQU document, and nothing on it may suggest otherwise.

## Check

- Arabic and English, with logical CSS properties so right-to-left works.
- 320 px, tablet and desktop widths, light and dark, keyboard only.
- WCAG 2.2 AA contrast; 44 px touch targets on phones.
