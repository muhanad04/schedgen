"""Download the latest timetable from SIS and rebuild public/data/. Run by hand, then commit.

    python pipeline/refresh.py 2026/2027 Fall
"""

import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent

if len(sys.argv) != 3:
    raise SystemExit(__doc__)
year, semester = sys.argv[1:]
for command in (["fetch.py", year, semester, ".cache"], ["build.py", ".cache", f"{semester} {year}"]):
    subprocess.run([sys.executable, root / "pipeline" / command[0], *command[1:]], cwd=root, check=True)
