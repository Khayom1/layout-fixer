"""Explicit lossless UTF-8 file conversion, never overwriting existing files."""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import stat
import sys
import tempfile

from layout_fixer import LOSSLESS_TJ_HEADER, encode_lossless_tajik, decode_lossless_tajik, _named_diagnostic_alias

PLAIN_LIMIT = 2 * 1024 * 1024
CODED_LIMIT = PLAIN_LIMIT * 3 + len(LOSSLESS_TJ_HEADER.encode("ascii"))


def _input_identity(info):
    return (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns)


_WINDOWS = os.name == "nt"


def _selected_identity(path):
    # CPython 3.12 on Windows uses birth time for stat(path).st_ctime,
    # but change time for fstat(fd).st_ctime. Compare the same kind of
    # observation without dropping change-time checks on the open handle.
    info = os.stat(path)
    if not _WINDOWS:
        return _input_identity(info)
    if not stat.S_ISREG(info.st_mode) or not info.st_ino:
        raise ValueError("Selected file identity is unavailable.")
    fd = os.open(path, os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) |
                 getattr(os, "O_BINARY", 0))
    try:
        selected = os.fstat(fd)
        # Match the common metadata before using the descriptor's change time.
        # A path that cannot be matched to the reopened handle fails closed.
        if (not stat.S_ISREG(selected.st_mode) or not selected.st_ino or
                _input_identity(info)[:4] != _input_identity(selected)[:4] or
                _input_identity(os.stat(path))[:4] != _input_identity(selected)[:4]):
            raise ValueError("Selected file identity changed.")
        return _input_identity(selected)
    finally:
        os.close(fd)


def read_regular_file(path: Path, limit: int) -> bytes:
    # Nonblocking open avoids hanging on a FIFO on platforms that provide it.
    # A stable observation is required; this cannot certify an adversarial writer
    # or a change that occurs after the selected input has been read.
    # Reject a known special/oversized file before opening it, then match
    # the selected path to the actual handle before any content read.
    selected = os.stat(path)
    if not stat.S_ISREG(selected.st_mode) or not selected.st_ino:
        raise ValueError("Input must be an identifiable regular file.")
    if selected.st_size > limit:
        raise ValueError("Input exceeds the byte limit.")
    selected_identity = _input_identity(selected)
    fd = os.open(path, os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) |
                 getattr(os, "O_BINARY", 0))
    try:
        before = os.fstat(fd)
        if not stat.S_ISREG(before.st_mode) or before.st_ino == 0:
            raise ValueError("Input must be an identifiable regular file.")
        if before.st_size > limit:
            raise ValueError("Input exceeds the byte limit.")
        identity = _input_identity(before)
        # Windows path ctime may be creation time, unlike descriptor
        # change time. Preserve the full same-handle/post-read checks.
        if (selected_identity[:4] if _WINDOWS else selected_identity) != (identity[:4] if _WINDOWS else identity):
            raise ValueError("Input changed during read.")
        with os.fdopen(fd, "rb", closefd=False) as stream:
            data = stream.read(limit + 1)
        if (len(data) != before.st_size or len(data) > limit or
                _input_identity(os.fstat(fd)) != identity or
                _selected_identity(path) != identity):
            raise ValueError("Input changed during read.")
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


class PublicationUncertain(OSError):
    """The observed private/output path identity changed; do not guess-delete."""
    pass


def _same_file(info, origin, links, size=None, stamp=None):
    return (stat.S_ISREG(info.st_mode) and info.st_ino != 0 and
            (info.st_dev, info.st_ino) == (origin.st_dev, origin.st_ino) and
            info.st_nlink == links and (size is None or info.st_size == size) and
            (stamp is None or info.st_mtime_ns == stamp))


def _verify_path(path, origin, links, size=None, stamp=None):
    try:
        info = os.lstat(path)
    except OSError as error:
        raise PublicationUncertain("File identity could not be confirmed.") from error
    if not _same_file(info, origin, links, size, stamp):
        raise PublicationUncertain("File identity or contents changed.")
    return info


def _check_readback(path, origin, data, stamp):
    descriptor = os.open(path, os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) |
                         getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0))
    try:
        if not _same_file(os.fstat(descriptor), origin, 1, len(data), stamp):
            raise PublicationUncertain("Temporary output identity changed.")
        with os.fdopen(descriptor, "rb", closefd=False) as stream:
            for offset in range(0, len(data), 65536):
                expected = data[offset:offset + 65536]
                if stream.read(len(expected)) != expected:
                    raise OSError("Temporary output readback did not match.")
            if stream.read(1):
                raise OSError("Temporary output length changed.")
        if not _same_file(os.fstat(descriptor), origin, 1, len(data), stamp):
            raise PublicationUncertain("Temporary output identity changed.")
        _verify_path(path, origin, 1, len(data), stamp)
    finally:
        os.close(descriptor)


def publish_new_file(target: Path, data: bytes) -> None:
    # This is a bounded check on a trusted directory with cooperative writers,
    # not a security guarantee against another process sharing the same UID.
    fd, temporary = tempfile.mkstemp(prefix=".layout-fixer-", dir=target.parent)
    try:
        origin = os.fstat(fd)
    except OSError as error:
        # Cannot establish ownership; close the descriptor, but leave the
        # pathname alone instead of guessing which entry owns it now.
        try:
            os.close(fd)
        except OSError:
            pass
        raise PublicationUncertain("Temporary output ownership unavailable.") from error
    published = False
    uncertain = False
    stamp = None
    try:
        with os.fdopen(fd, "wb") as stream:
            if not _same_file(origin, origin, 1, 0):
                raise PublicationUncertain("Temporary output ownership unavailable.")
            if stream.write(data) != len(data):
                raise OSError("Incomplete temporary output write.")
            stream.flush()
            os.fsync(stream.fileno())
            if not _same_file(os.fstat(stream.fileno()), origin, 1, len(data)):
                raise PublicationUncertain("Temporary output changed during write.")
        stamp = _verify_path(temporary, origin, 1, len(data)).st_mtime_ns
        _check_readback(temporary, origin, data, stamp)
        os.link(temporary, target)  # fails on any existing directory entry
        published = True
        _verify_path(temporary, origin, 2, len(data), stamp)
        _verify_path(target, origin, 2, len(data), stamp)
    except PublicationUncertain:
        uncertain = True
        raise
    finally:
        if not uncertain:
            # Only unlink the exact owned temporary entry. If an operation
            # succeeded ambiguously or someone replaced an entry, leave it.
            _verify_path(temporary, origin, 2 if published else 1)
            try:
                os.unlink(temporary)
            except OSError as error:
                raise CleanupFailure(published) from error
            if published:
                _verify_path(target, origin, 1, len(data), stamp)


def preflight_new_output(target: Path) -> None:
    """Require an observed absent entry and an existing parent directory."""
    # Unlike lexists, lstat distinguishes absence from metadata errors.
    # This is admission only; the exclusive link still arbitrates races.
    try:
        try:
            os.lstat(target)
        except FileNotFoundError:
            pass
        else:
            raise FileExistsError
        if not stat.S_ISDIR(os.stat(target.parent).st_mode):
            raise NotADirectoryError("Output parent is unavailable.")
    except ValueError as error:
        # An invalid path (e.g. an embedded NUL supplied by an in-process
        # caller) is an unavailable destination, not a document error.
        raise OSError("Output destination is unavailable.") from error


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("encode", "decode"))
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args(argv)
    if _named_diagnostic_alias((args.input, args.output)):
        return 2
    try:
        preflight_new_output(args.output)
        limit = PLAIN_LIMIT if args.mode == "encode" else CODED_LIMIT
        result = convert_bytes(args.mode, read_regular_file(args.input, limit))
        publish_new_file(args.output, result)
    except PublicationUncertain:
        print("Output or temporary cleanup could not be verified; check the selected directory.", file=sys.stderr)
        return 2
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
