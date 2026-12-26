import copy
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import layout_profiles as profiles

SCRIPT=Path(__file__).resolve().parents[1]/"layout_profiles.py"
ARGS=[sys.executable,str(SCRIPT),"--source","us","--target","tg"]
class PairInspection(unittest.TestCase):
    def test_builtin_hazards_and_known_caps(self):
        c=profiles.create_profile_converter()
        unknown=c.inspect("us","tg","unknown")
        self.assertEqual((unknown["sourceGlyphs"],len(unknown["ambiguous"]),len(unknown["reverseMismatch"]),len(unknown["changedReverseMismatch"]),len(unknown["reverseOnlyRisk"])),(94,20,5,0,53))
        for caps in ("on","off"):
            r=c.inspect("us","tg",caps)
            self.assertEqual((len(r["ambiguous"]),len(r["reverseMismatch"]),len(r["reverseOnlyRisk"])),(0,0,71))
    def test_48_pairs_match_direct_table_oracle_and_actual_conversion(self):
        data=profiles.load_profiles()
        states=copy.deepcopy(data["profiles"]["us"]["states"])
        states["base"]="😀😀"+states["base"][2:]
        custom={"version":1,"keys":data["keys"],"profiles":[{"id":"custom","states":states}]}
        entries={key:entry["states"] for key,entry in data["profiles"].items()};entries["custom"]=states
        c=profiles.create_profile_converter(custom)
        for source in entries:
            for target in entries:
                for caps,modes in {"off":("base","shift"),"on":("caps","capsShift"),"unknown":("base","shift","caps","capsShift")}.items():
                    forward={};reverse={}
                    for mode in modes:
                        for a,b in zip(entries[source][mode],entries[target][mode]):
                            forward.setdefault(a,set()).add(b)
                            reverse.setdefault(b,set()).add(a)
                    go=lambda g:next(iter(forward[g])) if len(forward.get(g,()))==1 else g
                    back=lambda g:next(iter(reverse[g])) if len(reverse.get(g,()))==1 else g
                    r=c.inspect(source,target,caps)
                    self.assertEqual(r["sourceGlyphs"],len(forward))
                    self.assertEqual(r["ambiguous"],[{"glyph":g,"candidates":sorted(forward[g])} for g in sorted(forward) if len(forward[g])>1])
                    self.assertEqual(r["changed"],[g for g in sorted(forward) if go(g)!=g])
                    self.assertEqual(r["unchanged"],[g for g in sorted(forward) if len(forward[g])==1 and go(g)==g])
                    self.assertEqual(r["reverseMismatch"],[g for g in sorted(forward) if back(go(g))!=g])
                    self.assertEqual(r["changedReverseMismatch"],[g for g in sorted(forward) if go(g)!=g and back(go(g))!=g])
                    self.assertEqual(r["reverseOnlyRisk"],[g for g in sorted(reverse) if g not in forward and back(g)!=g])
                    self.assertEqual(c("".join(sorted(forward)),source,target,caps)["text"],"".join(map(go,sorted(forward))))
    def test_snapshot_and_mutation_isolation(self):
        data=profiles.load_profiles();rows=copy.deepcopy(data["profiles"]["us"]["states"])
        extra={"version":1,"keys":data["keys"],"profiles":[{"id":"custom","states":rows}]}
        c=profiles.create_profile_converter(extra);before=c.inspect("custom","tg")
        mutated=c.inspect("custom","tg");mutated["changed"].append("poison")
        rows["base"]="😀"+rows["base"][1:]
        self.assertEqual(c.inspect("custom","tg"),before)
        self.assertNotEqual(profiles.create_profile_converter(extra).inspect("custom","tg"),before)
    def test_idle_stdin_and_fingerprint_guard(self):
        digest=profiles.create_profile_converter().fingerprint("us","tg")["sha256"]
        for expected,rc in [(digest,0),("0"*64,1)]:
            p=subprocess.Popen(ARGS+["--inspect","--expect-fingerprint",expected],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
            try:
                self.assertEqual(p.wait(timeout=10),rc)
                out=p.stdout.read()
                if rc==0:self.assertEqual(json.loads(out),profiles.create_profile_converter().inspect("us","tg"))
                else:self.assertEqual(out,b"")
            finally:
                if p.poll() is None:p.kill();p.wait()
                p.stdin.close();p.stdout.close();p.stderr.close()
    def test_conflicting_report_args_and_no_document_lookup(self):
        for opts in [["--inspect","--fingerprint"],["--inspect","--input-file","private"],["--inspect","--verify-output","private"],["--inspect","--output-file","private"]]:
            r=subprocess.run(ARGS+opts,capture_output=True,timeout=10)
            self.assertEqual((r.returncode,r.stdout),(2,b""))
        with patch.object(profiles,"_read_regular_file",side_effect=AssertionError("No document read")),patch.object(profiles.os.path,"lexists",side_effect=AssertionError("No destination read")),patch("sys.stdout",io.StringIO()):
            self.assertEqual(profiles.main(["--source","us","--target","tg","--inspect","--expect-fingerprint","0"*64]),1)
    def test_closed_report_reader(self):
        import os
        read,write=os.pipe();os.close(read)
        try:p=subprocess.Popen(ARGS+["--inspect"],stdout=write,stderr=subprocess.PIPE)
        finally:os.close(write)
        try:
            self.assertEqual(p.wait(timeout=10),2)
            self.assertNotIn(b"Traceback",p.stderr.read())
        finally:p.stderr.close()
