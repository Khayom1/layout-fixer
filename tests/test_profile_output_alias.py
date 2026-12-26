"""Non-truncating stdout redirection cannot overwrite selected profile JSON."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
import layout_profiles as profiles

ROOT=Path(__file__).resolve().parents[1]

class ProfileOutputAliasTests(unittest.TestCase):
    def test_profile_output_alias_before_read_or_write(self):
        data=profiles.load_profiles()
        raw=json.dumps({"version":1,"keys":data["keys"],"profiles":[{"id":"custom","states":data["profiles"]["us"]["states"]}]}).encode()
        with tempfile.TemporaryDirectory() as temp:
            profile=Path(temp)/"profile.json"
            for opts in (["--fingerprint"],["--inspect"],["--caps","off"]):
                with self.subTest(opts=opts):
                    profile.write_bytes(raw)
                    with profile.open("r+b",buffering=0) as out:
                        before=os.fstat(out.fileno()); selected=os.stat(profile)
                        if not before.st_ino or (before.st_dev,before.st_ino)!=(selected.st_dev,selected.st_ino):
                            self.skipTest("Path/descriptor identity unavailable")
                        result=subprocess.run([sys.executable,"-I","-B",str(ROOT/"layout_profiles.py"),"--source","custom","--target","tg","--profiles",str(profile),*opts],input=b"q\r\n",stdout=out,stderr=subprocess.PIPE,timeout=10)
                        self.assertEqual(result.returncode,2)
                        self.assertEqual(out.tell(),0)
                    self.assertEqual(profile.read_bytes(),raw)
            result=subprocess.run([sys.executable,"-I","-B",str(ROOT/"layout_profiles.py"),"--source","custom","--target","tg","--profiles",str(profile),"--fingerprint"],input=b"",capture_output=True,timeout=10)
            self.assertEqual(result.returncode,0)
            self.assertIn("sha256",json.loads(result.stdout))
            self.assertEqual(profile.read_bytes(),raw)
