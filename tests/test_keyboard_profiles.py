import json
from pathlib import Path
import subprocess
import sys
import unittest

from layout_profiles import convert_profile, load_profiles

ROOT = Path(__file__).resolve().parents[1]


class ProfileTests(unittest.TestCase):
    def test_known_physical_keys(self):
        # Direct key identifications from Microsoft KLID 00000428 and CLDR.
        self.assertEqual(convert_profile("wso-=m", "us", "tg", "off"),
                         {"text": "қҷҳғӯӣ", "ambiguous": 0})
        self.assertEqual(convert_profile("ҚҶҲҒӮӢ", "tg", "us", "off"),
                         {"text": "WSO_+M", "ambiguous": 0})
        self.assertEqual(convert_profile("ц ы щ - = ь", "ru", "tg", "off"),
                         {"text": "қ ҷ ҳ ғ ӯ ӣ", "ambiguous": 0})
        self.assertEqual(convert_profile("~@#$^&?\\|", "us", "ru", "off"),
                         {"text": 'Ё"№;:?,\\/', "ambiguous": 0})

    def test_caps_state_and_abstention(self):
        self.assertEqual(convert_profile("-=_+", "us", "tg", "on"),
                         {"text": "ҒӮғӯ", "ambiguous": 0})
        self.assertEqual(convert_profile("-=_+", "us", "tg"),
                         {"text": "-=_+", "ambiguous": 4})
        self.assertEqual(convert_profile("ғҒӯӮ", "tg", "us"),
                         {"text": "ғҒӯӮ", "ambiguous": 4})
        # Tajik Caps Lock changes the Backslash key too.
        self.assertEqual(convert_profile("\\/", "us", "tg", "on"),
                         {"text": "/.", "ambiguous": 0})
        self.assertEqual(convert_profile("\\|", "us", "tg"),
                         {"text": "\\|", "ambiguous": 2})

    def test_all_key_states_and_pairs(self):
        data = load_profiles()
        self.assertEqual(len(data["keys"]), 47)
        self.assertEqual(len(set(data["keys"])), 47)
        for source, a in data["profiles"].items():
            for target, b in data["profiles"].items():
                for caps, states in (("off", ("base", "shift")), ("on", ("caps", "capsShift")),
                                     ("unknown", ("base", "shift", "caps", "capsShift"))):
                    for state in states:
                        row = a["states"][state]
                        self.assertEqual(len(row), 47)
                        for i, ch in enumerate(row):
                            choices = {b["states"][s][j] for s in states
                                       for j, c in enumerate(a["states"][s]) if c == ch}
                            expected = choices.pop() if len(choices) == 1 else ch
                            n = int(len(choices) > 1)
                            self.assertEqual(convert_profile(ch, source, target, caps),
                                             {"text": expected, "ambiguous": n},
                                             (source, target, caps, state, i))

    def test_preserves_raw_unknowns(self):
        sample = "🌍 Ω\r\n\t\u00a0\u0304 العربية"
        self.assertEqual(convert_profile(sample, "tg", "us"), {"text": sample, "ambiguous": 0})
        with self.assertRaises(ValueError):
            convert_profile("x", "tg", "missing")
        with self.assertRaises(ValueError):
            convert_profile("x", "tg", "us", "maybe")

    def test_cli_is_raw_and_warns_without_mutating_ambiguity(self):
        args = [sys.executable, str(ROOT / "layout_profiles.py"), "--source", "us", "--target", "tg"]
        result = subprocess.run(args, input="wso-=m\r\n🌍".encode(), capture_output=True)
        self.assertEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "қҷҳ-=ӣ\r\n🌍".encode())
        self.assertIn(b"2 ambiguous", result.stderr)
        result = subprocess.run(args + ["--caps", "off"], input=b"wso-=m\r\n", capture_output=True)
        self.assertEqual(result.stdout, "қҷҳғӯӣ\r\n".encode())
        self.assertEqual(result.stderr, b"")
        result = subprocess.run(args, input=b"\xff", capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, b"")
