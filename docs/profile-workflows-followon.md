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

The bundled profile table describes 47 main printable ANSI key positions and four modifier states (base, Shift, Caps Lock, Caps Lock + Shift). It excludes numpad, extra ISO keys, AltGr, dead keys and mobile keyboard variants. References: [Microsoft Tajik keyboard (00000428)](https://learn.microsoft.com/en-us/globalization/keyboards/kbdtajik), [Unicode CLDR Tajik](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/tg.html), [Russian](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/ru.html), and [US English](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/en.html). The shared profile table and JavaScript library are tested locally for parity. The candidate offers an explicit, separate browser preview, with custom JSON import and copy, without changing existing editor text. Desktop Chromium verified the separate preview and explicit import while offline on the predecessor candidate. This does not certify native Windows hardware key input or physical mobile keyboards.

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
