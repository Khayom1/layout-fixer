"""Explicit decoded UTF-8-byte budget; no changed default text semantics."""
import unittest
from layout_fixer import encode_lossless_tajik, decode_lossless_tajik


class BoundedLosslessTests(unittest.TestCase):
    def test_unicode_budget_and_unbounded_default(self):
        for text in ("", "~", "Ёп", "ғ", "\ufeff\r\n\r", "и\u0304", "界", "😀", "\ufffd"):
            encoded = encode_lossless_tajik(text)
            size = len(text.encode("utf-8"))
            self.assertEqual(decode_lossless_tajik(encoded, max_utf8_bytes=size), text)
            self.assertEqual(decode_lossless_tajik(encoded), text)
            if size:
                with self.assertRaises(ValueError):
                    decode_lossless_tajik(encoded, max_utf8_bytes=size - 1)

    def test_invalid_bounds_and_surrogate(self):
        for bound in (-1, True, 0.5, 2**53, "0", float("inf")):
            with self.assertRaises(TypeError):
                decode_lossless_tajik("LF-TJ1:", max_utf8_bytes=bound)
        for encoded in ("LF-TJ1:\ud800", "LF-TJ1:~!\udfff", "LF-TJ1:~!", "LF-TJ1:~_"):
            with self.assertRaises(ValueError):
                decode_lossless_tajik(encoded, max_utf8_bytes=10)
