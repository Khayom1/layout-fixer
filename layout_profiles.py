"""Explicit Windows physical keyboard profiles; independent of the legacy codec."""
import argparse
import json
from pathlib import Path
import sys

_STATES = {"off": ("base", "shift"), "on": ("caps", "capsShift"),
           "unknown": ("base", "shift", "caps", "capsShift")}
_PROFILE_IDS = ("us", "ru", "tg")


def load_profiles():
    return json.loads(Path(__file__).with_name("keyboard_profiles.json").read_text(encoding="utf-8"))


def convert_profile(text, source, target, caps="unknown"):
    """Return converted text and number of glyphs left unchanged due to ambiguity."""
    if source not in _PROFILE_IDS or target not in _PROFILE_IDS or caps not in _STATES:
        raise ValueError("Unknown keyboard profile or Caps Lock state")
    if not isinstance(text, str):
        raise TypeError("Expected text")
    data = load_profiles()["profiles"]
    candidates = {}
    for state in _STATES[caps]:
        for char, result in zip(data[source]["states"][state], data[target]["states"][state]):
            candidates.setdefault(char, set()).add(result)
    mapping = {ord(char): next(iter(values)) for char, values in candidates.items() if len(values) == 1}
    ambiguous = {char for char, values in candidates.items() if len(values) > 1}
    return {"text": text.translate(mapping), "ambiguous": sum(char in ambiguous for char in text)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, choices=_PROFILE_IDS)
    parser.add_argument("--target", required=True, choices=_PROFILE_IDS)
    parser.add_argument("--caps", choices=_STATES, default="unknown",
                        help="Original Caps Lock state (default: unknown, preserve ambiguous glyphs)")
    args = parser.parse_args()
    try:
        original = sys.stdin.buffer.read().decode("utf-8", errors="strict")
    except UnicodeDecodeError:
        parser.error("Input must be valid UTF-8")
    result = convert_profile(original, args.source, args.target, args.caps)
    sys.stdout.buffer.write(result["text"].encode("utf-8"))
    if result["ambiguous"]:
        print(f'{result["ambiguous"]} ambiguous character(s) preserved; review Caps Lock and layout.', file=sys.stderr)


if __name__ == "__main__":
    main()
