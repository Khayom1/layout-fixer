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

## Proposed guarded editor ingest

Explicit clipboard paste and ordinary TXT import accept at most 2 MiB of
UTF-8 text. A rejected size, invalid UTF-8 file, missing buffer or delayed
read from a prior page session does not replace the current editor. Intake
does not start while the page is inactive or an input method is composing.
A new deliberate paste or file selection remains available after restoration.
The clipboard API may deliver a large string before the limit can be checked;
this is a processing limit, not a guarantee about OS clipboard allocation.

The native editor fixture uses synthetic page-transition and composition
events and a fake clipboard adapter, exercises rejected oversized UTF-8 paste
and explicit retry on the actual DOM. It does not access the system clipboard
or simulate complete native back/forward cache behavior. Native acceptance is
pending for this follow-on.

### Dispatched composition lifecycle correction (candidate)

The prior exact native editor run failed at the composition admission assertion
during a synthetic CompositionEvent sequence. The editor now subscribes to
compositionstart and compositionend using actual DOM event listeners instead
of depending on assignment to oncomposition properties. No ingest or review
guard is relaxed. The unit fixture uses EventTarget dispatch (not direct
invocation of a handler property); five checks failed on the old source and
all pass on the corrected source. The native fixture additionally witnesses
start/end separately, verifies both clipboard-read and chooser-open counters
stay unchanged during composition, confirms the input node and editor state
are retained, and requires a new chooser after composition ends. It uses
synthetic composition events, not a real OS keyboard IME. Fresh native
Chromium acceptance of this exact candidate remains required.

### History keyboard and accessible actions (local candidate)

History row actions carry localized, distinct ordinal names and refer to the
already visible preview, without adding the document text to action labels or
storage. The row controls have 40-pixel minimum hit targets. Keyboard focus
stays on the same surviving row and action when the list is rerendered; after
a successful deletion it moves to a non-destructive Open action (or to the
privacy selector when no row remains). A failed removal retains the exact
surviving row and focus, and a detached action cannot delete a newer rendered
row. Turning history Off hides the rows and does not enable storage.

The local tests exercise deletion, failed storage, language rerender,
detached controls, cross-tab Off and focus transfer. The separate native
Chromium fixture additionally exercises actual keyboard Enter, active
elements, accessible names/descriptions and target rectangles. It requires
a fresh exact hosted run; no screen-reader speech, mobile touch, OS-level
input, or physical-device result is claimed.
