"""Download the public SIS course schedule as Excel files.

One report per request chain: GET the form, POST Preview, GET the report viewer,
then ask its export handler for Excel (the viewer's menu hides that format, but
the server still renders it).
"""

from __future__ import annotations

import argparse
import json
import re
import time
from pathlib import Path

import requests
from bs4 import BeautifulSoup

SITE = "https://sis.squ.edu.om"
FORM_URL = f"{SITE}/SQU_CoursesSchedule.aspx"
VIEWER_URL = f"{SITE}/umisreports/viewers/localreportviewer.aspx"
TIMEOUT = (20, 300)  # the server renders the report while we wait
XLS_MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"

PREFIX = "ctl00$cntphmaster$"
LANGUAGES = {"en": "1", "ar": "2"}
# Report name -> extra checkbox to tick. "all" is the full university schedule.
REPORTS = {"all": None, "electives": "chbElecUniv", "requirements": "chkUnivReq"}


class FetchError(RuntimeError):
    pass


def form_fields(soup: BeautifulSoup) -> dict[str, str]:
    """The values a browser would submit for the form as it stands."""
    fields: dict[str, str] = {}
    for element in soup.select("input[name], select[name]"):
        kind = element.get("type", "")
        if kind in {"submit", "button", "image"}:
            continue
        if element.name == "select":
            option = element.select_one("option[selected]") or element.select_one("option")
            fields[element["name"]] = option.get("value", "") if option else ""
        elif kind not in {"checkbox", "radio"} or element.has_attr("checked"):
            fields[element["name"]] = element.get("value", "on" if kind == "checkbox" else "")
    return fields


def option_value(soup: BeautifulSoup, control: str, label: str) -> str:
    select = soup.find("select", attrs={"name": PREFIX + control})
    if select is None:
        raise FetchError(f"The SIS form no longer has {control}.")
    for option in select.find_all("option"):
        if option.get_text(strip=True).casefold() == label.casefold():
            return option.get("value", "")
    raise FetchError(f"SIS does not offer {label!r} in {control}.")


def export_url(viewer_html: str) -> str:
    match = re.search(r'"ExportUrlBase":"((?:[^"\\]|\\.)*)"', viewer_html)
    if not match:
        raise FetchError("The report viewer did not return an export link.")
    return SITE + json.loads(f'"{match.group(1)}"') + "EXCEL"


def fetch_report(year: str, semester: str, report: str, language: str, pause: float = 1.0) -> bytes:
    session = requests.Session()
    session.headers["User-Agent"] = "schedgen-collector/1.0"

    def call(method: str, url: str, **kwargs: object) -> requests.Response:
        time.sleep(pause)  # one request at a time, spaced out
        response = session.request(method, url, timeout=TIMEOUT, **kwargs)
        response.raise_for_status()
        return response

    soup = BeautifulSoup(call("GET", FORM_URL).text, "html.parser")
    fields = form_fields(soup)
    fields.update({
        PREFIX + "rdbClass": "0",
        PREFIX + "rdbLang": LANGUAGES[language],
        PREFIX + "drpAcadYear": option_value(soup, "drpAcadYear", year),
        PREFIX + "drpSemester": option_value(soup, "drpSemester", semester),
        PREFIX + "drpFaculty": option_value(soup, "drpFaculty", "University"),
        PREFIX + "btnPrint": "Preview",
    })
    if REPORTS[report]:
        fields[PREFIX + REPORTS[report]] = "on"
    call("POST", FORM_URL, data=fields)
    content = call("GET", export_url(call("GET", VIEWER_URL).text)).content
    if not content.startswith(XLS_MAGIC):
        raise FetchError(f"SIS returned {len(content)} bytes that are not an Excel file.")
    return content


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("year", help="e.g. 2026/2027")
    parser.add_argument("semester", help="Fall, Spring or Summer")
    parser.add_argument("output", type=Path, help="directory for the .xls files")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    for report in REPORTS:
        for language in LANGUAGES:
            content = fetch_report(args.year, args.semester, report, language)
            (args.output / f"{report}-{language}.xls").write_bytes(content)
            print(f"{report}-{language}: {len(content):,} bytes", flush=True)


if __name__ == "__main__":
    main()
