"""Explicit Windows physical keyboard profiles; independent of the legacy codec."""
import argparse
import json
from pathlib import Path
import sys
import re
from bisect import bisect_right
from functools import lru_cache

_STATES = {"off": ("base", "shift"), "on": ("caps", "capsShift"),
           "unknown": ("base", "shift", "caps", "capsShift")}
_PROFILE_IDS = ("us", "ru", "tg")
_KEYS = ('Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash')
_MAX_CUSTOM_BYTES = 65536
_MAX_CUSTOM_PROFILES = 16
_ID = re.compile(r"[a-z][a-z0-9-]{0,31}")


# Generated from Unicode 15.0.0 category L/N/P/S intervals; gap/length base36.
_GLYPH_RANGES = (
    "x.2m.y.c.1.gi.34.8.2.6.4.7.1.1.1.k.1.68.7.4m.1.12.2.1e.2.3.1a.1.1.1.2.1.2.1.9.r.4.6.h.a.b.1.1.1a.l.g"
    ".1.2t.8.1.6.2.2.1.4.w.2.1.1.u.t.2h.b.1.e.17.9.7.3.o.4.1.9.1.3.1.7.f.1.p.5.1.1.b.5.v.h.16.1m.1i.3.1.i"
    ".1.7.a.2.t.4.8.2.2.2.m.1.7.1.1.3.4.3.1.g.1.d.2.1.3.4.o.7.6.4.2.2.m.1.7.1.2.1.2.1.2.v.4.1.1.7.a.2.3.1"
    ".1.e.9.1.3.1.m.1.7.1.2.1.5.3.1.i.1.f.2.4.c.7.1.b.8.2.2.2.m.1.7.1.2.1.5.3.1.u.2.1.3.4.i.b.1.1.6.3.3.1"
    ".4.3.2.1.1.1.2.3.2.3.3.3.c.m.1.l.l.a.8.1.3.1.n.1.g.3.1.q.3.2.1.2.2.4.a.7.a.3.9.1.3.1.n.1.a.1.5.3.1.v"
    ".2.1.2.4.a.1.2.h.9.1.3.1.15.2.1.g.2.4.3.1.a.4.q.5.i.3.o.1.9.1.1.2.7.v.a.4.1.c.1c.1.2.b.8.8.d.11.2.1."
    "1.1.5.1.o.1.1.1.a.1.2.9.1.2.5.1.1.9.a.2.4.w.o.2.r.1.1.1.1.1.4.2.8.1.10.o.1.2.5.1d.8.1.6.1.d.11.17.k."
    "n.4.4.3.1.3.2.7.3.4.d.c.1.1.a.4.14.1.1.5.1.2.ah.1.4.2.7.1.1.1.4.2.15.1.4.2.x.1.4.2.7.1.1.1.4.2.f.1.1"
    "l.1.4.2.1v.5.t.3.q.6.2e.2.6.2.hs.1.s.3.2h.7.i.d.j.3.2.9.i.e.d.1.3.f.1g.w.9.3.a.6.a.6.b.5.a.6.2h.7.5."
    "2.y.1.1.5.1y.a.v.x.1.3.16.2.5.b.18.4.q.6.b.3.1l.7.1j.17.a.6.a.6.e.2f.1b.h.8.3.r.9.b.4.u.d.1k.m.14.n."
    "f.3.1o.7.17.2.b.b.1.l.4.1.6.1.2.3.1.5.5c.1s.7q.2.6.2.12.2.6.2.8.1.1.1.1.1.1.1.v.2.1h.1.f.1.e.2.6.1.j"
    ".2.3.1.9.h.o.8.1b.h.2.2.r.1.d.3.x.1r.3w.4.if.p.b.l.1ec.2.w.1.9k.3.2.5.19.1.1.5.1.2.1k.7.2.f.n.9.7.1."
    "7.1.7.1.7.1.7.1.7.1.7.1.7.x.2m.y.q.1.2h.c.5y.q.c.5.15.6.g.1.2e.4.2t.5.17.1.2m.1.2c.c.1b.1.mlp.3.1j.9"
    ".9o.k.1b.4.1.a.w.2.28.2.6.8.5n.5.2.1.1.1.5.o.g.1.3.1.4.1.n.5.4.4.a.6.1k.a.1e.q.c.o.d.1.12.8.p.o.u.7."
    "1b.e.d.1.b.4.7.1.p.1.15.n.3.1.8.4.a.2.v.3.1e.1.1.3.2.2.5.2.1.1.1.o.g.5.5.c.6.2.6.2.6.9.7.1.7.1.1o.4."
    "37.8.1.4.a.6.8mc.c.n.4.1d.6is.a6.2.2y.12.7.c.5.5.1.1.o.1.5.1.1.1.2.1.2.1.3h.g.cd.2.1i.7.1.w.g.g.a.m."
    "z.1.j.1.4.4.5.1.3r.4.5a.3.6.2.6.2.6.2.3.3.7.1.7.d.2.2.c.1.q.1.j.1.2.1.f.2.e.y.3f.5.3.4.19.3.2g.1.d.3"
    ".1.1b.19.3n.t.3.1d.g.r.4.10.9.u.5.12.a.u.1.11.4.e.16.4e.2.a.6.10.4.10.4.14.8.1g.b.c.1.f.1.7.1.2.1.b."
    "1.f.1.7.1.2.1v.8n.9.m.a.8.o.6.1.16.1.9.1x.6.2.1.1.18.1.2.3.1.2.n.1.20.8.9.1c.j.1.2.5.x.3.r.5.1.1s.1k"
    ".4.k.2.1b.f.4.1.3.1.t.a.9.7.9.7.1s.w.11.6.c.9.1i.3.t.2.r.5.q.7.4.c.7.28.21.1j.1f.d.1f.7.16.c.a.86.v."
    "1.16.3.1.2.2.26.14.8.m.b.9.m.i.4.4.12.s.k.n.c.1h.f.7.4.u.1.2.2.1.d.19.b.2.1.4.e.p.7.a.9.10.f.f.2.1.8"
    ".z.1.3.c.1c.e.8.4.1.2.g.1.k.b.i.1.p.c.6.1.2.1r.7.1.1.1.4.1.f.1.b.6.1b.h.a.b.8.2.2.2.m.1.7.1.2.1.5.3."
    "1.i.1.c.5.4e.1h.i.l.1.1.1.3.u.1c.k.4.8.a.4m.1b.i.r.10.1c.h.4.b.a.6.d.j.17.d.2.6.a.1i.r.l.n.55.18.f.1"
    ".2s.2b.c.8.2.1.2.8.1.2.1.o.f.1.1.1.2.3.9.a.1y.8.2.13.g.3.s.1.a.14.7.1.4.8.9.1.b.1a.g.9.d.21.7.a.6u.9"
    ".1.11.h.6.a.t.3.w.34.7.1.2.1.12.l.1.9.a.6.6.1.2.1.w.e.1.7.a.8m.j.4.2.9.1.1.d.1.y.f.n.2e.1.f.1e.d.pn."
    "2u.33.1.5.b.5g.218.2r.d.ts.h.6.33t.g7.6nt.ft.7.v.1.a.4.29.1.a.6.u.7.1.a.1c.7.f.a.a.1.7.1.l.5.j.j4.2j"
    ".2t.23.5.1.1u.d.1s.4.s.4qg.8.ye.16.9.6w7.4.1.7.1.2.1.83.f.1.t.3.2.1.e.4.8.b0.1s4.2z.5.d.3.9.7.a.2.1."
    "2.1.3ow.38.1o.6u.a.13.2.1o.5.3.m.2.7.u.4.1p.l.1u.3.1.3e.k.c.k.c.2f.9.p.3r.2d.1.1z.1.2.2.1.2.2.2.4.1."
    "c.1.1.1.7.1.1t.1.4.2.8.1.7.1.s.1.4.1.5.1.1.3.7.1.9g.2.84.2.fm.1j.4.1e.8.1.e.1.7.vo.v.6.6.79.1q.42.19"
    ".a.7.2.a.4.2.8w.u.i.18.4.a.5.1.cw.s.4.a.km.7.1.4.1.2.1.f.1.5h.2.9.1c.1w.7.1.4.a.4.2.lt.1w.24.1p.5e.4"
    ".1.r.1.2.1.1.2.1.1.a.1.4.1.1.1.1.6.1.4.1.1.1.1.1.1.3.1.2.1.1.2.1.1.1.1.1.1.1.1.1.1.2.1.1.2.4.1.7.1.4"
    ".1.4.1.1.1.a.1.h.5.3.1.5.1.h.1g.2.7i.18.4.2s.c.f.2.f.1.f.1.11.a.4u.1k.t.d.18.4.9.7.2.e.6.4a.rc.4.h.3"
    ".d.3.3b.4.2n.6.c.4.1.f.c.4.1k.8.a.6.14.8.u.2.2.26.9g.c.e.2.d.3.9.7.1a.1.7.8.e.4.9.7.9.7.43.1.1j.11.a"
    ".sm.wyo.w.37e.6.66.2.4g2.e.5rl.2e7.f2.15u.3t7.5.38g"
)

def _glyph_bounds():
    values = list(map(lambda field: int(field, 36), _GLYPH_RANGES.split(".")))
    bounds = []
    previous = 0
    for gap, length in zip(values[::2], values[1::2]):
        start = previous + gap
        previous = start + length
        bounds.extend((start, previous))
    return tuple(bounds)

_GLYPH_BOUNDS = _glyph_bounds()

def is_profile_glyph(char):
    return isinstance(char, str) and len(char) == 1 and bisect_right(_GLYPH_BOUNDS, ord(char)) % 2 == 1


def load_profiles():
    return json.loads(Path(__file__).with_name("keyboard_profiles.json").read_text(encoding="utf-8"))


def _shape(data, fields):
    return isinstance(data, dict) and set(data) == set(fields)


def _validate_header(data):
    if (not _shape(data, ("version", "keys", "profiles")) or
            type(data["version"]) not in (int, float) or data["version"] != 1 or
            not isinstance(data["keys"], list) or tuple(data["keys"]) != _KEYS):
        raise ValueError("Invalid profile header or physical key order")


def _rows(states):
    if not _shape(states, _STATES["unknown"]):
        raise ValueError("Invalid profile modifier states")
    for row in states.values():
        if (not isinstance(row, str) or len(row) != len(_KEYS) or
                any(not is_profile_glyph(ch) for ch in row)):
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


def _bounded_json_depth(raw):
    depth = 0
    in_string = escaped = False
    for char in raw:
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
        elif char == '"':
            in_string = True
        elif char in "[{":
            depth += 1
            if depth > 8:
                raise ValueError("Custom profile JSON nesting exceeds 8")
        elif char in "]}":
            depth -= 1
    # json.loads remains the sole authority for JSON syntax.


def _unique_members(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate profile JSON member")
        result[key] = value
    return result


def parse_custom_profiles(raw):
    """Validate bounded strict JSON without accepting duplicate object members."""
    if not isinstance(raw, str) or len(raw) > _MAX_CUSTOM_BYTES or len(raw.encode("utf-8", errors="strict")) > _MAX_CUSTOM_BYTES:
        raise ValueError("Custom profile file exceeds 64 KiB")
    _bounded_json_depth(raw)
    def reject_constant(_):
        raise ValueError("Invalid JSON constant")
    data = json.loads(raw, object_pairs_hook=_unique_members, parse_constant=reject_constant)
    _custom_tables(data)
    return data


def _read_custom_file(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(_MAX_CUSTOM_BYTES + 1)
    if len(raw) > _MAX_CUSTOM_BYTES:
        raise ValueError("Custom profile file exceeds 64 KiB")
    return parse_custom_profiles(raw.decode("utf-8", errors="strict"))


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
