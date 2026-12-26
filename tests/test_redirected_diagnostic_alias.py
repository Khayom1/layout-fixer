"""Non-truncating redirected diagnostics must not alter conversion files."""
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class RedirectedDiagnosticAliasTests(unittest.TestCase):
    def test_regular_file_diagnostics_are_separate_from_conversion(self):
        with tempfile.TemporaryDirectory() as name:
            source, target = (Path(name) / n for n in ("input", "output"))
            for script, args, document in (
                ("layout_fixer.py", ["--direction", "ru_en"], "Привет\r\n".encode()),
                ("layout_profiles.py", ["--source", "us", "--target", "tg"], b"Qq\r\n"),
            ):
                for mode, raw in (("source", document), ("target", document),
                                  ("source-invalid", b"\xff"), ("all", document)):
                    with self.subTest(script=script, mode=mode):
                        source.write_bytes(raw)
                        target.write_bytes(b"existing output")
                        output = source if mode == "all" else target
                        diagnostic = target if mode == "target" else source
                        with source.open("rb", buffering=0) as stdin, output.open("r+b", buffering=0) as stdout, diagnostic.open("ab", buffering=0) as stderr:
                            # Platforms that do not expose descriptor identity cannot
                            # promise detection of separately opened aliases.
                            if not all(stat.S_ISREG(os.fstat(f.fileno()).st_mode) and os.fstat(f.fileno()).st_ino > 0 for f in (stdin, stdout, stderr)):
                                self.skipTest("Regular descriptor identity unavailable")
                            result = subprocess.run([sys.executable, "-I", "-B", str(ROOT / script), *args],
                                                    stdin=stdin, stdout=stdout, stderr=stderr, timeout=10)
                            self.assertEqual(result.returncode, 2)
                            self.assertEqual((stdin.tell(), stdout.tell()), (0, 0))
                        self.assertEqual(source.read_bytes(), raw)
                        self.assertEqual(target.read_bytes(), b"existing output")

    def test_distinct_files_and_merged_pipe_behavior(self):
        with tempfile.TemporaryDirectory() as name:
            source, target, diagnostic = (Path(name) / n for n in ("input", "output", "diagnostic"))
            for script, args, raw, expected in (
                ("layout_fixer.py", ["--direction", "ru_en"], "Привет\r\n".encode(), b"Ghbdtn\r\n"),
                ("layout_profiles.py", ["--source", "us", "--target", "tg", "--caps", "off"], b"q\r\n", "й\r\n".encode()),
            ):
                with self.subTest(script=script):
                    source.write_bytes(raw)
                    with source.open("rb") as stdin, target.open("wb") as stdout, diagnostic.open("wb") as stderr:
                        result = subprocess.run([sys.executable, "-I", "-B", str(ROOT / script), *args],
                                                stdin=stdin, stdout=stdout, stderr=stderr, timeout=10)
                    self.assertEqual(result.returncode, 0)
                    self.assertEqual(target.read_bytes(), expected)
                    self.assertEqual(diagnostic.read_bytes(), b"")
                    self.assertEqual(source.read_bytes(), raw)
                    result = subprocess.run([sys.executable, "-I", "-B", str(ROOT / script), *args],
                                            input=raw, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=10)
                    self.assertEqual((result.returncode, result.stdout), (0, expected))

    def test_metadata_output_diagnostic_alias(self):
        with tempfile.TemporaryDirectory() as name:
            report = Path(name) / "report"
            for flag in ("--inspect", "--fingerprint"):
                with self.subTest(flag=flag):
                    report.write_bytes(b"existing report")
                    with report.open("r+b", buffering=0) as stdout, report.open("ab", buffering=0) as stderr:
                        if not all(os.fstat(f.fileno()).st_ino > 0 for f in (stdout, stderr)):
                            self.skipTest("Regular descriptor identity unavailable")
                        result = subprocess.run([sys.executable, "-I", "-B", str(ROOT / "layout_profiles.py"),
                                                "--source", "us", "--target", "tg", flag],
                                                stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr, timeout=10)
                        self.assertEqual((result.returncode, stdout.tell()), (2, 0))
                    self.assertEqual(report.read_bytes(), b"existing report")
