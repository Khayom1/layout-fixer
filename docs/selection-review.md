# Review a selection or the last word

Layout Fixer can correct a small part of text without converting or replacing the entire document. The new controls are in the editor, not a system-wide keyboard hook.

1. Choose a conversion direction, or use AUTO for a supported Cyrillic selection.
2. Highlight exactly the text you want to correct. Choose **Preview selection**.
   Alternatively, place the caret after a complete word, optionally followed by whitespace, and choose **Preview last word**. This uses Unicode word segmentation and will not guess when the caret is inside a word. For punctuation-heavy keyboard sequences, explicitly select the relevant text instead.
3. Review the before and after text and direction. No source, result, clipboard or history change occurs until **Apply correction**.
4. Apply to replace only that range in the source. The old full-text result is cleared to prevent copying a stale result; the new text remains selected.
5. **Undo correction** restores the immediately preceding source and selection, prior result and its direction, within the same editor transaction. It is not a multi-step browser undo stack. A later input, conversion, mode change, clear, swap, successful import or paste, history-open, or composition start discards the undo snapshot. A new, cancelled, or refused preview does not consume the last correction's undo; applying a second correction replaces it with a new single undo.

The preview and undo snapshot remain in this tab's memory. Neither preview, apply nor undo writes a history entry or changes saved history; an ordinary subsequent full-text conversion follows the separate history privacy setting. No uploads, clipboard access, or cross-app actions are performed by these controls. Cancel clears the preview without modifying the draft. If the editor or captured selection changes before Apply, the preview is refused.

Review supports documents up to 2,097,152 UTF-16 units and review ranges up to 16,384 UTF-16 units. A selection cannot split a grapheme cluster (including combined letters and emoji). During an active IME composition the conversion shortcut and review actions do not convert unfinished text. AUTO uses the existing detector on the range alone, rather than inferring the language of the entire document. Nothing is automatically replaced.

These controls require a browser with `Intl.Segmenter`, textarea selection APIs, and matching editor markup. Older cached markup and browsers without these capabilities keep the ordinary whole-text workflow. The implementation has passing isolated Node editor-transaction fixtures; physical mobile selection handles, touch input, keyboard focus, screen-reader announcement, IME composition and offline upgrade must still be tested in actual browsers before release.

### Pending and unsuccessful ordinary imports (next candidate)

Starting an explicit clipboard paste or ordinary TXT read does not itself
change the editor. The existing selection preview and its single undo remain
available while a read is pending or if it fails. Newer ingest attempts
supersede older reads; an intervening editor edit, correction, undo or page
transition prevents a stale read from overwriting newer text. Only an accepted
replacement clears the preview and undo. This does not make an already
initiated OS clipboard or file read cancellable.

The next candidate adds four local transaction regressions and a synthetic
clipboard case in the native Chromium editor fixture. The latter is prepared
but not yet run on native Chromium or physical Android hardware.

### Ordinary TXT chooser admission (next candidate)

Opening Import admits a single chooser transaction before the platform file
selection. Each explicit opening owns a fresh hidden file input and an exact
editor/page/ingest generation. An older dialog's eventual change or cancel
cannot borrow a later dialog's authority, read a stale File, reset the newer
input or overwrite a newer draft. Cancel, page restoration and composition
retain the existing editor and undo. Only a still-current, validated file
read replaces the source. OS dialog cancellation and mobile browser lifecycle
still require native validation. Prepared Chromium fixtures intercept the picker
opening (no OS dialog) and use actual native input nodes, synthetic File data
or WebDriver disposable file selection; they are not physical picker evidence.

### Preserve undo through review (next candidate)

A new review can supersede a pending editor operation without erasing the
undo of the last actual correction. Cancel, empty selection and a refused
stale selection preserve the still-current snapshot. An intervening editor
change still invalidates it. The next actual correction replaces the snapshot;
no multi-step history or new persistence is introduced. Local transaction
fixtures cover this behavior; the native Chromium selection fixture includes
a prepared second-preview, empty-preview and exact-undo sequence. Native
execution and physical-device selection remain to be verified.


### Ordinary TXT download startup (local follow-on)

Ordinary Download continues to export the current normalized UTF-8 result,
not a lossless byte restoration. It now retains at most four temporary Blob
URLs while a browser starts a download, each for up to a one-second scheduled
window, with exact revocation on page exit. A later deliberate click may
retry after the window; repeated clicks do not accumulate unbounded URL
leases or create a queue. Allocation, anchor activation or scheduler failure
gives a localized English, Russian or Tajik uncertainty notice rather than
an uncaught exception or unverified saved-file claim. The editor, selection,
history and existing confirmed download bytes are unchanged. The bound is
on URL leases, not total memory or browser scheduling accuracy. A download
already handed to the browser cannot be undone by revoking a URL.

Local fixtures exercise denial, bounded repeated clicks, exact old timer
invalidation, page exit and fresh explicit retry. Prepared native Chromium
acceptance uses actual Blob URLs with synthetic anchor activation to count
the leases, in addition to earlier native exact-byte download verification.
Actual browser and device execution are still required.


### Ordinary text reader lifetime (local candidate)

The explicit Paste and ordinary TXT Import actions share a bound of four
unresolved clipboard/file read leases per mounted document. The most recent
admitted editor action still owns the right to replace the text. A rejected
fifth request does not consume a preview/undo, open another picker, or
supersede an admitted reader; it reports a localized wait status. A logical
cancellation, page exit or restoration does not release an operation until
its actual promise settles. No retry or new permission is added.

An observed hidden-document transition revokes pending read authority even
if the document becomes visible again before the promise settles. Fresh
hidden reads are refused. An explicitly opened picker may still return a
file when the same editor is visible again, provided its exact admission
has not otherwise been replaced; a hidden file change cannot start reading.
The existing two-MiB admission, fatal UTF-8 decode, newline/BOM handling,
history and undo behavior are unchanged. These bounds limit pending
application read requests, not browser/provider allocations or cancellation
capabilities. Synthetic DOM/clipboard/File adapter tests do not establish
physical picker behavior, OS clipboard access, actual BFCache restoration
or Galaxy A35 results.

### Ordinary editor action admission (local candidate)

Clear (both controls) and Swap do not overwrite the editor while IME
composition is active. They report a short localized instruction to finish
typing. Conversion retains its existing composition guard. Hidden or retired
documents cannot execute Clear, Swap, Convert (including the keyboard shortcut)
or selection preview/apply/cancel/undo actions. A visible document may accept
a fresh deliberate action; the denied click is never replayed automatically.
An unchanged prior preview/undo remains available for exact existing validation.
This is not a guarantee of the ordering of native keyboard or browser IME
events: the checks depend on the events and visibility observed by the document.
The synthetic lifecycle and composition tests are not native OS IME or device
validation.


### Tajik two-key conversion boundary (development follow-on)

The legacy English → Tajik mapping recognizes twelve case-sensitive two-key
sequences such as `~g` → `ғ`, consuming them before single keys. A Unicode
grapheme boundary between the two ASCII keys is therefore not necessarily a
conversion-token boundary. A manual selection preview now refuses if either
endpoint splits an actual recognized pair in the original editor text. It
does not widen the selection, guess a replacement, reinterpret a partial
key or consume a still-current undo. Selecting the entire pair remains
explicitly available. A standalone or unmatched tilde (including the first
tilde in `~~g`), noncontiguous keys separated by a combining or variation
mark, and the Russian mapping's distinct single-key behavior are unchanged.

All twelve pairs and both endpoints were covered with English, Russian and
Tajik feedback in isolated browser-shaped Node fixtures: three regressions
against the prior editor refused to pass; after the boundary guard, the same
tests pass, including full-pair apply, previous undo, exact surrounding text
and no saved history change. The prepared native WebDriver fixture checks
localized refusal, exact range and direction, successful full-pair Apply and
Undo. No Chrome, OS picker, physical IME or screen reader was executed for
this follow-on. Whole-text conversion, lossless/physical tools, saved history
policy and ranker integration are unchanged. Service-worker repinning and
native acceptance remain separate L3 work.


### Explicit keyboard-token preview (development candidate)

For a mistyped keyboard sequence such as `.,rf` (EN → RU) or `~g~i`
(EN → TJ), select the explicit English-source direction, place the caret
after the whole whitespace-separated token (or whitespace immediately
following it), and choose **Preview keyboard token (incl. punctuation)**.
Every character must be a mapped ASCII key for the explicit layout.
Mapped punctuation and complete Tajik two-key sequences are included
literally, not inferred as natural-language punctuation. The exact
before/after and direction still require deliberate Apply; use Cancel or
manual selection if punctuation was meant literally.

AUTO and Cyrillic-source modes do not enable this control. It refuses
a caret inside a token or a grapheme, an existing selection, an
unmapped/digit-containing or mixed-script token, partial Tajik pairs,
active composition, hidden/retired editor or oversized token/document.
The older Unicode **Preview last word** behavior is unchanged and
continues to refuse ambiguous adjacent punctuation. This is not a
language detector, ranker, automatic conversion or cross-app keyboard hook.
Existing selection, stale admission, Apply/Undo and no-history behavior
are reused. Native source fixture prepares all three labels, exact
punctuation/Tajik preview and compact 44px target/ARIA checks; no physical
device, OS clipboard, or native browser verification is claimed here.
