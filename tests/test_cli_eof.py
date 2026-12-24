"""Exercise ordinary stdin closure through the actual CLI entry point."""
import subprocess
import sys
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "layout_fixer.py"


class CliEofTests(unittest.TestCase):
    def run_cli(self, source):
        return subprocess.run(
            [sys.executable, "-X", "utf8", str(SCRIPT)],
            input=source, encoding="utf-8", capture_output=True, timeout=5,
        )

    def assert_clean_eof(self, source, result_count=0):
        run = self.run_cli(source)
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertEqual(run.stderr, "")
        self.assertEqual(run.stdout.count("Input closed. Goodbye!"), 1)
        self.assertEqual(run.stdout.count("--- Result ---"), result_count)
        return run.stdout

    def test_eof_at_menu(self):
        self.assert_clean_eof("")

    def test_eof_after_manual_selection(self):
        self.assert_clean_eof("3\n")

    def test_eof_after_auto_selection(self):
        self.assert_clean_eof("a\n")

    def test_eof_after_completed_conversion(self):
        self.assertIn("~g", self.assert_clean_eof("3\nғ\n", result_count=1))

    def test_explicit_exit(self):
        run = self.run_cli("0\n")
        self.assertEqual(run.returncode, 0)
        self.assertEqual(run.stderr, "")
        self.assertIn("Goodbye!", run.stdout)
        self.assertNotIn("Input closed.", run.stdout)
        self.assertNotIn("--- Result ---", run.stdout)


if __name__ == "__main__":
    unittest.main()
