"""Turn the SIS Excel exports into the compact files the site loads.

Input:  {all,electives,requirements}-{en,ar}.xls from fetch.py
Output: schedule.json (English) and schedule.ar.json (Arabic names, same order)
The output format is documented in docs/data.md.
"""

from __future__ import annotations

import argparse
import json
import re
from collections.abc import Iterable, Sequence
from datetime import datetime, timezone
from pathlib import Path

DAYS = ("SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT")
POSTGRADUATE, ELECTIVE, REQUIREMENT = 1, 2, 4
FORMAT_VERSION = 2

# field -> (English header, Arabic header)
COLUMNS = {
    "college": ("Collage", "الكلية"),
    "code": ("Course Code", "رمز المقرر"),
    "credits": ("Credit Hours", "عدد الساعات"),
    "section": ("Section Num", "الشعبة"),
    "title": ("Course Name", "المقرر"),
    "type": ("Section type", "نوع الشعبة"),
    "department": ("Department", "القسم"),
    "instructor": ("Instructor", "المحاضر"),
    "enrolled": ("Number of student In Section", "عدد الطلبة المسجلين"),
    "capacity": ("Max Number Of Students", "اجمالى السعة الاستيعابية"),
    "room": ("Hall", "القاعة"),
    "building": ("Building", "مبنى القاعه"),
    "day": ("Day", "اليوم"),
    "start": ("From Time", "وقت البداية"),
    "end": ("To Time", "وقت النهاية"),
    "exam": ("Exam Date/Time", "تاريخ الاختبار"),
}


class DataError(RuntimeError):
    pass


def text(value: object) -> str:
    return " ".join(str(value).split())


def rows(sheet: Iterable[Sequence[object]]) -> Iterable[dict[str, object]]:
    """Yield the data rows of one sheet, keyed by field name."""
    columns: dict[str, int] = {}
    for cells in sheet:
        labels = [text(cell) for cell in cells]
        language = next((i for i, name in enumerate(COLUMNS["code"]) if name in labels), None)
        if language is not None:
            missing = [names[language] for names in COLUMNS.values() if names[language] not in labels]
            if missing:
                raise DataError(f"The export is missing columns: {', '.join(missing)}")
            columns = {field: labels.index(names[language]) for field, names in COLUMNS.items()}
        elif columns:
            row = {field: cells[index] for field, index in columns.items()}
            if text(row["code"]) and text(row["section"]):
                yield row


def minutes(value: object) -> int:
    match = re.fullmatch(r"([01]\d|2[0-3]):([0-5]\d)(?::\d\d)?", text(value))
    if not match:
        raise DataError(f"Unreadable time {value!r}")
    return int(match[1]) * 60 + int(match[2])


def exam(value: object) -> list[int]:
    """'27/12/2026 SUN 11:30:00 - 14:30:00' -> [20261227, 690, 870]."""
    match = re.fullmatch(r"(\d\d)/(\d\d)/(\d{4}) \w{3} (\S+) - (\S+)", text(value))
    if not match:
        raise DataError(f"Unreadable exam time {value!r}")
    return [int(match[3] + match[2] + match[1]), minutes(match[4]), minutes(match[5])]


def is_postgraduate(code: str) -> bool:
    """SIS numbers postgraduate courses from 6000. Its two sheets swap places between terms."""
    number = re.search(r"\d", code)
    return bool(number) and int(number[0]) >= 6


class Table:
    """Store each distinct value once and refer to it by position."""

    def __init__(self) -> None:
        self.index: dict[object, int] = {}

    def __call__(self, value: object) -> int:
        return self.index.setdefault(value, len(self.index))

    def values(self) -> list[object]:
        return [list(v) if isinstance(v, tuple) else v for v in self.index]


def collect(sheets: Sequence[Iterable[Sequence[object]]]) -> dict[str, dict]:
    """Group rows into courses and sections."""
    courses: dict[str, dict] = {}
    for sheet in sheets:
        for row in rows(sheet):
            course = courses.setdefault(text(row["code"]), {
                "title": text(row["title"]),
                "college": text(row["college"]),
                "department": text(row["department"]),
                "credits": row["credits"],
                "sections": {},
            })
            section = course["sections"].setdefault(text(row["section"]), {
                "instructors": [],
                "exams": [],
                "meetings": [],
                "enrolled": row["enrolled"],
                "capacity": row["capacity"],
            })
            name = text(row["instructor"])
            if name and name.casefold() not in {"to be announced", "tba"} and name not in section["instructors"]:
                section["instructors"].append(name)
            # A section with two exam sittings repeats its rows, once for each.
            if text(row["exam"]) and text(row["exam"]) not in section["exams"]:
                section["exams"].append(text(row["exam"]))
            if text(row["day"]):
                meeting = tuple(text(row[f]) for f in ("day", "start", "end", "building", "room", "type"))
                if meeting not in section["meetings"]:
                    section["meetings"].append(meeting)
    return courses


def build(english: Sequence, arabic: Sequence, electives: Sequence, requirements: Sequence,
          term: str, fetched: str) -> tuple[dict, dict]:
    courses = collect(english)
    translated = collect(arabic)
    tagged = {
        flag: {text(row["code"]) for sheet in report for row in rows(sheet)}
        for flag, report in ((ELECTIVE, electives), (REQUIREMENT, requirements))
    }
    colleges, departments, instructors, rooms, types = Table(), Table(), Table(), Table(), Table()
    arabic_names: dict[str, dict[str, str]] = {"colleges": {}, "departments": {}, "instructors": {}}
    out, titles = [], []

    for code in sorted(courses):
        course = courses[code]
        other = translated.get(code, {"sections": {}})
        for kind in ("college", "department"):
            if other.get(kind):
                arabic_names[kind + "s"].setdefault(course[kind], other[kind])
        flags = POSTGRADUATE if is_postgraduate(code) else 0
        flags |= sum(flag for flag, codes in tagged.items() if code in codes)
        sections = []
        for number, section in sorted(course["sections"].items()):
            names = other["sections"].get(number, {}).get("instructors", [])
            if len(names) == len(section["instructors"]):
                for english_name, arabic_name in zip(section["instructors"], names):
                    arabic_names["instructors"].setdefault(english_name, arabic_name)
            meetings = []
            for day, start, end, building, room, kind in section["meetings"]:
                if day not in DAYS:
                    raise DataError(f"Unknown day {day!r} in {code} section {number}")
                begin, finish = minutes(start), minutes(end)
                if begin >= finish:
                    raise DataError(f"{code} section {number} ends before it starts")
                meetings.append([DAYS.index(day), begin, finish, rooms((building, room)), types(kind)])
            sections.append([
                number,
                [instructors(name) for name in section["instructors"]],
                sorted(exam(value) for value in section["exams"]),
                sorted(meetings),
                int(section["enrolled"] or 0),
                int(section["capacity"] or 0),
            ])
        out.append([code, course["title"], float(course["credits"] or 0),
                    colleges(course["college"]), departments(course["department"]), flags, sections])
        titles.append(other.get("title", ""))

    schedule = {
        "v": FORMAT_VERSION, "term": term, "fetched": fetched,
        "colleges": colleges.values(), "departments": departments.values(),
        "instructors": instructors.values(), "rooms": rooms.values(), "types": types.values(),
        "courses": out,
    }
    translation = {
        kind: [arabic_names[kind].get(name, "") for name in schedule[kind]]
        for kind in ("colleges", "departments", "instructors")
    }
    translation["courses"] = titles
    return schedule, translation


def check(schedule: dict, previous: dict | None, minimum_courses: int = 500) -> None:
    """Refuse output that looks like a broken or partial download."""
    count = len(schedule["courses"])
    if count < minimum_courses:
        raise DataError(f"Only {count} courses; expected at least {minimum_courses}.")
    if previous and previous["term"] == schedule["term"]:
        before = sum(len(c[6]) for c in previous["courses"])
        after = sum(len(c[6]) for c in schedule["courses"])
        if after < before * 0.8:
            raise DataError(f"Sections fell from {before} to {after}; check the export before publishing.")


def read_xls(path: Path) -> list[list[list[object]]]:
    import xlrd  # imported here so tests need no third-party packages

    book = xlrd.open_workbook(path)
    return [[sheet.row_values(i) for i in range(sheet.nrows)] for sheet in book.sheets()]


def write(path: Path, value: dict) -> None:
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("term", help='e.g. "Fall 2026/2027"')
    parser.add_argument("--output", type=Path, default=Path("public/data"))
    args = parser.parse_args()

    files = {name: args.input / f"{name}.xls" for name in ("all-en", "all-ar", "electives-en", "requirements-en")}
    fetched = datetime.fromtimestamp(files["all-en"].stat().st_mtime, timezone.utc)
    schedule, translation = build(*(read_xls(path) for path in files.values()),
                                  term=args.term, fetched=fetched.strftime("%Y-%m-%dT%H:%MZ"))
    target = args.output / "schedule.json"
    previous = json.loads(target.read_text(encoding="utf-8")) if target.exists() else None
    check(schedule, previous)
    args.output.mkdir(parents=True, exist_ok=True)
    write(target, schedule)
    write(args.output / "schedule.ar.json", translation)
    print(f"{len(schedule['courses'])} courses, {sum(len(c[6]) for c in schedule['courses'])} sections")


if __name__ == "__main__":
    main()
