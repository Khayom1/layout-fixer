## Lossless file conversion (proposed; not yet released)

Run the optional UTF-8 file converter explicitly; it does not alter the interactive CLI:

```sh
python layout_file.py encode "input.txt" "encoded.txt"
python layout_file.py decode "encoded.txt" "restored.txt"
```

Encoding accepts up to 2 MiB of UTF-8 input. Decoding accepts at most 6,291,463 encoded bytes and restores up to 2 MiB. The converter preserves the original bytes, including a UTF-8 BOM, mixed line endings, NULs and supplementary Unicode characters. It validates the complete input before writing. An output must be a new path within an existing directory you control on a filesystem supporting hard links. The no-overwrite guarantee is for ordinary use; it is not a guarantee against hostile concurrent parent-directory changes. Existing output files, aliases and symbolic links are never overwritten. Unsupported filesystems fail safely rather than falling back to replacement. The temporary sibling is flushed and linked to the final name; this is not a guarantee of recovery after sudden power loss. If an output is created but temporary-file cleanup fails, the exit status is 2 and the diagnostic states that the output was created.

The tested Ubuntu/Python 3.12 runner passed 14/14 native fixtures. Windows Server 2025/Python 3.12 passed 13 of 14 discovered fixtures; FIFO was explicitly skipped because it was unavailable. The macOS job was canceled before setup twice; no macOS test executed and the native filesystem matrix did not pass. No additional retry is planned without a change in runner availability. FAT/exFAT, network or removable filesystems and privileged symlinks are not claimed supported merely by running on Windows or macOS. Results must distinguish skipped platform-specific fixtures from passing tests.

Native acceptance evidence: [filesystem validation run 51651603410](https://github.com/Khayom1/layout-fixer/actions/runs/51651603410), attempts 1 and 2. The tested checkout was the exact coordinated candidate tree `5e0c1db3c92a9abb74cd25f1c0717fcc24c5513d` (commit `9e907521917c449bd5b19cd1e37d46a44a35de73`). Documentation-only updates do not change the tested runtime bytes.
