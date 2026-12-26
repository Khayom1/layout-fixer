import copy
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import layout_profiles as profiles

SCRIPT=Path(__file__).resolve().parents[1]/"layout_profiles.py"
ARGS=[sys.executable,str(SCRIPT),"--source","us","--target","tg","--caps","off"]
class Fingerprint(unittest.TestCase):
    def test_independent_canonical_hash_and_pair_settings(self):
        data=profiles.load_profiles()
        states=["base","shift","caps","capsShift"]
        rows=lambda ident:[[ord(c) for c in data["profiles"][ident]["states"][state]] for state in states]
        material=["LF-PROFILE-1","us","tg","off",data["keys"],states,rows("us"),rows("tg")]
        expected=hashlib.sha256(json.dumps(material,separators=(",",":")).encode("ascii")).hexdigest()
        convert=profiles.create_profile_converter()
        self.assertEqual(convert.fingerprint("us","tg","off")["sha256"],expected)
        self.assertNotEqual(convert.fingerprint("tg","us","off")["sha256"],expected)
        self.assertNotEqual(convert.fingerprint("us","tg","on")["sha256"],expected)
    def test_immutable_selected_rows_and_unrelated_profiles(self):
        data=profiles.load_profiles()
        rows=copy.deepcopy(data["profiles"]["us"]["states"])
        rows["base"]="😀"+rows["base"][1:]
        custom={"version":1,"keys":data["keys"],"profiles":[{"id":"custom","states":rows},{"id":"other","states":copy.deepcopy(rows)}]}
        a=profiles.create_profile_converter(custom)
        digest=a.fingerprint("custom","tg","off")
        custom["profiles"][1]["states"]["caps"]="★"+rows["caps"][1:]
        self.assertEqual(profiles.create_profile_converter(custom).fingerprint("custom","tg","off"),digest)
        rows["caps"]="★"+rows["caps"][1:]
        self.assertEqual(a.fingerprint("custom","tg","off"),digest)
        self.assertNotEqual(profiles.create_profile_converter(custom).fingerprint("custom","tg","off"),digest)
    def test_report_and_mismatch_without_reading_idle_stdin(self):
        for args,code in [(["--fingerprint"],0),(["--expect-fingerprint","0"*64],1)]:
            p=subprocess.Popen(ARGS+args,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
            try:
                self.assertEqual(p.wait(timeout=10),code)
                out=p.stdout.read();err=p.stderr.read()
                if code==0:
                    self.assertEqual(json.loads(out)["schema"],"LF-PROFILE-1")
                    self.assertEqual(err,b"")
                else:
                    self.assertEqual(out,b"");self.assertIn(b"does not match",err)
            finally:
                if p.poll() is None:p.kill();p.wait()
                p.stdin.close();p.stdout.close();p.stderr.close()
    def test_mismatch_precedes_output_or_document_lookup(self):
        args=["--source","us","--target","tg","--caps","off","--expect-fingerprint","0"*64,"--input-file","private-source.txt","--output-file","private-dest.txt"]
        with patch.object(profiles.os.path,"lexists",side_effect=AssertionError("Destination accessed")),patch.object(profiles,"_read_regular_file",side_effect=AssertionError("Document read")):
            self.assertEqual(profiles.main(args),1)
    def test_matching_guard_conversion_and_verification(self):
        digest=profiles.create_profile_converter().fingerprint("us","tg","off")["sha256"]
        with tempfile.TemporaryDirectory() as directory:
            p=Path(directory);source=p/"source";out=p/"out";source.write_bytes(b"wso-=m\r\n")
            common=ARGS+["--expect-fingerprint",digest,"--input-file",str(source)]
            r=subprocess.run(common+["--output-file",str(out)],capture_output=True,timeout=10)
            self.assertEqual(r.returncode,0);self.assertEqual(out.read_bytes(),"қҷҳғӯӣ\r\n".encode())
            r=subprocess.run(common+["--verify-output",str(out)],capture_output=True,timeout=10)
            self.assertEqual((r.returncode,r.stdout),(0,b""))
            r=subprocess.run(ARGS+["--expect-fingerprint","0"*64,"--input-file",str(source),"--verify-output",str(out)],capture_output=True,timeout=10)
            self.assertEqual((r.returncode,r.stdout),(1,b""))
            self.assertNotIn(str(p).encode(),r.stderr)
    def test_invalid_digest_and_metadata_file_arguments(self):
        for opts in [["--expect-fingerprint","A"*64],["--expect-fingerprint","a"*63],["--fingerprint","--input-file","private.txt"]]:
            r=subprocess.run(ARGS+opts,capture_output=True,timeout=10)
            self.assertEqual((r.returncode,r.stdout),(2,b""))
    def test_fingerprint_broken_reader_does_not_retry_buffer(self):
        read,write=os.pipe()
        os.close(read)
        try:
            r=subprocess.Popen(ARGS+["--fingerprint"],stdout=write,stderr=subprocess.PIPE)
        finally:
            os.close(write)
        try:
            self.assertEqual(r.wait(timeout=10),2)
            self.assertNotIn(b"Traceback",r.stderr.read())
        finally:r.stderr.close()
