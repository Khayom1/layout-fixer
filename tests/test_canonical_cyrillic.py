import json
import unicodedata
import unittest
from pathlib import Path

from layout_fixer import convert, detect_direction


CASES = json.loads(Path(__file__).with_name("canonical_cyrillic_cases.json").read_text(encoding="utf-8"))
DIRECTIONS = {"ruEn": "1", "enRu": "2", "tgEn": "3", "enTj": "4", None: None}


class CanonicalCyrillicTests(unittest.TestCase):
    def test_auto_and_manual_recognize_supported_canonical_pairs(self):
        for case in CASES["pairs"]:
            composed, decomposed = case["composed"], case["decomposed"]
            direction = DIRECTIONS[case["direction"]]
            with self.subTest(decomposed=decomposed):
                self.assertNotEqual(composed, decomposed)
                self.assertEqual(composed, unicodedata.normalize("NFC", decomposed))
                for value in (composed, decomposed):
                    self.assertEqual(detect_direction(value), direction)
                    self.assertEqual(convert(value, direction), case["output"])

    def test_preserves_unmapped_sequences_and_unrelated_marks(self):
        for case in CASES["manualControls"]:
            with self.subTest(input=case["input"], direction=case["direction"]):
                self.assertEqual(convert(case["input"], DIRECTIONS[case["direction"]]), case["output"])

    def test_auto_keeps_unrelated_and_mixed_input_contract(self):
        for case in CASES["detectionControls"]:
            with self.subTest(input=case["input"]):
                self.assertEqual(detect_direction(case["input"]), DIRECTIONS[case["direction"]])
