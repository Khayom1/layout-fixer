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

### Recovered editor interaction and accessible feedback

The exact source-field Control+Enter or Meta+Enter shortcut converts once,
without Shift/Alt or an additional primary modifier. Exact repeats are
consumed without another conversion/history write; composing, previously
handled and unrelated shortcuts are not captured. Localized visible help
and the source-field keyboard shortcut metadata agree in EN/RU/TG.
Existing result status is polite atomic generic feedback, text updates
only on a changed state. Source/direction descriptions include existing
layout and ambiguity guidance; unchanged privacy notice is not rewritten.
No user-entered text is added to a live region. Recent conversion select,
Clear, Open and Delete controls reserve 44 CSS px, wrapping long labels.
The prepared native fixture measures each enabled history target across
six narrow and three actual zoom contexts, using a single disposable tab
row, restoring Off and preserving saved bytes. Existing real Ctrl+Enter
and native keyboard focus checks remain, with extra synthetic real DOM
chord and mutation checks. No current native, physical keyboard, device
or screen-reader test has been executed.

### Correction review targets and keyboard order (P45 follow-on fixture)

The supplemental native fixture exercises the five enabled correction
controls (Preview selection, Preview last word, Apply, Cancel and Undo) in
English, Russian and Tajik at 320/360 CSS pixels and separately at actual
200% page zoom: 45 additional prospective 44×44 CSS-pixel geometry/center
and inset hit checks. The opened preview is also checked for horizontal
overflow and correctly labelled before/after regions. W3C keyboard actions
send genuine Tab from the focused review heading through Before, After,
Apply and Cancel and check visible focus; genuine Enter cancels, applies
and undoes a synthetic backward selection without altering unrelated
text, saved history bytes or the privacy choice. The fixture reacquires
a synthetic ordinary result after each context to keep subsequent
delivery controls enabled. These checks do not use clipboard, user text,
or an actual phone keyboard.

The supplemental script is syntax-checked and independently source
reviewed. Google Chrome for Testing and matching ChromeDriver
159.0.8154.112 were acquired from the official exact release and the
unchanged fixture attempted, but Chrome exited before creating a session:
the local environment denied the browser's process-singleton socket.
No native browser test in this follow-on ran; the earlier exact hosted
P42 acceptance remains separate. No sandbox disabling or permission
change was used. Fresh hosted Chromium, physical device and assistive
technology acceptance remain required.

### Physical and lossless file controls (next candidate)

The separate physical mapping and lossless byte utilities now reserve 44 CSS
pixel minimum targets for summaries, enabled actions, selects, native file
inputs/file-selector buttons, and the physical read-only fingerprint field.
They retain native disclosure/file selection and explicit review/permission
behavior; dedicated control-line boundaries and focus indicators use the
existing light/dark accessible palette. This is CSS only; conversion,
storage, clipboard, IME and file lifetimes are unchanged.

The native fixture prepares the isolated physical preview and checks thirteen
enabled controls plus the initial three lossless controls across all six
narrow locale/width and three desktop zoom contexts (plus the initial physical
opener when visible). It does not open the OS picker, copy, download, or
convert a lossless file. Actual W3C Tab focus through physical layout selects and lossless mode/file controls, computed native file-selector styles, and both
palette boundaries are checked, with normal editor and history values
preserved. Native execution is pending; source CSS tests and syntax are not
phone, screen-reader, Chromium or WCAG conformance evidence.

### Lossless file selection feedback (prospective)

The admitted file's byte count stays visible in the generic localized selection
status even after the one-shot input is retired. Zero bytes is a valid count.
The filename and file contents are not included; replacing or clearing the
selection removes its count. Repeated unchanged status projections leave the
live-region text node untouched. The disposable native fixture checks this with
a real WebDriver file assignment, a MutationObserver, and English, Russian,
and Tajik language changes; these assertions are prepared, not executed on a
new browser or physical device. The worker protocol and file limits are unchanged.

### Explicit custom XKB profile acceptance (prospective)

The isolated XKB observation fixture uses the exact generated four-state
Tajik basic map from the pinned local image. It is test data, not a bundled
platform claim. Its known Caps Lock Backslash difference from the Windows
table is intentional. The existing in-memory import must stage without
activating, validate explicitly, retain the Windows label, invalidate an old
preview when changing targets and preserve the exact custom identifier and
preview through all three locale choices. Removal clears the temporary
profile and preview, and never modifies the main editor. Actual Node
browser-shaped tests cover these actions; the native WebDriver fixture
source uses a real file assignment and no clipboard or live keyboard
interaction. Native execution and physical device support remain unverified.


### Localized control names and applied light-theme state

The ordinary direction group retains the exact visible abbreviations and
pressed-button selection, while each button has an accessible name that
expands its direction in English, Russian or Tajik. The automatic option also
exposes its full localized purpose. The light-theme toggle uses a stable name
and exposes its current pressed state, derived from the applied document
theme and not the saved preference. If a preference write is refused, the
theme still changes in this tab and its accessible state follows the actual
theme; reload remains bound to the saved preference. No new preference keys,
automatic writes, conversion or history changes.

The offline app-entry tests verify the five exact names, current selection,
all three locales, theme restoration and refused storage, and unchanged
editor/history. The prepared native fixture checks WebDriver computed labels
and actual keyboard activation/focus, single direction selection and theme
state despite a synthetic theme-write failure on a disposable origin. This
source fixture has not been executed in a native browser; computed-label
support, OS assistive technology announcements and physical-device behavior
remain separate acceptance gates.

### Empty-result Swap is non-destructive (prospective)

Swap with no result retains the existing localized feedback and does not
advance the editor revision. It preserves the visible selection preview,
one valid correction Undo (including backward selection and prior result),
and an already-admitted pending paste or TXT read. Successful nonempty
Swap remains unchanged, including the nonempty whitespace boundary and
supersession of older pending ingest. Composition and page-visibility
admission still run before the empty-result check. No history/storage or
direction behavior changes. The Node tests reproduce three old-source
failures and retain the existing nonempty behavior. The prepared browser
fixture uses the actual DOM controls, all three locales and disposable
synthetic clipboard/File adapters; it does not demonstrate real clipboard,
picker, native browser, OS or physical-device execution.

### Ordinary editor recovery from incomplete IME event sequences (prospective)

The ordinary input handler now mirrors the existing conservative physical
input policy: a composing flag or an intermediate composition input type
protects the editor even when a compositionstart was not delivered. A
generic input event cannot end that protection. An explicit
non-composing, non-intermediate input can recover when compositionend was
not delivered. The ordinary input's existing result invalidation and
revision advancement remain unchanged. No earlier refused action is
replayed: a fresh deliberate conversion, preview or edit is required.
This covers reported input events, not every platform/IME event
ordering or proof of physical keyboard behavior. Node uses synthetic
event sequences; prepared native fixture dispatches actual DOM InputEvents
and clicks without a real OS keyboard or permission.

### Ordinary TXT download visibility lifetime (prospective)

A deliberate ordinary TXT download now retains the exact observed visibility
epoch, in addition to its existing editor revision, page lifetime and
result value. Observed hiding and restoration during synchronous URL
allocation or anchor insertion cannot revive the original admission or
dispatch the generated anchor. The retired startup URL is released once,
with no stale feedback or change to editor/history. Earlier dispatched
downloads keep their existing cleanup timer; a fresh deliberate visible
retry remains available. This is a defensive reentrant lifetime boundary,
not a claim that normal browser URL allocation invokes application
callbacks or that previously dispatched OS saves can be cancelled. Node
uses synthetic adapter callbacks; the prepared native DOM fixture
intercepts generated anchors and simulates visibility events, with no
actual OS download or browser/device measurement.

### Ordinary full-text conversion UTF-8 admission (prospective)

Direct keyboard/OS input can bypass the separate explicit Paste and TXT
reader limits. Ordinary full-text conversion now admits at most 2 MiB
of UTF-8 input, using the same exact byte-count rule as Paste without
allocating an encoded copy. Larger input remains intact for the user to
split; the localized guidance is visible and associated with source and
Convert. Refusal happens before editor revision, output, preview/Undo or
history changes, whether invoked by the button or input shortcut. This
is an input limit, not an output-size guarantee, nor a truncation or
validation of malformed Unicode. Exact boundary and existing unpaired
surrogate string behavior are retained. Explicit bounded selection preview
remains independent. No claim of A35 latency or real OS paste: Node and
prepared native DOM fixtures use generated boundary text in disposable
contexts.

The bound applies again to input produced by Swap. A valid input can
expand to a larger result (for example, ASCII keyboard keys mapped to
two-byte Cyrillic letters). The exact expanded output and Swap transfer
remain available; a subsequent oversized full reverse conversion refuses
without truncating that source. Split the text deliberately to continue.

### Review direction context (local candidate)

The focused review heading and Apply button now refer to the existing visible
review direction through `aria-describedby`. This exposes the actual reviewed
direction to assistive technology without embedding the selected text in either
control's accessible name or description. It is especially relevant for AUTO,
where the reviewed direction is determined from the selection rather than from
a separately chosen explicit direction. No conversion, focus, Apply, Cancel,
Undo, history or storage logic has changed.

Local tests reproduce the missing relationship for both elements against the
previous exact HTML; the editor fixture also verifies explicit and AUTO
direction translations in English, Russian and Tajik without modifying the
editor or history. The prepared native fixture checks DOM relationships, heading
focus, localized direction and cancellation using synthetic text. Its source
is syntax-checked only: native Chromium and screen-reader speech have not been
verified for this candidate.

### Empty clipboard text (local candidate)

The explicit Paste control distinguishes the empty string returned by
`Clipboard.readText()` from an admitted replacement. An empty string can mean
the clipboard has no textual content; it does not clear the editor, existing
result, review preview, Undo snapshot or recorded history. The localized notice
says no text was available and nothing was replaced. Whitespace-only strings
remain valid text, and a deliberately selected empty ordinary TXT file is still
a valid import. Earlier/stale clipboard completions remain retired under the
existing input admission policy.

Against the exact previous app, four new data-preservation regressions fail;
two controls pass. The revised local suite passes all six. A prepared
native-DOM fixture uses only synthetic clipboard values, tests localized empty
feedback, preserved selection Undo/result/history and actual whitespace, and
does not request or read the user's OS clipboard. Native browser/physical
device execution remains required.

### Manual fallback after a rejected automatic clipboard read (local candidate)

When the explicit Paste control cannot read the clipboard, the localized
feedback now identifies the actual Input field and offers the standard
keyboard shortcut (Ctrl/⌘+V) or touch-and-hold Paste command. It does not
change focus, read the clipboard again, request permission or execute the
suggested action automatically. Existing editor text, result, selection,
correction Undo and history are retained; stale failures remain silent.
Empty/nontext clipboard status, whitespace handling, IME and file import
retain their existing admission behavior.

Against the previous exact app, the three localized feedback assertions
fail and the stale-operation control passes; the revised local tests pass
all four. The prepared native-DOM fixture intercepts the clipboard read
and supplies a synthetic permission rejection, checking that the newer
focused control and editor values are retained without a retry. It does
not use or grant access to the OS clipboard. Actual platform clipboard and
screen-reader behavior still require native acceptance.

### Device history durability feedback (local candidate)

The history privacy live notice distinguishes the selected device-history
preference from an actual stored result. If saved history is unavailable,
it says that new entries stay in this tab. If a persistent conversion was
attempted but its exact retained row has no confirmed saved entry, the notice
says the latest conversion is in this tab and device saving was not
confirmed. A later confirmed write does not backfill or erase earlier
tab-only rows; an explicit deletion, clear, a new conversion or deliberate
privacy choice retires the previous status. Off still records no new rows.
The existing history write/admission and no-automatic-backfill logic is
unchanged.

Eight local cases fail against the previous exact app and pass after the
change, covering three locales, actual synthetic read/write denial, observed
storage divergence, successful later writes, deletion and Off. The prepared
native-DOM fixture denies only the synthetic history storage write and
checks exactly one attempted write per deliberate conversion, original
saved data, localized status and retained result. It uses disposable
synthetic text; native browser execution and assistive-technology behavior
remain unverified.
