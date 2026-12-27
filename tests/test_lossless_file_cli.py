import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import contextlib,io
import layout_file
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor

from layout_file import convert_bytes, publish_new_file, PLAIN_LIMIT, CODED_LIMIT, CleanupFailure, PublicationUncertain
from layout_fixer import encode_lossless_tajik

SCRIPT = Path(__file__).resolve().parents[1] / "layout_file.py"


class FileCliTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.src = self.root / "source.txt"
        self.out = self.root / "encoded.txt"

    def run_cli(self, mode, source=None, output=None):
        return subprocess.run([sys.executable, str(SCRIPT), mode,
                               str(source or self.src), str(output or self.out)],
                              capture_output=True, timeout=15)

    def assert_no_temp(self):
        self.assertEqual(list(self.root.glob(".layout-fixer-*")), [])

    def test_exact_roundtrip_bom_mixed_newlines_nul(self):
        data = "\ufeffЁп\r\nғӣқӯҳҷ\r🎉~!\n\x00e\u0301".encode()
        self.src.write_bytes(data)
        self.assertEqual(self.run_cli("encode").returncode, 0)
        self.assertEqual(self.out.read_bytes(), encode_lossless_tajik(data.decode()).encode())
        restored = self.root / "restored.txt"
        self.assertEqual(self.run_cli("decode", self.out, restored).returncode, 0)
        self.assertEqual(restored.read_bytes(), data)
        self.assert_no_temp()

    def test_empty_roundtrip(self):
        self.src.write_bytes(b"")
        self.assertEqual(self.run_cli("encode").returncode, 0)
        self.assertEqual(self.out.read_bytes(), b"LF-TJ1:")
        restored = self.root / "empty"
        self.assertEqual(self.run_cli("decode", self.out, restored).returncode, 0)
        self.assertEqual(restored.read_bytes(), b"")

    def test_invalid_encoding_and_format_never_create_output(self):
        for mode, data in [("encode", b"\xff"), ("decode", b"LF-TJ1:\xed\xa0\x80"),
                           ("decode", b"wrong"), ("decode", b"LF-TJ1:~!")]:
            self.src.write_bytes(data)
            with self.subTest(mode=mode, data=data):
                result = self.run_cli(mode)
                self.assertEqual(result.returncode, 1)
                self.assertFalse(self.out.exists())
                self.assert_no_temp()

    def test_existing_output_and_same_file_unchanged(self):
        self.src.write_bytes(b"original")
        self.out.write_bytes(b"existing")
        for dest in [self.out, self.src]:
            result = self.run_cli("encode", output=dest)
            self.assertEqual(result.returncode, 1)
        self.assertEqual(self.src.read_bytes(), b"original")
        self.assertEqual(self.out.read_bytes(), b"existing")
        self.assert_no_temp()

    @unittest.skipUnless(hasattr(os, "symlink"), "symlink unavailable")
    def test_dangling_symlink_never_followed_for_output(self):
        self.src.write_bytes(b"original")
        target = self.root / "absent"
        try:
            self.out.symlink_to(target)
        except OSError as exc:
            # Windows may require Developer Mode or the symlink privilege.
            # Do not mask an unsupported filesystem or unrelated errors.
            if os.name == "nt" and getattr(exc, "winerror", None) == 1314:
                self.skipTest("Windows symlink privilege unavailable (1314)")
            raise
        with patch("layout_file.read_regular_file") as read, contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(layout_file.main(["encode", str(self.src), str(self.out)]), 1)
            read.assert_not_called()
        self.assertEqual(self.run_cli("encode").returncode, 1)
        self.assertTrue(self.out.is_symlink())
        self.assertFalse(target.exists())
        self.assert_no_temp()

    def test_byte_limits_and_maximum_expansion(self):
        self.src.write_bytes(b"~" * PLAIN_LIMIT)
        self.assertEqual(self.run_cli("encode").returncode, 0)
        self.assertEqual(self.out.stat().st_size, CODED_LIMIT)
        restored = self.root / "restored"
        self.assertEqual(self.run_cli("decode", self.out, restored).returncode, 0)
        self.assertEqual(restored.read_bytes(), self.src.read_bytes())
        oversized = self.root / "oversized"
        self.src.write_bytes(b"a" * (PLAIN_LIMIT + 1))
        self.assertEqual(self.run_cli("encode", output=oversized).returncode, 1)
        self.out.write_bytes(b"LF-TJ1:" + b"a" * (PLAIN_LIMIT + 1))
        self.assertEqual(self.run_cli("decode", self.out, oversized).returncode, 1)
        self.out.write_bytes(b"LF-TJ1:" + b"~" * CODED_LIMIT)
        self.assertEqual(self.run_cli("decode", self.out, oversized).returncode, 1)
        self.assertFalse(oversized.exists())
        self.assert_no_temp()

    def test_impossible_output_is_rejected_before_source_read(self):
        self.out.write_bytes(b"existing")
        directory = self.root / "directory"
        directory.mkdir()
        for target in (self.out, self.src, directory, self.root / "absent-parent" / "output",
                       self.out / "not-a-directory"):
            self.src.write_bytes(b"private source")
            with self.subTest(target=target.name), patch("layout_file.read_regular_file") as read, patch("layout_file.publish_new_file") as publish:
                error = io.StringIO()
                with contextlib.redirect_stderr(error):
                    self.assertEqual(layout_file.main(["encode", str(self.src), str(target)]), 1)
                read.assert_not_called()
                publish.assert_not_called()
                self.assertNotIn(str(self.root), error.getvalue())
        self.assertEqual(self.out.read_bytes(), b"existing")
        self.assertEqual(self.src.read_bytes(), b"private source")
        self.assert_no_temp()

    def test_destination_lstat_failure_does_not_admit_source(self):
        with patch("layout_file.os.lstat", side_effect=PermissionError("private destination")), patch("layout_file.read_regular_file") as read:
            error = io.StringIO()
            with contextlib.redirect_stderr(error):
                self.assertEqual(layout_file.main(["encode", str(self.src), str(self.out)]), 1)
            read.assert_not_called()
            self.assertNotIn("private destination", error.getvalue())
        self.assert_no_temp()

    def test_preflight_does_not_replace_exclusive_publication(self):
        self.src.write_bytes(b"private source")
        original = layout_file.read_regular_file
        def destination_appears(path, limit):
            data = original(path, limit)
            self.out.write_bytes(b"new occupant")
            return data
        with patch("layout_file.read_regular_file", side_effect=destination_appears):
            with contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(layout_file.main(["encode", str(self.src), str(self.out)]), 1)
        self.assertEqual(self.out.read_bytes(), b"new occupant")
        self.assert_no_temp()

    def test_atomic_publish_race_only_one_winner(self):
        payloads = [b"A" * 50000, b"B" * 50000]
        def attempt(data):
            try:
                publish_new_file(self.out, data)
                return True
            except FileExistsError:
                return False
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(attempt, payloads))
        self.assertEqual(sum(results), 1)
        self.assertEqual(self.out.read_bytes(), payloads[results.index(True)])
        self.assert_no_temp()

    def test_publication_failure_cleans_temporary(self):
        with patch("layout_file.os.link", side_effect=OSError("synthetic failure")):
            with self.assertRaises(OSError):
                publish_new_file(self.out, b"private")
        self.assertFalse(self.out.exists())
        self.assert_no_temp()

    def test_cleanup_failure_after_publish_is_reported_distinctly(self):
        try:
            with patch("layout_file.os.unlink", side_effect=OSError("synthetic failure")):
                with self.assertRaises(CleanupFailure) as problem:
                    publish_new_file(self.out, b"committed")
            self.assertTrue(problem.exception.published)
            self.assertEqual(self.out.read_bytes(), b"committed")
            self.assertEqual(len(list(self.root.glob(".layout-fixer-*"))), 1)
        finally:
            for sibling in self.root.glob(".layout-fixer-*"):
                sibling.unlink()

    @unittest.skipUnless(hasattr(os, "mkfifo"), "FIFO unavailable")
    def test_fifo_rejected_without_waiting_for_writer(self):
        os.mkfifo(self.src)
        result = self.run_cli("encode")
        self.assertEqual(result.returncode, 1)
        self.assertFalse(self.out.exists())
        self.assert_no_temp()

    def test_unicode_paths_and_binary_eof(self):
        folder = self.root / "Ҳуҷҷат с пробелами 🎉"
        folder.mkdir()
        source = folder / "матни аслӣ.txt"
        coded = folder / "рамз.txt"
        restored = folder / "барқарор.txt"
        data = b"\xef\xbb\xbf\x1a\r\n\x00" + "ҒӮ Ёп 🎉".encode("utf-8")
        source.write_bytes(data)
        self.assertEqual(self.run_cli("encode", source, coded).returncode, 0)
        self.assertEqual(self.run_cli("decode", coded, restored).returncode, 0)
        self.assertEqual(restored.read_bytes(), data)
        self.assertEqual(source.read_bytes(), data)
        self.assertEqual(list(folder.glob(".layout-fixer-*")), [])

    def test_existing_hardlink_directory_and_missing_parent(self):
        self.src.write_bytes(b"original")
        alias = self.root / "alias"
        os.link(self.src, alias)
        directory = self.root / "directory"
        directory.mkdir()
        marker = directory / "marker"
        marker.write_bytes(b"untouched")
        missing = self.root / "missing-parent" / "output"
        for target in (alias, directory, missing):
            with self.subTest(target=target):
                self.assertEqual(self.run_cli("encode", output=target).returncode, 1)
                self.assertEqual(self.src.read_bytes(), b"original")
        self.assertTrue(os.path.samefile(self.src, alias))
        self.assertEqual(marker.read_bytes(), b"untouched")
        self.assertFalse(missing.parent.exists())
        self.assert_no_temp()

    def test_two_cli_processes_only_one_complete_result(self):
        inputs = [self.root / "first.txt", self.root / "second.txt"]
        payloads = ["ҒӮ" * 100000, "Ёп" * 100000]
        for source, data in zip(inputs, payloads):
            source.write_bytes(data.encode("utf-8"))
        for round_number in range(4):
            destination = self.root / f"race-{round_number}.txt"
            jobs = []
            try:
                for source in inputs:
                    jobs.append(subprocess.Popen(
                        [sys.executable, str(SCRIPT), "encode", str(source), str(destination)],
                        stdout=subprocess.PIPE, stderr=subprocess.PIPE
                    ))
                for job in jobs:
                    job.communicate(timeout=30)
                results = [job.returncode for job in jobs]
                self.assertEqual(sorted(results), [0, 1])
                expected = encode_lossless_tajik(payloads[results.index(0)]).encode("utf-8")
                self.assertEqual(destination.read_bytes(), expected)
            finally:
                for job in jobs:
                    if job.poll() is None:
                        job.kill()
                        job.communicate()
        self.assert_no_temp()

    def test_parameter_validation_and_utf8_expansion(self):
        with self.assertRaises(ValueError):
            convert_bytes("auto", b"")
        self.assertEqual(convert_bytes("decode", b"LF-TJ1:" + b"~!a"), b"a")
        with self.assertRaises(ValueError):
            convert_bytes("decode", b"LF-TJ1:" + b"g" * (PLAIN_LIMIT // 2 + 1))


    def test_unknown_initial_temp_identity_is_uncertain(self):
        with patch("layout_file.os.fstat", side_effect=OSError("synthetic metadata failure")):
            with self.assertRaises(PublicationUncertain):
                publish_new_file(self.out, b"complete")
        self.assertFalse(self.out.exists())
        self.assertEqual(len(list(self.root.glob(".layout-fixer-*"))), 1)

    def test_short_write_cannot_publish_incomplete_file(self):
        real_open = os.fdopen
        class ShortWriter:
            def __init__(self, stream): self.stream = stream
            def __enter__(self): return self
            def __exit__(self, *exc): self.stream.close()
            def write(self, data): return self.stream.write(data[:-1])
            def flush(self): self.stream.flush()
            def fileno(self): return self.stream.fileno()
        def open_wrapper(fd, mode, *args, **kwargs):
            stream = real_open(fd, mode, *args, **kwargs)
            return ShortWriter(stream) if mode == "wb" else stream
        with patch("layout_file.os.fdopen", side_effect=open_wrapper):
            with self.assertRaises(OSError):
                publish_new_file(self.out, b"complete")
        self.assertFalse(self.out.exists())
        self.assert_no_temp()

    def test_same_length_changed_bytes_detected_before_link(self):
        sync = os.fsync
        def corrupt(fd):
            sync(fd)
            os.lseek(fd, 0, os.SEEK_SET)
            os.write(fd, b"X")
            sync(fd)
        with patch("layout_file.os.fsync", side_effect=corrupt):
            with self.assertRaises(OSError):
                publish_new_file(self.out, b"complete")
        self.assertFalse(self.out.exists())
        self.assert_no_temp()

    def test_post_link_replacement_never_deletes_unrelated_entry(self):
        link = os.link
        def replace(src, target):
            link(src, target)
            Path(target).unlink()
            Path(target).write_bytes(b"not ours")
        with patch("layout_file.os.link", side_effect=replace):
            with self.assertRaises(PublicationUncertain):
                publish_new_file(self.out, b"complete")
        self.assertEqual(self.out.read_bytes(), b"not ours")
        self.assertEqual(len(list(self.root.glob(".layout-fixer-*"))), 1)


    def test_observed_changed_input_identity_never_publishes(self):
        self.src.write_bytes(b"original")
        alternate=self.root/"replacement.txt";alternate.write_bytes(b"original")
        real_stat=os.stat
        def changed(path,*args,**kwargs):
            if Path(path)==self.src:
                return real_stat(alternate,*args,**kwargs)
            return real_stat(path,*args,**kwargs)
        with patch.object(layout_file.os,"stat",side_effect=changed),contextlib.redirect_stderr(io.StringIO()) as err:
            self.assertEqual(layout_file.main(["encode",str(self.src),str(self.out)]),1)
        self.assertFalse(self.out.exists());self.assert_no_temp()
        self.assertNotIn(str(self.root),err.getvalue())


    def test_named_readers_reject_nonregular_or_oversized_path_before_open(self):
        import layout_profiles
        import stat
        from types import SimpleNamespace
        for module, reader in ((layout_file, layout_file.read_regular_file),
                               (layout_profiles, layout_profiles._read_verified_file)):
            for mode, size in ((stat.S_IFIFO, 0), (stat.S_IFCHR, 0),
                               (stat.S_IFDIR, 0), (stat.S_IFREG, PLAIN_LIMIT + 1)):
                with self.subTest(module=module.__name__, mode=mode, size=size):
                    fake=SimpleNamespace(st_mode=mode, st_size=size, st_ino=1,
                                         st_dev=1, st_mtime_ns=0, st_ctime_ns=0)
                    with patch.object(module.os, "stat", return_value=fake), \
                         patch.object(module.os, "open", side_effect=AssertionError("rejected path opened")) as opened:
                        with self.assertRaises(ValueError):
                            reader(self.src, PLAIN_LIMIT)
                        opened.assert_not_called()

    def test_named_readers_reject_observed_preflight_handle_swap_before_read(self):
        import layout_profiles
        self.src.write_bytes(b"original")
        alternate=self.root/"alternate.txt"
        alternate.write_bytes(b"original")
        real_open=os.open
        for module, reader in ((layout_file, layout_file.read_regular_file),
                               (layout_profiles, layout_profiles._read_verified_file)):
            with self.subTest(module=module.__name__):
                def switched(path, flags, *args):
                    return real_open(alternate if Path(path)==self.src else path, flags, *args)
                with patch.object(module.os,"open",side_effect=switched), \
                     patch.object(module.os,"fdopen",side_effect=AssertionError("swapped handle read")) as read:
                    with self.assertRaises(ValueError):
                        reader(self.src, PLAIN_LIMIT)
                    read.assert_not_called()
        self.assertEqual(self.src.read_bytes(), b"original")
        self.assertEqual(alternate.read_bytes(), b"original")

    def test_named_readers_accept_identifiable_stable_symlink_input(self):
        import layout_profiles
        self.src.write_bytes(b"stable\r\n")
        selected=self.root/"input-alias.txt"
        try:
            selected.symlink_to(self.src)
        except (NotImplementedError, AttributeError):
            self.skipTest("symlink unavailable")
        except OSError as exc:
            if os.name=="nt" and getattr(exc,"winerror",None)==1314:
                self.skipTest("Windows symlink privilege unavailable (1314)")
            raise
        self.assertEqual(layout_file.read_regular_file(selected,PLAIN_LIMIT),b"stable\r\n")
        self.assertEqual(layout_profiles._read_verified_file(selected,PLAIN_LIMIT)[0],b"stable\r\n")

    def test_native_metadata_updated_file_roundtrip(self):
        payload="ҒӮ\r\n".encode("utf-8")
        self.src.write_bytes(payload)
        # Set a distinct modification time, exercise native path/handle
        # observation after an actual metadata update on this filesystem.
        stamp=self.src.stat().st_mtime_ns-10_000_000_000
        os.utime(self.src, ns=(stamp,stamp))
        self.assertEqual(self.run_cli("encode").returncode,0)
        restored=self.root/"restored-metadata.txt"
        self.assertEqual(self.run_cli("decode",self.out,restored).returncode,0)
        self.assertEqual(restored.read_bytes(),payload)
        self.assert_no_temp()

    def test_windows_path_ctime_can_be_birthtime_not_descriptor_change_time(self):
        from types import SimpleNamespace
        payload=b"stable\r\n"
        self.src.write_bytes(payload)
        real_fstat=os.fstat
        def windows_descriptor(fd):
            info=real_fstat(fd)
            return SimpleNamespace(st_dev=info.st_dev,st_ino=info.st_ino,
                st_mode=info.st_mode,st_size=info.st_size,st_nlink=info.st_nlink,
                st_mtime_ns=info.st_mtime_ns,st_ctime_ns=info.st_ctime_ns+100000)
        # CPython Windows path metadata may expose creation time while the
        # descriptor exposes change time. Never weaken same-handle drift checks.
        with patch.object(layout_file,"_WINDOWS",True,create=True),patch.object(layout_file.os,"fstat",side_effect=windows_descriptor):
            self.assertEqual(layout_file.read_regular_file(self.src,PLAIN_LIMIT),payload)

    def test_windows_reopened_descriptor_change_is_not_ignored(self):
        from types import SimpleNamespace
        self.src.write_bytes(b"stable")
        real_fstat=os.fstat;calls=0
        def changed(fd):
            nonlocal calls
            info=real_fstat(fd);calls+=1
            return SimpleNamespace(st_dev=info.st_dev,st_ino=info.st_ino,
                st_mode=info.st_mode,st_size=info.st_size,st_nlink=info.st_nlink,
                st_mtime_ns=info.st_mtime_ns,st_ctime_ns=info.st_ctime_ns+(100000 if calls>=3 else 0))
        with patch.object(layout_file,"_WINDOWS",True,create=True),patch.object(layout_file.os,"fstat",side_effect=changed):
            with self.assertRaises(ValueError):
                layout_file.read_regular_file(self.src,PLAIN_LIMIT)


if __name__ == "__main__":
    unittest.main()
