import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from layout_profiles import create_profile_converter, load_profiles

ROOT = Path(__file__).resolve().parents[1]


def custom_data():
    bundled = load_profiles()
    rows = copy.deepcopy(bundled["profiles"]["us"]["states"])
    rows["base"] = "★" + rows["base"][1:]
    return {"version": 1, "keys": bundled["keys"], "profiles": [{"id": "my-layout", "states": rows}]}


class CustomProfileTests(unittest.TestCase):
    def test_custom_profile_both_directions_and_snapshot(self):
        data = custom_data()
        convert = create_profile_converter(custom=data)
        self.assertEqual(convert("`q 🌍\r\n", "us", "my-layout", "off")["text"], "★q 🌍\r\n")
        self.assertEqual(convert("★q", "my-layout", "us", "off")["text"], "`q")
        self.assertEqual(convert("`", "us", "my-layout")["ambiguous"], 1)
        data["profiles"][0]["states"]["base"] = "a" * 47
        self.assertEqual(convert("`", "us", "my-layout", "off")["text"], "★")
        self.assertEqual(convert("wso-=m", "us", "tg", "off")["text"], "қҷҳғӯӣ")

    def test_invalid_data_rejected(self):
        mutations = [
            lambda d: d.update(version=True),
            lambda d: d["keys"].reverse(),
            lambda d: d["profiles"][0].update(id="us"),
            lambda d: d["profiles"][0].update(id="__proto__"),
            lambda d: d["profiles"][0].update(id="custom\u2028"),
            lambda d: d["profiles"].append(copy.deepcopy(d["profiles"][0])),
            lambda d: d["profiles"][0]["states"].pop("caps"),
            lambda d: d["profiles"][0]["states"].update(base="a" * 46),
            lambda d: d["profiles"][0]["states"].update(base="\u202e" + "a" * 46),
            lambda d: d["profiles"][0]["states"].update(base="\ud800" + "a" * 46),
            lambda d: d["profiles"][0]["states"].update(base="\u0304" + "a" * 46),
            lambda d: d["profiles"][0]["states"].update(base="\n" + "a" * 46),
            lambda d: d["profiles"][0].update(extra=True),
            lambda d: d.update(profiles=[{"id": f"custom-{i}", "states": d["profiles"][0]["states"]} for i in range(17)]),
        ]
        for i, mutate in enumerate(mutations):
            with self.subTest(case=i):
                data = custom_data()
                mutate(data)
                with self.assertRaises(ValueError):
                    create_profile_converter(custom=data)

    def test_cli_file_is_bounded_and_fail_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "profiles.json"
            args = [sys.executable, str(ROOT / "layout_profiles.py"), "--profiles", str(path),
                    "--source", "us", "--target", "my-layout", "--caps", "off"]
            path.write_text(json.dumps(custom_data(), ensure_ascii=False), encoding="utf-8")
            good = subprocess.run(args, input=b"`", capture_output=True)
            self.assertEqual((good.returncode, good.stdout), (0, "★".encode()))
            for bad in (b"{", b" " * 65537, b"\xff", b"{}"):
                path.write_bytes(bad)
                result = subprocess.run(args, input=b"`", capture_output=True)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, b"")
                self.assertNotIn(b"Traceback", result.stderr)
