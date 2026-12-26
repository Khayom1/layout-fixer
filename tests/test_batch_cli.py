"""Explicit binary stdin/stdout for the four legacy directions."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import layout_fixer
from layout_fixer import convert, _write_all

CLI = Path(__file__).resolve().parents[1] / "layout_fixer.py"
LIMIT = 2 * 1024 * 1024


def run(direction, payload, *additional):
    return subprocess.run(
        [sys.executable, str(CLI), "--direction", direction, *additional],
        input=payload, capture_output=True, timeout=10,
        env={**os.environ, "PYTHONIOENCODING": "ascii:strict"},
    )


class BatchCliTests(unittest.TestCase):
    def test_all_directions_exact_bytes_no_prompts(self):
        for direction, value in (
            ("ru_en", "\ufeffПривет\r\n\n  мир\r🙂\x00\t"),
            ("en_ru", "\ufeffGhbdtn\r\n\n  vbh\r🙂\x00\t"),
            ("tj_en", "\ufeffСалом ғӣқӯҳҷ Ёп\r\nИ\u0304\r"),
            ("en_tj", "\ufeffC f~g ~i ~q ~h\r\n\r🙂"),
        ):
            with self.subTest(direction=direction):
                result = run(direction, value.encode("utf-8"))
                self.assertEqual(result.returncode, 0)
                self.assertEqual(result.stdout, convert(value, direction).encode("utf-8"))
                self.assertEqual(result.stderr, b"")

    def test_zero_bytes(self):
        result = run("ru_en", b"")
        self.assertEqual((result.returncode, result.stdout, result.stderr), (0, b"", b""))

    def test_exact_limit(self):
        payload = b"!" * LIMIT
        result = run("en_tj", payload)
        self.assertEqual(result.returncode, 0)
        self.assertEqual(result.stdout, payload)

    def test_excess_and_invalid_utf8_fail_without_partial_output(self):
        for payload in (b"!" * (LIMIT + 1), b"private-fixture\xff", b"\xed\xa0\x80", b"\xf0\x9f"):
            with self.subTest(size=len(payload)):
                result = run("ru_en", payload)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, b"")
                self.assertTrue(result.stderr)
                self.assertNotIn(b"private-fixture", result.stderr)
                self.assertNotIn(b"Traceback", result.stderr)

    def test_unknown_auto_and_lossless_do_not_enter_menu(self):
        for value in ("AUTO", "tj_lossless_encode", "bad"):
            result = run(value, b"")
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(result.stdout, b"")

    def test_extra_argument_rejected(self):
        result = run("ru_en", b"", "--unexpected")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, b"")

    def test_help_exits_without_input(self):
        result = subprocess.run([sys.executable, str(CLI), "--help"],
                                input=b"", capture_output=True, timeout=5)
        self.assertEqual(result.returncode, 0)
        self.assertIn(b"--direction", result.stdout)
        self.assertNotIn(b"Choose (", result.stdout)

    @unittest.skipUnless(Path("/dev/full").exists(), "Linux full device unavailable")
    def test_destination_failure(self):
        with open("/dev/full", "wb") as output:
            result = subprocess.run([sys.executable, str(CLI), "--direction", "ru_en"],
                                    input=b"sample", stdout=output, stderr=subprocess.PIPE,
                                    timeout=5)
        self.assertEqual(result.returncode, 2)
        self.assertNotIn(b"Traceback", result.stderr)
        self.assertNotIn(b"sample", result.stderr)

    def test_closed_reader_fails_without_traceback(self):
        # Provide an OS pipe with no reader instead of closing Popen.stdout
        # and asking communicate() to read it. Windows communicate() uses a
        # reader thread for that closed object, creating a parent traceback
        # unrelated to the child CLI and obscuring the acceptance result.
        read_fd, write_fd = os.pipe()
        try:
            os.close(read_fd)
            read_fd = None
            result = subprocess.run(
                [sys.executable, str(CLI), "--direction", "ru_en"],
                input=b"private-fixture", stdout=write_fd, stderr=subprocess.PIPE,
                timeout=5,
            )
            self.assertIsNone(result.stdout)
            self.assertEqual(result.returncode, 2)
            self.assertIn(b"Batch output failed", result.stderr)
            self.assertNotIn(b"Traceback", result.stderr)
            self.assertNotIn(b"private-fixture", result.stderr)
        finally:
            if read_fd is not None:
                os.close(read_fd)
            os.close(write_fd)

    def test_partial_writes_are_completed(self):
        collected = bytearray()
        def partial(fd, step):
            self.assertEqual(fd, 99)
            collected.extend(step[:3])
            return min(3, len(step))
        with patch("layout_fixer.os.write", side_effect=partial):
            _write_all(99, b"0123456789")
        self.assertEqual(collected, b"0123456789")

    def test_zero_write_is_error(self):
        with patch("layout_fixer.os.write", return_value=0):
            with self.assertRaises(OSError):
                _write_all(99, b"data")

    @unittest.skipIf(os.name == "nt", "POSIX nonblocking pipe fixture")
    def test_nonblocking_input_refused_before_partial_prefix(self):
        read_fd, write_fd = os.pipe()
        try:
            os.set_blocking(read_fd, False)
            os.write(write_fd, b"partial-private-fixture")
            result = subprocess.run([sys.executable, str(CLI), "--direction", "ru_en"],
                                    stdin=read_fd, capture_output=True, timeout=5)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, b"")
            self.assertNotIn(b"partial-private-fixture", result.stderr)
            self.assertEqual(os.read(read_fd, 100), b"partial-private-fixture")
        finally:
            os.close(read_fd)
            os.close(write_fd)

    def test_repeated_or_abbreviated_direction_rejected(self):
        result = run("ru_en", b"private-fixture", "--direction", "en_ru")
        self.assertEqual(result.returncode, 2)
        self.assertEqual(result.stdout, b"")
        result = subprocess.run([sys.executable, str(CLI), "--direc", "ru_en"],
                                input=b"", capture_output=True, timeout=5)
        self.assertEqual(result.returncode, 2)
        self.assertEqual(result.stdout, b"")

    def test_invalid_direction_does_not_wait_for_idle_stdin(self):
        with subprocess.Popen([sys.executable, str(CLI), "--direction", "auto"],
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE) as proc:
            self.assertEqual(proc.wait(timeout=3), 2)
            self.assertEqual(proc.stdout.read(), b"")


class LegacyNamedFileTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.src=self.root/"Матни аслӣ.txt"
        self.dst=self.root/"Натиҷа.txt"

    def run_file(self, direction="ru_en",src=None,dst=None,*extra):
        return subprocess.run([sys.executable,str(CLI),"--direction",direction,"--input-file",str(src or self.src),"--output-file",str(dst or self.dst),*extra],
                              capture_output=True,stdin=subprocess.DEVNULL,timeout=10,
                              env={**os.environ,"PYTHONIOENCODING":"ascii:strict"})

    def assert_clean(self):
        self.assertEqual(list(self.root.glob(".layout-fixer-*")),[])

    def test_all_four_directions_exact_bytes_and_no_stdio(self):
        for i,(direction,value) in enumerate((("ru_en","\ufeffПривет\r\n\n  мир\r🙂\x00\t"),
                  ("en_ru","\ufeffGhbdtn\r\n vbh\r🙂\x00"),("tj_en","\ufeffСалом ғӣқӯҳҷ Ёп\r\nИ\u0304\r"),
                  ("en_tj","\ufeffC f~g ~i ~q ~h\r\n\r🙂"))):
            self.src.write_bytes(value.encode())
            target=self.root/f"out-{i}.txt"
            # The explicit input file must not consume the idle stdin pipe.
            with subprocess.Popen([sys.executable,str(CLI),"--direction",direction,
                     "--input-file",str(self.src),"--output-file",str(target)],
                     stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE) as proc:
                self.assertEqual(proc.wait(timeout=10),0)
                self.assertEqual(proc.stdout.read(),b"")
                self.assertEqual(proc.stderr.read(),b"")
            self.assertEqual(target.read_bytes(),convert(value,direction).encode())
            self.assertEqual(self.src.read_bytes(),value.encode())
        self.assert_clean()

    def test_empty_and_exact_limit(self):
        for i,payload in enumerate((b"",b"a"*(2*1024*1024))):
            self.src.write_bytes(payload);target=self.root/f"out-{i}"
            result=self.run_file("en_ru",self.src,target)
            self.assertEqual(result.returncode,0)
            self.assertEqual(target.read_bytes(),convert(payload.decode(),"en_ru").encode())
            self.assertEqual((result.stdout,result.stderr),(b"",b""))
        self.assert_clean()

    def test_existing_target_source_alias_directory_and_missing_parent(self):
        self.src.write_bytes(b"private marker")
        self.dst.write_bytes(b"existing")
        alias=self.root/"alias";os.link(self.src,alias)
        for target in [self.dst,self.src,alias,self.root,self.root/"missing"/"new.txt"]:
            result=self.run_file("ru_en",self.src,target)
            self.assertNotEqual(result.returncode,0);self.assertEqual(result.stdout,b"")
            self.assertNotIn(b"private marker",result.stderr)
            self.assertNotIn(str(self.root).encode(),result.stderr)
            self.assertEqual(self.src.read_bytes(),b"private marker")
            self.assertEqual(self.dst.read_bytes(),b"existing")
        self.assert_clean()

    def test_invalid_or_oversized_input_never_publishes(self):
        for payload in (b"private marker\xff",b"a"*(2*1024*1024+1)):
            self.src.write_bytes(payload)
            r=self.run_file();self.assertNotEqual(r.returncode,0);self.assertEqual(r.stdout,b"")
            self.assertFalse(self.dst.exists());self.assertNotIn(b"private marker",r.stderr)
            self.assertNotIn(b"Traceback",r.stderr)
        self.assert_clean()

    def test_argument_pair_and_duplicates_reject_before_input(self):
        self.src.write_bytes(b"private marker")
        for args in (["--input-file",str(self.src)],["--output-file",str(self.dst)],
                    ["--input-file",str(self.src),"--input-file",str(self.src),"--output-file",str(self.dst)],
                    ["--input-file",str(self.src),"--output-file",str(self.dst),"--output-file",str(self.dst)]):
            with subprocess.Popen([sys.executable,str(CLI),"--direction","ru_en",*args],
                                  stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE) as proc:
                self.assertEqual(proc.wait(timeout=5),2)
                self.assertEqual(proc.stdout.read(),b"")
            self.assertFalse(self.dst.exists())

    def test_existing_destination_preflight_precedes_source_access(self):
        self.dst.write_bytes(b"existing")
        with patch("layout_file.read_regular_file",side_effect=AssertionError("must not read input")):
            code=layout_fixer.batch_cli(["--direction","ru_en","--input-file",str(self.src),"--output-file",str(self.dst)])
        self.assertNotEqual(code,0);self.assertEqual(self.dst.read_bytes(),b"existing")

    def test_two_processes_one_exact_new_output(self):
        self.src.write_bytes("Привет\r\n".encode())
        command=[sys.executable,str(CLI),"--direction","ru_en","--input-file",str(self.src),"--output-file",str(self.dst)]
        jobs=[subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE) for _ in range(2)]
        for job in jobs:job.communicate(timeout=10)
        self.assertEqual(sum(j.returncode==0 for j in jobs),1)
        self.assertEqual(self.dst.read_bytes(),convert(self.src.read_bytes().decode(),"ru_en").encode())
        self.assert_clean()

    @unittest.skipUnless(hasattr(os,"symlink"),"symlink unavailable")
    def test_dangling_symlink_destination_is_never_followed(self):
        self.src.write_bytes("Привет".encode())
        missing=self.root/"missing"
        try:
            self.dst.symlink_to(missing)
        except OSError as error:
            if os.name=="nt" and getattr(error,"winerror",None)==1314:
                self.skipTest("Windows symlink privilege unavailable (1314)")
            raise
        result=self.run_file()
        self.assertEqual(result.returncode,1)
        self.assertTrue(self.dst.is_symlink())
        self.assertFalse(missing.exists())
        self.assert_clean()
