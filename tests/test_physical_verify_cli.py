import contextlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import layout_profiles as profiles

SCRIPT = Path(__file__).resolve().parents[1] / "layout_profiles.py"

class VerifyOutput(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.source = self.root / "source.txt"
        self.saved = self.root / "saved.txt"
        self.args = [sys.executable, str(SCRIPT), "--source", "us", "--target", "tg", "--caps", "off"]
    def verify(self, *extra):
        return subprocess.run(self.args + ["--input-file", str(self.source), "--verify-output", str(self.saved), *extra],
                              capture_output=True, timeout=15)
    def write_pair(self, text):
        self.source.write_bytes(text.encode("utf-8"))
        expected = profiles.create_profile_converter()(text,"us","tg","off")["text"].encode("utf-8")
        self.saved.write_bytes(expected)
        return expected
    def test_exact_byte_match_and_no_output_changes(self):
        text = "\ufeffwso-=m\r\n\r😀\x00\n\t"
        expected = self.write_pair(text)
        result = self.verify()
        self.assertEqual((result.returncode,result.stdout),(0,b""))
        self.assertIn(b"matches",result.stderr)
        self.assertEqual(self.source.read_bytes(),text.encode("utf-8"))
        self.assertEqual(self.saved.read_bytes(),expected)
        self.assertEqual(set(self.root.iterdir()),{self.source,self.saved})
    def test_mismatch_is_distinct_and_private(self):
        self.write_pair("synthetic-private w\r\n")
        self.saved.write_bytes(b"other-private")
        result = self.verify()
        self.assertEqual((result.returncode,result.stdout),(1,b""))
        self.assertNotIn(b"private",result.stderr)
        self.assertNotIn(str(self.root).encode(),result.stderr)
        self.assertEqual(self.saved.read_bytes(),b"other-private")
    def test_empty_and_ambiguous(self):
        self.write_pair("")
        self.assertEqual(self.verify().returncode,0)
        self.source.write_bytes(b"-")
        self.saved.write_bytes(b"-")
        result = self.verify("--caps","unknown")
        self.assertEqual(result.returncode,0)
        self.assertIn(b"ambiguous",result.stderr)
    def test_incompatible_or_missing_arguments(self):
        self.write_pair("w")
        result = self.verify("--output-file",str(self.root/"new.txt"))
        self.assertEqual(result.returncode,2)
        self.assertFalse((self.root/"new.txt").exists())
        result = subprocess.run(self.args+["--verify-output",str(self.saved)],capture_output=True,timeout=5)
        self.assertEqual(result.returncode,2)
    def test_invalid_source_or_candidate_or_bounds(self):
        for a,b in [(b"private\xff",b"x"),(b"w",b"private\xff"),
                    (b"x"*(profiles.PLAIN_LIMIT+1),b"x"),(b"w",b"x"*(profiles.PLAIN_LIMIT*4+1))]:
            self.source.write_bytes(a);self.saved.write_bytes(b)
            result=self.verify()
            self.assertEqual((result.returncode,result.stdout),(2,b""))
            self.assertNotIn(b"private",result.stderr)
    @unittest.skipUnless(hasattr(os,"mkfifo"),"FIFO unavailable")
    def test_candidate_fifo_never_waits_and_bad_source_rejected(self):
        self.source.write_bytes(b"w")
        os.mkfifo(self.saved)
        self.assertEqual(self.verify().returncode,2)
        self.source.write_bytes(b"private\xff")
        self.assertEqual(self.verify().returncode,2)
    def test_pair_and_source_preflight_before_candidate_read(self):
        called=[]
        real=profiles._read_verified_file
        def spy(path,limit):
            called.append(path)
            return real(path,limit)
        self.source.write_bytes(b"\xff")
        self.saved.write_bytes(b"w")
        with patch.object(profiles,"_read_verified_file",side_effect=spy),contextlib.redirect_stderr(io.StringIO()):
            args=["--source","bad","--target","tg","--input-file",str(self.source),"--verify-output",str(self.saved)]
            with self.assertRaises(SystemExit) as exc:profiles.main(args)
            self.assertEqual(exc.exception.code,2)
            self.assertEqual(called,[])
            args[1]="us"
            self.assertEqual(profiles.main(args),2)
            self.assertEqual(called,[self.source])
    def test_source_replaced_after_read_is_rejected(self):
        self.write_pair("w")
        real=profiles._read_verified_file
        def replacement(path,limit):
            result=real(path,limit)
            if path==self.saved:
                replacement=self.root/"replacement.txt"
                replacement.write_bytes(b"w")
                os.replace(replacement,self.source)
            return result
        with patch.object(profiles,"_read_verified_file",side_effect=replacement),contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(profiles.main(["--source","us","--target","tg","--caps","off","--input-file",str(self.source),"--verify-output",str(self.saved)]),2)
    def test_exact_maximum_custom_expansion(self):
        bundled = profiles.load_profiles()
        custom={"version":1,"keys":bundled["keys"],"profiles":[{"id":"custom","states":{state:"😀"*47 for state in profiles._STATES["unknown"]}}]}
        path=self.root/"custom.json";path.write_text(json.dumps(custom,ensure_ascii=False),encoding="utf-8")
        self.source.write_bytes(b"w"*profiles.PLAIN_LIMIT)
        self.saved.write_bytes("😀".encode("utf-8")*profiles.PLAIN_LIMIT)
        result=self.verify("--profiles",str(path),"--target","custom")
        self.assertEqual((result.returncode,result.stdout),(0,b""))
    def test_isolated_mode_without_stdout_or_stdin(self):
        self.write_pair("w")
        args=[sys.executable,"-I","-B",*self.args[1:],"--input-file",str(self.source),"--verify-output",str(self.saved)]
        result=subprocess.run(args,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,timeout=5)
        self.assertEqual(result.returncode,0)
    def test_missing_stderr_does_not_fall_back_to_stdout(self):
        with patch.object(sys,"stderr",None), contextlib.redirect_stdout(io.StringIO()) as stdout:
            self.assertEqual(profiles._verify_report(0,"synthetic"),2)
            self.assertEqual(stdout.getvalue(),"")


    def test_broken_stderr_returns_two_without_shutdown_retry(self):
        self.write_pair("w")
        read_fd,write_fd=os.pipe()
        os.close(read_fd)
        try:
            result=subprocess.run(self.args+["--input-file",str(self.source),"--verify-output",str(self.saved)],
                                  stdout=subprocess.PIPE,stderr=write_fd,timeout=5)
            self.assertEqual((result.returncode,result.stdout),(2,b""))
        finally:
            os.close(write_fd)


    def test_windows_path_birthtime_vs_handle_change_time_match(self):
        from types import SimpleNamespace
        self.write_pair("w\r\n")
        real_fstat=os.fstat
        def windows_descriptor(fd):
            i=real_fstat(fd)
            return SimpleNamespace(st_dev=i.st_dev,st_ino=i.st_ino,st_mode=i.st_mode,
                st_size=i.st_size,st_mtime_ns=i.st_mtime_ns,st_ctime_ns=i.st_ctime_ns+100000)
        with patch.object(profiles,"_WINDOWS",True,create=True),patch.object(profiles.os,"fstat",side_effect=windows_descriptor),contextlib.redirect_stderr(io.StringIO()) as err:
            args=["--source","us","--target","tg","--caps","off","--input-file",str(self.source),"--verify-output",str(self.saved)]
            self.assertEqual(profiles.main(args),0)
        self.assertIn("matches",err.getvalue())

    def test_windows_recheck_source_change_after_candidate_read(self):
        from types import SimpleNamespace
        self.write_pair("w")
        real_fstat=os.fstat
        source_ino=self.source.stat().st_ino
        real_read=profiles._read_verified_file
        changed=False
        def read_pair(path,limit):
            nonlocal changed
            result=real_read(path,limit)
            if path==self.saved:changed=True
            return result
        def windows_descriptor(fd):
            i=real_fstat(fd)
            return SimpleNamespace(st_dev=i.st_dev,st_ino=i.st_ino,st_mode=i.st_mode,st_size=i.st_size,
                st_mtime_ns=i.st_mtime_ns,st_ctime_ns=i.st_ctime_ns+(100000 if changed and i.st_ino==source_ino else 0))
        with patch.object(profiles,"_WINDOWS",True,create=True),patch.object(profiles.os,"fstat",side_effect=windows_descriptor),patch.object(profiles,"_read_verified_file",side_effect=read_pair),contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(profiles.main(["--source","us","--target","tg","--caps","off","--input-file",str(self.source),"--verify-output",str(self.saved)]),2)
