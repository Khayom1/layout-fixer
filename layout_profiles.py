"""Explicit Windows physical keyboard profiles; independent of the legacy codec."""
import argparse
import json
from pathlib import Path
import sys
import re
import unicodedata
from functools import lru_cache

_STATES = {"off": ("base", "shift"), "on": ("caps", "capsShift"),
           "unknown": ("base", "shift", "caps", "capsShift")}
_PROFILE_IDS = ("us", "ru", "tg")
_KEYS = ('Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash')
_MAX_CUSTOM_BYTES = 65536
_MAX_CUSTOM_PROFILES = 16
_ID = re.compile(r"[a-z][a-z0-9-]{0,31}")


def load_profiles():
    return json.loads(Path(__file__).with_name("keyboard_profiles.json").read_text(encoding="utf-8"))


def _shape(data, fields):
    return isinstance(data, dict) and set(data) == set(fields)


def _validate_header(data):
    if (not _shape(data, ("version", "keys", "profiles")) or
            type(data["version"]) is not int or data["version"] != 1 or
            not isinstance(data["keys"], list) or tuple(data["keys"]) != _KEYS):
        raise ValueError("Invalid profile header or physical key order")


def _rows(states):
    if not _shape(states, _STATES["unknown"]):
        raise ValueError("Invalid profile modifier states")
    for row in states.values():
        if (not isinstance(row, str) or len(row) != len(_KEYS) or
                any(unicodedata.category(ch)[0] not in "LNPS" for ch in row)):
            raise ValueError("Each state needs 47 visible single-code-point glyphs")
    return {state: tuple(states[state]) for state in _STATES["unknown"]}


def _custom_tables(custom):
    _validate_header(custom)
    entries = custom["profiles"]
    if not isinstance(entries, list) or not 1 <= len(entries) <= _MAX_CUSTOM_PROFILES:
        raise ValueError("Provide 1–16 custom profiles")
    tables = {}
    for entry in entries:
        if not _shape(entry, ("id", "states")):
            raise ValueError("Invalid custom profile entry")
        ident = entry["id"]
        if (not isinstance(ident, str) or not _ID.fullmatch(ident) or
                ident in _PROFILE_IDS or ident in tables):
            raise ValueError("Invalid, reserved or duplicate custom profile ID")
        tables[ident] = _rows(entry["states"])
    return tables


def create_profile_converter(custom=None):
    """Create a pure converter with an independent snapshot of optional custom profiles."""
    bundled = load_profiles()
    _validate_header(bundled)
    if not _shape(bundled["profiles"], _PROFILE_IDS):
        raise ValueError("Invalid bundled profiles")
    data = {}
    for ident, profile in bundled["profiles"].items():
        if (not _shape(profile, ("klid", "states")) or
                not isinstance(profile["klid"], str) or
                not re.fullmatch(r"[0-9a-fA-F]{8}", profile["klid"])):
            raise ValueError("Invalid bundled profile")
        data[ident] = _rows(profile["states"])
    if custom is not None:
        data.update(_custom_tables(custom))

    @lru_cache(maxsize=64)
    def mappings(source, target, caps):
        candidates = {}
        for state in _STATES[caps]:
            for char, result in zip(data[source][state], data[target][state]):
                candidates.setdefault(char, set()).add(result)
        return ({ord(char): next(iter(values)) for char, values in candidates.items() if len(values) == 1},
                frozenset(char for char, values in candidates.items() if len(values) > 1))

    def convert(text, source, target, caps="unknown"):
        if not isinstance(text, str):
            raise TypeError("Expected text")
        if (not all(isinstance(x, str) for x in (source, target, caps)) or
                source not in data or target not in data or caps not in _STATES):
            raise ValueError("Unknown keyboard profile or Caps Lock state")
        mapping, ambiguous = mappings(source, target, caps)
        return {"text": text.translate(mapping), "ambiguous": sum(char in ambiguous for char in text)}
    return convert


@lru_cache(maxsize=1)
def _default_converter():
    return create_profile_converter()


def convert_profile(text, source, target, caps="unknown"):
    """Return converted text and number of glyphs left unchanged due to ambiguity."""
    return _default_converter()(text, source, target, caps)


def _read_custom_file(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(_MAX_CUSTOM_BYTES + 1)
    if len(raw) > _MAX_CUSTOM_BYTES:
        raise ValueError("Custom profile file exceeds 64 KiB")
    data = json.loads(raw.decode("utf-8", errors="strict"))
    _custom_tables(data)  # reject null and malformed input before conversion
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, help="Source profile ID")
    parser.add_argument("--target", required=True, help="Target profile ID")
    parser.add_argument("--profiles", type=Path, help="Optional local custom profile JSON file")
    parser.add_argument("--caps", choices=_STATES, default="unknown",
                        help="Original Caps Lock state (default: unknown, preserve ambiguous glyphs)")
    args = parser.parse_args()
    try:
        converter = create_profile_converter(_read_custom_file(args.profiles)) if args.profiles else _default_converter()
        original = sys.stdin.buffer.read().decode("utf-8", errors="strict")
        result = converter(original, args.source, args.target, args.caps)
    except UnicodeDecodeError:
        parser.error("Input and profile file must be valid UTF-8")
    except (OSError, ValueError, RecursionError):
        parser.error("Invalid profile file, profile ID or modifier state")
    sys.stdout.buffer.write(result["text"].encode("utf-8"))
    if result["ambiguous"]:
        print(f'{result["ambiguous"]} ambiguous character(s) preserved; review Caps Lock and layout.', file=sys.stderr)


if __name__ == "__main__":
    main()
