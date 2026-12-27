"""Explicit binary stdin/stdout for the four legacy directions."""
import os
import contextlib
import io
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

    def test_redirected_regular_file_alias_rejected_before_read(self):
        command = [sys.executable, "-I", "-B", str(CLI), "--direction", "ru_en"]
        original = "Привет\r\n".encode("utf-8")
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source.txt"
            source.write_bytes(original)
            with source.open("rb") as probe:
                if os.fstat(probe.fileno()).st_ino <= 0:
                    self.skipTest("Open-file identity unavailable on this platform")
            alias = source.with_name("alias.txt")
            try:
                os.link(source, alias)
                modes = ("shared", "separate", "hardlink")
            except OSError:
                modes = ("shared", "separate")
            for mode in modes:
                with self.subTest(mode=mode):
                    target = alias if mode == "hardlink" else source
                    with source.open("r+b") as incoming, target.open("r+b") as outgoing:
                        result = subprocess.run(command, stdin=incoming,
                                                stdout=incoming if mode == "shared" else outgoing,
                                                stderr=subprocess.PIPE, timeout=5)
                        self.assertEqual(result.returncode, 2, result.stderr)
                        self.assertEqual(incoming.tell(), 0)
                        self.assertEqual(outgoing.tell(), 0)
                    self.assertEqual(source.read_bytes(), original)
                    self.assertNotIn(original, result.stderr)
                    self.assertNotIn(b"Traceback", result.stderr)
            # Different open regular files remain valid; no truncation by CLI.
            target = source.with_name("different.txt")
            with source.open("rb") as incoming, target.open("wb") as outgoing:
                result = subprocess.run(command, stdin=incoming, stdout=outgoing,
                                        stderr=subprocess.PIPE, timeout=5)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(target.read_bytes(), b"Ghbdtn\r\n")
            self.assertEqual(source.read_bytes(), original)

    @unittest.skipIf(os.name == "nt", "POSIX descriptor access-mode fixture")
    def test_read_only_stdout_rejected_before_waiting_for_private_stdin(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "read-only.txt"
            target.write_bytes(b"untouched")
            read_fd, write_fd = os.pipe()
            try:
                os.write(write_fd, b"synthetic-private")
                with target.open("rb") as output:
                    proc = subprocess.Popen([sys.executable, "-I", "-B", str(CLI), "--direction", "ru_en"],
                                            stdin=read_fd, stdout=output, stderr=subprocess.PIPE)
                    try:
                        self.assertEqual(proc.wait(timeout=5), 2)
                        self.assertNotIn(b"synthetic-private", proc.stderr.read())
                        os.set_blocking(read_fd, False)
                        self.assertEqual(os.read(read_fd, 100), b"synthetic-private")
                        self.assertEqual(target.read_bytes(), b"untouched")
                    finally:
                        if proc.poll() is None:
                            proc.kill()
                        proc.communicate()
            finally:
                os.close(read_fd)
                os.close(write_fd)

    @unittest.skipIf(os.name == "nt", "POSIX descriptor access-mode fixture")
    def test_wrong_input_access_rejected_without_content_or_output(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "synthetic.txt"
            source.write_bytes(b"synthetic-private")
            candidates = [(source, os.O_WRONLY)]
            if hasattr(os, "O_PATH"):
                candidates.append((source, os.O_PATH))
            for path, flags in candidates:
                with self.subTest(flags=flags):
                    fd = os.open(path, flags)
                    try:
                        result = subprocess.run([sys.executable, "-I", "-B", str(CLI), "--direction", "ru_en"],
                                                stdin=fd, capture_output=True, timeout=5)
                        self.assertEqual((result.returncode, result.stdout), (2, b""))
                        self.assertNotIn(b"synthetic-private", result.stderr)
                        self.assertNotIn(b"Traceback", result.stderr)
                    finally:
                        os.close(fd)
            self.assertEqual(source.read_bytes(), b"synthetic-private")
            # CPython itself may reject a directory stdin during process
            # startup. Exercise the CLI admission with actual OS directory
            # metadata after interpreter startup, before any buffer read.
            from types import SimpleNamespace
            directory_fd = os.open(directory, os.O_RDONLY)
            try:
                with tempfile.TemporaryFile() as output, \
                     patch.object(sys, "stdin", SimpleNamespace(fileno=lambda:directory_fd, isatty=lambda:False)), \
                     patch.object(sys, "stdout", SimpleNamespace(fileno=output.fileno, isatty=lambda:False)), \
                     contextlib.redirect_stderr(io.StringIO()) as err:
                    self.assertEqual(layout_fixer.batch_cli(["--direction", "ru_en"]), 2)
                    self.assertNotIn(directory, err.getvalue())
                    self.assertEqual(output.tell(), 0)
            finally:
                os.close(directory_fd)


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

    def test_unavailable_destination_metadata_precedes_private_input(self):
        import layout_file
        real_lstat, real_stat = os.lstat, os.stat
        for fault in ("denied", "bad-component", "parent-denied", "parent-missing"):
            with self.subTest(fault=fault):
                def selected_lstat(path, *args, **kwargs):
                    if Path(path) == self.dst:
                        if fault == "denied":
                            raise PermissionError("synthetic private destination")
                        if fault == "bad-component":
                            raise NotADirectoryError("synthetic private destination")
                        raise FileNotFoundError("synthetic private destination")
                    return real_lstat(path, *args, **kwargs)
                def selected_stat(path, *args, **kwargs):
                    if Path(path) == self.root and fault.startswith("parent-"):
                        if fault == "parent-denied":
                            raise PermissionError("synthetic private parent")
                        raise FileNotFoundError("synthetic private parent")
                    return real_stat(path, *args, **kwargs)
                with patch.object(layout_file.os, "lstat", side_effect=selected_lstat), \
                     patch.object(layout_file.os, "stat", side_effect=selected_stat), \
                     patch.object(layout_file, "read_regular_file", return_value=b"private synthetic") as read, \
                     patch.object(layout_file, "publish_new_file") as publish, \
                     contextlib.redirect_stderr(io.StringIO()) as err, \
                     contextlib.redirect_stdout(io.StringIO()) as out:
                    code = layout_fixer.batch_cli(["--direction", "ru_en",
                        "--input-file", str(self.src), "--output-file", str(self.dst)])
                    read.assert_not_called()
                    publish.assert_not_called()
                    self.assertNotEqual(code, 0)
                    self.assertEqual(out.getvalue(), "")
                    self.assertNotIn("synthetic private", err.getvalue())
                    self.assertNotIn(str(self.root), err.getvalue())

    def test_invalid_in_process_destination_is_generic_no_read(self):
        import layout_file
        # OS argv cannot contain NUL; callers of the public Python functions can.
        invalid = str(self.root / "private-path") + "\x00"
        for command in (
            lambda: layout_fixer.batch_cli(["--direction", "ru_en",
                "--input-file", str(self.src), "--output-file", invalid]),
            lambda: layout_file.main(["encode", str(self.src), invalid]),
        ):
            with patch.object(layout_file, "read_regular_file") as read, \
                 patch.object(layout_file, "publish_new_file") as publish, \
                 contextlib.redirect_stderr(io.StringIO()) as err, \
                 contextlib.redirect_stdout(io.StringIO()) as out:
                self.assertEqual(command(), 1)
                read.assert_not_called()
                publish.assert_not_called()
                self.assertEqual(out.getvalue(), "")
                self.assertNotIn("private-path", err.getvalue())
                self.assertNotIn(str(self.root), err.getvalue())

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
