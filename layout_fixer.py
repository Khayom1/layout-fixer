"""Layout Fixer command-line engine.

Russian uses the standard Windows keyboard key positions.
Legacy Tajik-specific letters use ~ escape conventions (not fully reversible).
An explicit versioned codec preserves exact text without changing legacy layout conversion.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
from io import StringIO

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


def encode_lossless_tajik(text: str) -> str:
    result = StringIO()
    append = result.write
    append(LOSSLESS_TJ_HEADER)
    for char in text:
        if char in _LOSSLESS_TJ_TO_KEYS:
            append(_LOSSLESS_TJ_TO_KEYS[char])
        elif char == "~" or char in _LOSSLESS_SINGLE_KEYS:
            append("~!" + char)
        else:
            append(char)
    return result.getvalue()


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
    # Preserve the documented legacy Tajik longest-token precedence.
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


def batch_cli(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description="Explicit legacy layout conversion of redirected UTF-8 bytes.",
        allow_abbrev=False,
    )
    parser.add_argument("--direction", required=True, choices=BATCH_DIRECTIONS, action="append")
    options = parser.parse_args(argv)
    if len(options.direction) != 1:
        parser.error("Specify one direction exactly once.")
    # Do not read an interactive console or send raw UTF-8 to a Windows
    # console handle. No text-mode newline or locale-encoding translation.
    try:
        if sys.stdin is None or sys.stdout is None or sys.stdin.isatty() or sys.stdout.isatty():
            raise ValueError("Redirect both stdin and stdout.")
        source_fd = sys.stdin.fileno()
        target_fd = sys.stdout.fileno()
        os.fstat(source_fd)
        os.fstat(target_fd)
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
