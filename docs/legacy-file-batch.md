# Explicit legacy conversion with named files (draft)

The ordinary layout conversion CLI also accepts a pair of explicit UTF-8
file paths, instead of shell redirection. This is useful when converting a
document into a separate new file while avoiding shell truncation of an
existing output.

```sh
python layout_fixer.py --direction tj_en --input-file "input.txt" --output-file "corrected.txt"
```

Run the ordinary command from a checkout containing the sibling
`layout_file.py` helper. Python isolated mode (`-I`) that excludes sibling
imports fails closed in named-file mode; the redirected mode still works.

Choose one of `ru_en`, `en_ru`, `tj_en` or `en_tj` explicitly.
Specify each path once; the named-file mode does not read stdin or write
converted text to stdout. It accepts at most 2 MiB of valid UTF-8 bytes,
preserving BOM and newline/control bytes under the selected legacy
conversion contract. Layout conversion is not necessarily reversible;
use the separate LF-TJ1 codec for exact byte round trips.

The output must be a new file in an existing directory that you control,
on a filesystem supporting the shared exclusive hard-link publication
helper. Existing files, aliases, symlinks and directories are never
overwritten. The input must be an identifiable regular file with the
same bounded observed metadata before and after reading. Filesystems
without support fail rather than use a replacement fallback. The
readback and no-overwrite checks are for cooperative writers in a
trusted directory, not a security guarantee against hostile concurrent
directory changes or a guarantee of sudden-power-loss recovery.

Status 0 indicates the file was created; 1 indicates a known destination
rejection or safe creation failure; 2 indicates an input/setup failure,
or a publication/cleanup state requiring attention. If cleanup fails
after publication, the diagnostic explicitly says the output was created.
No document contents or file paths are printed in runtime diagnostics.
Existing redirected stdin/stdout and the interactive menu remain
unchanged.

This candidate has local synthetic exact-byte, input-limit, existing
destination, dangling symlink, argument admission and no-clobber race
fixtures. Fresh Windows/macOS/Linux native CI is required before
integration; this document is not a claim of released functionality or
physical-device performance.
