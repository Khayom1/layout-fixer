import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import contextlib, io
import layout_profiles as profiles

from layout_file import PLAIN_LIMIT
from layout_profiles import create_profile_converter

SCRIPT = Path(__file__).resolve().parents[1] / "layout_profiles.py"


class PhysicalFileCli(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root / "source.txt"
        self.output = self.root / "output.txt"
        self.args = [sys.executable, str(SCRIPT), "--source", "us", "--target", "tg", "--caps", "off"]

    def run_file(self, *extra, input_file=None, output_file=None):
        return subprocess.run(self.args + [
            "--input-file", str(input_file or self.source),
            "--output-file", str(output_file or self.output), *extra
        ], capture_output=True, timeout=15)

    def test_physical_file_preserves_bom_mixed_newlines_nul_and_emoji(self):
        text = "\ufeffwso-=m\r\n\r😀\x00\n\t"
        self.source.write_bytes(text.encode("utf-8"))
        expected = create_profile_converter()(text, "us", "tg", "off")["text"].encode("utf-8")
        result = self.run_file()
        self.assertEqual((result.returncode, result.stdout), (0, b""))
        self.assertEqual(self.output.read_bytes(), expected)
        self.assertEqual(self.source.read_bytes(), text.encode("utf-8"))
        self.assertEqual(list(self.root.glob(".layout-fixer-*")), [])

    def test_empty_or_ambiguous_output_is_explicit(self):
        self.source.write_bytes(b"")
        self.assertEqual(self.run_file().returncode, 0)
        self.assertEqual(self.output.read_bytes(), b"")
        self.output.unlink()
        self.source.write_bytes(b"-")
        result = self.run_file("--caps", "unknown")
        self.assertEqual(result.returncode, 0)
        self.assertEqual(self.output.read_bytes(), b"-")
        self.assertIn(b"ambiguous", result.stderr)

    def test_no_overwrite_or_partial_pair(self):
        self.source.write_bytes(b"source")
        self.output.write_bytes(b"existing")
        result = self.run_file()
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.output.read_bytes(), b"existing")
        self.assertNotEqual(self.run_file(output_file=self.source).returncode, 0)
        self.assertEqual(self.source.read_bytes(), b"source")
        result = subprocess.run(self.args + ["--input-file", str(self.source)], input=b"", capture_output=True, timeout=5)
        self.assertNotEqual(result.returncode, 0)

    def test_bad_or_oversized_input_has_no_output(self):
        for payload in (b"synthetic-private\xff", b"x" * (PLAIN_LIMIT + 1)):
            self.source.write_bytes(payload)
            result = self.run_file()
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(self.output.exists())
            self.assertNotIn(b"synthetic-private", result.stderr)
        result = subprocess.run(self.args, input=b"x" * (PLAIN_LIMIT + 1), capture_output=True, timeout=15)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, b"")

    def test_unknown_pair_rejected_before_wait_for_stdin(self):
        with subprocess.Popen(self.args + ["--source", "no-such-layout"], stdin=subprocess.PIPE,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE) as proc:
            self.assertNotEqual(proc.wait(timeout=4), 0)
            self.assertEqual(proc.stdout.read(), b"")

    @unittest.skipUnless(hasattr(os, "mkfifo"), "FIFO unavailable")
    def test_file_and_custom_profile_fifo_fail_without_open_writer(self):
        os.mkfifo(self.source)
        self.assertNotEqual(self.run_file().returncode, 0)
        self.assertFalse(self.output.exists())
        self.output.write_bytes(b"untouched")
        self.assertNotEqual(self.run_file().returncode, 0)
        self.assertEqual(self.output.read_bytes(), b"untouched")
        result = subprocess.run(self.args + ["--profiles", str(self.source)], input=b"x",
                                capture_output=True, timeout=5)
        self.assertNotEqual(result.returncode, 0)

    @unittest.skipUnless(Path("/dev/full").exists(), "Linux full device unavailable")
    def test_stdout_failure_is_nonzero_without_traceback(self):
        with open("/dev/full", "wb") as output:
            result = subprocess.run(self.args, input=b"sample", stdout=output,
                                    stderr=subprocess.PIPE, timeout=5)
        self.assertEqual(result.returncode, 2)
        self.assertNotIn(b"Traceback", result.stderr)
        self.assertNotIn(b"sample", result.stderr)

    def test_original_isolated_redirected_cli_and_custom_profile(self):
        result = subprocess.run([sys.executable, "-I", "-B", *self.args[1:]],input=b"w",capture_output=True,timeout=5)
        self.assertEqual(result.returncode,0)
        self.assertEqual(result.stdout,"қ".encode("utf-8"))

    @unittest.skipIf(os.name == "nt", "POSIX closed descriptor fixture")
    def test_closed_stdin_or_stdout_is_generic_status_two(self):
        for fd in (0,1):
            with self.subTest(fd=fd):
                result = subprocess.run(self.args,input=b"",capture_output=True,timeout=5,preexec_fn=lambda:os.close(fd))
                self.assertEqual(result.returncode,2)
                self.assertNotIn(b"Traceback",result.stderr)
                self.assertNotIn(str(SCRIPT).encode(),result.stderr)

    def test_changed_selected_path_rejected_before_output(self):
        self.source.write_bytes(b"w")
        other=self.root/"other.txt";other.write_bytes(b"w")
        real_stat=os.stat
        def changed(path,*args,**kwargs):
            if Path(path)==self.source:
                return real_stat(other,*args,**kwargs)
            return real_stat(path,*args,**kwargs)
        with patch.object(profiles.os,"stat",side_effect=changed),contextlib.redirect_stderr(io.StringIO()) as err:
            with self.assertRaises(SystemExit) as exc:
                profiles.main(["--source","us","--target","tg","--input-file",str(self.source),"--output-file",str(self.output)])
            self.assertEqual(exc.exception.code,2)
        self.assertFalse(self.output.exists())
        self.assertNotIn(str(self.root),err.getvalue())
        self.assertEqual(self.source.read_bytes(),b"w")

    def test_custom_configuration_changed_during_read_fails_before_report(self):
        import json
        data=profiles.load_profiles()
        custom={"version":1,"keys":data["keys"],"profiles":[{"id":"custom","states":data["profiles"]["us"]["states"]}]}
        self.source.write_text(json.dumps(custom),encoding="utf-8")
        real_fstat=os.fstat
        hits=0
        def drift(fd):
            nonlocal hits
            info=real_fstat(fd)
            hits+=1
            if hits>=2:
                from types import SimpleNamespace
                return SimpleNamespace(st_dev=info.st_dev,st_ino=info.st_ino,st_size=info.st_size,st_mode=info.st_mode,st_mtime_ns=info.st_mtime_ns+1,st_ctime_ns=info.st_ctime_ns)
            return info
        with patch.object(profiles.os,"fstat",side_effect=drift),contextlib.redirect_stderr(io.StringIO()),contextlib.redirect_stdout(io.StringIO()) as out:
            with self.assertRaises(SystemExit) as exc:
                profiles.main(["--source","custom","--target","tg","--profiles",str(self.source),"--fingerprint"])
            self.assertEqual(exc.exception.code,2)
        self.assertEqual(out.getvalue(),"")
