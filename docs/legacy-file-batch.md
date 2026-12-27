# Explicit legacy conversion with named files

The ordinary layout conversion CLI also accepts a pair of explicit UTF-8
file paths, instead of shell redirection. This is useful when converting a
document into a separate new file while avoiding shell truncation of an
existing output.

```text
python layout_fixer.py --direction ru_en --input-file "source file.txt" --output-file "converted file.txt"
```

This example uses Python on PATH. It avoids shell redirection, including the
unsupported `<` recipe in native PowerShell. Shell-specific execution has not
been verified here.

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
without support fail rather than use a replacement fallback. Microsoft's
[filesystem comparison](https://learn.microsoft.com/en-us/windows/win32/fileio/filesystem-functionality-comparison)
lists hard-link support for NTFS, but not exFAT or FAT32. If publishing an output
there is refused, try a new filename in a private local NTFS directory instead.
Do not replace the source file or weaken no-overwrite publication. This is an
output-filesystem requirement, not a blanket ban on removable-drive inputs. The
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

The baseline named-file capability is in `main`, with synthetic exact-byte,
input-limit, existing destination, dangling symlink, argument admission and
no-clobber race fixtures. Subprocess CI is not proof of native PowerShell 5.1
or 7 execution or physical removable-drive compatibility. PowerShell's
[native redirection behavior](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_redirection#redirecting-output-from-native-commands)
changed in 7.4; use the named-file command for bytes rather than a generic
text pipeline. The hardening sections below describe the exact P42 source tree
(`cee79656a11490dc2446661f0f9f8a2c6ec741ed`) tested in
[PR #11](https://github.com/Khayom1/layout-fixer/pull/11); see that pull
request for its integration status. Fresh exact-head acceptance remains
required for later changes. No device or filesystem performance claim is made.

### Selected input preflight

The shared named-file readers first inspect the selected path and reject a
known non-regular, unidentified or oversized file before opening it. Before
reading any content, the opened regular handle must match the observed path
identity and byte metadata. The complete bounded read retains the original
descriptor and final selected-path checks. On Windows the first comparison
uses the fields common to path and descriptor observations; the exact
descriptor change-time checks after opening remain in force. A stable
symlink to an identifiable regular input remains usable, where supported.

This applies to legacy named-file conversion, LF-TJ1 conversion, physical
file conversion, saved-output verification and custom-profile files. It
reduces accidental access to known special files; it does not certify an
adversarial parent-directory race. A path changed to a special entry between
metadata check and open can still have OS-specific behavior, particularly
where nonblocking open is unavailable. Use directories you control.
The local Linux regressions instrument known non-regular/oversize paths and
observed handle substitution to require rejection before content read.
The exact P42 [native filesystem matrix](https://github.com/Khayom1/layout-fixer/actions/runs/51988107511)
completed successfully: Ubuntu 110 passes, macOS 108 passes and 2
platform-specific skips, Windows 99 passes and 11 platform-specific skips.
This is subprocess evidence, not a native PowerShell or physical-drive test.

Both the explicit legacy named-file command and the
`layout_file.py encode/decode INPUT OUTPUT` lossless command share the same
destination admission: an observed existing entry (including a dangling
symlink), unavailable destination metadata, or a missing/non-directory
parent fails before private input is read. The final exclusive publication
remains authoritative if a destination appears concurrently; the preflight
does not reserve the path or establish adversarial-directory safety.
The legacy command returns status 1 for these destination rejections,
without printing the selected path or document contents.

### Redirected descriptor admission

On POSIX, the binary redirected legacy CLI checks actual descriptor access
modes before reading stdin, in addition to the existing metadata and
blocking-input checks. A read-only stdout, write-only stdin, known directory
or Linux path-only input descriptor is rejected with status 2, without a
probe write or document read. This also applies to the standalone isolated
Python invocation. A real output failure can still occur after valid
admission (for example, a pipe closes or disk fills); no preflight can
reserve a destination or undo shell redirection. Windows retains the
existing metadata/binary-mode checks; its native access-mode behavior
is not certified by this POSIX fixture.

Both redirected descriptors are also checked for an observed shared regular
file identity before reading. Duplicated descriptors, independently opened
handles and hard-link aliases with the same identifiable device/inode are
rejected with status 2. Distinct files and pipes remain supported. Where
descriptor identity is unavailable, aliases cannot always be detected.
This cannot undo truncation performed by a shell before the CLI starts;
use the named-file no-overwrite command for documents you need to preserve.

Named-file conversion also refuses a recognized match between stderr and
either selected regular file, returning status 2 silently before reading
input bytes. The same protection applies to LF-TJ1 file conversion.
This is a metadata check after successful argument parsing, not a guarantee
against prior shell truncation, unavailable identity or concurrent renames.
Always redirect diagnostics to a separate destination.

Redirected conversion also rejects stderr sharing an observed regular-file
identity with stdin or stdout. It returns status 2 silently before reading or
writing the conversion streams. Separate pipes and terminals retain normal
behavior; this cannot undo shell truncation or guarantee unknown identities.
