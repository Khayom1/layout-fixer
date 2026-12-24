"""Explicit lossless UTF-8 file conversion, never overwriting existing files."""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import stat
import sys
import tempfile

from layout_fixer import LOSSLESS_TJ_HEADER, encode_lossless_tajik, decode_lossless_tajik

PLAIN_LIMIT = 2 * 1024 * 1024
CODED_LIMIT = PLAIN_LIMIT * 3 + len(LOSSLESS_TJ_HEADER.encode("ascii"))


def read_regular_file(path: Path, limit: int) -> bytes:
    # Nonblocking open avoids hanging on a FIFO on platforms that provide it.
    fd = os.open(path, os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) |
                 getattr(os, "O_BINARY", 0))
    try:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("Input must be a regular file.")
        if info.st_size > limit:
            raise ValueError("Input exceeds the byte limit.")
        with os.fdopen(fd, "rb", closefd=False) as stream:
            data = stream.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Input exceeds the byte limit.")
        return data
    finally:
        os.close(fd)


def convert_bytes(mode: str, data: bytes) -> bytes:
    if mode not in ("encode", "decode"):
        raise ValueError("Choose encode or decode explicitly.")
    limit = PLAIN_LIMIT if mode == "encode" else CODED_LIMIT
    if len(data) > limit:
        raise ValueError("Input exceeds the byte limit.")
    # Neither utf-8-sig nor text-mode universal-newline translation is used.
    text = data.decode("utf-8", errors="strict")
    if mode == "encode":
        result = encode_lossless_tajik(text)
    else:
        result = decode_lossless_tajik(text, max_utf8_bytes=PLAIN_LIMIT)
    return result.encode("utf-8", errors="strict")


class CleanupFailure(OSError):
    def __init__(self, published: bool):
        self.published = published
        super().__init__("Temporary-file cleanup failed.")


def publish_new_file(target: Path, data: bytes) -> None:
    # Write a private sibling, then atomically create the requested name.
    # Link fails if any entry already exists, including a dangling symlink.
    # On filesystems lacking hard-link support, fail rather than overwrite.
    fd, temporary = tempfile.mkstemp(prefix=".layout-fixer-", dir=target.parent)
    published = False
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.link(temporary, target)
        published = True
    finally:
        try:
            os.unlink(temporary)
        except OSError as error:
            raise CleanupFailure(published) from error


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("encode", "decode"))
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args(argv)
    try:
        limit = PLAIN_LIMIT if args.mode == "encode" else CODED_LIMIT
        result = convert_bytes(args.mode, read_regular_file(args.input, limit))
        publish_new_file(args.output, result)
    except CleanupFailure as error:
        message = ("Output created, but temporary-file cleanup failed."
                   if error.published else "Output not created; temporary-file cleanup failed.")
        print(message, file=sys.stderr)
        return 2
    except FileExistsError:
        print("Output already exists; no file overwritten.", file=sys.stderr)
        return 1
    except (OSError, ValueError) as error:
        # Paths and input contents are not included in diagnostics.
        if isinstance(error, UnicodeError):
            message = "Input is not valid UTF-8."
        elif isinstance(error, OSError):
            message = "File could not be read or safely created."
        else:
            message = str(error)
        print(message, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
