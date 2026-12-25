import json
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

from layout_ranker import rank_layout

ROOT=Path(__file__).resolve().parents[1]
CASES=json.loads((ROOT/"tests/layout-ranking-corpus.json").read_text(encoding="utf-8"))


class LayoutRankerTests(unittest.TestCase):
    def test_fixed_synthetic_corpus_precision_and_coverage(self):
        correct=wrong=abstained=negative_suggestions=0
        for case in CASES:
            with self.subTest(case=case["id"]):
                result=rank_layout(case["input"],case["caps"])
                self.assertIn(result["status"],("abstain","suggestion"))
                if result["status"]=="suggestion":
                    self.assertEqual(len(result["candidates"]),1)
                    item=result["candidates"][0]
                    if case["target"] is None:
                        negative_suggestions+=1
                    elif (item["target"],item["text"])==(case["target"],case["expected"]):
                        correct+=1
                    else:
                        wrong+=1
                elif case["target"] is not None:
                    abstained+=1
        self.assertEqual((correct,wrong,abstained,negative_suggestions),(20,0,16,0))

    def test_protected_text_abstains_before_conversion(self):
        for text in ["https://example.com hello","name@example.com hello","user_42 text",
                     "foo.bar hello","print('hello')","руддщ hello","x\u202ey"]:
            with patch("layout_ranker.convert_profile",side_effect=AssertionError("must not convert")):
                self.assertEqual(rank_layout(text),{"status":"abstain","reason":"protected_or_unsupported","candidates":[]})
        self.assertEqual(rank_layout("hello world")["reason"],"already_or_partly_readable")
        self.assertEqual(rank_layout("руддщ")["reason"],"insufficient_text")

    def test_cli_emits_explicit_suggestion_not_replacement(self):
        args=[sys.executable,str(ROOT/"layout_ranker.py"),"--caps","off"]
        raw="руддщ цщкдв"
        run=subprocess.run(args,input=raw.encode(),capture_output=True)
        self.assertEqual(run.returncode,0)
        result=json.loads(run.stdout)
        self.assertEqual(result["status"],"suggestion")
        self.assertEqual(result["candidates"][0]["text"],"hello world")
        denied=subprocess.run(args,input=b"\xff",capture_output=True)
        self.assertNotEqual(denied.returncode,0)
        self.assertEqual(denied.stdout,b"")
