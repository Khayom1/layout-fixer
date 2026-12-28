# Browser acceptance

The public repository's browser-validation workflow uses the documented Chrome and ChromeDriver already installed on a standard Ubuntu 24.04 GitHub-hosted runner. It uses Python's standard library and the W3C WebDriver protocol, without package downloads, deployment, secrets or a persistent browser profile.

Locally, when Chrome/Chromium and ChromeDriver are both installed:

```bash
python3 scripts/browser_acceptance.py
# Once the selection-review editor is present:
python3 scripts/browser_acceptance.py --expect-review
```

The test serves only the application shell from a disposable loopback origin, records the actual Chrome version, verifies a controlled service worker, conversion and an actual TXT download. The composition additionally checks default Off history and explicit tab-only history, explicit selection review/undo and actual browser File rejection. It first proves an online missing path remains HTTP 404. It then drops new loopback connections without returning any HTTP response, checks a unique nested offline navigation, scoped fallback link and cached conversion, shuts down the origin, verifies the loopback port is unreachable, and checks another unique nested navigation and cached conversion. A failure retains the real document status, service-worker and bounded DOM/network diagnostic; the fallback assertion is unchanged. For the editor/engine composition it also checks canonical Tajik conversion and raw source preservation.

The composed draft workflow checks out one coherent candidate tree, rather than merging older branch heads inside the runner. It runs the engine and offline fixtures, then actual browser acceptance. Separate editor and file-CLI jobs cover actual Chromium interactions and native filesystems, respectively.

The staged upgrade checks use three explicitly pinned previous shells: the historical 4.3 snapshot, a disposable revision-6 composition of the exact former editor and worker commits, and the exact merged digest-pinned main commit dd37f8e5bc3e091f1dddfcec8cbf257a55665892. They verify rejection of a missing entry, actual prior app bytes, and an unrelated HTTP 200 response; preservation of the old cache; waiting and activation; all eleven exact candidate URL digests; and continued coherent HTML when only origin bytes change. Legacy unscoped cache retention is checked separately from owned scoped-cache removal. The full revision-6 check then exercises explicit language preference across online and offline reloads, strict UTF-8 file selection, native download and 2 MiB round-trip, actual lazy profile loading, custom profile import, synthetic clipboard adapter, focus and 320/360 px layouts in English, Russian, and Tajik.

The new prior-main check independently verifies the previous worker, all eleven old URL digests, and complete new activation. This added native fixture has only been compiled locally; execution awaits fresh hosted validation. Local Node and Python acceptance is not a substitute for these hosted native jobs. The exact development tree `5e0c1db3c92a9abb74cd25f1c0717fcc24c5513d` passed actual desktop Chromium 158 acceptance in [the composed browser job](https://github.com/Khayom1/layout-fixer/actions/runs/51651603316) and [editor job](https://github.com/Khayom1/layout-fixer/actions/runs/51651603355). Both synthetic previous-shell upgrades and all eleven candidate URL digests passed, including actual origin shutdown and the file/profile controls. Main-editor 200% zoom and EN/RU/TG 320/360 px viewports passed. No physical Galaxy A35, screen reader, installed Android/iOS PWA, real OS clipboard, or cross-browser compatibility claim is made. Any changed tree needs fresh evidence. These are disposable loopback tests, not deployment or claims about previously served production versions.


### Local candidate: shell integrity after installation

The next isolated worker candidate validates every fetched shell response
before staging it: exact URL, no redirects, HTTP 200, allowed MIME type and
pinned SHA-256. Verification accumulates at most 512 KiB per response; browser
network buffers and individual chunks are outside that measurement. Full shell
validation occurs before activation and before returning offline editor HTML;
each individual cached asset is also checked before it is served. Missing or
corrupted content fails closed instead of borrowing another release's bytes.
An incomplete navigation returns an English, Tajik and Russian recovery page
without editor scripts. This is an integrity check, not automatic cache repair.

Only explicitly named predecessor revisions are retired after successful
activation; unknown future/scoped, sibling and unscoped legacy caches remain
untouched. A separate bounded retirement policy is still required for unknown
historic caches. The worker never forces a waiting update or activates it over
the existing controlled tab. The current remote draft remains unchanged.

Local synthetic worker tests cover metadata faults, missing assets at
activation, altered cached bytes, bounded verification and preservation of
future caches. The prepared native fixture adds actual local HTTP partial
status, wrong MIME and redirect responses, a future cache, corrupt or missing
cached assets and 12 informational desktop offline graph-verification timings.
Native execution, mobile/browser compatibility and exact-host MIME support are
not yet verified for this candidate.

### Explicit same-version shell recovery (next candidate)

An incomplete active offline shell returns a static multilingual recovery page
instead of mixed-version HTML or JavaScript. The repair link initiates recovery
only from an explicit canonical document navigation with the exact repair query.
It fetches only missing or invalid static assets, with canonical URLs, strict
metadata and the active worker's SHA-256 pins. It does not transmit editor text,
automatically retry, clear other caches, force activation or borrow assets from
another deployed revision. A failed repair may leave individually verified
assets in place; the complete graph must verify before HTML is served. Concurrent
repair requests share one worker-local operation. Network repair has a 15-second
abort deadline, not a guaranteed end-to-end browser response deadline.

The prepared native fixture removes one cached script, confirms ordinary
navigation leaves it missing, rejects bytes from the prior deployed revision,
then explicitly repairs it from the correct loopback origin. This is not yet
native browser or physical Android evidence. If the origin no longer serves
the active pinned release, update to a verified newer release instead.

### Literal-input P31 shell transition (local candidate)

The HTML-only input-hint change requires a new scoped shell revision,
`prototype-31-literal-input`, with the exact changed entry digest on both
root and index URLs. Only the known P30 revision is added to the retirement
list; future/later and sibling-scope caches are not removed. The local
fixture rejects previous-release HTML, preserves the P30 cache during failed
installation and staging, then retires it only after verified activation.
All other static assets retain their exact P30 pins.

The prepared Chromium workflow retains all historical acceptance commands
and adds the exact P30 archive from commit
`124369edc1ea5ab2bff650951cb01456d1f8c1e3`. It verifies the old worker Git
blob and all 11 pinned response digests, rejects old HTML substituted into
the new release, confirms the waiting tab still owns its old document,
verifies all candidate digests, retires P30 only after the old tab closes,
preserves a staged unknown cache, and checks the new DOM input hints. The
new native transition has not yet run. If the exact Git ancestor is no
longer available to the checkout, the diagnostic fails instead of substituting
a reconstructed predecessor. This is a browser-shell check, not proof of
mobile keyboard behavior or a production PWA installation.

### P32 physical composition shell (local successor)

The local P31 candidate was not published. This composed P32 candidate
supersedes it and combines the new hashed physical-panel/loader UI, prior
literal input hints, and the checked file-reader preflight. The complete
shell has the same eleven pinned URLs; root and index digests and the
two physical asset names/digests change. Prior immutable asset files remain
byte-identical in the checkout. Only known P30/P31 revision names are added
to the explicit retirement history; staged unknown future caches remain.

The exact P30 archive is still the historical native upgrade input.
A wrong prior HTML response, prior physical bundle bytes served at the new
bundle name, or prior loader bytes served at the new loader name must each
fail installation while the previous active graph remains intact. The
prepared native test validates all new pins before activation and checks
the new literal-input DOM after activation; the independent editor fixture
checks the physical composition behavior. The older P31 local synthetic
staged cache is included in retirement acceptance, not represented as a
deployed version. No current native execution, real IME, device or deployed
PWA is claimed.

### P33 physical chooser shell (local successor)

The local P32 candidate was not published. P33 combines the current
one-shot physical profile chooser with the reviewed explicit physical CLI
option admission. The service worker pins all eleven current shell URLs
including the new immutable panel and loader and identical root/index
HTML digest. The old hashed assets remain intact; only known P30, P31 and
P32 predecessor names are eligible for scoped retirement. Sibling,
unscoped and unknown future caches remain untouched.

The synthetic test reconstructs the exact unpublished P32 HTML and worker
from the known changed fields and checks the historical SHA-256 and Git
blob before using the older shell. It rejects each old entry, panel and
loader served under a current URL, preserves exact P32 bytes and the future
cache during failed/waiting install, then activates only the complete P33
graph. The native P30 path still archives the exact hosted predecessor and
checks its original closure; the new P32 substitution cases are exact
local bytes, not a claim of a native P32 upgrade. Existing historical,
revision 6 and merged-main upgrade commands are retained. Native tests
also prepare real DOM retired chooser identity and WebDriver file
assignment with explicit synthetic activation; no physical OS picker
claim follows from that setup.

The composed source still requires fresh exact hosted browser/native
filesystem runs before integration. These are local synthetic tests only.

### P34 last-word boundary shell (local successor)

P34 binds the exact new editor byte digest after the explicit EN → RU/TJ ambiguous layout punctuation refusal, including adjacent graphemes with combining marks. Its 11 runtime assets remain unchanged in identity except for the app digest; the Python-only lossless destination preflight is integrated separately. The previous unpublished P33 app is retained only as an exact test fixture (not a shell/runtime asset). Tests reconstruct the exact historical P33 worker and its P32 predecessor, refuse stale P33 app bytes during P34 installation, preserve the previous active app and unrelated/future caches until successful activation, and retire only explicitly known revisions. The native P30 upgrade fixture injects the exact local P33 stale app in addition to its prior wrong-response cases. No actual P33 deployment, native P34 browser execution, or device result is implied.


### P35 lossless chooser shell (local successor)

P35 integrates the reviewed lossless picker lifetime and shared
named-file destination admission. The root and index HTML now reference
the new immutable LF-TJ1 panel. The shell binds eleven complete pins
(ten distinct files); only the root/index digest and lossless panel URL
and digest change. The prior immutable panel remains intact. Only the
explicitly listed predecessor cache names, including unpublished P34,
are eligible for scoped retirement.

The synthetic acceptance reconstructs exact P34 HTML and worker bytes
from the prior immutable bundle and verified historical digest, then
reconstructs P33 and P32 without changing their expected hashes. P35
rejects both the exact stale P34 entry and old panel returned under the
new URL. Previous active and unrelated future caches are preserved during
failed and waiting installs; successful full activation retires the
known prior scoped cache. The native P30 archive fixture additionally
injects P34 HTML and panel bytes, retaining all earlier fault cases.
The separate synthetic activation plus WebDriver File assignment
exercises the actual lossless input element, not a physical OS picker.

This is local composed source acceptance; new exact-head hosted native
browser and filesystem runs are necessary before safe integration.
No live PWA deploy, device results, or claim of released P35 behavior.


### P36 bounded download lease shell (local successor)

The revised editor admits at most four ordinary temporary download URLs,
with explicit localized refusal and identity-scoped cleanup. P36 binds its
exact app digest; the same eleven runtime URLs and all other asset digests
remain unchanged. The paired physical verification CLI preflight is a
separate Python-only improvement in this candidate.

The previous unpublished P35 app is retained only as an exact test fixture.
Synthetic acceptance reconstructs the exact P35 worker and its P34/P33/P32
predecessors. Stale P35 app bytes cannot install the successor, and the
previous active shell and unknown future cache survive rejected installation
and successful staging. Verified activation retires only explicit known
predecessors. The historical native P30 upgrade fixture additionally injects
the exact P35 app bytes and preserves all earlier fault cases. This is
candidate source and fixture coverage, not a P35 deployment or actual native
P36 browser/device result.

### P37 visible-reader and install-icon shell (local successor)

P37 combines the independently reviewed physical named-output admission and
ordinary clipboard/File reader lifetime fixes. The standalone manifest
preserves the app name, start URL, scope, display, theme and generic favicon.
Its generic icon remains byte-identical; a content-addressed separate
maskable SVG preserves the same brand plate, F and dot, with an opaque square
background. It does not assert a broken prior launcher or tested appearance
on a Galaxy A35 or Safari.

The shell now pins twelve request URLs (eleven distinct files); the manifest
and new icon are part of the complete verified offline graph. Exact
unpublished P36 app and manifest fixtures remain test-only. The synthetic
suite reconstructs exact historical P36/P35/P34/P33/P32 workers, rejects
stale P36 app/manifest and the generic icon served under the new maskable
URL at both root and subpath, preserves old/future caches until successful
activation, and retires only known predecessors. Historical P30 native
fault cases are retained and extended; native fixture source additionally
checks the exact manifest and both icon assets through the stopped-origin
service worker. Actual launcher masking, device/theme appearance and
native browser execution remain pending.

### P38 clipboard visibility shell (local successor)

P38 includes the ordinary editor copy visibility fence: no hidden clipboard
admission and no stale legacy copy fallback or feedback after observed hiding.
It also includes the independent POSIX redirected-stream admission for the
legacy and physical Python CLIs. Only the app digest changes among the
same twelve shell URLs (eleven runtime files). The manifest identity,
generic and maskable icons, and immutable panel/loader/worker bytes stay
unchanged.

The unpublished P37 app is stored only as a test fixture. The synthetic
suite reconstructs and pins the complete exact P37 worker and earlier
predecessors, rejects stale P37 app bytes at root and subpath, preserves
the old active shell and unknown future cache across failed installation
and waiting, then retires known predecessors only on verified activation.
The historical native upgrade fixture additionally injects the exact P37
app bytes, retains all earlier faults and verifies the current digest.
Native editor tests use fake clipboard and visibility events; actual
browser, OS clipboard, launcher and physical-device acceptance remain pending.

### P39 physical copy and contrast shell (local successor)

The reviewed physical-copy visibility fence, diagnostic-alias CLI checks and theme-specific filled action contrast are composed with P38. The successor changes the pinned HTML and both immutable physical panel/loader paths; the previous entry and worker are retained as test-only exact fixtures. At root and subpath, wrong P38 entry, panel and loader bytes offered under the successor URLs each reject installation without deleting the active or staged future cache. Earlier P32–P37 reconstruction and failure tests remain in place. The native acceptance fixture additionally injects those three exact P38 responses. Native browser/device verification and publishing remain separate gates.


### P40 interactive control boundary shell (local successor)

P40 composes the reviewed named-file diagnostic alias admission and dedicated
interactive control borders. Only the root and entry document digests change
among the twelve pinned URLs. Exact P39 HTML and worker are test-only
fixtures; both root and subpath reject the prior entry until a complete
verified successor activates, retaining old and unknown future caches.
All earlier fault cases remain; the native fixture adds exact stale P39 HTML.
Actual native browser, device and publication gates remain outstanding.


### P41 compact touch-target shell (local successor)

P41 composes the reviewed redirected diagnostic alias guards and expanded
compact control targets. Only the root and entry HTML digests change among
twelve shell pins. Exact P40 HTML and worker bytes remain test-only fixtures;
at root and subpath, stale P40 HTML rejects installation, retains the old
and unknown future caches, and is retired only after full verified activation.
All existing historical fault cases remain. The native fixture adds stale
P40 HTML, and the native file CLI matrix now explicitly runs both diagnostic
alias suites on Linux, Windows and macOS. Actual native execution, touch
behavior and publication remain separate gates.


### P42 common editor action shell (local successor)

P42 integrates the selected-profile output alias guard and enlarged
direction/editor controls. The twelve-pin shell changes only root and entry
HTML digests. Exact P41 entry and worker are test-only fixtures; stale P41
HTML is refused at root and subpath, preserving the prior and unknown future
caches until complete verified activation. The native file fixture adds P41
stale HTML, and the native file matrix includes profile-output alias tests
when descriptor identity is exposed. Native execution remains a separate
gate; no deployment or physical-device claim.

### P45 recovered editor shell

This newly reconstructed narrow candidate follows the exact hosted P42
source. Former local P43 and P44 drafts were not published and their
exact bytes are unavailable after workspace recovery; P45 uses a distinct
revision. The reviewed source shortcut, generic state feedback and
history target changes repin root, entry and app only. Exact P42 worker,
entry and app are retained as test-only fixtures. Root and subpath stale
P42 bodies are rejected independently, keep prior and future caches
until the complete verified replacement activates, and preserve earlier
fault tests. Native upgrade fixture adds exact P42 wrong responses;
fresh actual browser/native validation remains required.

### P46 tool accessibility shell

P46 uses the exact reviewed P45 shell plus the separate physical/lossless
control target and focus CSS. Only the root/index digests change; app,
physical/lossless scripts, manifest and assets remain byte-identical.
The exact P45 index/app/worker are archived and P45 is explicitly retired
only on natural verified P46 activation. The Node cache/lifecycle fixture
independently substitutes wrong P45 root and index at both mount scopes,
preserving the exact active P45 and unrelated future until verified staging.
P45 app is intentionally identical and accepted; earlier differing P42
app remains a separate fault. Actual real loopback compression tests
retain prior stale and repair cases; the native fixture adds the distinct
P45 HTML fault, but no native browser run occurred here. Do not merge or
publish until coordinated exact native/CI gates pass.

### P47 lossless selection status shell

The P47 composition includes the exact independently reviewed L2 lossless
selection feedback: generic localized byte count and no repeated unchanged
live status writes. The new immutable panel URL and root/index digests are
pinned. P46 index/app/worker and the old immutable panel are retained exactly;
the previous app and codec worker remain unchanged. P46 is explicitly
retired only on verified natural activation. The Node fixture rejects
independent P46 root/index and prior panel responses under the new URL
at both root and nested scopes; the compressed-origin diagnostic also
tests explicit repair and coalesced exact replacement of the panel.
Historical P34/P35 reconstruction still uses the original P35 URL and
digest, not the P47 filename. Native fixture source checks old panel and
HTML faults plus localized byte count. This is prepared source, not a
fresh browser, assistive technology, physical-device or production result.

### P48 ordinary editor admission shell

P48 incorporates the independently reviewed ordinary-editor foreground and
composition admission rules. Only `app.js` changes among the twelve
runtime pins; index, immutable tools, manifest and assets remain byte-exact.
The exact P47 index/app/worker archive is retained. The scoped worker refuses
the archived P47 app under the current URL at both root and nested scope,
keeps old and unknown future caches intact during a failed or successful
install, and retires P47 only upon verified natural activation.
Historical P45/P46 app-byte equality is checked against the P47 archive.
The prepared native file fixture adds the P47 app fault to the existing
historical negative cases; native editor tests are unchanged from the reviewed
L2 candidate. No new browser, device, hosted or production acceptance is
claimed. See the measured [P48 loopback transport follow-on](compressed-shell-transport.md).

### P49 physical and lossless admission shell

The exact reviewed P48→physical admission→lossless download admission
sequence introduces three new immutable tool script names and entry pins.
The ordinary editor app and codec worker remain byte-identical; all older
immutable assets and the exact P48 HTML/app/worker are retained for tests.
The worker explicitly retires P48 only after natural verified activation.
Both mount scopes reject exact old entry and each old tool script under
the current URL while retaining the previous and unrelated future caches.
The prepared native fixture adds the exact P48 wrong bodies and retains
historical P47 app and earlier fault cases. Native browser, filesystem,
device and production acceptance remain separate gates.

### P50 Tajik selection token boundary shell

P50 incorporates the reviewed explicit legacy EN→Tajik selection-token
boundary check. The app is the only changed runtime digest among twelve
pins; the entry, immutable tools, manifest and other assets are unchanged.
The exact P49 app, entry and worker are retained as test-only fixtures.
Both root and nested mounts refuse the prior P49 app body at the new URL,
preserving older and unrelated future caches until natural verified
activation retires P49. The same P49 HTML remains valid, not a fault.
Historical P48 HTML and three immutable tool fault tests remain distinct.
The prepared native editor and upgrade fixtures verify full-pair selection,
undo and stale app refusal. Actual native/browser, physical-device and
production acceptance remain separate gates.

### P51 history action presentation lifetime shell

P51 adopts the reviewed history visibility/presentation guards. Only the app
digest changes among twelve pins; the entry and immutable tools remain exact.
The exact P50 app, entry and worker are retained as test-only fixtures.
Root and nested mounts refuse the prior app at the current URL while keeping
old and unrelated future graphs; natural activation alone retires P50.
P50 HTML remains valid. Earlier distinct historical fault controls remain.
Prepared native history and upgrade fixtures remain separate from actual
browser, operating-system and physical-device acceptance.

### P52 truthful editor control semantics shell

P52 adopts the reviewed editor control semantics, including localized
accessible names and visible disabled state. Entry and app are the only
changed bytes among twelve runtime asset pins. Exact P51 entry, app and
worker are retained as fixtures; both root and index plus the app are
independent wrong-body tests, without treating identical immutable assets
as faults. Earlier exact historic faults remain, prior/future cache
preservation and natural verified retirement are checked. Prepared native
control semantics and upgrade checks remain separate from actual browser,
OS/device and deployment verification.

### P53 no-result Swap shell

P53 adopts the reviewed no-result Swap admission and preservation of current
editor state. Only the app digest changes among twelve runtime pins. The
exact P52 entry remains valid and is not treated as a wrong current body.
P52 app, entry and worker are archived for test-only comparison; old P52 app
at the new app URL is refused, while distinct P51 root/index and app and
earlier historic faults remain covered. Prior and unrelated future caches
are preserved until natural verified activation. Native editor and upgrade
fixtures are prepared, not actual browser, OS/device or production evidence.

### P54 ordinary IME input recovery shell

P54 adopts the exact reviewed ordinary editor composition-input fallback.
Only the app digest changes among twelve runtime pins. The exact P53
entry remains valid, and P53 app, entry and worker are archived for test-only
comparison. An incorrect P53 app at the new app URL is refused; distinct P51
and earlier changed bodies remain covered. Prior and unrelated future caches
survive until natural verified activation. Native fixtures are prepared, not
actual browser, OS/device or production evidence.

### P55 download visibility shell

P55 adopts the exact reviewed download visibility admission. Only the app
digest changes among twelve runtime pins. The exact P54 entry remains valid,
and P54 app, entry and worker are archived for test-only comparison. Incorrect
P54 app at the new app URL is refused; distinct P51 and earlier changed bodies
remain covered. Prior and unrelated future caches survive until natural
verified activation. Native fixtures are prepared, not actual browser,
OS/device or production evidence.

### P56 editor conversion input quota shell

P56 adopts the exact reviewed ordinary editor conversion input cap and localized
help. Root/index and app digests change together among twelve runtime pins.
Exact P55 app, entry and worker are archived for test-only comparison. Wrong
P55 root, index and app at current URLs are refused independently in synthetic
acceptance; earlier distinct entry and immutable faults remain covered. The
P52–P54 entry equals P55, not P56. Prior and unrelated future caches survive
until natural verified activation. Native fixtures are prepared, not actual
browser, OS/device or production evidence.

### P57 review direction context shell

P57 adopts the exact reviewed accessibility description of review direction.
Root/index digests change among twelve runtime pins; the app bytes are unchanged.
Exact P56 app, entry and worker are archived for test-only comparison. Wrong
P56 root and index at current URLs are refused independently in synthetic
acceptance; P56 app remains valid, not a fabricated stale fault. P55 app and
older distinct entries and immutable tools still exercise rejection. Prior and
unrelated future caches survive until natural verified activation. Native
fixtures are prepared, not actual browser, assistive technology, OS/device or
production evidence.

### P58 empty paste shell

P58 adopts the exact reviewed empty-paste admission. Only the app digest
changes among twelve runtime pins. The exact P57 entry remains valid,
and P57 app, entry and worker are archived for test-only comparison. The
shared P56/P57 app at the current app URL is refused once as a distinct
historical body; P56 root/index and older distinct entries and app/immutable
faults remain covered. Prior and unrelated future caches survive until natural
verified activation. Native fixtures are prepared, not actual browser,
OS/device or production evidence.

### P59 paste fallback guidance and merged predecessor

P59 adopts the exact reviewed paste fallback guidance and preserves the two
merged documentation files. Only the app digest changes among twelve runtime
pins. P58 app, entry and worker are archived; P58 entry remains exact current
bytes and P58 app is independently refused. Shared P56/P57 app and distinct
older entry/app/immutable faults remain covered. Separate native fixture
prepares a real installed exact merged P42 graph, independently wrong
root/index/app/three immutable bodies with old/future preservation, waiting
exact replacement, natural activation, explicit repair and stopped origin.
This fixture is source-prepared only until actual hosted Chromium execution.
Prior native cases unchanged except current pin references.

### P60 history durability and CLI stream admission

P60 composes the verified history durability notice and CLI stream admission
follow-ons with exact P59. Only the app digest changes among twelve shell
runtime pins. Exact previous P59 entry is unchanged and remains valid;
the distinct previous P59 app is refused until coherent replacement.
Previous and unrelated future caches survive failed installs and waiting,
then verified activation retires the known previous shell. Existing P58 and
older distinct wrong response cases and the separate actual merged P42
installed predecessor fixture remain intact. Native editor history denial
and CLI physical file coverage are prepared for fresh hosted acceptance.

### P61 explicit keyboard token preview and CLI profile discovery

P61 composes independently reviewed L1/L2 exact follow-ons on P60.
Only the changed shell digest(s) are repinned. Exact previous P60 app,
entry and worker retained. Distinct archived previous responses refused
while old/future caches survive failure and waiting. P57-P60 share the
same archived HTML bytes; only actually distinct bodies are wrong faults.
Existing P42 installed predecessor and earlier P30/native paths retained.
Fresh hosted native verification is required for this exact candidate.

### P62 delayed physical preview focus

P62 incorporates the independently reviewed focus-lease loader. The previous P61 worker, entry, app and old immutable loader are retained exactly. Only current entry digests and loader URL/digest change; both twelve-route closures verified. Exact old P61 root/index and loader under the new URL are rejected separately; P61 app remains valid. Existing historical wrong-body, future cache, P42 installed predecessor and native acceptance paths retained. Fresh exact-head hosted browser/device validation is required.

### P63 visible workflow help

P63 composes the independently reviewed persistent three-language help and explicit workflow discovery on P62. Existing physical panel, loader, SRI, file and mapping behavior are unchanged. Only root/index and app digests change. Exact installed P62 entry and app (shared with P61) are distinct prior responses; test each wrong body without duplicating the shared app. P61 old immutable loader and all earlier faults, P42 installed predecessor, future-cache isolation and explicit activation retained. Fresh exact-head hosted browser validation required.

### P64 selection capability fallback

P64 composes the independently reviewed unsupported-selection capability fallback. Missing Intl or Segmenter/range capability no longer breaks ordinary editor workflows or advertises unavailable review controls. Existing physical panel, loaders, SRI and mappings remain unchanged. Only root/index and app digests change. Exact installed P63 entry/app are distinct previous bodies; P61/P62 shared historical app remains one distinct body, all earlier faults and P42 installed predecessor and future-cache safety retained. Fresh exact-head hosted browser validation required.

### P65 physical ambiguity disclosure

P65 describes ambiguous physical-key mappings with localized candidate/count evidence only; no engine, permission or automatic application change. The new content-addressed panel/loader retain every older immutable asset; exact P64 entry and worker are archived, and the P64/P65 app is byte-identical. Root/index and new panel/loader have exact current pins. P64 wrong entry/panel/loader and earlier distinct faults, P42 installed upgrade and future-cache safety remain covered. Fresh exact-head browser validation required.
