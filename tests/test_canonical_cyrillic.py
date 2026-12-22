import unittest

from layout_fixer import convert, detect_direction


class CanonicalCyrillicTests(unittest.TestCase):
    def test_auto_and_manual_recognize_supported_canonical_pairs(self):
        cases = [
            ("кӯл", "ку\u0304л", "3", "r~uk"),
            ("Ӣ", "И\u0304", "3", "~I"),
            ("Ёж", "Е\u0308ж", "1", "~;"),
            ("Й", "И\u0306", "1", "Q"),
        ]
        for composed, decomposed, direction, expected in cases:
            with self.subTest(decomposed=decomposed):
                self.assertEqual(detect_direction(decomposed), direction)
                self.assertEqual(convert(decomposed, direction), expected)
                self.assertEqual(convert(composed, direction), expected)

    def test_preserves_unmapped_sequences_and_unrelated_marks(self):
        self.assertEqual(convert("кУ\u0304л", "1"), "rУ\u0304k")
        self.assertEqual(convert("Cafe\u0301 і\u0308 🙂", "3"), "Cafe\u0301 і\u0308 🙂")
        self.assertEqual(convert("у\u0301\u0304", "3"), "e\u0301\u0304")
        self.assertEqual(convert("И\u0304", "4"), "И\u0304")
        self.assertEqual(convert("~I", "4"), "Ӣ")
        self.assertIsNone(detect_direction("Latin И\u0304"))
