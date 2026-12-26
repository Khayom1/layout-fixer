## Lossless file conversion (available on main)

Run the optional UTF-8 file converter explicitly; it does not alter the interactive CLI:

```sh
python layout_file.py encode "input.txt" "encoded.txt"
python layout_file.py decode "encoded.txt" "restored.txt"
```

Encoding accepts up to 2 MiB of UTF-8 input. Decoding accepts at most 6,291,463 encoded bytes and restores up to 2 MiB. The converter preserves the original bytes, including a UTF-8 BOM, mixed line endings, NULs and supplementary Unicode characters. It validates the complete input before writing. An output must be a new path within an existing directory you control on a filesystem supporting hard links. The no-overwrite guarantee is for ordinary use; it is not a guarantee against hostile concurrent parent-directory changes. Existing output files, aliases and symbolic links are never overwritten. Unsupported filesystems fail safely rather than falling back to replacement. The temporary sibling is flushed and linked to the final name; this is not a guarantee of recovery after sudden power loss. If an output is created but temporary-file cleanup fails, the exit status is 2 and the diagnostic states that the output was created.

### Native test evidence

The merged December 25 candidate's native file suite passed on Ubuntu (14/14)
and macOS (14/14). Windows Server 2025 passed 13 of 14 discovered cases; the FIFO
case was explicitly skipped because that platform did not expose the required
FIFO support. The separate redirected batch suite passed 14/14 on Linux,
13 with one Linux-only case skipped on macOS, and 12 with two platform-specific
cases skipped on Windows Server 2025.

[Filesystem validation run 51791425349](https://github.com/Khayom1/layout-fixer/actions/runs/51791425349)
tested checkout [79b8ded](https://github.com/Khayom1/layout-fixer/commit/79b8ded55c8ea5a9d5bc4af43daf399db3d4dc1d).
GitHub reports the same tree `ce7afeda111064d8162dfaafaf22c2c8595ec61f` for that tested
integration checkout and published main [dd37f8e](https://github.com/Khayom1/layout-fixer/commit/dd37f8e5bc3e091f1dddfcec8cbf257a55665892).
This establishes the merged candidate's test scope, not a separate workflow on main,
a packaged release, or a production deployment. FAT/exFAT, network or removable
filesystems, privileged symlinks, and physical mobile devices are not established
by the desktop runner results. Platform-specific skips are not passing tests.

### Browser LF-TJ1 picker lifetime (local follow-on)

Selecting a new file explicitly relinquishes the previous selection and
download result. The current file control is armed by an explicit picker
activation and consumed on its first selection; mode changes, Cancel,
disclosure closure, and page exit revoke it. A detached or unarmed
selection cannot stage private input or consume a newer picker. A picker
may temporarily hide the page and return while visible, but ongoing
reads or worker operations are cancelled when the page becomes hidden.
The replacement input preserves the original label and description,
with focus restored only when it owned focus and the panel remains open.
Conversion and download still require separate explicit actions; no
editor or history writes, codec changes, or automatic download.

Local tests use a browser-shaped DOM with an actual Node worker and
synthetic byte fixtures. A native Chromium acceptance fixture arms the
real HTML input, assigns a real File with WebDriver, and dispatches a
detached File/DataTransfer event. It does not claim that an OS chooser,
mobile device, or assistive technology has been tested. The new
immutable bundle and offline shell require exact native integration
validation before release.
