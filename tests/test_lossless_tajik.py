"""Lossless TJ codec is opt-in and preserves literal mixed text and legacy modes."""
import json
import subprocess
import sys
import unittest
from itertools import product
from pathlib import Path
from layout_fixer import TJ_TO_EN, convert

CASES = json.loads(Path(__file__).with_name("lossless_tajik_cases.json").read_text(encoding="utf-8"))
SCRIPT = Path(__file__).resolve().parents[1] / "layout_fixer.py"


class LosslessTajikTests(unittest.TestCase):
    def test_versioned_examples(self):
        for source, encoded in CASES["pairs"]:
            with self.subTest(source=source):
                self.assertEqual(convert(source, "tj_lossless_encode"), encoded)
                self.assertEqual(convert(encoded, "tj_lossless_decode"), source)

    def test_all_supported_single_letters_and_ordered_pairs_roundtrip(self):
        for size in (1, 2):
            for letters in product(TJ_TO_EN, repeat=size):
                text = "".join(letters)
                with self.subTest(text=text):
                    self.assertEqual(convert(convert(text, "5"), "6"), text)

    def test_literal_keys_and_mixed_unicode_preserved(self):
        alphabet = list(TJ_TO_EN) + [chr(c) for c in range(32, 127)] + ["😀","\u0304","\r","\n","\x00"]
        for case in CASES["mixed"] + ["".join(alphabet), "".join(reversed(alphabet))]:
            with self.subTest(case=case):
                self.assertEqual(convert(convert(case, "5"), "6"), case)

    def test_malformed_and_unversioned_input_rejected_without_legacy_changes(self):
        for case in CASES["invalid"]:
            with self.subTest(case=case):
                with self.assertRaises(ValueError):
                    convert(case, "6")
        self.assertEqual(convert("Ёп", "3"), "~g")
        self.assertEqual(convert("ғ", "3"), "~g")
        self.assertEqual(convert("~g", "4"), "ғ")
        self.assertEqual(convert("~g", "2"), "Ёп")

    def test_cli_explicit_codec_error_then_deliberate_retry(self):
        run = subprocess.run([sys.executable,"-X","utf8",str(SCRIPT)],
            input="5\nЁп\n6\n~g\n6\nLF-TJ1:~~g\n0\n",
            encoding="utf-8",capture_output=True,timeout=5)
        self.assertEqual(run.returncode,0,run.stderr)
        self.assertEqual(run.stderr,"")
        self.assertIn("LF-TJ1:~~g",run.stdout)
        self.assertIn("Cannot convert:",run.stdout)
        self.assertIn("Ёп",run.stdout)
        self.assertEqual(run.stdout.count("--- Result ---"),2)
