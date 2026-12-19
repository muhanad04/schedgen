# Interface rules

Modern, colourful and calm. It should be a pleasure to use without showing off.

Reference catalog for tools, patterns and libraries: <https://github.com/muhanad04/momoReference>
(`drawers/web-design.md`). Borrow for a specific gap; a listing is not approval to add a dependency.

## Layout

- Desktop is one screen: courses and preferences, the week, what to register, and a strip of every
  timetable under the week. The page does not scroll; panes do.
- Below 1120 px the list to register moves under the week. Below 761 px: courses, the strip, the
  sections to register, then the week as a day-by-day list.
- Pressing a class anywhere opens it: in the side column on desktop, as a sheet on smaller screens.
  Pointing at another section there previews it in the week; pressing it swaps it in.

## Look

- Colour belongs to courses. A course is the same block of colour in the rail, the week, the strip,
  the list and the exam calendar. Everything else is neutral; black or white marks what is chosen.
- A colour is one hue (`tone()` in `context.ts`); fill, text and solid come from the `.tone` rule.
  `npm run screens` fails if any pair drops below 4.5:1.
- No outlines around controls. Surfaces differ by tone, and a hairline separates groups inside one.
- Type has six sizes, named in `app.css`: 12 marks, 13 support, 14 reading, 15 names, 17 headings and
  24 for the one big number. In a row, the thing to act on is largest, then its name, then support
  in grey. Make room by tightening boxes, never by shrinking text.
- Names SIS writes in capitals are shown in normal case. Classes carry first and last name only
  (`shortName` in `model.ts`); lists and the PDF carry the full name.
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
- A course card shows its code and title; sections, alternatives and the rest wait inside it.
- A slot may hold up to five alternatives ("or"); they share one colour.
- A press on nothing, or Escape, closes whatever course is open on either side.
- Search takes a subject and then words from the title, in either language whichever one is on
  (`search.ts`).
- College and department electives depend on the degree plan. They come from the plans copied into
  `plans.ts`; where a plan does not name them, say "possibly". Never guess for other majors.
- The PDF is the browser's print of `Paper.tsx`: the site's own type and course colours on white, one
  page each. Classes fill their cells there too, and rows are parted by hairlines, not boxes.
- Exam clashes are allowed and marked: orange for the same day, red for overlapping times.
- Seats and enrolment are not shown.
- A plain website, not an installable or offline app.

## Check

- Arabic and English, with logical CSS properties so right-to-left works.
- 360 px, tablet and desktop widths, light and dark, keyboard only.
- WCAG 2.2 AA contrast; 44 px touch targets on phones.
