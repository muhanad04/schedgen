# Interface rules

Modern, colourful and calm. It should be a pleasure to use without showing off.

Reference catalog for tools, patterns and libraries: <https://github.com/muhanad04/momoReference>
(`drawers/web-design.md`). Borrow for a specific gap; a listing is not approval to add a dependency.

## Layout

- Desktop is one screen: courses and preferences, the week, what to register, and a strip of every
  timetable under the week. The page does not scroll; panes do.
- Below 1180 px the list to register moves under the week. Below 761 px: courses, the strip, the
  sections to register, then the week as a day-by-day list.
- Pressing a class anywhere opens it: in the side column on desktop, as a sheet on smaller screens.
  Pointing at another section there previews it in the week; pressing it swaps it in.

## Look

- Colour belongs to courses. A course is the same block of colour in the rail, the week, the strip,
  the list and the exam calendar. Everything else is neutral; black or white marks what is chosen.
- A colour is one hue (`tone()` in `context.ts`); fill, text and solid come from the `.tone` rule.
  `npm run screens` fails if any pair drops below 4.5:1.
- No outlines: surfaces differ by tone. The only lines are the timetable grid.
- A class fills its cells: full column width, square, on the grid.
- Corners are 4, 6 or 10 px. No pills, gradients, glows, emoji or marketing copy.
- Onest, with Readex Pro for Arabic, both served from `src/fonts/` (SIL Open Font License). No logo.
- Figures are proportional: Onest's fixed-width ones leave holes around a 1.

## Motion

- One family: new things arrive out of a short blur, and what stays glides to its new place. Classes
  keep their element between timetables (`Week.tsx`) so that works.
- Nothing loops except loading, and reduced motion turns all of it off.

## Behaviour

- Controls are real controls with our own styling: no default or Unicode arrows, checkmarks or close
  glyphs. Icons are inline SVG. Buttons have no stray borders; keyboards get a clear focus ring.
- Interface chrome is not text-selectable. Section numbers and other things people copy are.
- A slot may hold alternatives ("or"); they share one colour.
- Exam clashes are allowed and marked: orange for the same day, red for overlapping times.
- Seats and enrolment are not shown.
- A plain website, not an installable or offline app.

## Check

- Arabic and English, with logical CSS properties so right-to-left works.
- 360 px, tablet and desktop widths, light and dark, keyboard only.
- WCAG 2.2 AA contrast; 44 px touch targets on phones.
