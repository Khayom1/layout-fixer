import json
import unittest
from pathlib import Path

from layout_fixer import convert


class TajikEscapeParityTests(unittest.TestCase):
    def test_shared_escape_pairs_in_both_directions(self):
        pairs = json.loads(
            Path(__file__).with_name("tajik_escape_pairs.json").read_text(encoding="utf-8")
        )
        for tajik, keys in pairs:
            with self.subTest(tajik=tajik):
                self.assertEqual(convert(tajik, "3"), keys)
                self.assertEqual(convert(keys, "4"), tajik)

    def test_legacy_escape_precedence_and_collisions(self):
        cases = json.loads(
            Path(__file__).with_name("tajik_escape_precedence.json").read_text(encoding="utf-8")
        )
        for keys, tajik in cases["decode"]:
            with self.subTest(keys=keys):
                self.assertEqual(convert(keys, "4"), tajik)
        for ordinary, escaped, keys in cases["collisions"]:
            with self.subTest(ordinary=ordinary, escaped=escaped):
                self.assertEqual(convert(ordinary, "3"), keys)
                self.assertEqual(convert(escaped, "3"), keys)
                self.assertEqual(convert(keys, "4"), escaped)
        keys, russian = cases["russianControl"]
        self.assertEqual(convert(keys, "2"), russian)
