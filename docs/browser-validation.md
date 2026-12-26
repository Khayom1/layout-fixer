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
