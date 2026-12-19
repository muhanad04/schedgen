import unittest

from build import COLUMNS, ELECTIVE, POSTGRADUATE, DataError, build, check


def sheet(*records, language=0):
    fields = list(COLUMNS)
    header = [COLUMNS[field][language] for field in fields]
    return [["Sultan Qaboos University"], header, *[[r.get(f, "") for f in fields] for r in records]]


def record(**changes):
    return {
        "college": "College of Law", "code": "LAW1000", "credits": 3.0, "section": "01", "title": "Law",
        "type": "LEC", "department": "Private Law", "instructor": "A", "enrolled": 5.0, "capacity": 30.0,
        "room": "G18", "building": "G", "day": "SUN", "start": "08:00:00", "end": "09:20:00",
        "exam": "27/12/2026 SUN 11:30:00 - 14:30:00", **changes,
    }


def run(*records, arabic=(), electives=()):
    return build([sheet(*records)], [sheet(*arabic, language=1)], [sheet(*electives)], [sheet()],
                 term="Fall", fetched="now")


class BuildTest(unittest.TestCase):
    def test_rows_of_one_section_become_meetings_without_duplicates(self):
        schedule, _ = run(record(), record(day="TUE"), record(instructor="B"))
        [code, title, credits, college, department, flags, [section]] = schedule["courses"][0]
        self.assertEqual((code, title, credits, flags), ("LAW1000", "Law", 3.0, 0))
        self.assertEqual(section[1], [0, 1])
        self.assertEqual(section[2], [[20261227, 690, 870]])
        self.assertEqual(section[3], [[0, 480, 560, 0, 0], [2, 480, 560, 0, 0]])

    def test_section_without_times_or_exam_is_kept(self):
        schedule, _ = run(record(day="", start="", end="", exam=""))
        self.assertEqual(schedule["courses"][0][6][0][2:4], [[], []])

    def test_a_second_exam_is_kept_in_date_order(self):
        schedule, _ = run(record(), record(day="TUE"), record(exam="20/12/2026 SUN 08:00:00 - 11:00:00"))
        section = schedule["courses"][0][6][0]
        self.assertEqual(section[2], [[20261220, 480, 660], [20261227, 690, 870]])
        self.assertEqual(len(section[3]), 2)

    def test_postgraduate_comes_from_the_course_number(self):
        schedule, _ = run(record(code="LAW6001"), record(code="LAW5999"))
        self.assertEqual([c[5] for c in schedule["courses"]], [0, POSTGRADUATE])

    def test_arabic_names_line_up_and_electives_are_flagged(self):
        schedule, arabic = run(record(), electives=[record()],
                               arabic=[record(title="قانون", instructor="أ", college="كلية الحقوق")])
        self.assertEqual(schedule["courses"][0][5], ELECTIVE)
        self.assertEqual((arabic["courses"], arabic["instructors"], arabic["colleges"]),
                         (["قانون"], ["أ"], ["كلية الحقوق"]))

    def test_bad_data_is_rejected(self):
        for changes in ({"start": "8am"}, {"day": "XYZ"}, {"end": "07:00:00"}, {"exam": "soon"}):
            with self.subTest(changes), self.assertRaises(DataError):
                run(record(**changes))

    def test_check_rejects_partial_downloads(self):
        schedule, _ = run(record(), record(section="02"))
        smaller, _ = run(record())
        with self.assertRaises(DataError):
            check(smaller, schedule, minimum_courses=1)
        with self.assertRaises(DataError):
            check(schedule, None)


if __name__ == "__main__":
    unittest.main()
