"""Explicit Windows physical keyboard profiles; independent of the legacy codec."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import sys
import stat
import re
from bisect import bisect_right
from functools import lru_cache
from itertools import islice

# Keep the original independent redirected CLI usable in Python isolated mode.
PLAIN_LIMIT = 2 * 1024 * 1024


def _read_regular_file(path, limit):
    # Freeze a bounded, stable observation for both physical input and custom
    # configuration, before conversion or metadata reporting.
    return _read_verified_file(path, limit)[0]


def _file_identity(info):
    return (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns)


_WINDOWS = os.name == "nt"


def _selected_identity(path):
    # CPython 3.12 on Windows uses birth time for stat(path).st_ctime,
    # but change time for fstat(fd).st_ctime. Compare the same kind of
    # observation without dropping change-time checks on the open handle.
    info = os.stat(path)
    if not _WINDOWS:
        return _file_identity(info)
    if not stat.S_ISREG(info.st_mode) or not info.st_ino:
        raise ValueError("Selected file identity is unavailable.")
    fd = os.open(path, os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) |
                 getattr(os, "O_BINARY", 0))
    try:
        selected = os.fstat(fd)
        # Match the common metadata before using the descriptor's change time.
        # A path that cannot be matched to the reopened handle fails closed.
        if (not stat.S_ISREG(selected.st_mode) or not selected.st_ino or
                _file_identity(info)[:4] != _file_identity(selected)[:4] or
                _file_identity(os.stat(path))[:4] != _file_identity(selected)[:4]):
            raise ValueError("Selected file identity changed.")
        return _file_identity(selected)
    finally:
        os.close(fd)


def _preflight_verified_file(path, limit):
    """Observe bounded regular-file path identity without reading bytes."""
    selected = os.stat(path)
    if (not stat.S_ISREG(selected.st_mode) or not selected.st_ino or
            selected.st_size < 0 or selected.st_size > limit):
        raise ValueError("Invalid verification file.")
    return _file_identity(selected)


def _read_verified_file(path, limit, selected_at_admission=None):
    """Read one stable regular-file observation, without creating or altering files."""
    # A paired verification retains its original path observation across the
    # other file's read/conversion. Reject an observed replacement before
    # open, then match the actual handle before any content read.
    selected_identity = _preflight_verified_file(path, limit)
    if selected_at_admission is not None and selected_identity != selected_at_admission:
        raise ValueError("Verification file changed.")
    fd = os.open(path, os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) |
                 getattr(os, "O_BINARY", 0))
    try:
        before = os.fstat(fd)
        if not stat.S_ISREG(before.st_mode) or before.st_size > limit or before.st_ino == 0:
            raise ValueError("Invalid verification file.")
        identity = _file_identity(before)
        # Windows path ctime may be creation time, unlike descriptor
        # change time. Preserve the full same-handle/post-read checks.
        if (selected_identity[:4] if _WINDOWS else selected_identity) != (identity[:4] if _WINDOWS else identity):
            raise ValueError("Verification file changed.")
        with os.fdopen(fd, "rb", closefd=False) as stream:
            data = stream.read(limit + 1)
        if (len(data) != before.st_size or len(data) > limit or
                _file_identity(os.fstat(fd)) != identity or
                _selected_identity(path) != identity):
            raise ValueError("Verification file changed.")
        return data, identity
    finally:
        os.close(fd)


def _redirected_diagnostic_alias(streams):
    """Check observed regular-file identity without reading any stream."""
    try:
        diagnostic_fd = sys.stderr.fileno()
        diagnostic = os.fstat(diagnostic_fd)
    except (AttributeError, OSError, ValueError):
        return False
    if not stat.S_ISREG(diagnostic.st_mode):
        return False
    for stream in streams:
        try:
            selected_fd = stream.fileno()
            selected = os.fstat(selected_fd)
        except (AttributeError, OSError, ValueError):
            continue
        if (stat.S_ISREG(selected.st_mode) and
                (diagnostic_fd == selected_fd or
                 (diagnostic.st_ino > 0 and selected.st_ino > 0 and
                  (diagnostic.st_dev, diagnostic.st_ino) ==
                  (selected.st_dev, selected.st_ino)))):
            return True
    return False


def _named_stream_alias(stream, paths):
    """Return true only for an observed regular stream/selected-file alias."""
    try:
        diagnostic = os.fstat(stream.fileno())
    except (AttributeError, OSError, ValueError):
        return False  # In-process capture or unavailable diagnostic; existing reporting handles it.
    if not stat.S_ISREG(diagnostic.st_mode) or diagnostic.st_ino <= 0:
        return False
    for path in paths:
        if path is None:
            continue
        try:
            selected = os.stat(path)
        except (OSError, ValueError):
            continue  # The selected path will be checked separately.
        if (stat.S_ISREG(selected.st_mode) and selected.st_ino > 0 and
                (selected.st_dev, selected.st_ino) == (diagnostic.st_dev, diagnostic.st_ino)):
            return True
    return False


def _verify_report(status, message, ambiguity=0):
    # Never fall back to stdout or buffer a failed CLI stderr write: Python
    # could retry a failed buffered flush on shutdown and change the exit code.
    if sys.stderr is None:
        return 2
    diagnostic = message + "\n"
    if ambiguity:
        diagnostic += f"{ambiguity} ambiguous character(s) preserved; review Caps Lock and layout.\n"
    try:
        try:
            fd = sys.stderr.fileno()
        except (AttributeError, io.UnsupportedOperation):
            # Explicit in-process diagnostic captures, not actual CLI streams.
            sys.stderr.write(diagnostic)
            sys.stderr.flush()
        else:
            _write_all(fd, diagnostic.encode("ascii"))
    except (OSError, ValueError):
        return 2
    return status


def _verify_saved_output(converter, source, candidate, source_profile, target_profile, caps):
    try:
        # Admit both selected paths before any private document content is
        # read. Carry those exact path observations until each bounded open.
        selected_source = _preflight_verified_file(source, PLAIN_LIMIT)
        selected_candidate = _preflight_verified_file(candidate, PLAIN_LIMIT * 4)
        raw, source_identity = _read_verified_file(source, PLAIN_LIMIT, selected_source)
        result = converter(raw.decode("utf-8", errors="strict"), source_profile, target_profile, caps)
        expected = result["text"].encode("utf-8", errors="strict")
        if len(expected) > PLAIN_LIMIT * 4:
            raise ValueError("Output exceeds verification limit.")
        actual, candidate_identity = _read_verified_file(candidate, PLAIN_LIMIT * 4, selected_candidate)
        actual.decode("utf-8", errors="strict")
        if (_selected_identity(source) != source_identity or
                _selected_identity(candidate) != candidate_identity):
            raise ValueError("Verification file changed.")
    except (OSError, ValueError, RecursionError):
        return _verify_report(2, "Verification failed: unreadable, invalid or changed file.")
    if actual != expected:
        return _verify_report(1, "Saved output does not match the selected conversion.")
    return _verify_report(0, "Saved output matches the selected conversion.", result["ambiguous"])


def _write_all(fd, payload):
    remaining = memoryview(payload)
    while remaining:
        step = remaining[:65536]
        count = os.write(fd, step)
        if not 0 < count <= len(step):
            raise OSError("Output write did not advance.")
        remaining = remaining[count:]


class StreamOutputFailure(OSError):
    """Buffered stdout cannot be neutralized; CLI must avoid shutdown retry."""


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

    def candidate_table(source, target, caps):
        candidates = {}
        for state in _STATES[caps]:
            for char, result in zip(data[source][state], data[target][state]):
                candidates.setdefault(char, set()).add(result)
        return candidates

    @lru_cache(maxsize=64)
    def mappings(source, target, caps):
        candidates = candidate_table(source, target, caps)
        changes = {char: next(iter(values)) for char, values in candidates.items()
                   if len(values) == 1 and char not in values}
        ambiguous = frozenset(char for char, values in candidates.items() if len(values) > 1)
        # A bounded compiled pattern visits only effective glyphs on sparse text.
        # Cache profile-pair metadata only, never text or conversion results.
        effective = changes.keys() | ambiguous
        pattern = re.compile("[" + re.escape("".join(sorted(effective))) + "]") if effective else None
        mapping = {ord(char): result for char, result in changes.items()}
        return changes, mapping, ambiguous, pattern

    def convert(text, source, target, caps="unknown"):
        if not isinstance(text, str):
            raise TypeError("Expected text")
        if (not all(isinstance(x, str) for x in (source, target, caps)) or
                source not in data or target not in data or caps not in _STATES):
            raise ValueError("Unknown keyboard profile or Caps Lock state")
        changes, mapping, ambiguous, pattern = mappings(source, target, caps)
        # Normalize str subclasses to ordinary immutable str semantics.
        text = str.__str__(text)
        if pattern is None:
            return {"text": text, "ambiguous": 0}
        if len(text) >= 4096:
            # Bounded samples from three positions choose a sparse regex path.
            # Sampling changes performance only, never conversion semantics.
            middle = len(text) // 2
            sample = text[:1024] + text[middle:middle + 1024] + text[-1024:]
            if len(pattern.findall(sample)) * 8 <= len(sample):
                # Confirm sparsity without retaining match objects. A misleading
                # sample cannot force millions of Python substitution callbacks.
                budget = min(32_768, len(text) // 8)
                hits = sum(1 for _ in islice(pattern.finditer(text), budget + 1))
            else:
                hits = 1
                budget = 0
            if hits <= budget:
                count = 0
                def replace(match):
                    nonlocal count
                    glyph = match.group(0)
                    if glyph in ambiguous:
                        count += 1
                        return glyph
                    return changes[glyph]
                return {"text": pattern.sub(replace, text), "ambiguous": count}
        converted = str.translate(text, mapping) if mapping else text
        # Count frequent ambiguous glyphs in C for the usual small builtin
        # tables; cap repeated full scans on pathological custom tables.
        count = sum(text.count(glyph) for glyph in ambiguous) if len(ambiguous) <= 24 else sum(glyph in ambiguous for glyph in text)
        return {"text": converted, "ambiguous": count}
    def fingerprint(source, target, caps="unknown"):
        convert("", source, target, caps)
        ordered_states = _STATES["unknown"]
        def rows(ident):
            return [[ord(ch) for ch in data[ident][state]] for state in ordered_states]
        material = ["LF-PROFILE-1", source, target, caps, list(_KEYS),
                    list(ordered_states), rows(source), rows(target)]
        digest = hashlib.sha256(json.dumps(material, ensure_ascii=True,
                               separators=(",", ":")).encode("ascii")).hexdigest()
        return {"schema": "LF-PROFILE-1", "source": source, "target": target,
                "caps": caps, "sha256": digest}
    def inspect(source, target, caps="unknown"):
        convert("", source, target, caps)
        forward = candidate_table(source, target, caps)
        backward = candidate_table(target, source, caps)
        changed, unchanged, ambiguous, reverse_mismatch, changed_mismatch = [], [], [], [], []
        for glyph, values in sorted(forward.items()):
            result = convert(glyph, source, target, caps)["text"]
            if len(values) > 1:
                ambiguous.append({"glyph": glyph, "candidates": sorted(values)})
            elif result == glyph:
                unchanged.append(glyph)
            else:
                changed.append(glyph)
            if convert(result, target, source, caps)["text"] != glyph:
                reverse_mismatch.append(glyph)
                if result != glyph:
                    changed_mismatch.append(glyph)
        reverse_only = [glyph for glyph in sorted(backward)
                        if glyph not in forward and convert(glyph, target, source, caps)["text"] != glyph]
        return {"schema":"layout-fixer-profile-pair-v1", "source":source, "target":target, "caps":caps,
                "sourceGlyphs":len(forward), "changed":changed, "unchanged":unchanged,
                "ambiguous":ambiguous, "reverseMismatch":reverse_mismatch,
                "changedReverseMismatch":changed_mismatch, "reverseOnlyRisk":reverse_only}

    bundled_klids = {ident: bundled["profiles"][ident]["klid"] for ident in _PROFILE_IDS}

    def catalog():
        # Return metadata from this validated immutable mapping snapshot,
        # not a system-layout probe or raw custom profile content.
        entries = [{"id": ident, "origin": "windows-bundled", "klid": bundled_klids[ident]}
                   for ident in _PROFILE_IDS]
        entries.extend({"id": ident, "origin": "custom", "klid": None}
                       for ident in sorted(data) if ident not in _PROFILE_IDS)
        return {"schema": "LF-PROFILE-CATALOG-1", "positionCount": len(_KEYS),
                "capsModes": list(_STATES), "profiles": entries}

    convert.inspect = inspect
    convert.fingerprint = fingerprint
    convert.catalog = catalog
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
    raw = _read_regular_file(Path(path), _MAX_CUSTOM_BYTES)
    return parse_custom_profiles(raw.decode("utf-8", errors="strict"))


class _StoreOnce(argparse.Action):
    """A selected value is explicit; a repeated option cannot change it."""

    def __call__(self, parser, namespace, values, option_string=None):
        if getattr(namespace, self.dest, None) is not None:
            parser.error("Specify each physical profile option at most once.")
        setattr(namespace, self.dest, values)


def _admit_redirected_streams():
    """Observe current redirected descriptors without reading either stream."""
    if sys.stdin is None or sys.stdout is None:
        raise OSError("Redirected stream unavailable.")
    source_fd, target_fd = sys.stdin.fileno(), sys.stdout.fileno()
    source_info, target_info = os.fstat(source_fd), os.fstat(target_fd)
    # A shared regular file can append or overwrite its own input even
    # if the shell did not truncate it. Compare observed open-file
    # identity, not paths, offsets or access modes. Unknown inode
    # metadata is not evidence of an alias (notably on Windows).
    if (stat.S_ISREG(source_info.st_mode) and stat.S_ISREG(target_info.st_mode) and
            (source_fd == target_fd or
             (source_info.st_ino > 0 and target_info.st_ino > 0 and
              (source_info.st_dev, source_info.st_ino) ==
              (target_info.st_dev, target_info.st_ino)))):
        raise ValueError("Input and output refer to the same regular file.")
    # POSIX descriptors can have valid metadata without the needed
    # access. Reject known invalid redirection before reading stdin.
    # Keep this standalone for the isolated (-I) CLI.
    if os.name == "posix":
        import fcntl
        source_flags = fcntl.fcntl(source_fd, fcntl.F_GETFL)
        target_flags = fcntl.fcntl(target_fd, fcntl.F_GETFL)
        if ((source_flags & os.O_ACCMODE) not in (os.O_RDONLY, os.O_RDWR) or
                (target_flags & os.O_ACCMODE) not in (os.O_WRONLY, os.O_RDWR) or
                source_flags & getattr(os, "O_PATH", 0) or
                stat.S_ISDIR(source_info.st_mode) or stat.S_ISDIR(target_info.st_mode)):
            raise ValueError("Redirected stream access is unavailable.")


def _admit_report_stdout():
    """Reject known unavailable report output before opening a custom profile."""
    if sys.stdout is None:
        raise OSError("Output not available.")
    try:
        fd = sys.stdout.fileno()
    except io.UnsupportedOperation:
        # Explicit in-process captures have no OS descriptor; retain the
        # existing fingerprint mismatch/report-write behavior in that case.
        return
    info = os.fstat(fd)
    if stat.S_ISDIR(info.st_mode):
        raise ValueError("Report output is unavailable.")
    if os.name == "posix":
        import fcntl
        flags = fcntl.fcntl(fd, fcntl.F_GETFL)
        if (flags & os.O_ACCMODE) not in (os.O_WRONLY, os.O_RDWR):
            raise ValueError("Report output is unavailable.")


def _write_metadata_report(report, failure):
    try:
        if sys.stdout is None:
            raise OSError("Output not available.")
        fd = sys.stdout.fileno()
        if os.name == "nt" and not sys.stdout.isatty():
            import msvcrt
            msvcrt.setmode(fd, os.O_BINARY)
        _write_all(fd, (json.dumps(report, ensure_ascii=True,
                                 separators=(",", ":")) + "\n").encode("ascii"))
    except (AttributeError, OSError, ValueError):
        return _verify_report(2, failure)
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--source", action=_StoreOnce, help="Source profile ID (required except for --list-profiles)")
    parser.add_argument("--target", action=_StoreOnce, help="Target profile ID (required except for --list-profiles)")
    parser.add_argument("--profiles", type=Path, action=_StoreOnce, help="Optional local custom profile JSON file")
    parser.add_argument("--caps", choices=_STATES, action=_StoreOnce,
                        help="Original Caps Lock state (default: unknown, preserve ambiguous glyphs)")
    parser.add_argument("--input-file", type=Path, action=_StoreOnce, help="Read UTF-8 from this regular file")
    parser.add_argument("--output-file", type=Path, action=_StoreOnce, help="Create a new file without overwriting")
    parser.add_argument("--verify-output", type=Path, action=_StoreOnce, help="Compare an existing file without writing")
    reports = parser.add_mutually_exclusive_group()
    reports.add_argument("--fingerprint", action="count", default=0, help="Print selected mapping identity without reading text")
    reports.add_argument("--inspect", action="count", default=0, help="Inspect selected mapping ambiguity and reverse risks without reading text")
    reports.add_argument("--list-profiles", action="count", default=0, help="List validated bundled and optional custom profile metadata without reading text")
    parser.add_argument("--expect-fingerprint", action=_StoreOnce, help="Require an exact lowercase SHA-256 mapping identity")
    args = parser.parse_args(argv)
    # Refuse silently before reading any selected document or custom profile
    # if a non-truncating diagnostic redirect aliases a selected regular file.
    if _named_stream_alias(sys.stderr, (args.input_file, args.output_file, args.verify_output, args.profiles)):
        return 2
    if args.fingerprint or args.inspect or args.list_profiles:
        if _redirected_diagnostic_alias((sys.stdout,)) or _named_stream_alias(sys.stdout, (args.profiles,)):
            return 2
    elif args.input_file is None and args.output_file is None and args.verify_output is None:
        if _redirected_diagnostic_alias((sys.stdin, sys.stdout)) or _named_stream_alias(sys.stdout, (args.profiles,)):
            return 2
    if args.fingerprint > 1 or args.inspect > 1 or args.list_profiles > 1:
        parser.error("Specify each physical profile option at most once.")
    if args.list_profiles:
        if any(value is not None for value in (args.source, args.target, args.caps,
                                                args.expect_fingerprint, args.input_file,
                                                args.output_file, args.verify_output)):
            parser.error("--list-profiles accepts only an optional --profiles file.")
    else:
        missing = [name for name, value in (("--source", args.source), ("--target", args.target))
                   if value is None]
        if missing:
            parser.error("the following arguments are required: " + ", ".join(missing))
    if args.caps is None:
        args.caps = "unknown"
    if args.expect_fingerprint is not None and not re.fullmatch(r"[0-9a-f]{64}", args.expect_fingerprint):
        parser.error("Expected fingerprint must contain 64 lowercase hex digits.")
    if (args.fingerprint or args.inspect) and any(x is not None for x in (args.input_file, args.output_file, args.verify_output)):
        parser.error("Metadata reports exclude document file arguments.")
    if args.verify_output is not None:
        if args.input_file is None or args.output_file is not None:
            parser.error("--verify-output requires --input-file and excludes --output-file.")
    elif (args.input_file is None) != (args.output_file is None):
        parser.error("Specify both --input-file and --output-file or neither.")
    # Admit known stream access before opening even the selected custom
    # mapping. Named file/verification ordering is unchanged. This is an
    # observed availability check, not a promise that a later write succeeds.
    if args.fingerprint or args.inspect or args.list_profiles:
        failure = ("Profile catalog could not be written." if args.list_profiles else
                   "Fingerprint report could not be written." if args.fingerprint else "Profile inspection report could not be written.")
        try:
            _admit_report_stdout()
        except (AttributeError, OSError, ValueError):
            return _verify_report(2, failure)
    elif args.input_file is None and args.output_file is None and args.verify_output is None:
        try:
            _admit_redirected_streams()
        except (AttributeError, OSError, ValueError):
            print("Input or output stream is unavailable.", file=sys.stderr)
            return 2
    # Freeze and validate the mapping before reading text or inspecting destinations.
    try:
        converter = create_profile_converter(_read_custom_file(args.profiles)) if args.profiles else _default_converter()
        if args.list_profiles:
            return _write_metadata_report(converter.catalog(), failure)
        converter("", args.source, args.target, args.caps)
        if args.fingerprint or args.inspect or args.expect_fingerprint is not None:
            fingerprint = converter.fingerprint(args.source, args.target, args.caps)
            if args.expect_fingerprint is not None and fingerprint["sha256"] != args.expect_fingerprint:
                return _verify_report(1, "Selected profile fingerprint does not match.")
            if args.fingerprint or args.inspect:
                report = fingerprint if args.fingerprint else converter.inspect(args.source, args.target, args.caps)
                return _write_metadata_report(report, failure)
    except (OSError, ValueError, RecursionError):
        parser.error("Invalid input, profile file, profile ID or modifier state")
    if args.output_file is not None:
        try:
            # Share the same absence/parent admission and exclusive publication
            # as legacy and lossless named-file modes. Metadata failure is not
            # proof of absence, and no document is read on setup rejection.
            from layout_file import (preflight_new_output, publish_new_file,
                                     CleanupFailure, PublicationUncertain)
            preflight_new_output(args.output_file)
        except FileExistsError:
            parser.error("Output already exists; no file overwritten.")
        except (OSError, ImportError):
            parser.error("Output setup is unavailable.")
    elif args.verify_output is None:
        try:
            # Repeat the same admission after mapping work, before document IO.
            _admit_redirected_streams()
        except (AttributeError, OSError, ValueError):
            print("Input or output stream is unavailable.", file=sys.stderr)
            return 2
    try:
        if args.verify_output is not None:
            return _verify_saved_output(converter, args.input_file, args.verify_output,
                                        args.source, args.target, args.caps)
        if args.input_file is not None:
            raw = _read_regular_file(args.input_file, PLAIN_LIMIT)
        else:
            fd = sys.stdin.fileno()
            if os.name != "nt" and not os.get_blocking(fd):
                raise ValueError("Input must be a blocking stream.")
            if os.name == "nt" and not sys.stdin.isatty():
                import msvcrt
                msvcrt.setmode(fd, os.O_BINARY)
            raw = sys.stdin.buffer.read(PLAIN_LIMIT + 1)
        if not isinstance(raw, bytes) or len(raw) > PLAIN_LIMIT:
            raise ValueError("Input exceeds the byte limit.")
        original = raw.decode("utf-8", errors="strict")
        result = converter(original, args.source, args.target, args.caps)
        payload = result["text"].encode("utf-8", errors="strict")
        if len(payload) > PLAIN_LIMIT * 4:
            raise ValueError("Output exceeds the byte limit.")
    except UnicodeError:
        parser.error("Input and profile file must be valid UTF-8")
    except (OSError, ValueError, RecursionError):
        parser.error("Invalid input, profile file, profile ID or modifier state")

    if args.output_file is not None:
        try:
            publish_new_file(args.output_file, payload)
        except (CleanupFailure, PublicationUncertain):
            print("Output or temporary cleanup could not be verified; check the selected directory.", file=sys.stderr)
            return 2
        except FileExistsError:
            print("Output already exists; no file overwritten.", file=sys.stderr)
            return 1
        except (OSError, ValueError):
            print("Output could not be safely created.", file=sys.stderr)
            return 1
    else:
        try:
            if sys.stdout.isatty():
                if sys.stdout.buffer.write(payload) != len(payload):
                    raise OSError("Incomplete output write.")
                sys.stdout.buffer.flush()
            else:
                fd = sys.stdout.fileno()
                if os.name == "nt":
                    import msvcrt
                    msvcrt.setmode(fd, os.O_BINARY)
                _write_all(fd, payload)
        except OSError:
            # Suppress a second buffered failure during interpreter shutdown.
            try:
                with open(os.devnull, "wb") as sink:
                    os.dup2(sink.fileno(), sys.stdout.fileno())
            except (OSError, ValueError):
                raise StreamOutputFailure("Output write failed; a partial result may remain.")
            print("Output write failed; a partial result may remain.", file=sys.stderr)
            return 2
    if result["ambiguous"]:
        print(f'{result["ambiguous"]} ambiguous character(s) preserved; review Caps Lock and layout.', file=sys.stderr)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except StreamOutputFailure:
        # When an already failed buffered stdout cannot be redirected, avoid
        # Python's second shutdown flush and preserve a truthful exit status.
        try:
            print("Output write failed; a partial result may remain.", file=sys.stderr, flush=True)
        finally:
            os._exit(2)
