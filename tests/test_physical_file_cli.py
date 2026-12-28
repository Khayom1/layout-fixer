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
        args = list(self.args)
        if "--caps" in extra:
            i = args.index("--caps"); del args[i:i+2]
        return subprocess.run(args + [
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

    def test_named_destination_metadata_rejection_precedes_private_document_read(self):
        self.source.write_bytes(b"synthetic-private")
        real_lstat = os.lstat
        cases = ("permission", "invalid-path", "missing-parent", "directory", "occupied")
        for case in cases:
            with self.subTest(case=case):
                target = self.output
                if case == "invalid-path":
                    target = self.root / "invalid\x00name"
                elif case == "missing-parent":
                    target = self.root / "missing" / "out.txt"
                elif case == "directory":
                    target = self.root / "existing-directory"
                    target.mkdir()
                elif case == "occupied":
                    target = self.root / "occupied.txt"
                    target.write_bytes(b"existing")
                def lstat(path, *args, **kwargs):
                    if case == "permission" and Path(path) == target:
                        raise PermissionError("private diagnostic")
                    return real_lstat(path, *args, **kwargs)
                with patch.object(profiles.os, "lstat", side_effect=lstat), \
                     patch.object(profiles, "_read_regular_file", side_effect=AssertionError("private document read")), \
                     contextlib.redirect_stderr(io.StringIO()) as err, contextlib.redirect_stdout(io.StringIO()) as out:
                    with self.assertRaises(SystemExit) as exc:
                        profiles.main(["--source","us","--target","tg","--input-file",str(self.source),"--output-file",str(target)])
                    self.assertEqual(exc.exception.code,2)
                    self.assertEqual(out.getvalue(),"")
                    self.assertNotIn(str(self.root),err.getvalue())
                    self.assertNotIn("private diagnostic",err.getvalue())
                if case == "occupied":
                    self.assertEqual(target.read_bytes(), b"existing")
        self.assertEqual(self.source.read_bytes(), b"synthetic-private")
        self.assertFalse(self.output.exists())
        self.assertEqual(list(self.root.glob(".layout-fixer-*")), [])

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
        with subprocess.Popen([("no-such-layout" if value == "us" else value) for value in self.args], stdin=subprocess.PIPE,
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

    def test_redirected_regular_file_alias_rejected_before_read(self):
        command = [sys.executable, "-I", "-B", *self.args[1:]]
        original = b"q\r\n"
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
            self.assertEqual(target.read_bytes(), "й\r\n".encode("utf-8"))
            self.assertEqual(source.read_bytes(), original)

    @unittest.skipIf(os.name == "nt", "POSIX descriptor access-mode fixture")
    def test_read_only_stdout_rejected_before_waiting_for_private_stdin(self):
        self.output.write_bytes(b"untouched")
        read_fd, write_fd = os.pipe()
        try:
            os.write(write_fd, b"synthetic-private")
            with self.output.open("rb") as output:
                proc = subprocess.Popen([sys.executable, "-I", "-B", *self.args[1:]],
                                        stdin=read_fd, stdout=output, stderr=subprocess.PIPE)
                try:
                    self.assertEqual(proc.wait(timeout=5), 2)
                    self.assertNotIn(b"synthetic-private", proc.stderr.read())
                    os.set_blocking(read_fd, False)
                    self.assertEqual(os.read(read_fd, 100), b"synthetic-private")
                    self.assertEqual(self.output.read_bytes(), b"untouched")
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
                        result = subprocess.run([sys.executable, "-I", "-B", *self.args[1:]],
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
                    self.assertEqual(profiles.main(["--source", "us", "--target", "tg"]), 2)
                    self.assertNotIn(directory, err.getvalue())
                    self.assertEqual(output.tell(), 0)
            finally:
                os.close(directory_fd)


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


class PhysicalProfileStreamAdmission(unittest.TestCase):
    def custom_profile(self, root):
        import json
        data = profiles.load_profiles()
        custom = {"version": 1, "keys": data["keys"], "profiles":
                  [{"id": "custom", "states": data["profiles"]["us"]["states"]}]}
        profile = root / "synthetic-profile.json"
        profile.write_text(json.dumps(custom), encoding="utf-8")
        return profile

    @unittest.skipUnless(os.name == "posix", "POSIX descriptor access-mode fixture")
    def test_known_read_only_output_rejects_before_custom_profile_read(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            profile = self.custom_profile(root)
            source, target = root / "source.txt", root / "target.txt"
            source.write_bytes(b"synthetic-document")
            target.write_bytes(b"existing-output")
            original_profile = profile.read_bytes()
            base = ["--source", "custom", "--target", "tg", "--profiles", str(profile)]
            for flags in (["--inspect"], ["--fingerprint"], []):
                with self.subTest(flags=flags):
                    with source.open("rb") as inp, target.open("rb") as out, \
                         patch("sys.stdin", inp), patch("sys.stdout", out), \
                         contextlib.redirect_stderr(io.StringIO()) as err, \
                         patch.object(profiles, "_read_custom_file", wraps=profiles._read_custom_file) as read:
                        self.assertEqual(profiles.main(base + flags), 2)
                        self.assertEqual(read.call_count, 0)
                        self.assertEqual((inp.tell(), out.tell()), (0, 0))
                    self.assertNotIn("synthetic-document", err.getvalue())
                    self.assertNotIn("synthetic-profile", err.getvalue())
            self.assertEqual(profile.read_bytes(), original_profile)
            self.assertEqual(source.read_bytes(), b"synthetic-document")
            self.assertEqual(target.read_bytes(), b"existing-output")

    def test_missing_report_output_rejects_before_profile_read(self):
        with tempfile.TemporaryDirectory() as name:
            profile = self.custom_profile(Path(name))
            base = ["--source", "custom", "--target", "tg", "--profiles", str(profile)]
            for flag in ("--inspect", "--fingerprint"):
                with self.subTest(flag=flag), patch("sys.stdout", None), \
                     contextlib.redirect_stderr(io.StringIO()), \
                     patch.object(profiles, "_read_custom_file", wraps=profiles._read_custom_file) as read:
                    self.assertEqual(profiles.main(base + [flag]), 2)
                    self.assertEqual(read.call_count, 0)

    def test_redirected_recheck_after_profile_read_before_document(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            profile = self.custom_profile(root)
            source, target = root / "source.txt", root / "target.txt"
            source.write_bytes(b"synthetic-document")
            target.write_bytes(b"existing-output")
            base = ["--source", "custom", "--target", "tg", "--profiles", str(profile)]
            read_profile = profiles._read_custom_file
            with source.open("rb") as inp, target.open("r+b") as out, \
                 patch("sys.stdin", inp), patch("sys.stdout", out), \
                 contextlib.redirect_stderr(io.StringIO()):
                # Output was observed writable at early admission, but ceases
                # to be available during actual local mapping preparation.
                def close_after_read(path):
                    parsed = read_profile(path)
                    out.close()
                    return parsed
                with patch.object(profiles, "_read_custom_file", side_effect=close_after_read) as read:
                    self.assertEqual(profiles.main(base), 2)
                    self.assertEqual(read.call_count, 1)
                    self.assertEqual(inp.tell(), 0)
            self.assertEqual(target.read_bytes(), b"existing-output")
            self.assertEqual(source.read_bytes(), b"synthetic-document")

    def test_actual_valid_custom_reports_and_redirected_conversion(self):
        import json
        with tempfile.TemporaryDirectory() as name:
            profile = self.custom_profile(Path(name))
            base = [sys.executable, "-I", "-B", str(SCRIPT), "--source", "custom",
                    "--target", "tg", "--caps", "off", "--profiles", str(profile)]
            converter = profiles.create_profile_converter(profiles.parse_custom_profiles(profile.read_text(encoding="utf-8")))
            digest = converter.fingerprint("custom", "tg", "off")
            for flag, expected in (("--inspect", converter.inspect("custom", "tg", "off")), ("--fingerprint", digest)):
                result = subprocess.run(base + [flag], input=b"unused", capture_output=True, timeout=10)
                self.assertEqual((result.returncode, result.stderr), (0, b""))
                self.assertEqual(json.loads(result.stdout), expected)
                denied = subprocess.run(base + [flag, "--expect-fingerprint", "0"*64],
                                        input=b"unused", capture_output=True, timeout=10)
                self.assertEqual((denied.returncode, denied.stdout), (1, b""))
            data = b"q\r\n"
            result = subprocess.run(base, input=data, capture_output=True, timeout=10)
            self.assertEqual((result.returncode, result.stdout, result.stderr),
                             (0, converter(data.decode(), "custom", "tg", "off")["text"].encode(), b""))

class PhysicalCliAdmission(unittest.TestCase):
    def test_duplicate_options_reject_before_any_profile_document_or_destination_access(self):
        common = ["--source", "us", "--target", "tg"]
        cases = [
            common + ["--source", "us"],
            common + ["--target=ru"],
            common + ["--caps", "off", "--caps=unknown"],
            common + ["--profiles", "private-a.json", "--profiles=private-b.json"],
            common + ["--input-file", "private-a.txt", "--input-file=private-b.txt", "--output-file", "out.txt"],
            common + ["--input-file", "private.txt", "--output-file", "old.txt", "--output-file=new.txt"],
            common + ["--input-file", "private.txt", "--verify-output", "old.txt", "--verify-output=new.txt"],
            common + ["--expect-fingerprint", "a" * 64, "--expect-fingerprint=" + "b" * 64],
            common + ["--inspect", "--inspect"],
            common + ["--fingerprint", "--fingerprint"],
        ]
        for args in cases:
            with self.subTest(args=args):
                with patch.object(profiles, "_read_custom_file", side_effect=AssertionError("configuration read")), \
                     patch.object(profiles, "_default_converter", side_effect=AssertionError("mapping opened")), \
                     patch.object(profiles, "_read_regular_file", side_effect=AssertionError("document read")), \
                     patch.object(profiles.os, "lstat", side_effect=AssertionError("output checked")), \
                     contextlib.redirect_stderr(io.StringIO()) as err, contextlib.redirect_stdout(io.StringIO()) as out:
                    with self.assertRaises(SystemExit) as exc:
                        profiles.main(args)
                    self.assertEqual(exc.exception.code, 2)
                    self.assertEqual(out.getvalue(), "")
                    self.assertNotIn("private-", err.getvalue())
                    self.assertNotIn("new.txt", err.getvalue())

    def test_single_equal_form_and_default_caps_are_unchanged(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source.txt"
            output = Path(directory) / "output.txt"
            source.write_bytes(b"w-\r\n")
            with contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(profiles.main(["--source=us", "--target=tg", "--input-file="+str(source),
                                                "--output-file="+str(output)]), 0)
            self.assertEqual(output.read_bytes(), profiles.create_profile_converter()("w-\r\n", "us", "tg", "unknown")["text"].encode())

    def test_duplicate_cli_rejects_while_stdin_remains_open(self):
        args = [sys.executable, "-I", "-B", str(SCRIPT), "--source=us", "--target=tg",
                "--profiles", "synthetic-private-first.json", "--profiles=synthetic-private-second.json"]
        with subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE) as proc:
            try:
                self.assertEqual(proc.wait(timeout=5), 2)
                self.assertEqual(proc.stdout.read(), b"")
                diagnostic = proc.stderr.read()
                self.assertIn(b"at most once", diagnostic)
                self.assertNotIn(b"synthetic-private", diagnostic)
                self.assertNotIn(b"Traceback", diagnostic)
            finally:
                if proc.poll() is None:
                    proc.kill(); proc.wait()


class PhysicalProfileCatalog(unittest.TestCase):
    def command(self, *flags):
        return [sys.executable, "-I", "-B", str(SCRIPT), "--list-profiles", *flags]

    def test_catalog_builtins_without_consuming_open_stdin(self):
        import json
        with subprocess.Popen(self.command(), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE) as proc:
            try:
                self.assertEqual(proc.wait(timeout=5), 0)
                result = json.loads(proc.stdout.read())
                self.assertEqual(proc.stderr.read(), b"")
            finally:
                if proc.poll() is None:
                    proc.kill(); proc.wait()
        self.assertEqual(result, {
            "schema": "LF-PROFILE-CATALOG-1", "positionCount": 47,
            "capsModes": ["off", "on", "unknown"],
            "profiles": [
                {"id": "us", "origin": "windows-bundled", "klid": "00000409"},
                {"id": "ru", "origin": "windows-bundled", "klid": "00000419"},
                {"id": "tg", "origin": "windows-bundled", "klid": "00000428"},
            ],
        })

    def test_custom_catalog_discovers_fixture_and_sorts_ids_without_rows(self):
        import json
        fixture = Path(__file__).parent / "fixtures" / "tj-xkb-basic-evdev.json"
        actual = subprocess.run(self.command("--profiles", str(fixture)), input=b"not read",
                                capture_output=True, timeout=10)
        self.assertEqual((actual.returncode, actual.stderr), (0, b""))
        self.assertEqual(json.loads(actual.stdout)["profiles"][-1],
                         {"id":"tj-xkb-basic-evdev","origin":"custom","klid":None})
        data = profiles.load_profiles()
        custom = {"version":1,"keys":data["keys"],"profiles":[
            {"id":"z-user-layout","states":data["profiles"]["tg"]["states"]},
            {"id":"a-user-layout","states":data["profiles"]["us"]["states"]},
        ]}
        with tempfile.TemporaryDirectory() as name:
            path = Path(name) / "custom.json"
            path.write_text(json.dumps(custom,ensure_ascii=False),encoding="utf-8")
            result = subprocess.run(self.command("--profiles", str(path)), capture_output=True, timeout=10)
            self.assertEqual((result.returncode,result.stderr),(0,b""))
            report = json.loads(result.stdout)
            self.assertEqual(report["profiles"][-2:],
                             [{"id":"a-user-layout","origin":"custom","klid":None},
                              {"id":"z-user-layout","origin":"custom","klid":None}])
            self.assertNotIn("states", result.stdout.decode())
            self.assertNotIn(str(path), result.stdout.decode())
            self.assertNotIn("sha256", result.stdout.decode())
            path.write_bytes(b"{}")
            bad = subprocess.run(self.command("--profiles", str(path)),capture_output=True,timeout=10)
            self.assertEqual((bad.returncode,bad.stdout),(2,b""))

    def test_catalog_incompatible_options_reject_before_profile_or_document_read(self):
        for flags in (["--source","us"],["--target","tg"],["--caps","off"],["--expect-fingerprint","0"*64],
                      ["--input-file","private-document.txt"],["--output-file","unused-output.txt"],
                      ["--verify-output","private-saved.txt"],["--inspect"],["--fingerprint"],["--list-profiles"]):
            with self.subTest(flags=flags), patch.object(profiles,"_read_custom_file",side_effect=AssertionError("profile read")), \
                 patch.object(profiles,"_default_converter",side_effect=AssertionError("mapping opened")), \
                 patch.object(profiles,"_read_regular_file",side_effect=AssertionError("document read")), \
                 contextlib.redirect_stderr(io.StringIO()) as err, contextlib.redirect_stdout(io.StringIO()) as out:
                with self.assertRaises(SystemExit) as exc:
                    profiles.main(["--list-profiles","--profiles","private-profile.json",*flags])
                self.assertEqual(exc.exception.code,2)
                self.assertEqual(out.getvalue(),"")
                self.assertNotIn("private-",err.getvalue())

    def test_catalog_missing_output_rejects_before_custom_profile_read(self):
        with patch("sys.stdout",None), contextlib.redirect_stderr(io.StringIO()), \
             patch.object(profiles,"_read_custom_file",side_effect=AssertionError("profile read")):
            self.assertEqual(profiles.main(["--list-profiles","--profiles","private-profile.json"]),2)

    def test_catalog_selected_profile_alias_never_writes(self):
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/"custom.json"
            data=profiles.load_profiles()
            custom={"version":1,"keys":data["keys"],"profiles":[{"id":"sample","states":data["profiles"]["us"]["states"]}]}
            import json
            raw=json.dumps(custom).encode()
            path.write_bytes(raw)
            if not path.stat().st_ino:
                self.skipTest("filesystem file identity unavailable")
            for stream in ("stdout","stderr"):
                with self.subTest(stream=stream), path.open("ab") as aliased:
                    observed=os.fstat(aliased.fileno()); selected=path.stat()
                    if not observed.st_ino or (observed.st_dev,observed.st_ino)!=(selected.st_dev,selected.st_ino):
                        self.skipTest("Path/descriptor identity unavailable")
                    kwargs={"stdout":subprocess.PIPE,"stderr":subprocess.PIPE}
                    kwargs[stream]=aliased
                    result=subprocess.run(self.command("--profiles",str(path)),timeout=10,**kwargs)
                    self.assertEqual(result.returncode,2)
                    self.assertEqual(getattr(result, "stderr" if stream=="stdout" else "stdout"), b"")
                self.assertEqual(path.read_bytes(),raw)


    @unittest.skipUnless(os.name == "posix", "POSIX descriptor access-mode fixture")
    def test_catalog_known_read_only_output_rejects_before_profile_read(self):
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/"existing-output.txt"
            path.write_bytes(b"untouched")
            with path.open("rb") as out, patch("sys.stdout",out), \
                 contextlib.redirect_stderr(io.StringIO()), \
                 patch.object(profiles,"_read_custom_file",side_effect=AssertionError("profile read")):
                self.assertEqual(profiles.main(["--list-profiles","--profiles","private-profile.json"]),2)
                self.assertEqual(out.tell(),0)
            self.assertEqual(path.read_bytes(),b"untouched")
