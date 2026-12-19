# Data

## Source

<https://sis.squ.edu.om/SQU_CoursesSchedule.aspx>, public, no login.

- College `University` returns every college in one report. Rendering takes several minutes.
- The viewer's menu offers only PDF and Word, but its export link also renders `EXCEL`.
- Language radio: `1` English, `2` Arabic. Both exports have the same rows; Arabic columns are mirrored.
- The undergraduate and postgraduate sheets swap places between terms, so the course number decides
  (6000 and up is postgraduate).
- A section with two exam sittings repeats its rows, once for each. No instructor is written
  "To Be announced" in English and "TBA" in Arabic; about a quarter of sections have none.
- Elective and requirement lists are the same report with a checkbox ticked.
- College of Sharia and Law is in the form but had no rows in Fall 2026/2027.

Data is refreshed by hand on a local machine with `pipeline/refresh.py`, then committed.

## `public/data/schedule.json`

Types: `src/lib/data.ts`. Repeated strings are stored once and referred to by position.

| Key | Value |
| --- | --- |
| `term`, `fetched` | Label and UTC download time |
| `colleges`, `departments`, `instructors`, `types` | String tables |
| `rooms` | `[building, room]` |
| `courses` | `[code, title, credits, college, department, flags, sections]` |
| section | `[number, instructors, exams, meetings, enrolled, capacity]` |
| meeting | `[day 0=Sunday, start, end, room, type]`, times in minutes after midnight |
| exams | list of `[yyyymmdd, start, end]` in date order, empty if none |
| flags | 1 postgraduate, 2 university elective, 4 university requirement |

`schedule.ar.json` has `colleges`, `departments`, `instructors` and `courses` (titles) in the
same order as the English file. An empty string means no Arabic name; show the English one.

Room `DLR` is online. `FLD`, `FRM`, `CLO` and `NOR` are not physical free-or-busy rooms.
