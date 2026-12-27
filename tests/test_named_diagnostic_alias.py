"""Named-file modes must not write diagnostics into selected documents."""
import io
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import layout_fixer
import layout_file
import layout_profiles

ROOT = Path(__file__).resolve().parents[1]


class NamedDiagnosticAliasTests(unittest.TestCase):
    def test_existing_input_or_output_diagnostic_alias(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            source, target, link = (root / n for n in ("source", "target", "alias"))
            for tool in ("legacy", "physical", "encode", "decode"):
                for alias in ("source", "target", "hardlink"):
                    with self.subTest(tool=tool, alias=alias):
                        source.write_bytes(b"\xff synthetic input")
                        target.write_bytes(b"synthetic existing output")
                        if alias == "hardlink":
                            try:
                                os.link(source, link)
                            except OSError:
                                self.skipTest("Hard links unavailable")
                            error_path = link
                        else:
                            error_path = source if alias == "source" else target
                        if tool == "legacy":
                            args = ["layout_fixer.py", "--direction", "ru_en", "--input-file", str(source), "--output-file", str(target)]
                        elif tool == "physical":
                            args = ["layout_profiles.py", "--source", "us", "--target", "tg", "--input-file", str(source), "--output-file", str(target)]
                        else:
                            args = ["layout_file.py", tool, str(source), str(target)]
                        try:
                            with error_path.open("ab", buffering=0) as stderr:
                                result = subprocess.run([sys.executable, str(ROOT / args[0]), *args[1:]],
                                                        stdout=subprocess.PIPE, stderr=stderr, timeout=10)
                            self.assertEqual((result.returncode, result.stdout), (2, b""))
                            self.assertEqual(source.read_bytes(), b"\xff synthetic input")
                            self.assertEqual(target.read_bytes(), b"synthetic existing output")
                        finally:
                            if alias == "hardlink":
                                link.unlink()

    def test_known_named_alias_precedes_content_reads_and_output_creation(self):
        with tempfile.TemporaryDirectory() as name:
            src, dst, profile = (Path(name) / n for n in ("input", "output", "profile"))
            src.write_bytes(b"synthetic")
            profile.write_bytes(b"not json")
            calls = [
                (layout_fixer.batch_cli, ["--direction", "ru_en", "--input-file", str(src), "--output-file", str(dst)], src),
                (layout_file.main, ["encode", str(src), str(dst)], src),
                (layout_file.main, ["decode", str(src), str(dst)], src),
                (layout_profiles.main, ["--source", "us", "--target", "tg", "--input-file", str(src), "--output-file", str(dst), "--profiles", str(profile)], profile),
            ]
            for entry, argv, alias in calls:
                with self.subTest(entry=entry.__module__, argv=argv[0]):
                    with alias.open("a", encoding="utf-8") as err, patch("sys.stderr", err), patch("sys.stdout", io.StringIO()) as out, patch.object(layout_file, "read_regular_file", side_effect=AssertionError("document read")), patch.object(layout_profiles, "_read_regular_file", side_effect=AssertionError("document read")), patch.object(layout_profiles, "_read_custom_file", side_effect=AssertionError("profile read")):
                        self.assertEqual(entry(argv), 2)
                        self.assertEqual(out.getvalue(), "")
                    self.assertFalse(dst.exists())
                    self.assertEqual(src.read_bytes(), b"synthetic")
                    self.assertEqual(profile.read_bytes(), b"not json")
