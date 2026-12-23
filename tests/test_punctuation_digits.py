import json
from pathlib import Path
import unittest

from layout_fixer import convert


class PunctuationDigitTests(unittest.TestCase):
    def test_keyboard_punctuation_does_not_change_neighboring_digits(self):
        cases = json.loads(
            Path(__file__).with_name("punctuation_digit_cases.json").read_text(encoding="utf-8")
        )
        for case in cases:
            with self.subTest(mode=case["cli"], text=case["input"]):
                actual = convert(case["input"], case["cli"])
                self.assertEqual(actual, case["expected"])
                self.assertEqual(
                    [letter for letter in actual if letter.isdecimal()],
                    [letter for letter in case["input"] if letter.isdecimal()],
                )
