import unittest
from contextlib import redirect_stdout
from io import StringIO
from unittest.mock import patch

from layout_fixer import main, convert


class AutoCliTests(unittest.TestCase):
    def test_auto_reuses_the_text_it_detected(self):
        sample = "привет мир"
        output = StringIO()
        with patch("builtins.input", side_effect=["a", sample, "0"]) as mocked_input:
            with redirect_stdout(output):
                main()
        self.assertEqual(mocked_input.call_count, 3)
        self.assertIn(convert(sample, "1"), output.getvalue())

    def test_cli_banner_matches_current_release(self):
        output = StringIO()
        with patch("builtins.input", return_value="0"):
            with redirect_stdout(output):
                main()
        self.assertIn("=== Layout Fixer 4.3 ===", output.getvalue())

    def test_auto_reuses_tajik_text(self):
        sample = "салом ҷаҳон"
        output = StringIO()
        with patch("builtins.input", side_effect=["a", sample, "0"]) as mocked_input:
            with redirect_stdout(output):
                main()
        self.assertEqual(mocked_input.call_count, 3)
        self.assertIn(convert(sample, "3"), output.getvalue())


if __name__ == "__main__":
    unittest.main()
