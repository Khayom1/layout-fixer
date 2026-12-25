# Editor browser acceptance

The isolated editor workflow runs a real installed Chromium/ChromeDriver with
synthetic text on a disposable loopback origin, without a service worker or
remote requests. It is intentionally independent of the PWA's offline fixture.
It checks native keyboard conversion, focus, explicit range and last-word
review, exact undo, whole-grapheme boundaries, browser File decoding, default Off and explicit tab-only
and local history, actual confirmation for replacing a nonempty draft, clear-history confirmation, and reload, and control reachability at
320px and 360px CSS viewports in English, Russian and Tajik.

The file input uses a synthetic browser `File` and DataTransfer, not an OS file
picker or private file. Native headless Chrome at narrow viewports is not a
physical Android/iOS check, real mobile selection handles,
IME hardware or screen-reader verification. An actual desktop page zoom of 200% is exercised separately. The offline/composed PWA workflow
remains separately required. The workflow logs the exact candidate and browser
version; results are limited to that tree.

## Proposed document-local clipboard coordination

The next candidate serializes explicit result-copy requests across the ordinary
editor and the physical keyboard preview. A pending operating-system request
cannot be undone; a second automatic write is refused, never queued or replayed.
Manual copy remains available. The coordinator stores only an opaque ownership
token in the current document, not text or history. The ordinary editor's legacy
fallback is limited to the original result or Copy control, with the same editor
revision, page epoch, value and observed focus epoch. It restores selection and
focus only while still owning the result. A late denial after focus moved does
not call the legacy clipboard route. Missing coordinator or unsupported route
fails closed to an explicit manual-copy message.

The new browser acceptance uses a synthetic clipboard adapter, never the OS
clipboard: it exercises cross-panel admission in both directions, stale denial
and focus preservation. Unit fixtures include delayed copies, no coordinator,
and observed focus ABA. Actual browser execution remains pending for this
candidate; no OS clipboard or mobile device result is claimed.
