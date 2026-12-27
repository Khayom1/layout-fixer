"""Layout Fixer command-line engine.

Russian uses the standard Windows keyboard key positions.
Legacy Tajik-specific letters use ~ escape conventions (not fully reversible).
An explicit versioned codec preserves exact text without changing legacy layout conversion.
"""
from __future__ import annotations

import argparse
import os
import re
import stat
import sys
from io import StringIO
from pathlib import Path

RU_TO_EN = {
    "ё": "\u0060", "й": "q", "ц": "w", "у": "e", "к": "r", "е": "t",
    "н": "y", "г": "u", "ш": "i", "щ": "o", "з": "p", "х": "[", "ъ": "]",
    "ф": "a", "ы": "s", "в": "d", "а": "f", "п": "g", "р": "h", "о": "j",
    "л": "k", "д": "l", "ж": ";", "э": "'", "я": "z", "ч": "x", "с": "c",
    "м": "v", "и": "b", "т": "n", "ь": "m", "б": ",", "ю": ".",
}
RU_TO_EN.update({key.upper(): value.upper() for key, value in list(RU_TO_EN.items())})
RU_TO_EN.update({"Ё": "~", "Х": "{", "Ъ": "}", "Ж": ":", "Э": '"', "Б": "<", "Ю": ">"})

TJ_TO_EN = {
    **RU_TO_EN,
    "ғ": "~g", "ӣ": "~i", "қ": "~q", "ӯ": "~u", "ҳ": "~h", "ҷ": "~j",
    "Ғ": "~G", "Ӣ": "~I", "Қ": "~Q", "Ӯ": "~U", "Ҳ": "~H", "Ҷ": "~J",
}

def reverse_map(mapping: dict[str, str]) -> dict[str, str]:
    """Build a reversible map; duplicate target keys are rejected."""
    reversed_mapping: dict[str, str] = {}
    for source, target in mapping.items():
        if target in reversed_mapping:
            raise ValueError(f"Mapping is not reversible: {target!r}")
        reversed_mapping[target] = source
    return reversed_mapping

EN_TO_RU = reverse_map(RU_TO_EN)
EN_TO_TJ = reverse_map(TJ_TO_EN)

# Keep the unversioned layout modes intact. LF-TJ1 is an explicit text
# format: ~~ denotes Ё, ~! escapes a literal key/tilde, and ~g etc. retain
# the legacy Tajik letter codes. It never normalizes the input.
LOSSLESS_TJ_HEADER = "LF-TJ1:"
_LOSSLESS_TJ_TO_KEYS = {**TJ_TO_EN, "Ё": "~~"}
_LOSSLESS_KEYS_TO_TJ = reverse_map(_LOSSLESS_TJ_TO_KEYS)
_LOSSLESS_SINGLE_KEYS = frozenset(
    key for key in _LOSSLESS_KEYS_TO_TJ if len(key) == 1
)


# Compile only fixed codec metadata; no converted document is retained.
_LOSSLESS_ENCODE_TABLE = str.maketrans({
    **{key: "~!" + key for key in _LOSSLESS_SINGLE_KEYS | {"~"}},
    **_LOSSLESS_TJ_TO_KEYS,
})
_LOSSLESS_ENCODE_RE = re.compile("[" + re.escape("".join(chr(cp) for cp in _LOSSLESS_ENCODE_TABLE)) + "]")


def encode_lossless_tajik(text: str) -> str:
    if type(text) is str:
        if not _LOSSLESS_ENCODE_RE.search(text):
            return LOSSLESS_TJ_HEADER + text
        return LOSSLESS_TJ_HEADER + text.translate(_LOSSLESS_ENCODE_TABLE)
    # Preserve historical iterable/subclass behavior for non-exact strings.
    result = StringIO()
    result.write(LOSSLESS_TJ_HEADER)
    for char in text:
        if char in _LOSSLESS_TJ_TO_KEYS:
            result.write(_LOSSLESS_TJ_TO_KEYS[char])
        elif char == "~" or char in _LOSSLESS_SINGLE_KEYS:
            result.write("~!" + char)
        else:
            result.write(char)
    return result.getvalue()


_LOSSLESS_DECODE_SINGLE_TABLE = str.maketrans({
    key: target for key, target in _LOSSLESS_KEYS_TO_TJ.items() if len(key) == 1
})


def decode_lossless_tajik(text: str, *, max_utf8_bytes: int | None = None) -> str:
    """Decode explicit LF-TJ1, optionally rejecting output beyond a UTF-8 byte cap.

    The default preserves the existing string-mode behavior. A finite budget
    accepts Unicode scalar values only and checks each emitted character before
    retaining it; no partial result is exposed on failure.
    """
    if not text.startswith(LOSSLESS_TJ_HEADER):
        raise ValueError("Expected an explicit LF-TJ1: prefix.")
    if max_utf8_bytes is not None and (
        type(max_utf8_bytes) is not int or not 0 <= max_utf8_bytes <= 2**53 - 1
    ):
        raise TypeError("Invalid UTF-8 output limit.")
    if (type(text) is str and len(text) >= 4096
            and (max_utf8_bytes is None or max_utf8_bytes >= 4096)):
        # Dense escape input still favors the original single-pass iterator.
        # Select the chunked run path only for ordinary-text-rich documents.
        if text.count("~") * 32 <= len(text):
            return _decode_lossless_runs(text, max_utf8_bytes)
    return _decode_lossless_reference(text, max_utf8_bytes)


def _decode_lossless_reference(text: str, max_utf8_bytes: int | None) -> str:
    result = StringIO()
    append = result.write
    count = 0

    def emit(char: str) -> None:
        nonlocal count
        if max_utf8_bytes is not None:
            cp = ord(char)
            if 0xD800 <= cp <= 0xDFFF:
                raise ValueError("Invalid Unicode scalar.")
            width = 1 if cp <= 0x7F else 2 if cp <= 0x7FF else 3 if cp <= 0xFFFF else 4
            if count + width > max_utf8_bytes:
                raise ValueError("Decoded UTF-8 limit exceeded.")
            count += width
        append(char)

    chars = iter(text[len(LOSSLESS_TJ_HEADER):])
    for char in chars:
        if char != "~":
            emit(_LOSSLESS_KEYS_TO_TJ.get(char, char))
            continue
        suffix = next(chars, None)
        if suffix == "!":
            literal = next(chars, None)
            if literal is None:
                raise ValueError("Incomplete LF-TJ1 literal escape.")
            emit(literal)
        elif suffix is None or "~" + suffix not in _LOSSLESS_KEYS_TO_TJ:
            raise ValueError("Invalid LF-TJ1 escape.")
        else:
            emit(_LOSSLESS_KEYS_TO_TJ["~" + suffix])
    return result.getvalue()


def _decode_lossless_runs(text: str, max_utf8_bytes: int | None) -> str:
    """Translate ordinary runs in bounded blocks, never retaining over-budget text."""
    result = StringIO()
    count = 0

    def emit_block(block: str) -> None:
        nonlocal count
        if max_utf8_bytes is not None:
            try:
                width = len(block.encode("utf-8"))
            except UnicodeEncodeError:
                width = None
            if width is None or count + width > max_utf8_bytes:
                # Preserve the decoder's first-failure ordering when a block
                # contains both invalid scalars and an exhausted byte budget.
                for char in block:
                    cp = ord(char)
                    if 0xD800 <= cp <= 0xDFFF:
                        raise ValueError("Invalid Unicode scalar.")
                    size = 1 if cp <= 0x7F else 2 if cp <= 0x7FF else 3 if cp <= 0xFFFF else 4
                    if count + size > max_utf8_bytes:
                        raise ValueError("Decoded UTF-8 limit exceeded.")
                    count += size
            else:
                count += width
        result.write(block)

    index = len(LOSSLESS_TJ_HEADER)
    end = len(text)
    while index < end:
        # Limit even the speculative translation to a fixed-size block.
        stop = min(index + 4096, end)
        tilde = text.find("~", index, stop)
        plain_end = stop if tilde < 0 else tilde
        if plain_end > index:
            emit_block(text[index:plain_end].translate(_LOSSLESS_DECODE_SINGLE_TABLE))
            index = plain_end
        if tilde < 0:
            continue
        if index + 1 >= end:
            raise ValueError("Invalid LF-TJ1 escape.")
        suffix = text[index + 1]
        if suffix == "!":
            if index + 2 >= end:
                raise ValueError("Incomplete LF-TJ1 literal escape.")
            emit_block(text[index + 2])
            index += 3
        else:
            token = "~" + suffix
            if token not in _LOSSLESS_KEYS_TO_TJ:
                raise ValueError("Invalid LF-TJ1 escape.")
            emit_block(_LOSSLESS_KEYS_TO_TJ[token])
            index += 2
    return result.getvalue()


DIRECTIONS = {
    "1": ("RU → EN", RU_TO_EN),
    "2": ("EN → RU", EN_TO_RU),
    "3": ("TJ → EN", TJ_TO_EN),
    "4": ("EN → TJ", EN_TO_TJ),
}

# Recognize only canonical spellings of letters in the keyboard tables.
# Whole-string normalization would rewrite characters outside those tables.
_CYRILLIC_CANONICAL_PAIRS = {
    "е\u0308": "ё", "Е\u0308": "Ё", "и\u0306": "й", "И\u0306": "Й",
    "и\u0304": "ӣ", "И\u0304": "Ӣ", "у\u0304": "ӯ", "У\u0304": "Ӯ",
}
_CYRILLIC_PAIR_PATTERN = re.compile(
    "(" + "|".join(map(re.escape, _CYRILLIC_CANONICAL_PAIRS)) + ")"
)

# Legacy tables are constant product metadata. Select the fast path only
# when the current mapping is still the fixed original mapping; external
# callers that intentionally modify the exported tables retain old semantics.
_LEGACY_SNAPSHOTS = {key: dict(value[1]) for key, value in DIRECTIONS.items()}
_LEGACY_SINGLE_TABLES = {
    key: str.maketrans({token: target for token, target in mapping.items() if len(token) == 1})
    for key, mapping in _LEGACY_SNAPSHOTS.items()
}
_LEGACY_TJ_MULTIPLE = {token: target for token, target in EN_TO_TJ.items() if len(token) > 1}
_LEGACY_TJ_ESCAPE_RE = re.compile("|".join(re.escape(token) for token in
                                             sorted(_LEGACY_TJ_MULTIPLE, key=len, reverse=True)))


def _convert_legacy_reference(text: str, key: str, mapping: dict[str, str]) -> str:
    # Compatibility path for non-exact strings and modified exported tables.
    if key == "4":
        tokens = sorted(mapping, key=len, reverse=True)
        pattern = re.compile("|".join(re.escape(token) for token in tokens))
        return pattern.sub(lambda match: mapping[match.group(0)], text)
    if key in {"1", "3"}:
        parts = _CYRILLIC_PAIR_PATTERN.split(text)
        if len(parts) > 1:
            return "".join(
                mapping.get(_CYRILLIC_CANONICAL_PAIRS[part], part) if index % 2
                else "".join(mapping.get(char, char) for char in part)
                for index, part in enumerate(parts)
            )
    return "".join(mapping.get(char, char) for char in text)


def convert(text: str, direction: str) -> str:
    """Convert text using a legacy layout direction or an explicit LF-TJ1 mode."""
    key = {"ru_en": "1", "en_ru": "2", "tj_en": "3", "en_tj": "4",
           "tj_lossless_encode": "5", "tj_lossless_decode": "6"}.get(direction, direction)
    if key == "5":
        return encode_lossless_tajik(text)
    if key == "6":
        return decode_lossless_tajik(text)
    if key not in DIRECTIONS:
        raise ValueError("Direction must be 1–6 or a supported descriptive direction")
    mapping = DIRECTIONS[key][1]
    if type(text) is not str or type(mapping) is not dict or mapping != _LEGACY_SNAPSHOTS.get(key):
        return _convert_legacy_reference(text, key, mapping)
    table = _LEGACY_SINGLE_TABLES[key]
    if key == "4":
        # Replace only the recognized longest two-key tokens. Their output is
        # Cyrillic, never another key in the Latin single-key table.
        if "~" in text:
            # For tilde-dense input, avoid allocating and then scanning another
            # full-size intermediate. The original longest-token pass is exact.
            if text.count("~") * 4 > len(text):
                return _convert_legacy_reference(text, key, mapping)
            text = _LEGACY_TJ_ESCAPE_RE.sub(lambda m: _LEGACY_TJ_MULTIPLE[m.group()], text)
        return text.translate(table)
    if key in {"1", "3"} and _CYRILLIC_PAIR_PATTERN.search(text):
        # Preserve a pair not supported by this layout as a whole (e.g. RU
        # with decomposed Tajik letters), exactly as the historical path.
        parts = _CYRILLIC_PAIR_PATTERN.split(text)
        return "".join(
            mapping.get(_CYRILLIC_CANONICAL_PAIRS[part], part) if index % 2
            else part.translate(table)
            for index, part in enumerate(parts)
        )
    return text.translate(table)


def detect_direction(text: str) -> str | None:
    """Detect Cyrillic source scripts; Latin text is ambiguous without a target."""
    text = _CYRILLIC_PAIR_PATTERN.sub(
        lambda match: _CYRILLIC_CANONICAL_PAIRS[match.group()], text
    )
    tajik = any(char in "ғӣқӯҳҷҒӢҚӮҲҶ" for char in text)
    cyrillic = any("а" <= char.lower() <= "я" or char.lower() == "ё" for char in text)
    latin = any(("a" <= char.lower() <= "z") for char in text)
    if tajik and not latin:
        return "3"
    if cyrillic and not latin:
        return "1"
    return None

def main() -> None:
    print("\n=== Layout Fixer 4.2 ===")
    print("1. Russian → English")
    print("2. English → Russian")
    print("3. Tajik → English")
    print("4. English → Tajik")
    print("5. Encode Tajik text (lossless LF-TJ1)")
    print("6. Decode LF-TJ1 text (lossless)")
    print("A. AUTO (Russian/Tajik Cyrillic)")
    print("0. Exit\n")
    try:
        while True:
            choice = input("Choose (1 / 2 / 3 / 4 / 5 / 6 / A / 0): ").strip().lower()
            if choice == "0":
                print("Goodbye!")
                return
            auto_text = None
            if choice == "a":
                auto_text = input("\nEnter text: ")
                choice = detect_direction(auto_text)
                if choice is None:
                    print("AUTO cannot infer the target for Latin or mixed text. Choose 2 or 4.\n")
                    continue
            if choice not in DIRECTIONS and choice not in {"5", "6"}:
                print("Invalid option. Choose 1–6, A, or 0.\n")
                continue
            text = auto_text if auto_text is not None else input("\nEnter text: ")
            try:
                output = convert(text, choice)
            except ValueError as error:
                print(f"Cannot convert: {error}\n")
                continue
            print("\n--- Result ---")
            print(output)
            print("-" * 40 + "\n")
    except EOFError:
        print("\nInput closed. Goodbye!")


# The batch CLI is intentionally separate from the interactive menu and
# from the versioned, reversible file codec. It never guesses a direction.
BATCH_INPUT_LIMIT = 2 * 1024 * 1024
BATCH_DIRECTIONS = ("ru_en", "en_ru", "tj_en", "en_tj")


def _write_all(fd: int, payload: bytes) -> None:
    remaining = memoryview(payload)
    while remaining:
        step = remaining[:65536]
        count = os.write(fd, step)
        if not 0 < count <= len(step):
            raise OSError("Output write did not advance.")
        remaining = remaining[count:]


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


def _named_diagnostic_alias(paths):
    """Return true only for an observed regular-file stderr/selected-file alias."""
    try:
        diagnostic = os.fstat(sys.stderr.fileno())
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


def _batch_file_cli(direction: str, source: Path, target: Path) -> int:
    """Explicit named-file legacy conversion with the shared exclusive writer."""
    try:
        from layout_file import (read_regular_file, publish_new_file, CleanupFailure,
                                 PublicationUncertain, preflight_new_output)
    except ImportError:
        print("Named-file conversion is unavailable.", file=sys.stderr)
        return 2
    # Don't access document contents when the selected destination is already
    # known to be unusable. Exclusive publication still handles later races.
    try:
        preflight_new_output(target)
    except FileExistsError:
        print("Output already exists; no file overwritten.", file=sys.stderr)
        return 1
    except OSError:
        print("Output destination is unavailable.", file=sys.stderr)
        return 1
    try:
        raw = read_regular_file(source, BATCH_INPUT_LIMIT)
        original = raw.decode("utf-8", errors="strict")
        payload = convert(original, direction).encode("utf-8", errors="strict")
    except (OSError, ValueError):
        print("Batch file conversion failed: check input, UTF-8 and 2 MiB limit.",
              file=sys.stderr)
        return 2
    try:
        publish_new_file(target, payload)
    except PublicationUncertain:
        print("Output or temporary cleanup could not be verified; check the selected directory.",
              file=sys.stderr)
        return 2
    except CleanupFailure as error:
        print("Output created, but temporary-file cleanup failed." if error.published else
              "Output not created; temporary-file cleanup failed.", file=sys.stderr)
        return 2
    except FileExistsError:
        print("Output already exists; no file overwritten.", file=sys.stderr)
        return 1
    except (OSError, ValueError):
        print("Output could not be safely created.", file=sys.stderr)
        return 1
    return 0


def batch_cli(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description="Explicit legacy layout conversion of redirected UTF-8 bytes or new named files.",
        allow_abbrev=False,
    )
    parser.add_argument("--direction", required=True, choices=BATCH_DIRECTIONS, action="append")
    parser.add_argument("--input-file", type=Path, action="append", help="Read UTF-8 from this regular file")
    parser.add_argument("--output-file", type=Path, action="append", help="Create a new file without overwriting")
    options = parser.parse_args(argv)
    if len(options.direction) != 1:
        parser.error("Specify one direction exactly once.")
    if options.input_file is not None or options.output_file is not None:
        if len(options.input_file or []) != 1 or len(options.output_file or []) != 1:
            parser.error("Specify both --input-file and --output-file exactly once.")
        if _named_diagnostic_alias((options.input_file[0], options.output_file[0])):
            return 2
        return _batch_file_cli(options.direction[0], options.input_file[0], options.output_file[0])
    if _redirected_diagnostic_alias((sys.stdin, sys.stdout)):
        return 2
    # Do not read an interactive console or send raw UTF-8 to a Windows
    # console handle. No text-mode newline or locale-encoding translation.
    try:
        if sys.stdin is None or sys.stdout is None or sys.stdin.isatty() or sys.stdout.isatty():
            raise ValueError("Redirect both stdin and stdout.")
        source_fd = sys.stdin.fileno()
        target_fd = sys.stdout.fileno()
        source_info = os.fstat(source_fd)
        target_info = os.fstat(target_fd)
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
        # Check descriptor access without probing with a write/read. On
        # POSIX fstat succeeds even for stdout opened read-only; otherwise
        # an invalid destination can consume private stdin or wait for EOF.
        if os.name == "posix":
            import fcntl
            source_flags = fcntl.fcntl(source_fd, fcntl.F_GETFL)
            target_flags = fcntl.fcntl(target_fd, fcntl.F_GETFL)
            if ((source_flags & os.O_ACCMODE) not in (os.O_RDONLY, os.O_RDWR) or
                    (target_flags & os.O_ACCMODE) not in (os.O_WRONLY, os.O_RDWR) or
                    source_flags & getattr(os, "O_PATH", 0) or
                    stat.S_ISDIR(source_info.st_mode) or stat.S_ISDIR(target_info.st_mode)):
                raise ValueError("Redirected stream access is unavailable.")
        if os.name != "nt" and not os.get_blocking(source_fd):
            raise ValueError("Input must be blocking to establish end of stream.")
        if os.name == "nt":
            import msvcrt
            msvcrt.setmode(source_fd, os.O_BINARY)
            msvcrt.setmode(target_fd, os.O_BINARY)
        data = sys.stdin.buffer.read(BATCH_INPUT_LIMIT + 1)
        if not isinstance(data, bytes) or len(data) > BATCH_INPUT_LIMIT:
            raise ValueError("Input exceeds 2 MiB.")
        text = data.decode("utf-8", errors="strict")
        payload = convert(text, options.direction[0]).encode("utf-8", errors="strict")
    except (AttributeError, OSError, ValueError):
        print("Batch conversion failed: check redirected streams, UTF-8 and 2 MiB limit.",
              file=sys.stderr)
        return 2
    # Do not use the buffered text stdout: failing flushes can otherwise
    # recur at interpreter shutdown or manufacture a successful exit.
    try:
        _write_all(target_fd, payload)
    except OSError:
        print("Batch output failed; the destination may contain a partial result.",
              file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    if len(sys.argv) == 1:
        main()
    else:
        raise SystemExit(batch_cli(sys.argv[1:]))
