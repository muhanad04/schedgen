# schedgen

Clash-free timetables for Sultan Qaboos University students, in Arabic and English.
A static website with no backend. Not an official university service.

| Tool | Status |
| --- | --- |
| Schedule generator | Working |
| Empty room finder | Later |

## Develop

Needs Node 24+ and Python 3.11+.

```sh
npm install
npm run dev        # local site with live reload
npm run check      # typecheck, tests and production build
npm run screens    # drive the built site in headless Chrome or Edge, screenshots in .screens/
```

## Update the timetable

```sh
pip install -r pipeline/requirements.txt
npm run refresh -- 2026/2027 Fall      # about 17 minutes; SIS is slow
```

Commit `public/data/` and push. GitHub Actions checks the project and publishes it.

## Publish for the first time

In the GitHub repository, set **Settings → Pages → Source** to **GitHub Actions**, then push `main`.

Contributors and coding agents: start with [AGENTS.md](AGENTS.md).
