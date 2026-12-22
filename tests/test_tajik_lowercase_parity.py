import json
import unittest
from pathlib import Path

from layout_fixer import convert


class TajikLowercaseParityTests(unittest.TestCase):
    def test_shared_lowercase_pairs_in_both_directions(self):
        pairs = json.loads(
            Path(__file__).with_name("tajik_lowercase_pairs.json").read_text(encoding="utf-8")
        )
        for tajik, keys in pairs:
            with self.subTest(tajik=tajik):
                self.assertEqual(convert(tajik, "3"), keys)
                self.assertEqual(convert(keys, "4"), tajik)
