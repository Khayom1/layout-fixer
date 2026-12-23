import json
from pathlib import Path
import unittest

from layout_fixer import convert, detect_direction


class InputSpacingTests(unittest.TestCase):
    def test_spacing_remains_part_of_the_engine_input(self):
        cases = json.loads(
            Path(__file__).with_name("input_spacing_cases.json").read_text(encoding="utf-8")
        )
        for case in cases["nonempty"]:
            with self.subTest(mode=case["cli"]):
                source = case["in"]
                self.assertEqual(convert(source, case["cli"]), case["out"])
                detected = detect_direction(source)
                self.assertEqual(detected, case["auto"])
                if detected is not None:
                    self.assertEqual(convert(source, detected), case["out"])
        for source in cases["blank"]:
            self.assertIsNone(detect_direction(source))
            for mode in ("1", "2", "3", "4"):
                with self.subTest(source=source, mode=mode):
                    self.assertEqual(convert(source, mode), source)
