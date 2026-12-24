## Lossless file conversion (proposed; not yet released)

Run the optional UTF-8 file converter explicitly; it does not alter the interactive CLI:

```sh
python layout_file.py encode "input.txt" "encoded.txt"
python layout_file.py decode "encoded.txt" "restored.txt"
```

Encoding accepts up to 2 MiB of UTF-8 input. Decoding accepts at most 6,291,463 encoded bytes and restores up to 2 MiB. The converter preserves the original bytes, including a UTF-8 BOM, mixed line endings, NULs and supplementary Unicode characters. It validates the complete input before writing. An output must be a new path within an existing directory on a filesystem supporting hard links. Existing output files, aliases and symbolic links are never overwritten. Unsupported filesystems fail safely rather than falling back to replacement. The temporary sibling is flushed and linked to the final name; this is not a guarantee of recovery after sudden power loss. If an output is created but temporary-file cleanup fails, the exit status is 2 and the diagnostic states that the output was created.

Linux/Python 3.12 acceptance is recorded; Windows and macOS require native CI on their actual filesystems. FAT/exFAT, network or removable filesystems and privileged symlinks are not claimed supported merely by running on Windows or macOS. Results must distinguish skipped platform-specific fixtures from passing tests.
