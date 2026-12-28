# Physical profile file and configuration workflows (development candidate)

This candidate follows merged main dd37f8e5. These new workflows are not released and require fresh native filesystem and browser acceptance. The previous source already supports LF-TJ1 and physical-profile text preview.

For a local regular UTF-8 file, the development follow-on also supports a paired
input and output path:

```bash
python3 layout_profiles.py --source us --target tg --caps off \
  --input-file source.txt --output-file converted.txt
```

Both paths are required together. The reader refuses an observed identity, size or timestamp change while reading an identifiable input file or custom profile; this is an observed snapshot check, not protection against adversarial writers or later edits. On Windows, path and descriptor change-time fields may differ in Python 3.12. The reader reopens the selected regular file, checks common path metadata against its handle, and compares descriptor change-time observations without dropping that check. Native Windows and macOS acceptance is required for this correction. Input is capped at 2 MiB, output at 8 MiB,
and a custom profile file at 64 KiB. No existing output is overwritten.
BOM, CRLF, CR, LF and unrecognized code points remain subject to the same
physical mapping and UTF-8 rules, not a guarantee of reversibility. Ambiguity
counts go to stderr. The shared file writer checks complete bytes before
exclusive hard-link publication and reobserves the output identity afterward;
it requires a trusted directory/cooperative writers and a filesystem with
reliable metadata/hard-link support. If publication or cleanup cannot be
confirmed, status 2 tells you to check the directory; the CLI does not delete
unrelated files or guarantee power-loss recovery.

Select `us`, `ru` or `tg` for each layout. The original Caps Lock state defaults to `unknown`: where multiple possible key/modifier states imply different target characters, the converter preserves the original character and reports how many were ambiguous on standard error. Set `--caps off` or `--caps on` if you know the original state. For example, US `-` maps to Tajik `ғ` with Caps Lock off and `Ғ` with it on. Unrecognized characters, spaces and raw line endings are preserved. This is not translation, automatic language detection, or a guaranteed lossless codec.

The bundled profile table describes 47 main printable ANSI key positions and four modifier states (base, Shift, Caps Lock, Caps Lock + Shift). It excludes numpad, extra ISO keys, AltGr, dead keys and mobile keyboard variants. References: [Microsoft Tajik keyboard (00000428)](https://learn.microsoft.com/en-us/globalization/keyboards/kbdtajik), [Unicode CLDR Tajik](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/tg.html), [Russian](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/ru.html), and [US English](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/en.html). The shared profile table and JavaScript library are tested locally for parity. The candidate offers an explicit, separate browser preview, with custom JSON import and copy, without changing existing editor text. Desktop Chromium verified the separate preview and explicit import while offline on the predecessor candidate. This does not certify native Windows hardware key input or physical mobile keyboards. When the separate browser preview leaves ambiguous characters unchanged, expand **Review unresolved glyphs** to see the distinct source glyphs actually encountered, with their possible target glyphs and Unicode code points. The status counts occurrences; the disclosure counts distinct types. This is manual review only: choose the original Caps Lock state only if known, and otherwise leave ambiguities unchanged. The disclosure is not a guarantee of complete conversion or reversibility.

#### Verify a saved conversion (development follow-on)

Check an already saved result without writing a new file or changing editor history:

```bash
python3 layout_profiles.py --source us --target tg --caps off \
  --input-file source.txt --verify-output converted.txt
```

The verifier recomputes the chosen physical mapping using one validated profile
snapshot and compares exact UTF-8 bytes, including BOM, line endings and unmapped
characters. It exits 0 for a match, 1 for a mismatch, or 2 for invalid/unreadable
or observed changed input. It reports only a generic result and any ambiguity
count on standard error; standard output remains empty. Input is bounded to
2 MiB and saved output to 8 MiB. No file is created, overwritten or deleted.
Ordinary file access timestamps may change; these checks are not an atomic
two-file snapshot, proof of original keystrokes, a reversibility guarantee,
or a cryptographic authenticity check. The selected mapping and Caps Lock state
must be correct. Use trusted local files; concurrent edits can invalidate a result.

#### Pin the selected mapping before a conversion

The proposed profile identity command prints a compact JSON report without
reading document text:

```bash
python layout_profiles.py --source us --target tg --caps off --fingerprint
```

Copy the reported `sha256` into `--expect-fingerprint` when you run a later
conversion or saved-output verification. A different mapping is refused with
status 1 before document or destination access; an invalid argument or report
failure returns status 2. The versioned identity includes the ordered physical
keys, source and target IDs, selected Caps Lock state, and all four validated
rows of those two profiles. It excludes document text, unrelated profiles,
JSON formatting, and KLID. The same configuration snapshot is used for the
guard and conversion.

The standalone JavaScript engine exposes an asynchronous `fingerprint` method
using Web Crypto when available; ordinary conversion does not require it.
In the proposed physical preview, choose **Show mapping fingerprint** to reveal a read-only value for the selected configuration. The value is cleared when settings, input, imported layouts, or the page session change. No clipboard or sharing occurs automatically. Browser acceptance is still pending. A profile
fingerprint is an identifier, not a signature, encryption, proof of typing
accuracy or proof of software integrity. Only share it intentionally: a custom
configuration's hash can be correlated with other copies.

#### Inspect a mapping before using it

The proposed CLI can report the selected profile pair without reading a
document:

```bash
python layout_profiles.py --source us --target tg --caps unknown --inspect
```

The bounded JSON report lists deterministic changed and unchanged source
glyphs, ambiguous glyphs with candidate outputs, source glyphs that do not
return to the original after the reverse conversion (including the changed
subset), and glyphs outside the source profile that a reverse conversion
could change. For the bundled US → Tajik pair with unknown Caps Lock, the
report finds 94 source glyphs, 20 ambiguous, five reverse mismatches, zero
changed-source reverse mismatches, and 53 reverse-only risks. These are
configuration-specific character tests, not a guarantee of whole-file or
arbitrary Unicode reversibility. The report includes configuration glyphs,
not document text. Share a custom mapping report only intentionally.
Use `--expect-fingerprint` to require the previously selected configuration.
The standalone JavaScript converter exposes the same report via `inspect`. In the proposed physical keyboard preview, **Inspect mapping** displays a concise, localized summary, without reading editor text or replacing it. Changing input, settings or imported profiles clears that summary. The separate configuration fingerprint can be used to guard an explicit CLI operation. Browser acceptance of the new control remains pending.


## Preview responsiveness and clipboard coordination (development follow-on)

The physical-preview engine compiles the selected mapping in a bounded,
private configuration cache. It converts only effective changes or ambiguous
glyphs, preserving unmatched characters and the previous ambiguity semantics.
No user text is cached, and mapping fingerprints and inspection are unchanged.
The preview retains its 64 KiB UTF-8 input limit; the larger standalone-engine
measurements do not increase the interface limit. The proposed synthetic
offline-browser fixture checks the actual preview at that limit against an
independent mapping oracle. Browser timing is diagnostic, not a device claim.

Ordinary and physical-preview copy requests share one document-local flight.
A pending request blocks another write without queuing or automatically
retrying. A copy result is shown only while its source context remains current. The
ordinary editor permits legacy fallback only with its original focus context;
the manual selection route remains available. Clipboard permission
and OS behavior depend on the browser. Synthetic clipboard fixtures do not
certify actual hardware clipboard access.

## Proposed Python physical conversion performance

The next CLI engine candidate compiles effective changed or ambiguous glyphs
per profile pair (64 cached mapping metadata entries, no document or result
cache). Identical mappings return the exact unchanged text. Large text uses
three bounded samples to select a potential sparse path, then verifies the
match density before substitution using at most 32,769 match observations.
A deceptive sample falls back to the dense translation path. Small ambiguity
sets use bounded repeated native string counts; pathological larger custom
sets use one direct scan. These choices change only the implementation, not
the mapping, ambiguity definition, custom-profile validation or UTF-8
file/verification contract. Unpaired surrogate code points are preserved by
the in-memory API and still rejected by strict UTF-8 file boundaries.

On this desktop Python environment, nine paired 2 MiB synthetic measurements
per case showed median reductions for dense English-to-Tajik (146.5 to
60.1 ms), mixed unknown Caps Lock (185.9 to 116.0 ms), sparse English
(125.5 to 13.6 ms), sparse Tajik (148.8 to 13.6 ms), and a deliberately
deceptive sample with dense unsampled regions (155.4 to 90.3 ms).
An exact same-profile no-op avoided a full scan. The 10 KiB p95 observations
were noisy, including a dense-ambiguity regression, so no universal latency
claim is made. Every measured output and ambiguity count matched the exact
previous engine. Independent key-table fixtures cover all built-in pairs,
custom astral glyphs, large ambiguity sets, thresholds and deceptive samples.
Windows/macOS revalidation, actual device performance, browser/UI latency and
overall product superiority remain unverified for this candidate.

### Explicit single selection in the physical CLI (local follow-on)

Specify each named option at most once. A repeated source, target, Caps Lock
state, custom profile path, input/output/verification path, fingerprint guard,
or report switch is rejected before opening configuration or document data,
checking destinations, or waiting for stdin. The same rule applies to
`--option value` and `--option=value`, even when the repeated values agree.
A single omitted Caps Lock state still defaults to `unknown`; valid single
selections, exact byte verification, and isolated redirected/report operation
are unchanged. Existing legacy conversion already requires one direction and
one pair of named paths.

The local synthetic tests instrument all duplicate-option forms to prove no
mapping/document/destination admission, exercise normal equals-form/default
selection, and keep stdin open during a real isolated CLI rejection. No
private path values are printed for the duplicate error. Native Windows,
macOS and Linux acceptance of this follow-on remains separate.


### Paired saved-output verification admission (local follow-on)

The physical CLI verifier first observes metadata for both the selected
source and candidate before reading either document. A missing, known
non-regular, unidentified, denied or oversized candidate therefore cannot
trigger a private source read or conversion. Each subsequent read must
match its own original path observation before opening, and the actual
regular-file handle before reading. The candidate cannot be substituted
between the source read/conversion and comparison without rejection of an
observed identity change, even if the replacement has the same bytes.
The existing complete bounded descriptor reads, Windows path/handle
time distinction and final pair identity checks remain in force.

Verification still never modifies either file, compares exact conversion
bytes, reports status 0 for a match, 1 for a stable mismatch, and 2 for
unavailable/invalid/changed observations. This is not an atomic snapshot
or a hostile-directory race guarantee, and is not a promise of crash or
concurrent writer protection. Local synthetic Linux tests and simulated
Windows metadata checks cover the new admission; native Windows/macOS
execution is still required.


### Physical named-output admission (local follow-on)

The physical named-file conversion uses the same destination preflight as
legacy and lossless file conversion. It observes absence with `lstat`, rejecting
an existing directory entry (including a dangling symlink), unavailable
metadata, invalid path or unavailable/non-directory parent before reading
the selected document. An unavailable destination is not treated as an
absent destination. The existing status-two setup rejection is preserved;
the exclusive hard-link publication still arbitrates concurrent occupancy
and retains its existing no-overwrite, readback and cleanup semantics.
The preflight does not reserve a pathname or certify a hostile directory.
Native Windows and macOS execution is still required.

### Physical redirected descriptor admission (local follow-on)

The standalone physical CLI checks POSIX descriptor access modes before
reading stdin. A read-only stdout is not a usable output even if its stat
succeeds; it now returns status 2 without reading or waiting for source
bytes. Write-only, directory and Linux path-only input descriptors also
fail closed. The check uses metadata only, performs no probe read/write,
and preserves isolated Python operation, interactive terminal output,
named-file/verification behavior and valid redirected conversion. It does
not promise that a later output write cannot fail. Local Linux synthetic
fixtures cover the observed idle-pipe regression; macOS and Windows
native execution remains pending. Windows continues using its existing
descriptor and binary-mode checks, not the POSIX access-mode check.

The same redirected conversion also rejects an observed shared regular-file
identity between stdin and stdout before reading. Duplicated handles, separate
opens and hard-link aliases cannot append to or overwrite their own input when
the descriptors identify the same file. Distinct files and pipes remain valid.
Where open-file identity is unavailable, detection is not guaranteed; this
cannot undo earlier shell truncation. Use the named-file workflow for
no-overwrite publication. Native platform verification is required.

Physical conversion, verification and metadata reports refuse an observed regular-file identity match between stderr and a selected source, output, verification candidate or custom profile, returning status 2 without a diagnostic or content read. This protects recognized non-truncating redirections and hard-link aliases after successful argument parsing. It cannot undo truncation performed by the shell before launch, guarantee identity where the operating system does not expose it, or prevent every concurrent rename. Do not redirect diagnostics to any selected file.

Redirected physical conversion refuses an observed regular-file identity shared
by stderr and either stdin or stdout before reading the mapping or document.
Metadata reports likewise refuse stderr sharing their regular-file stdout.
The rejection is silent (status 2), preventing diagnostics from contaminating
a known conversion/report file. Distinct streams and ordinary pipe/terminal
redirection retain their behavior; prior shell truncation and unknown identity
are not covered.

Physical redirected conversion and metadata reporting also refuse stdout
when its observed regular-file identity matches the selected custom JSON
profile. The check precedes the profile read and conversion/report writes;
it cannot undo prior shell truncation or identify unexposed file identities.
Named-file conversion and read-only verification do not write stdout.

### Early custom-profile stream admission (local follow-on)

For redirected physical conversion and the inspection/fingerprint reports,
known unavailable stream descriptors now return status 2 before reading
even a selected custom JSON profile. On POSIX this includes read-only output
descriptors; no read or write probe is used. The same redirected descriptor
checks still run again after mapping preparation and before document input.
A valid output with an expected fingerprint mismatch retains status 1;
valid terminal output, isolated Python operation, explicit in-process
diagnostic captures and named-file/verification mapping order are unchanged.
This prevents unnecessary local configuration I/O on an observed unavailable
stream; it is not a data-disclosure claim or a promise that a later write
succeeds. Windows retains its existing available-descriptor/binary-mode
behavior without guessing POSIX access flags. Local synthetic tests use
actual descriptors and a read witness; fresh native platform execution is
required for new platform claims.

### Explicit physical-panel foreground admission (local follow-on)

The physical panel requires a visible, mounted page for explicit Import,
Remove, Clear, Preview, Inspect and Fingerprint actions, in addition to the
existing Copy admission. Retired-page input/composition events cannot revive
composition state after the existing pagehide privacy reset. Hidden native
file chooser return remains a separate one-time admission rule: a chooser may
hide the page, but no hidden selection or hidden pending read stages JSON.

A fingerprint request retains its exact single-flight owner until the actual
digest promise settles, even after input/configuration changes, clear,
visibility changes or pagehide. Such revocation clears pending disclosure;
an observed hidden-visible round trip cannot publish the old result.
A fresh visible action must be explicit, and a never-settling digest remains
busy rather than creating unlimited additional work. The lazy loader similarly
does not start on hidden/retired clicks or open/focus on a delayed load whose
visibility scope was invalidated. Already loaded tools can be opened again
by an explicit visible click.

Only the immutable panel UI suffix and loader admission change; the physical
conversion engine and canonical fingerprint computation are byte-exact.
The new immutable assets, index and fixture manifest require a coordinated
service-worker repin by L3. This local source and synthetic browser-test
fixture does not claim native browser, OS IME, physical keyboard, clipboard
or device acceptance.


### Discover a validated profile catalog (CLI follow-on)

The metadata-only discovery command lists the exact built-in Windows
identifiers and the optional custom profile identifiers before choosing a
source/target pair. It neither reads stdin nor converts, fingerprints or
writes a selected document. An invalid custom file fails as a whole; the
existing observed descriptor/alias admission after successful argument
parsing and strict UTF-8 JSON validation are reused. Shell truncation before
launch remains outside these checks. Only an optional `--profiles` file is allowed with this mode;
source, target, Caps Lock, fingerprint and document options are rejected.

```bash
python3 layout_profiles.py --list-profiles
python3 layout_profiles.py --list-profiles --profiles tests/fixtures/tj-xkb-basic-evdev.json
```

The stable `LF-PROFILE-CATALOG-1` JSON object contains `positionCount`,
`capsModes` and `profiles` records with `id`, `origin` and `klid`.
Bundled IDs are in US, Russian, Tajik order with origin `windows-bundled`
and their exact validated KLIDs. Custom IDs follow in lexical order,
origin `custom`, `klid: null`; the program never guesses an OS keyboard
or exposes glyph rows. The existing TJ-XKB fixture represents the pinned
local evdev/pc105/tj/basic observation (47 shared positions, four states);
its Caps Lock Backslash difference from the bundled Windows Tajik map is
intentional. This is an explicit custom configuration example, not proof
of all Linux, ISO, AltGr or mobile keyboard variants.

An exact pair/fingerprint remains a separate deliberate operation. No
default table, selected mapping, fingerprint schema, browser shell or
native keyboard behavior changes. Fresh native CLI acceptance is required.
