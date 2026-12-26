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

### Literal input and mobile keyboard hints (local candidate)

The ordinary source, physical preview input and profile JSON fields explicitly
request no autocorrection, capitalization, autofill or spellchecking. They
remain editable, labeled textareas with the regular text keyboard and
deliberate uppercase, paste and input-method composition retained. These are
browser hints, not a guarantee that a particular keyboard honors them.
The physical-key conversion depends on exact case: with original Caps Lock Off,
the US-to-Tajik input `wso-=m` maps to `қҷҳғӯӣ`, while `Wso-=m` maps to
`Қҷҳғӯӣ`. Preview remains deliberate; the ordinary editor is not changed.

The local source fixture checks all three fields and both case mappings. The
prepared native Chromium check reads the actual attributes in EN/RU/TG and
uses desktop WebDriver input for both types of text. It does not establish
mobile autocorrection or capitalization behavior. Before a device claim,
record Galaxy A35 OS, browser and keyboard versions, then independently test
typing versus pasting both strings into the ordinary and physical fields,
intentional uppercase, typing/pasting valid case-sensitive profile JSON and
composition finish/cancel. Record whether advice is honored without changing
keyboard settings, whether captured source and preview are exact, and repeat
with the installed PWA separately. No personal text should be used. Actual
device and native browser results for this candidate remain pending.

### Physical-panel composition admission (local candidate)

The editable physical-key input and custom JSON fields observe composition
start/end and intermediate input events. Starting physical input composition
invalidates the previous preview and its copy receipt before any intermediate
text can be converted. Preview stays blocked until composition ends or an
explicitly noncomposing input arrives, and requires a fresh deliberate action.
The ordinary editor and selected mapping are not rewritten by composition.

Starting JSON composition cancels a pending file-read ticket immediately,
even before an input event. Import and file staging cannot overwrite composing
text; explicit Clear/Remove cannot discard a draft while an input method is
active. An intermediate `insertCompositionText` event is treated as composing,
even with a false flag; an explicit noncomposing input recovers a missing end
event. Page exit clears the temporary panel as before. No automatic preview,
import or copy is initiated.

The local source fixtures exercise exact prior preview invalidation, delayed
file completion, cancellation, explicit final input and preservation of
profiles/drafts. The prepared native Chromium editor fixture dispatches
synthetic composition events on real textareas and checks the actual
disabled controls, same focus and explicit subsequent preview; it is not a
real OS IME or physical A35 result. The newly hashed physical UI bundle and
loader must be part of a newly pinned complete offline shell; prior P30/P31
assets remain intact for upgrade acceptance.

### Native profile chooser lifetime (local follow-on)

A local JSON selection is admitted only after opening the current labelled
file control on an active, visible page. The native selection is consumed
once: the old element is retired before bytes are read, so a delayed change
from a detached chooser cannot overwrite the current JSON draft. JSON
editing, composition, importing, clearing, cancellation or page exit
revoke the old choice. A second activation of an unresolved picker retires
it and asks for another deliberate choice, rather than assuming that an
old native change belongs to a new opening. Focus is restored only if the
retired input actually held focus. The fresh input preserves its label and
accept restrictions.

A native picker may temporarily hide the page; a selection returned after
the same page becomes visible may still be admitted. No read starts on a
hidden or inactive page, and hiding an already-started read invalidates
its result. No file is automatically imported, stored or transmitted.

Local synthetic cases exercise exact node admission, one-shot completion,
cancel/reopen/page exit, visibility and stale file reads. A prepared native
Chromium fixture uses a synthetic activation solely to avoid opening the
platform dialog before WebDriver file assignment, plus an actual DOM stale
file test. Neither proves a physical OS picker, Galaxy A35 behavior or real
clipboard access. The current hosted shell is unchanged; L3 must repin the
new immutable panel/loader and re-run the native matrix.

### Layout punctuation at last-word boundaries (local follow-on)

For explicit EN → RU and EN → TJ, ordinary word segmentation can omit punctuation that represents a physical-key letter or a Tajik legacy-code prefix. The last-word preview now refuses an ambiguous boundary and asks for an explicit full selection in English, Russian, or Tajik. The adjacent grapheme is inspected as a unit, including a punctuation key followed by combining or variation marks. It never expands into nearby prose punctuation, changes AUTO, or discards an otherwise valid undo. Full selection retains the exact existing conversion mapping. The native fixture covers `.,rf`, `[kt,`, and `~g`, localized refusal, explicit full selection and previous undo; it does not claim physical keyboard/IME validation until the actual browser matrix runs.

### Ordinary editor clipboard visibility (local follow-on)

An ordinary editor Copy is admitted only while its document is active and
visible. An observed hidden transition revokes the current copy's feedback
and legacy copy fallback, including when the tab becomes visible again
before an asynchronous clipboard request settles. The existing document
clipboard lease remains occupied until that actual request finishes, so a
new explicit copy cannot overlap it. The already-submitted browser/OS
clipboard operation cannot be revoked by this UI. The editor's text,
result, selection and focus are not rewritten by a stale completion.

The prepared native DOM fixture supplies a fake clipboard adapter and
synthetic hidden transitions, checks the rejected/fulfilled outcomes and
ordinary visible retry, and never accesses the user's clipboard. Actual
browser/OS clipboard behavior remains to be tested.

The physical-preview Copy control likewise admits a write only while the
document is active and visible. Observed hiding invalidates pending status,
even if the tab becomes visible again before its adapter settles. The shared
clipboard flight remains occupied until actual adapter settlement; a new
visible action is explicit and never automatically retries. The preview,
manual copy route and focus are preserved. Synthetic native DOM/clipboard
fixtures exercise this contract without real OS clipboard access.

### Filled action contrast

The selected conversion direction and filled primary actions use a theme-specific foreground rather than white in both themes. The dark pair (#080d18 on #78a9ff) is approximately 8.25:1 and the light pair (#ffffff on #245fca) is approximately 5.89:1. Enabled primary hover retains those pairs and uses an inset outline rather than a brightness filter. The focused source test verifies the palette against a 4.5:1 minimum; the prepared Chromium acceptance checks computed foreground/background, selected direction semantics, keyboard focus, pointer hover and 320px Tajik reflow in both themes. Disabled action opacity is outside this enabled-text contrast claim. Physical mobile display/assistive-technology behavior requires separate validation.


### Interactive boundaries (local follow-on)

The dedicated control-border palette separates enabled buttons, selects,
editor panes and physical preview inputs from their adjacent surfaces.
The acceptance checks require a 3:1 minimum border contrast against each
of the three flat theme surfaces, retaining the existing decorative
card divider and primary accent. The native fixture also checks computed
border styles at a 320px viewport in the Tajik interface. This does not
establish full WCAG conformance or physical-device verification.

### Compact editor and header targets (local follow-on)

The input Clear and result Copy buttons now reserve at least 44 by 44 CSS
pixels without a fixed text height, and Theme and Help use nonshrinking
44-pixel square controls. Pane status/action groups can wrap long localized
labels without forcing the pane wider. The source checks assert these sizing
and wrapping rules. The prepared Chromium fixture measures each enabled
button's rectangle and hit-tests its center and inset corners in English,
Russian and Tajik at 320/360 CSS pixels and actual 200% page zoom. No clipboard,
clear or help action is triggered by the measurement. These are targeted
usability improvements, not a claim of complete target-size or mobile
accessibility conformance; physical touch and native browser checks remain
separate.

### Conversion and editor action targets (local follow-on)

Direction buttons and the common editor and correction-review action groups
reserve at least 44 by 44 CSS pixels. Labels may wrap without a fixed height;
existing flex groups reflow rather than narrowing touch targets. The native
geometry fixture now also checks the five direction controls and enabled
Convert, Swap, Paste, Import, Download and Clear actions at 320/360 CSS
pixels and 200% page zoom in all three interface languages. It does not
invoke clipboard, file or destructive actions for those measurements.
Actual native browser and physical touch verification remain outstanding.
