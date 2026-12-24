import json
from pathlib import Path
import unittest

from layout_fixer import convert, detect_direction


class LineEndingTests(unittest.TestCase):
    def test_raw_line_endings_and_empty_lines_survive_conversion(self):
        fixture = json.loads(
            Path(__file__).with_name("line_ending_cases.json").read_text(encoding="utf-8")
        )

        def interleave(lines, ending):
            return "".join(line + separator for line, separator in zip(lines, ending)) + lines[-1]

        for label, ending in fixture["lineEndings"].items():
            for case in fixture["cases"]:
                with self.subTest(ending=label, mode=case["mode"]):
                    source = interleave(case["input"], ending)
                    expected = interleave(case["expected"], ending)
                    self.assertEqual(convert(source, case["cli"]), expected)
                    direction = detect_direction(source)
                    self.assertEqual(direction, case["auto"])
                    if direction is not None:
                        self.assertEqual(convert(source, direction), expected)
