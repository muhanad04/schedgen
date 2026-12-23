# schedgen

Clash-free timetables for Sultan Qaboos University students, in English and Arabic.

**[Open schedgen](https://muhanad04.github.io/schedgen-squ/)**

![A week of classes beside the chosen courses, with every other timetable that fits underneath](docs/screenshot.png)

- Pick your courses and see every timetable that fits.
- Undecided? Put up to five courses in one slot with **Or**.
- Choose sections, days off and your earliest class.
- Get warned when exams share a day or a time.
- Copy the section numbers, or export one timetable or all of them as a plain A4 page you can hand in.

English and Translation students can choose their degree plan to see which electives count.

Not an official SQU service. The data is a dated copy of the public SIS timetable, so check SIS
before you register. Your choices stay in your browser.

## Run it

Needs Node 24+ and Python 3.11+.

```sh
npm install
npm run dev        # local site
npm run check      # types, tests and build
npm run screens    # drive the built site in Chrome or Edge
```

## Update the timetable

```sh
pip install -r pipeline/requirements.txt
npm run refresh -- 2026/2027 Spring    # about 10 minutes
```

Commit `public/data/` and push to `main`. GitHub Actions checks the project and publishes it.

Built with Solid, TypeScript and plain CSS. To contribute, start with [AGENTS.md](AGENTS.md).
